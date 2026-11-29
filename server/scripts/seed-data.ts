import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { Types, type Connection, type Model } from 'mongoose';
import { MODEL_SCHEMAS, type ModelName } from '../src/database/models.js';

/**
 * Demo data for CycleHub (task 2.15): 5 organizations (2 operating with branches, 2 pending,
 * 1 suspended), all five roles, the motorcycle catalog, rental rates/fleet, sale listings,
 * parts with fitment and stock, suppliers, service offerings, plans, bookings, work orders,
 * reviews and a customer garage. The fixture was exported from the Phase 1 UI mock data so the
 * API returns the same bikes, branches and parts the screens were designed around.
 *
 * Dollar amounts in the fixture are converted to cents; fixture dates are shifted so they stay
 * relative to the day the seed runs.
 */

export const DEMO_PASSWORD = 'Password123';

type Row = Record<string, any>;
const fixture: Record<string, any> = JSON.parse(readFileSync(new URL('./fixtures/demo-data.json', import.meta.url), 'utf8'));
const FIXTURE_TODAY = Date.UTC(2026, 10, 28); // MOCK_TODAY in the Phase 1 mocks

const cents = (dollars: number) => Math.round(dollars * 100);
const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const CATEGORY_RULES: [RegExp, string][] = [
  [/GS|Tiger|Africa Twin|Ténéré|Himalayan|Super Adventure|Pan America|Multistrada|Versys/i, 'adventure'],
  [/Glide|Gold Wing/i, 'touring'],
  [/Chief|Scout/i, 'cruiser'],
  [/Ninja/i, 'sport'],
  [/Enduro/i, 'dual-sport'],
  [/Scrambler|Interceptor/i, 'scrambler'],
  [/SR\/S/i, 'electric'],
];
const categoryFor = (model: string) => CATEGORY_RULES.find(([rx]) => rx.test(model))?.[1] ?? 'naked';

const PLAN_CODES: Record<string, { code: string; commissionBps?: number; rentalDiscountBps?: number }> = {
  pl_rider: { code: 'rider' },
  pl_rider_plus: { code: 'rider_plus', rentalDiscountBps: 1000 },
  pl_road_club: { code: 'road_club', rentalDiscountBps: 1500 },
  pl_biz_starter: { code: 'starter', commissionBps: 1000 },
  pl_biz_pro: { code: 'pro', commissionBps: 800 },
  pl_biz_enterprise: { code: 'enterprise', commissionBps: 600 },
};

export interface SeedSummary {
  [collection: string]: number;
}

export async function seedDemo(conn: Connection, opts: { bcryptRounds?: number; now?: Date } = {}): Promise<SeedSummary> {
  const model = <T = Row>(name: ModelName): Model<T> => (conn.models[name] as Model<T>) ?? conn.model<T>(name, MODEL_SCHEMAS[name] as never);
  const now = opts.now ?? new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const shift = todayUtc - FIXTURE_TODAY;
  const date = (iso: string) => new Date(Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : `${iso}:00Z`) + shift);
  const id = new Map<string, Types.ObjectId>();
  const oid = (key: string) => {
    if (!id.has(key)) id.set(key, new Types.ObjectId());
    return id.get(key)!;
  };
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, opts.bcryptRounds ?? 12);
  const summary: SeedSummary = {};
  const insert = async (name: ModelName, docs: Row[]) => {
    if (docs.length) await model(name).insertMany(docs, { ordered: true });
    summary[name] = docs.length;
  };

  const orgs: Row[] = fixture.organizations;
  const branches: Row[] = fixture.branches;
  const branchesOf = (orgKey: string) => branches.filter((b) => b.organizationId === orgKey);

  /* ------------------------------------------------------------- users */
  const users: Row[] = [];
  const userByKey = new Map<string, Row>();
  const addUser = (key: string, u: Row) => {
    const doc = { _id: oid(key), passwordHash, emailVerifiedAt: date('2026-01-01'), ...u };
    users.push(doc);
    userByKey.set(key, doc);
  };
  for (const u of fixture.platformUsers as Row[]) {
    addUser(u.id, {
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      lastActiveAt: date(u.lastActiveAt),
      createdAt: date(u.joinedAt),
      phone: '+1 303 555 01' + String(users.length).padStart(2, '0'),
      // Adults, so the rental age check passes for demo customers.
      dateOfBirth: new Date('1988-04-12T00:00:00Z'),
    });
  }
  // Owners for the organizations the fixture has no user for.
  for (const o of orgs) {
    if (!(fixture.platformUsers as Row[]).some((u) => u.organizationId === o.id && u.role === 'business_owner')) {
      addUser(`owner_${o.id}`, { name: o.ownerName, email: o.email, role: 'business_owner', status: 'active', createdAt: date(o.joinedAt) });
    }
  }
  const jordan = userByKey.get('u_cust')!;
  Object.assign(jordan, {
    licence: { number: 'CO-M-4471920', state: 'CO', expiresAt: new Date('2029-04-12T00:00:00Z'), verifiedAt: date('2026-11-28'), verifiedBy: oid('u_staff') },
    company: { name: 'Park Field Services LLC', taxId: '84-1234567', billingAddress: { line1: '410 Market St', city: 'Denver', state: 'CO', postalCode: '80202', country: 'US' } },
    defaultAddress: { line1: '1221 Pearl St', city: 'Boulder', state: 'CO', postalCode: '80302', country: 'US' },
  });
  await insert('User', users);

  /* -------------------------------------------------- organizations */
  const ownerKey = (orgKey: string) =>
    (fixture.platformUsers as Row[]).find((u) => u.organizationId === orgKey && u.role === 'business_owner')?.id ?? `owner_${orgKey}`;
  await insert(
    'Organization',
    orgs.map((o) => ({
      _id: oid(o.id),
      name: o.name,
      slug: o.slug,
      status: o.status,
      ownerId: oid(ownerKey(o.id)),
      email: o.email,
      planCode: o.plan,
      commissionBps: Math.round(o.commissionRate * 10_000),
      stripeConnectStatus: 'not_started', // real status comes from Stripe Connect onboarding
      approvedAt: o.status === 'approved' ? date(o.joinedAt) : null,
      statusReason: o.status === 'suspended' ? 'Insurance certificate expired' : null,
      createdAt: date(o.joinedAt),
    })),
  );
  await insert(
    'Branch',
    branches.map((b) => ({
      _id: oid(b.id),
      organizationId: oid(b.organizationId),
      name: b.name,
      slug: b.slug,
      city: b.city,
      state: b.state,
      region: b.region,
      address: b.address,
      phone: b.phone,
      hours: b.hours,
      blurb: b.blurb,
      media: b.media,
    })),
  );

  const staffBranches: Record<string, string[]> = { u_staff: ['br_den'], u_mech: ['br_den'] };
  const memberships: Row[] = [];
  for (const o of orgs) memberships.push({ organizationId: oid(o.id), userId: oid(ownerKey(o.id)), role: 'owner', branchIds: [] });
  for (const u of fixture.platformUsers as Row[]) {
    if (u.role !== 'staff' && u.role !== 'mechanic') continue;
    const assigned = staffBranches[u.id] ?? [branchesOf(u.organizationId)[0]?.id].filter(Boolean);
    memberships.push({
      organizationId: oid(u.organizationId),
      userId: oid(u.id),
      role: u.role,
      branchIds: assigned.map(oid),
      status: u.status === 'invited' ? 'invited' : 'active',
      hourlyRateCents: u.role === 'mechanic' ? 12_000 : null,
    });
  }
  await insert('Membership', memberships);

  /* -------------------------------------------------------- catalog */
  const makes: Row[] = fixture.makes;
  const makeSlugByName = new Map(makes.map((m) => [m.name, m.slug]));
  await insert(
    'Make',
    makes.map((m) => ({ _id: oid(`make_${m.slug}`), name: m.name, slug: m.slug })),
  );

  const detailed = new Map<string, Row>((fixture.motorcycles as Row[]).map((m) => [`${m.make}|${m.model}|${m.year}`, m]));
  const vehicleModels: Row[] = [];
  for (const mk of makes) {
    for (const md of mk.models as Row[]) {
      for (const year of md.years as number[]) {
        const d = detailed.get(`${mk.name}|${md.name}|${year}`);
        vehicleModels.push({
          _id: d ? oid(d.id) : new Types.ObjectId(),
          makeId: oid(`make_${mk.slug}`),
          make: mk.name,
          makeSlug: mk.slug,
          model: md.name,
          year,
          slug: d?.slug ?? slugify(`${mk.name}-${md.name}-${year}`),
          category: d?.category ?? categoryFor(md.name),
          tagline: d?.tagline ?? '',
          description: d?.description ?? '',
          highlights: d?.highlights ?? [],
          specs: d?.specs,
          color: d?.color ?? '',
          media: d?.media ?? null,
        });
      }
    }
  }
  // Detailed models whose year isn't in the make's year list still need a document.
  for (const d of fixture.motorcycles as Row[]) {
    if (!vehicleModels.some((v) => v.slug === d.slug)) {
      const mkSlug = makeSlugByName.get(d.make) ?? slugify(d.make);
      vehicleModels.push({
        _id: oid(d.id),
        makeId: oid(`make_${mkSlug}`),
        make: d.make,
        makeSlug: mkSlug,
        model: d.model,
        year: d.year,
        slug: d.slug,
        category: d.category,
        tagline: d.tagline,
        description: d.description,
        highlights: d.highlights,
        specs: d.specs,
        color: d.color,
        media: d.media,
      });
    }
  }
  await insert('VehicleModel', vehicleModels);
  await insert(
    'Category',
    (fixture.categories as Row[]).map((c, i) => ({ _id: oid(c.id), name: c.name, slug: c.slug, group: c.group, icon: c.icon, sort: i })),
  );
  await insert(
    'Brand',
    (fixture.brands as Row[]).map((b) => ({ _id: oid(b.id), name: b.name, slug: b.slug, tagline: b.tagline })),
  );
  const branchOrg = new Map(branches.map((b) => [b.id, b.organizationId]));
  await insert(
    'Experience',
    (fixture.experiences as Row[]).map((e) => ({
      _id: oid(e.id),
      organizationId: oid(branchOrg.get(e.startBranchId)!),
      startBranchId: oid(e.startBranchId),
      name: e.name,
      slug: e.slug,
      region: e.region,
      days: e.days,
      distanceMi: e.distanceMi,
      difficulty: e.difficulty,
      priceFrom: cents(e.priceFrom),
      summary: e.summary,
      highlights: e.highlights,
      media: e.media,
    })),
  );

  /* ------------------------------------------------- rentals & fleet */
  await insert(
    'RentalRate',
    (fixture.rentalOffers as Row[]).map((r) => ({
      _id: oid(r.id),
      organizationId: oid(branchOrg.get(r.branchId)!),
      branchId: oid(r.branchId),
      modelId: oid(r.modelId),
      dailyRate: cents(r.dailyRate),
      weeklyRate: cents(r.weeklyRate),
      deposit: cents(r.deposit),
      mileageLimitPerDay: r.mileageLimitPerDay,
      overagePerMile: cents(r.overagePerMile),
      minAge: r.minAge,
    })),
  );
  const operatingOrgs = orgs.filter((o) => branchesOf(o.id).length > 0);
  const extras: Row[] = [];
  for (const o of operatingOrgs) {
    for (const ins of fixture.insuranceOptions as Row[]) {
      extras.push({
        organizationId: oid(o.id),
        kind: 'insurance',
        code: ins.tier,
        tier: ins.tier,
        name: ins.name,
        pricePerDay: cents(ins.pricePerDay),
        deductible: cents(ins.deductible),
        coverage: ins.coverage,
      });
    }
    for (const a of fixture.rentalAddOns as Row[]) {
      extras.push({ organizationId: oid(o.id), kind: 'addon', code: a.id.replace(/^ao_/, ''), name: a.name, description: a.description, pricePerDay: cents(a.pricePerDay) });
    }
  }
  await insert('RentalExtra', extras);

  const vin = (n: number, tail: string) => `1CH${String(n).padStart(8, '0')}${tail}`.slice(0, 17).toUpperCase().padEnd(17, '0');
  const rentedUnits = new Set((fixture.bookings as Row[]).filter((b) => b.status === 'checked_out').map((b) => b.unitId));
  const units: Row[] = (fixture.inventoryUnits as Row[]).map((u, i) => ({
    _id: oid(u.id),
    organizationId: oid(u.organizationId),
    branchId: oid(u.branchId),
    modelId: oid(u.modelId),
    vin: vin(i + 1, u.vinLast6),
    plate: u.plate,
    purpose: u.purpose,
    condition: u.condition,
    // Rented/reserved only when a booking says so; keep the fixture's maintenance units.
    status: rentedUnits.has(u.id) ? 'rented' : u.status === 'maintenance' ? 'maintenance' : 'available',
    mileage: u.mileage,
    nextServiceAtMi: u.nextServiceAtMi,
    color: u.color,
  }));
  // Sale listings each need their own unit.
  const listings: Row[] = [];
  (fixture.saleListings as Row[]).forEach((l, i) => {
    const unitKey = `unit_${l.id}`;
    units.push({
      _id: oid(unitKey),
      organizationId: oid(l.organizationId),
      branchId: oid(l.branchId),
      modelId: oid(l.modelId),
      vin: vin(900 + i, l.vinLast6),
      purpose: 'sale',
      condition: l.condition,
      status: l.status === 'sold' ? 'sold' : l.status === 'reserved' ? 'reserved' : 'for_sale',
      mileage: l.mileage,
      color: l.color,
    });
    listings.push({
      _id: oid(l.id),
      organizationId: oid(l.organizationId),
      branchId: oid(l.branchId),
      unitId: oid(unitKey),
      modelId: oid(l.modelId),
      slug: l.slug,
      condition: l.condition,
      price: cents(l.price),
      msrp: l.msrp ? cents(l.msrp) : null,
      mileage: l.mileage,
      color: l.color,
      vinLast6: l.vinLast6,
      status: l.status,
      features: l.features,
      media: l.media,
      listedAt: date(l.listedAt),
    });
  });
  await insert('InventoryUnit', units);
  await insert('Listing', listings);

  const addOnPrice = new Map((fixture.rentalAddOns as Row[]).map((a) => [a.id, a]));
  const bookings: Row[] = [];
  const locks: Row[] = [];
  for (const b of fixture.bookings as Row[]) {
    const start = date(b.start);
    const end = date(b.end);
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000));
    const bookingId = oid(b.id);
    const status = b.status === 'returned' ? 'completed' : b.status;
    bookings.push({
      _id: bookingId,
      reference: b.reference,
      organizationId: oid(b.organizationId),
      branchId: oid(b.branchId),
      customerId: oid(b.customerId),
      modelId: oid(b.modelId),
      unitId: oid(b.unitId),
      rateId: oid(`ro_${b.modelId}_${b.branchId}`),
      start,
      end,
      status,
      insurance: b.insurance,
      addOns: (b.addOnIds as string[]).map((a) => ({ code: a.replace(/^ao_/, ''), name: addOnPrice.get(a)?.name, pricePerDay: cents(addOnPrice.get(a)?.pricePerDay ?? 0) })),
      pricing: { days, total: cents(b.total), mileageLimit: 250 * days, overagePerMile: 35 },
      deposit: cents(b.deposit),
      depositStatus: b.depositStatus,
      // A held or captured deposit needs an intent id; simulated ids settle without Stripe.
      depositPaymentIntentId: ['held', 'captured'].includes(b.depositStatus) ? `sim_pi_deposit_${String(bookingId)}` : null,
      licenseVerified: b.licenseVerified,
      agreement: { version: '2026-11', acceptedAt: date(b.start) },
    });
    if (['confirmed', 'checked_out', 'pending_payment'].includes(status)) {
      for (let t = start.getTime(); t < end.getTime(); t += 86_400_000) {
        locks.push({ unitId: oid(b.unitId), day: new Date(t).toISOString().slice(0, 10), bookingId, organizationId: oid(b.organizationId), expiresAt: null });
      }
    }
  }
  await insert('Booking', bookings);
  await insert('UnitDayLock', locks);

  /* ------------------------------------------------- parts & stock */
  // All demo parts are sold by Iron Horizon (the stock fixture covers its three branches).
  const seller = 'org_iron';
  const products: Row[] = fixture.products;
  await insert(
    'Product',
    products.map((p) => ({
      _id: oid(p.id),
      organizationId: oid(seller),
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      brandId: oid(p.brandId),
      categoryId: oid(p.categoryId),
      origin: p.origin,
      price: cents(p.price),
      compareAtPrice: p.compareAtPrice ? cents(p.compareAtPrice) : null,
      cost: Math.round(cents(p.price) * 0.6),
      description: p.description,
      specs: p.specs,
      badges: p.badges,
      universal: p.fitment === 'universal',
      fitment:
        p.fitment === 'universal'
          ? []
          : (p.fitment as Row[]).map((f) => ({ makeSlug: makeSlugByName.get(f.make) ?? slugify(f.make), model: f.model, yearFrom: f.yearFrom, yearTo: f.yearTo })),
      media: p.media,
      ratingAvg: p.rating,
      ratingCount: p.reviewCount,
    })),
  );
  await insert(
    'StockLevel',
    (fixture.stockLevels as Row[]).map((s) => ({
      organizationId: oid(seller),
      branchId: oid(s.branchId),
      productId: oid(s.productId),
      onHand: s.onHand,
      reserved: 0, // reservations only exist for real pending checkouts
      reorderPoint: s.reorderPoint,
    })),
  );
  await insert(
    'Supplier',
    (fixture.suppliers as Row[]).map((s) => ({
      _id: oid(s.id),
      organizationId: oid(s.organizationId),
      name: s.name,
      contact: s.contact,
      email: s.email,
      leadTimeDays: s.leadTimeDays,
    })),
  );

  /* ---------------------------------------------------- maintenance */
  const services: Row[] = [];
  for (const o of operatingOrgs) {
    for (const s of fixture.serviceOfferings as Row[]) {
      services.push({
        _id: oid(`${s.id}_${o.id}`),
        organizationId: oid(o.id),
        name: s.name,
        description: s.description,
        durationHours: s.durationHours,
        priceFrom: cents(s.priceFrom),
        interval: s.interval ?? null,
      });
    }
  }
  await insert('ServiceOffering', services);

  const garage: Row[] = (fixture.garage as Row[]).map((g, i) => ({
    _id: oid(g.id),
    customerId: oid(g.customerId),
    nickname: g.nickname,
    makeSlug: makeSlugByName.get(g.make) ?? slugify(g.make),
    make: g.make,
    model: g.model,
    year: g.year,
    mileage: g.mileage,
    lastServiceAt: date(g.lastServiceAt),
    nextServiceDueMi: g.nextServiceDueMi,
    isPrimary: i === 0,
  }));
  await insert('GarageVehicle', garage);

  const productPrice = new Map(products.map((p) => [p.id, cents(p.price)]));
  let lastWorkOrder = 1000;
  await insert(
    'WorkOrder',
    (fixture.workOrders as Row[]).map((w) => {
      const number = Number(String(w.number).replace(/\D/g, '')) || ++lastWorkOrder;
      lastWorkOrder = Math.max(lastWorkOrder, number);
      return {
        _id: oid(w.id),
        number: `CH-W-${number}`,
        organizationId: oid(w.organizationId),
        branchId: oid(w.branchId),
        customerId: w.customerId ? oid(w.customerId) : null,
        garageVehicleId: w.customerId === 'u_cust' && /R 1250 GS/.test(w.vehicle) ? oid('gv_1') : null,
        vehicle: w.vehicle,
        mileage: w.mileage,
        serviceIds: (w.serviceIds as string[]).map((s) => oid(`${s}_${w.organizationId}`)),
        complaint: w.complaint,
        status: w.status,
        priority: w.priority,
        mechanicId: w.mechanicId ? oid(w.mechanicId) : null,
        scheduledFor: w.scheduledFor ? date(w.scheduledFor) : null,
        partsUsed: (w.partsUsed as Row[]).map((p) => ({
          productId: oid(p.productId),
          name: p.name,
          quantity: p.quantity,
          unitCost: cents(p.unitCost),
          unitPrice: productPrice.get(p.productId) ?? cents(p.unitCost),
        })),
        laborHours: w.laborHours,
        laborRate: cents(w.laborRate),
        notes: (w.notes as Row[]).map((n) => ({ authorId: w.mechanicId ? oid(w.mechanicId) : undefined, author: n.author, at: date(n.at), text: n.text })),
        checklist: w.checklist,
        paymentStatus: w.status === 'completed' ? 'paid' : 'unpaid',
        completedAt: w.status === 'completed' ? date(w.scheduledFor) : null,
      };
    }),
  );

  /* ------------------------------------------------ billing & reviews */
  await insert(
    'Plan',
    (fixture.plans as Row[]).map((p) => ({
      code: PLAN_CODES[p.id]?.code ?? slugify(p.name),
      audience: p.audience,
      name: p.name,
      tagline: p.tagline,
      priceMonthly: cents(p.priceMonthly),
      priceYearly: cents(p.priceYearly),
      features: p.features,
      highlighted: !!p.highlighted,
      commissionBps: PLAN_CODES[p.id]?.commissionBps ?? null,
      rentalDiscountBps: PLAN_CODES[p.id]?.rentalDiscountBps ?? 0,
    })),
  );

  const customers = (fixture.platformUsers as Row[]).filter((u) => u.role === 'customer' && u.status === 'active').map((u) => u.id);
  const reviews: Row[] = [];
  const seen = new Set<string>();
  (fixture.reviews as Row[]).forEach((r, i) => {
    const targetType = r.targetId.startsWith('m_') ? 'model' : r.targetId.startsWith('p_') ? 'product' : r.targetId.startsWith('br_') ? 'branch' : 'experience';
    const userKey = customers[i % customers.length]!;
    const dedupe = `${userKey}|${r.targetId}`;
    if (seen.has(dedupe)) return;
    seen.add(dedupe);
    reviews.push({
      targetType,
      targetId: String(oid(r.targetId)),
      organizationId: targetType === 'product' ? oid(seller) : undefined,
      userId: oid(userKey),
      author: r.author,
      rating: r.rating,
      title: r.title,
      body: r.body,
      ride: r.ride ?? null,
      verified: r.verified,
      createdAt: date(r.date),
    });
  });
  await insert('Review', reviews);

  /* ----------------------------------------------------- coupons */
  await insert('Coupon', [
    { code: 'WELCOME10', organizationId: null, kind: 'percent', value: 10, appliesTo: 'all' },
    { code: 'RIDE25', organizationId: oid('org_iron'), kind: 'amount', value: cents(25), appliesTo: 'products', minSubtotal: cents(100) },
  ]);

  /* ---------------------------------------------------- counters */
  const lastBooking = Math.max(1000, ...(fixture.bookings as Row[]).map((b) => Number(String(b.reference).replace(/\D/g, '')) || 0));
  await model('Counter').bulkWrite([
    { updateOne: { filter: { _id: 'booking' }, update: { $set: { seq: lastBooking } }, upsert: true } },
    { updateOne: { filter: { _id: 'workOrder' }, update: { $set: { seq: lastWorkOrder } }, upsert: true } },
  ]);

  return summary;
}
