import { API, actAs, bearer, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

const GATEWAY_SECRET = 'test-gateway-secret-0123456789';
const WRONG_PASSWORD = 'Wrong-Password-1';
const LOGIN_LIMIT = 10; // STRICT throttle on /auth/login: 10 requests per minute per client

/**
 * Security-sensitive endpoints not covered by isolation.e2e-spec.ts: payment ownership, the
 * super admin commission override (audited), and the gateway client-IP trust rule.
 */
describe('security', () => {
  let ctx: TestContext;
  let iron: string;
  let owner: Awaited<ReturnType<typeof actAs>>;
  let admin: Awaited<ReturnType<typeof actAs>>;
  let jordan: Awaited<ReturnType<typeof actAs>>;

  beforeAll(async () => {
    ctx = await createTestApp({ GATEWAY_SECRET });
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    owner = await actAs(ctx, 'owner@ironhorizon.example');
    admin = await actAs(ctx, 'admin@cyclehub.example');
    jordan = await actAs(ctx, 'jordan@example.com');
    iron = String((await ctx.model('Membership').findOne({ userId: owner.userId, role: 'owner' }).lean())!.organizationId);
  });
  afterAll(async () => ctx?.close());

  /** A customer with one pending rental payment (the booking is unpaid, so the payment is pending). */
  let bookingSeq = 0;
  async function pendingRentalPayment(email: string) {
    const customer = await createCustomer(ctx, email, 'Payment Owner');
    const rate = await ctx.model('RentalRate').findOne({ organizationId: iron, active: true }).lean();
    // Distinct dates per booking so the seeded fleet never runs out.
    bookingSeq += 1;
    const start = new Date(Date.now() + (200 + bookingSeq) * 86_400_000).toISOString().slice(0, 10);
    const end = new Date(Date.parse(`${start}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);
    const res = await ctx.http
      .post(`${API}/me/bookings`)
      .set(bearer(customer.token))
      .send({ rateId: String(rate!._id), start, end, pickupTime: '09:00', insurance: 'basic', acceptAgreement: true });
    if (res.status !== 201) throw new Error(`booking failed: ${res.status} ${JSON.stringify(res.body)}`);
    return { customer, paymentId: res.body.data.paymentId as string };
  }

  describe('payment ownership', () => {
    it('a customer cannot settle another customer payment through simulate (404), and the payment stays pending', async () => {
      const a = await pendingRentalPayment('payer-a@example.com');
      const b = await createCustomer(ctx, 'payer-b@example.com', 'Other Customer');

      await ctx.http.post(`${API}/payments/${a.paymentId}/simulate`).set(bearer(b.token)).send({ outcome: 'succeeded' }).expect(404);

      const payment = await ctx.model('Payment').findById(a.paymentId).lean();
      expect(payment!.status).toBe('pending');

      // The owner can still settle it.
      await ctx.http.post(`${API}/payments/${a.paymentId}/simulate`).set(bearer(a.customer.token)).send({ outcome: 'succeeded' }).expect(200);
    });

    it('GET /me/payments/:id returns your own payment (200), another customer payment is 404, a malformed id is 400', async () => {
      const a = await pendingRentalPayment('reader-a@example.com');
      const b = await createCustomer(ctx, 'reader-b@example.com', 'Snooping Customer');

      const own = await ctx.http.get(`${API}/me/payments/${a.paymentId}`).set(bearer(a.customer.token)).expect(200);
      expect(own.body.data.id).toBe(a.paymentId);
      // Gateway-only fields stay hidden from the customer.
      expect(own.body.data.transfers).toBeUndefined();
      expect(own.body.data.stripeChargeId).toBeUndefined();

      await ctx.http.get(`${API}/me/payments/${a.paymentId}`).set(bearer(b.token)).expect(404);
      await ctx.http.get(`${API}/me/payments/not-an-id`).set(bearer(a.customer.token)).expect(400);
    });

    it('GET /me/payments/:id never lists another customer payment in /me/payments', async () => {
      const a = await pendingRentalPayment('lister-a@example.com');
      const b = await createCustomer(ctx, 'lister-b@example.com', 'Other Lister');
      const list = await ctx.http.get(`${API}/me/payments`).set(bearer(b.token)).expect(200);
      expect(JSON.stringify(list.body)).not.toContain(a.paymentId);
    });
  });

  describe('admin commission override', () => {
    const path = () => `${API}/admin/organizations/${iron}`;
    const commissionAudits = () => ctx.model('AuditLog').find({ action: 'organization.commission', entityId: iron }).sort({ createdAt: 1 }).lean();

    it('a super admin sets the commission (200) and an audit entry records from and to', async () => {
      const before = (await commissionAudits()).length;
      const res = await ctx.http.patch(path()).set(bearer(admin.token)).send({ commissionBps: 750 }).expect(200);
      expect(res.body.data.commissionBps).toBe(750);

      const audits = await commissionAudits();
      expect(audits).toHaveLength(before + 1);
      const last = audits.at(-1)!;
      expect({ actorId: String(last.actorId), actorRole: last.actorRole, organizationId: String(last.organizationId), to: last.data?.to }).toEqual({
        actorId: admin.userId,
        actorRole: 'super_admin',
        organizationId: iron,
        to: 750,
      });
    });

    it('null clears the override back to the plan rate and is audited', async () => {
      const before = (await commissionAudits()).length;
      const res = await ctx.http.patch(path()).set(bearer(admin.token)).send({ commissionBps: null }).expect(200);
      expect(res.body.data.commissionBps ?? null).toBeNull();
      const audits = await commissionAudits();
      expect(audits).toHaveLength(before + 1);
      expect(audits.at(-1)!.data).toMatchObject({ to: null });
    });

    it('business owner and customer get 403', async () => {
      await ctx.http.patch(path()).set(bearer(owner.token)).send({ commissionBps: 1 }).expect(403);
      await ctx.http.patch(path()).set(bearer(jordan.token)).send({ commissionBps: 1 }).expect(403);
      expect((await ctx.model('Organization').findById(iron).lean())!.commissionBps ?? null).toBeNull();
    });

    it('a value above 5000 bps (50%) is rejected with 400 and nothing changes', async () => {
      await ctx.http.patch(path()).set(bearer(admin.token)).send({ commissionBps: 6000 }).expect(400);
      expect((await ctx.model('Organization').findById(iron).lean())!.commissionBps ?? null).toBeNull();
    });
  });

  describe('gateway client IP (X-Client-IP trusted only with X-Gateway-Secret)', () => {
    const login = (clientIp?: string, secret?: string) => {
      const req = ctx.http.post(`${API}/auth/login`);
      if (clientIp) req.set('X-Client-IP', clientIp);
      if (secret !== undefined) req.set('X-Gateway-Secret', secret);
      return req.send({ email: 'owner@ironhorizon.example', password: WRONG_PASSWORD });
    };

    it('without the secret, rotating X-Client-IP does not give a fresh login bucket (11th attempt is 429)', async () => {
      for (let i = 0; i < LOGIN_LIMIT; i++) {
        await login(`192.0.2.${i + 1}`).expect(401);
      }
      await login('192.0.2.200').expect(429);
      // A wrong secret is no better than none.
      await login('192.0.2.201', 'not-the-secret').expect(429);
    });

    it('with the secret, each X-Client-IP has its own bucket', async () => {
      for (let i = 0; i < LOGIN_LIMIT; i++) {
        await login('198.51.100.1', GATEWAY_SECRET).expect(401);
      }
      await login('198.51.100.1', GATEWAY_SECRET).expect(429);
      // Another browser behind the same gateway is not throttled by the first one.
      await login('198.51.100.2', GATEWAY_SECRET).expect(401);
    });

    it('an audited admin action stores the forwarded IP only when the secret is valid', async () => {
      const path = `${API}/admin/organizations/${iron}`;
      const commission = (bps: number) => ({ commissionBps: bps });

      await ctx.http
        .patch(path)
        .set(bearer(admin.token))
        .set('X-Client-IP', '203.0.113.50')
        .set('X-Gateway-Secret', GATEWAY_SECRET)
        .send(commission(100))
        .expect(200);
      const trusted = await ctx.model('AuditLog').findOne({ action: 'organization.commission', entityId: iron, 'data.to': 100 }).lean();
      expect(trusted!.ip).toBe('203.0.113.50');

      await ctx.http.patch(path).set(bearer(admin.token)).set('X-Client-IP', '203.0.113.51').send(commission(200)).expect(200);
      const spoofed = await ctx.model('AuditLog').findOne({ action: 'organization.commission', entityId: iron, 'data.to': 200 }).lean();
      expect(spoofed!.ip).not.toBe('203.0.113.51');
    });
  });
});
