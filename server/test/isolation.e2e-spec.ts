import { API, actAs, bearer, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

/**
 * Tenant isolation across modules (server/README "Tenant isolation"). Another organization's
 * records are a 404; a role without the permission is a 403.
 */
describe('tenant isolation', () => {
  let ctx: TestContext;
  let iron: string;
  let ridge: string;
  let denver: string;
  let lasVegas: string;

  // Seeded records. Ids come from the seed, so they are looked up by org/branch/owner.
  let ironUnit: string;
  let ironBooking: string;
  let lasVegasBooking: string;
  let ironWorkOrderSam: string;
  let ironWorkOrderTheo: string;
  let ironProduct: string;

  let owner: Awaited<ReturnType<typeof actAs>>;
  let ridgeOwner: Awaited<ReturnType<typeof actAs>>;
  let riley: Awaited<ReturnType<typeof actAs>>;
  let sam: Awaited<ReturnType<typeof actAs>>;
  let jordan: Awaited<ReturnType<typeof actAs>>;

  /** Ids in responses are strings, but populated refs come back as objects. */
  const idOf = (v: any): string => (v && typeof v === 'object' ? String(v.id ?? v._id) : String(v));

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    owner = await actAs(ctx, 'owner@ironhorizon.example');
    ridgeOwner = await actAs(ctx, 'hello@blueridgerides.example');
    riley = await actAs(ctx, 'riley@ironhorizon.example');
    sam = await actAs(ctx, 'sam@ironhorizon.example');
    const theo = await actAs(ctx, 'theo@ironhorizon.example');
    jordan = await actAs(ctx, 'jordan@example.com');

    iron = String((await ctx.model('Membership').findOne({ userId: owner.userId, role: 'owner' }).lean())!.organizationId);
    ridge = String((await ctx.model('Membership').findOne({ userId: ridgeOwner.userId, role: 'owner' }).lean())!.organizationId);

    denver = String((await ctx.model('Branch').findOne({ organizationId: iron, slug: 'denver' }).lean())!._id);
    lasVegas = String((await ctx.model('Branch').findOne({ organizationId: iron, slug: 'las-vegas' }).lean())!._id);

    ironUnit = String((await ctx.model('InventoryUnit').findOne({ organizationId: iron, branchId: denver }).lean())!._id);
    ironBooking = String((await ctx.model('Booking').findOne({ organizationId: iron, branchId: denver }).lean())!._id);
    lasVegasBooking = String((await ctx.model('Booking').findOne({ organizationId: iron, branchId: lasVegas }).lean())!._id);
    ironProduct = String((await ctx.model('Product').findOne({ organizationId: iron, sku: 'APX-BP-1301' }).lean())!._id);
    ironWorkOrderSam = String((await ctx.model('WorkOrder').findOne({ organizationId: iron, mechanicId: sam.userId }).lean())!._id);
    ironWorkOrderTheo = String((await ctx.model('WorkOrder').findOne({ organizationId: iron, mechanicId: theo.userId }).lean())!._id);
  });
  afterAll(async () => ctx?.close());

  it('Blue Ridge owner gets 404 (not 403 or 200) for Iron Horizon branch, unit, booking, work order and product', async () => {
    const h = bearer(ridgeOwner.token);
    await ctx.http.patch(`${API}/org/branches/${denver}`).set(h).send({ name: 'Hijacked' }).expect(404);
    await ctx.http.get(`${API}/org/inventory/${ironUnit}`).set(h).expect(404);
    await ctx.http.patch(`${API}/org/inventory/${ironUnit}`).set(h).send({ color: 'Hijacked' }).expect(404);
    await ctx.http.get(`${API}/org/bookings/${ironBooking}`).set(h).expect(404);
    await ctx.http.patch(`${API}/org/bookings/${ironBooking}`).set(h).send({ notes: 'Hijacked' }).expect(404);
    await ctx.http.get(`${API}/org/work-orders/${ironWorkOrderSam}`).set(h).expect(404);
    await ctx.http.get(`${API}/org/products/${ironProduct}`).set(h).expect(404);
    await ctx.http.patch(`${API}/org/products/${ironProduct}`).set(h).send({ name: 'Hijacked' }).expect(404);
  });

  it('Blue Ridge owner list endpoints never contain Iron Horizon ids', async () => {
    const h = bearer(ridgeOwner.token);
    const ironIds = [iron, denver, lasVegas, ironUnit, ironBooking, lasVegasBooking, ironWorkOrderSam, ironProduct];
    for (const path of ['/org/branches', '/org/inventory', '/org/bookings', '/org/work-orders', '/org/products', '/org/stock']) {
      const res = await ctx.http.get(`${API}${path}`).set(h).expect(200);
      const body = JSON.stringify(res.body);
      for (const id of ironIds) expect(body, path).not.toContain(id);
    }
  });

  it('staff sees only Denver: a Las Vegas booking is a 404 and the list is Denver-only', async () => {
    const h = bearer(riley.token);
    await ctx.http.get(`${API}/org/bookings/${lasVegasBooking}`).set(h).expect(404);
    await ctx.http.get(`${API}/org/bookings/${ironBooking}`).set(h).expect(200);

    const list = await ctx.http.get(`${API}/org/bookings`).set(h).expect(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    for (const b of list.body.data) expect(idOf(b.branchId)).toBe(denver);
  });

  it('mechanic sees only work orders assigned to them; owner-only endpoints are 403', async () => {
    const h = bearer(sam.token);
    await ctx.http.get(`${API}/org/work-orders/${ironWorkOrderTheo}`).set(h).expect(404);
    await ctx.http.get(`${API}/org/work-orders/${ironWorkOrderSam}`).set(h).expect(200);

    const list = await ctx.http.get(`${API}/org/work-orders`).set(h).expect(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    for (const wo of list.body.data) expect(idOf(wo.mechanicId)).toBe(sam.userId);

    await ctx.http.post(`${API}/org/branches`).set(h).send({ name: 'Rogue', city: 'Denver', state: 'CO', address: '1 Main St' }).expect(403);
  });

  it('customer A gets 404 for customer B booking and order via /me', async () => {
    const b = await createCustomer(ctx, 'isolation-b@example.com', 'Customer B');
    const orderOfB = await createOrderFor(b.token);
    const a = await createCustomer(ctx, 'isolation-a@example.com', 'Customer A');

    await ctx.http.get(`${API}/me/orders/${orderOfB}`).set(bearer(b.token)).expect(200);
    await ctx.http.get(`${API}/me/orders/${orderOfB}`).set(bearer(a.token)).expect(404);

    // ironBooking belongs to a seeded customer other than A; A must not see it either.
    await ctx.http.get(`${API}/me/bookings/${ironBooking}`).set(bearer(a.token)).expect(404);
  });

  it('customers get 403 on /org/*, non-admins get 403 on /admin/*', async () => {
    await ctx.http.get(`${API}/org/bookings`).set(bearer(jordan.token)).expect(403);
    await ctx.http.get(`${API}/org/products`).set(bearer(jordan.token)).expect(403);
    await ctx.http.get(`${API}/admin/users`).set(bearer(owner.token)).expect(403);
    await ctx.http.get(`${API}/admin/users`).set(bearer(jordan.token)).expect(403);
  });

  it('X-Organization-Id of another organization does not grant access', async () => {
    await ctx.http.get(`${API}/org/bookings`).set({ ...bearer(ridgeOwner.token), 'X-Organization-Id': iron }).expect(403);
    await ctx.http.get(`${API}/org/bookings`).set({ ...bearer(owner.token), 'X-Organization-Id': ridge }).expect(403);
    // Its own organization still works.
    await ctx.http.get(`${API}/org/bookings`).set({ ...bearer(owner.token), 'X-Organization-Id': iron }).expect(200);
  });

  /** Places an order through the real checkout (simulation mode) and returns its id. */
  async function createOrderFor(token: string): Promise<string> {
    const h = bearer(token);
    await ctx.http.put(`${API}/me/cart/items`).set(h).send({ productId: ironProduct, quantity: 1, branchId: denver }).expect(200);
    const res = await ctx.http.post(`${API}/me/checkout`).set(h).send({ fulfilment: 'pickup' }).expect(201);
    return res.body.data.orderIds[0] as string;
  }
});
