import "server-only";
import type {
  Booking,
  Branch,
  Category,
  Brand,
  Experience,
  GarageVehicle,
  InventoryUnit,
  MotorcycleModel,
  NotificationItem,
  Order,
  Plan,
  Product,
  RentalOffer,
  Review,
  SaleListing,
  ServiceOffering,
  WorkOrder,
} from "@/types";

/**
 * API → UI view models. The API speaks integer cents, ObjectIds and populated references;
 * the UI types (src/types) were designed in Phase 1 with dollars and flat ids. Every page
 * goes through these so the conversion lives in one place.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

/** Cents → dollars (UI formats with formatPrice). */
export const dollars = (cents: number | null | undefined) => (typeof cents === "number" ? cents / 100 : 0);
/** Dollars → cents for request bodies. */
export const cents = (amount: number) => Math.round(amount * 100);

/** Id of a populated reference or a plain id. */
export const refId = (v: unknown): string => (v && typeof v === "object" ? String((v as Raw).id ?? (v as Raw)._id ?? "") : v ? String(v) : "");
/** A populated reference object, or null when only the id came back. */
export const refObj = <T = Raw>(v: unknown): T | null => (v && typeof v === "object" ? (v as T) : null);
/** ISO timestamp → calendar day `YYYY-MM-DD`. */
export const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");

const EMPTY_SPECS: MotorcycleModel["specs"] = {
  engine: "",
  displacementCc: 0,
  powerHp: 0,
  torqueNm: 0,
  wetWeightKg: 0,
  seatHeightMm: 0,
  fuelCapacityL: 0,
  transmission: "",
  abs: false,
  cruiseControl: false,
  riderModes: 0,
};

export function toModel(m: Raw): MotorcycleModel {
  return {
    id: refId(m),
    slug: m.slug ?? "",
    make: m.make ?? "",
    model: m.model ?? "",
    year: m.year ?? 0,
    category: m.category ?? "naked",
    tagline: m.tagline ?? "",
    description: m.description ?? "",
    highlights: m.highlights ?? [],
    specs: { ...EMPTY_SPECS, ...(m.specs ?? {}) },
    color: m.color ?? "",
    media: m.media ?? `bike-${m.category ?? "naked"}`,
  };
}

export function toBranch(b: Raw): Branch {
  return {
    id: refId(b),
    organizationId: refId(b.organizationId),
    slug: b.slug ?? "",
    name: b.name ?? "",
    city: b.city ?? "",
    state: b.state ?? "",
    address: b.address ?? "",
    phone: b.phone ?? "",
    hours: b.hours ?? "",
    region: b.region ?? "",
    blurb: b.blurb ?? "",
    media: b.media ?? "scene-mountains",
  };
}

export function toOffer(o: Raw): RentalOffer {
  return {
    id: refId(o),
    modelId: refId(o.modelId),
    branchId: refId(o.branchId),
    dailyRate: dollars(o.dailyRate),
    weeklyRate: dollars(o.weeklyRate),
    deposit: dollars(o.deposit),
    mileageLimitPerDay: o.mileageLimitPerDay ?? 250,
    overagePerMile: dollars(o.overagePerMile),
    unitsAvailable: o.unitsAvailable ?? 0,
    rating: o.rating ?? 0,
    reviewCount: o.reviewCount ?? 0,
    minAge: o.minAge ?? 21,
  };
}

export function toExperience(e: Raw): Experience {
  return {
    id: refId(e),
    slug: e.slug,
    name: e.name,
    region: e.region ?? "",
    startBranchId: refId(e.startBranchId),
    days: e.days,
    distanceMi: e.distanceMi ?? 0,
    difficulty: e.difficulty ?? "moderate",
    priceFrom: dollars(e.priceFrom),
    summary: e.summary ?? "",
    highlights: e.highlights ?? [],
    media: e.media ?? "scene-mountains",
  };
}

export function toListing(l: Raw): SaleListing {
  return {
    id: refId(l),
    slug: l.slug,
    modelId: refId(l.modelId ?? l.model),
    organizationId: refId(l.organizationId),
    branchId: refId(l.branchId ?? l.branch),
    condition: l.condition,
    price: dollars(l.price),
    msrp: l.msrp ? dollars(l.msrp) : undefined,
    mileage: l.mileage ?? 0,
    color: l.color ?? "",
    vinLast6: l.vinLast6 ?? "",
    status: l.status,
    listedAt: day(l.listedAt ?? l.createdAt),
    features: l.features ?? [],
    media: l.media ?? "bike-adventure-blue",
  };
}

export const toCategory = (c: Raw): Category => ({ id: refId(c), slug: c.slug, name: c.name, group: c.group, icon: c.icon ?? "wrench" });
export const toBrand = (b: Raw): Brand => ({ id: refId(b), slug: b.slug, name: b.name, tagline: b.tagline ?? "" });

export function toProduct(p: Raw): Product {
  const make = (slug: string) => slug.replace(/-/g, " ").replace(/\b\w/g, (s) => s.toUpperCase());
  return {
    id: refId(p),
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    brandId: refId(p.brandId),
    categoryId: refId(p.categoryId),
    origin: p.origin ?? "aftermarket",
    price: dollars(p.price),
    compareAtPrice: p.compareAtPrice ? dollars(p.compareAtPrice) : undefined,
    rating: p.ratingAvg ?? 0,
    reviewCount: p.ratingCount ?? 0,
    stock: p.stock ?? "in_stock",
    fitment: p.universal
      ? "universal"
      : (p.fitment ?? []).map((f: Raw) => ({ make: f.make ?? make(f.makeSlug), model: f.model, yearFrom: f.yearFrom, yearTo: f.yearTo })),
    description: p.description ?? "",
    specs: p.specs ?? {},
    badges: p.badges ?? [],
    media: p.media ?? "part-brake",
  };
}

export function toReview(r: Raw): Review {
  return {
    id: refId(r),
    targetId: r.targetId,
    author: r.author,
    rating: r.rating,
    title: r.title ?? "",
    body: r.body ?? "",
    date: day(r.createdAt),
    ride: r.ride ?? undefined,
    verified: !!r.verified,
  };
}

export function toPlan(p: Raw): Plan {
  return {
    id: p.code ?? refId(p),
    audience: p.audience,
    name: p.name,
    priceMonthly: dollars(p.priceMonthly),
    priceYearly: dollars(p.priceYearly),
    tagline: p.tagline ?? "",
    features: p.features ?? [],
    highlighted: !!p.highlighted,
  };
}

export const toServiceOffering = (s: Raw): ServiceOffering => ({
  id: refId(s),
  name: s.name,
  description: s.description ?? "",
  durationHours: s.durationHours ?? 1,
  priceFrom: dollars(s.priceFrom),
  interval: s.interval ?? undefined,
});

export function toBooking(b: Raw): Booking {
  const customer = refObj<Raw>(b.customerId);
  return {
    id: refId(b),
    reference: b.reference,
    organizationId: refId(b.organizationId),
    branchId: refId(b.branchId),
    customerId: refId(b.customerId),
    customerName: customer?.name ?? "",
    modelId: refId(b.modelId),
    unitId: refId(b.unitId),
    start: day(b.start),
    end: day(b.end),
    // The UI has no separate "expired" state; an expired hold reads as cancelled.
    status: b.status === "expired" ? "cancelled" : b.status,
    insurance: b.insurance ?? "basic",
    addOnIds: (b.addOns ?? []).map((a: Raw) => a.code),
    total: dollars(b.pricing?.total),
    deposit: dollars(b.deposit),
    depositStatus: b.depositStatus === "failed" ? "none" : (b.depositStatus ?? "none"),
    licenseVerified: !!b.licenseVerified,
  };
}

export function toOrder(o: Raw): Order {
  const customer = refObj<Raw>(o.customerId);
  return {
    id: refId(o),
    number: o.number,
    organizationId: refId(o.organizationId),
    branchId: refId(o.branchId),
    customerId: refId(o.customerId),
    customerName: customer?.name ?? "",
    createdAt: o.createdAt,
    status: o.status === "expired" ? "cancelled" : o.status,
    fulfilment: o.fulfilment ?? "ship",
    items: (o.items ?? []).map((i: Raw) => ({ productId: refId(i.productId), name: i.name, quantity: i.quantity, unitPrice: dollars(i.unitPrice) })),
    subtotal: dollars(o.subtotal),
    tax: dollars(o.tax),
    shipping: dollars(o.shipping),
    total: dollars(o.total),
  };
}

export function toWorkOrder(w: Raw): WorkOrder {
  const customer = refObj<Raw>(w.customerId);
  const mechanic = refObj<Raw>(w.mechanicId);
  return {
    id: refId(w),
    number: w.number,
    organizationId: refId(w.organizationId),
    branchId: refId(w.branchId),
    customerId: refId(w.customerId),
    customerName: customer?.name ?? (w.unitId ? "Fleet unit" : ""),
    vehicle: w.vehicle ?? "",
    mileage: w.mileage ?? 0,
    serviceIds: (w.serviceIds ?? []).map(refId),
    complaint: w.complaint ?? "",
    status: w.status,
    priority: w.priority ?? "normal",
    mechanicId: mechanic ? refId(mechanic) : w.mechanicId ? String(w.mechanicId) : undefined,
    mechanicName: mechanic?.name,
    scheduledFor: day(w.scheduledFor ?? w.createdAt),
    partsUsed: (w.partsUsed ?? []).map((p: Raw) => ({ productId: refId(p.productId), name: p.name, quantity: p.quantity, unitCost: dollars(p.unitPrice ?? p.unitCost) })),
    laborHours: w.laborHours ?? 0,
    laborRate: dollars(w.laborRate),
    notes: (w.notes ?? []).map((n: Raw) => ({ author: n.author ?? "", at: n.at, text: n.text })),
    checklist: w.checklist ?? [],
    photos: (w.photos ?? []).length,
  };
}

export function toInventoryUnit(u: Raw): InventoryUnit {
  return {
    id: refId(u),
    organizationId: refId(u.organizationId),
    branchId: refId(u.branchId),
    modelId: refId(u.modelId),
    vinLast6: u.vinLast6 ?? String(u.vin ?? "").slice(-6),
    plate: u.plate ?? "",
    purpose: u.purpose,
    condition: u.condition,
    status: u.status,
    mileage: u.mileage ?? 0,
    nextServiceAtMi: u.nextServiceAtMi ?? 0,
    color: u.color ?? "",
  };
}

export const toNotification = (n: Raw): NotificationItem => ({
  id: refId(n),
  title: n.title,
  body: n.body ?? "",
  at: n.createdAt,
  read: !!n.readAt,
  kind: n.kind,
});

export function toGarageVehicle(g: Raw): GarageVehicle {
  return {
    id: refId(g),
    customerId: refId(g.customerId),
    nickname: g.nickname ?? "",
    make: g.make,
    model: g.model,
    year: g.year,
    mileage: g.mileage ?? 0,
    lastServiceAt: day(g.lastServiceAt),
    nextServiceDueMi: g.nextServiceDueMi ?? 0,
    // Not stored by the API: derived from distance to the next service.
    healthScore: g.nextServiceDueMi ? Math.max(40, Math.min(100, Math.round(100 - Math.max(0, g.mileage - g.nextServiceDueMi + 1500) / 30))) : 90,
  };
}
