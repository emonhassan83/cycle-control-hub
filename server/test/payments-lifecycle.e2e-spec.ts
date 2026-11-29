import { API, actAs, bearer, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

/**
 * Money paths in simulation mode (server/README "Payments"): rental cancellation refunds, deposit
 * settlement at return, order refunds and subscription checkout. Stripe is never called: the
 * no-key boot runs checkouts and settlements through the same code paths as the webhooks.
 */
describe('payments lifecycle (simulation mode)', () => {
  const UNITS = 6;
  const DEPOSIT = 50_000;
  const START_ODOMETER = 1000;

  let ctx: TestContext;
  let iron: string;
  let denver: string;
  let rateId: string;
  let productId: string;
  let owner: Awaited<ReturnType<typeof actAs>>;
  let riley: Awaited<ReturnType<typeof actAs>>;
  let ridgeOwner: Awaited<ReturnType<typeof actAs>>;
  let seq = 0;

  const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const today = () => new Date().toISOString().slice(0, 10);
  const bookingOf = (id: string) => ctx.model('Booking').findById(id).lean() as Promise<any>;
  const paymentOf = (id: string) => ctx.model('Payment').findById(id).lean() as Promise<any>;
  const refundsOf = (paymentId: string) => ctx.model('Refund').find({ paymentId }).lean() as Promise<any[]>;
  const newCustomer = () => {
    seq += 1;
    return createCustomer(ctx, `lifecycle-${seq}@example.com`, `Lifecycle Rider ${seq}`);
  };

  /** Books the test rate for [start, end) and settles the payment as a successful Stripe charge. */
  async function bookPaid(start: string, end: string) {
    const customer = await newCustomer();
    const res = await ctx.http
      .post(`${API}/me/bookings`)
      .set(bearer(customer.token))
      .send({ rateId, start, end, pickupTime: '09:00', insurance: 'basic', acceptAgreement: true })
      .expect(201);
    const bookingId = res.body.data.booking.id as string;
    const paymentId = res.body.data.paymentId as string;
    await ctx.http.post(`${API}/payments/${paymentId}/simulate`).set(bearer(customer.token)).send({ outcome: 'succeeded' }).expect(200);
    return { customer, bookingId, paymentId };
  }

  /** Handover by the Denver clerk (riley, staff at Denver): licence checked, odometer recorded. */
  async function handOver(bookingId: string) {
    await ctx.http
      .post(`${API}/org/bookings/${bookingId}/checkout`)
      .set(bearer(riley.token))
      .send({ odometer: START_ODOMETER, fuelPercent: 100, licenseVerified: true })
      .expect(200);
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    owner = await actAs(ctx, 'owner@ironhorizon.example');
    riley = await actAs(ctx, 'riley@ironhorizon.example');
    ridgeOwner = await actAs(ctx, 'hello@blueridgerides.example');
    iron = String((await ctx.model('Membership').findOne({ userId: owner.userId, role: 'owner' }).lean())!.organizationId);
    denver = String((await ctx.model('Branch').findOne({ organizationId: iron, slug: 'denver' }).lean())!._id);
    productId = String((await ctx.model('Product').findOne({ organizationId: iron, sku: 'APX-BP-1301' }).lean())!._id);

    // A fresh model, rate and fleet so the expected prices, mileage and availability are known.
    const sample = (await ctx.model('VehicleModel').findOne({}).lean()) as Record<string, unknown>;
    const { _id: _ignored, __v: _version, ...fields } = sample;
    const model = await ctx.model('VehicleModel').create({ ...fields, model: 'Lifecycle Test', slug: 'lifecycle-test-model', year: 2099 });
    const rate = await ctx.model('RentalRate').create({
      organizationId: iron,
      branchId: denver,
      modelId: model._id,
      dailyRate: 10_000,
      weeklyRate: 60_000,
      deposit: DEPOSIT,
      mileageLimitPerDay: 100,
      overagePerMile: 50,
      minAge: 21,
      active: true,
    });
    rateId = String(rate._id);
    await ctx.model('InventoryUnit').insertMany(
      Array.from({ length: UNITS }, (_, i) => ({
        organizationId: iron,
        branchId: denver,
        modelId: model._id,
        vin: `LIFECYC${String(i + 1).padStart(10, '0')}`,
        purpose: 'rental',
        condition: 'used',
        status: 'available',
        mileage: START_ODOMETER,
      })),
    );
  });
  afterAll(async () => ctx?.close());

  describe('rental cancellation by the customer', () => {
    it('cancelling 48 h or more before pickup refunds the full booking total once', async () => {
      const start = addDays(today(), 60);
      const { customer, bookingId, paymentId } = await bookPaid(start, addDays(start, 2));
      const booking = await bookingOf(bookingId);
      const payment = await paymentOf(paymentId);
      expect(payment.status).toBe('succeeded');
      expect(payment.amount).toBe(booking.pricing.total);

      await ctx.http.post(`${API}/me/bookings/${bookingId}/cancel`).set(bearer(customer.token)).expect(200);

      expect((await bookingOf(bookingId)).status).toBe('cancelled');
      const refunded = await paymentOf(paymentId);
      expect(refunded.status).toBe('refunded');
      expect(refunded.refundedAmount).toBe(booking.pricing.total);
      const refunds = await refundsOf(paymentId);
      expect(refunds).toHaveLength(1);
      expect(refunds[0].amount).toBe(booking.pricing.total);
      expect(refunds[0].status).toBe('succeeded');
    });

    it('a second cancel is rejected with 409 and does not refund again', async () => {
      const start = addDays(today(), 70);
      const { customer, bookingId, paymentId } = await bookPaid(start, addDays(start, 2));
      await ctx.http.post(`${API}/me/bookings/${bookingId}/cancel`).set(bearer(customer.token)).expect(200);
      const before = await paymentOf(paymentId);

      await ctx.http.post(`${API}/me/bookings/${bookingId}/cancel`).set(bearer(customer.token)).expect(409);

      const after = await paymentOf(paymentId);
      expect(after.refundedAmount).toBe(before.refundedAmount);
      expect(await refundsOf(paymentId)).toHaveLength(1);
    });

    it('cancelling inside the 48 h window (pickup tomorrow) keeps the payment and issues no refund', async () => {
      const tomorrow = addDays(today(), 1);
      const { customer, bookingId, paymentId } = await bookPaid(tomorrow, addDays(tomorrow, 2));

      await ctx.http.post(`${API}/me/bookings/${bookingId}/cancel`).set(bearer(customer.token)).expect(200);

      expect((await bookingOf(bookingId)).status).toBe('cancelled');
      const payment = await paymentOf(paymentId);
      expect(payment.status).toBe('succeeded');
      expect(payment.refundedAmount ?? 0).toBe(0);
      expect(await refundsOf(paymentId)).toHaveLength(0);
    });
  });

  describe('deposit settlement at return (staff at the booking branch)', () => {
    it('overage is captured from the deposit and the rest of the hold is left alone', async () => {
      const start = addDays(today(), 90);
      const { bookingId } = await bookPaid(start, addDays(start, 3));
      await handOver(bookingId);
      const booking = await bookingOf(bookingId);
      expect(booking.depositStatus).toBe('held');

      const extraMiles = 25;
      const res = await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER + booking.pricing.mileageLimit + extraMiles, fuelPercent: 80, checklist: [] })
        .expect(200);

      const overage = extraMiles * booking.pricing.overagePerMile;
      expect(res.body.data.settlement).toMatchObject({ extraMiles, overageCharge: overage, owed: overage, charge: overage, captured: overage, depositStatus: 'captured' });
      const settled = await bookingOf(bookingId);
      expect(settled.status).toBe('completed');
      expect(settled.depositStatus).toBe('captured');
      expect(await ctx.model('InventoryUnit').findById(settled.unitId).lean()).toMatchObject({ status: 'available', mileage: START_ODOMETER + booking.pricing.mileageLimit + extraMiles });
    });

    it('owed charges above the deposit are capped: captured equals the deposit, never more', async () => {
      const start = addDays(today(), 100);
      const { bookingId } = await bookPaid(start, addDays(start, 2));
      await handOver(bookingId);
      const booking = await bookingOf(bookingId);

      const damage = 60_000; // more than the $500 deposit
      const res = await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER + 10, fuelPercent: 50, damageCharge: damage, checklist: [] })
        .expect(200);

      expect(res.body.data.settlement.owed).toBe(damage);
      expect(res.body.data.settlement.charge).toBe(DEPOSIT);
      expect(res.body.data.settlement.captured).toBe(DEPOSIT);
      expect(res.body.data.settlement.captured).toBeLessThanOrEqual(booking.deposit);
      expect((await bookingOf(bookingId)).depositStatus).toBe('captured');
    });

    it('a return with nothing owed releases the deposit hold', async () => {
      const start = addDays(today(), 110);
      const { bookingId } = await bookPaid(start, addDays(start, 2));
      await handOver(bookingId);

      const res = await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER + 10, fuelPercent: 60, checklist: [] })
        .expect(200);

      expect(res.body.data.settlement).toMatchObject({ extraMiles: 0, owed: 0, charge: 0, captured: 0, depositStatus: 'released' });
      const booking = await bookingOf(bookingId);
      expect(booking.depositStatus).toBe('released');
      expect(booking.status).toBe('completed');
    });

    it('odometer below the handover reading is rejected', async () => {
      const start = addDays(today(), 120);
      const { bookingId } = await bookPaid(start, addDays(start, 2));
      await handOver(bookingId);

      await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER - 1, fuelPercent: 60, checklist: [] })
        .expect(400);
      expect((await bookingOf(bookingId)).status).toBe('checked_out');
    });

    it('returning a booking twice is rejected and does not settle again', async () => {
      const start = addDays(today(), 130);
      const { bookingId } = await bookPaid(start, addDays(start, 2));
      await handOver(bookingId);
      await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER + 10, fuelPercent: 60, checklist: [] })
        .expect(200);
      const settled = await bookingOf(bookingId);

      await ctx.http
        .post(`${API}/org/bookings/${bookingId}/return`)
        .set(bearer(riley.token))
        .send({ odometer: START_ODOMETER + 500, fuelPercent: 60, damageCharge: 10_000, checklist: [] })
        .expect(409);

      const again = await bookingOf(bookingId);
      expect(again.return.inspection.odometer).toBe(settled.return.inspection.odometer);
      expect(again.return.damageCharge).toBe(0);
      expect(again.depositStatus).toBe('released');
    });
  });

  describe('order refunds by the business owner', () => {
    /** A paid order for one product at Denver; returns the order and its payment ids. */
    async function paidOrder() {
      const customer = await newCustomer();
      await ctx.http.put(`${API}/me/cart/items`).set(bearer(customer.token)).send({ productId, quantity: 1, branchId: denver }).expect(200);
      const res = await ctx.http.post(`${API}/me/checkout`).set(bearer(customer.token)).send({ fulfilment: 'pickup' }).expect(201);
      const orderId = res.body.data.orderIds[0] as string;
      const paymentId = res.body.data.paymentId as string;
      await ctx.http.post(`${API}/payments/${paymentId}/simulate`).set(bearer(customer.token)).send({ outcome: 'succeeded' }).expect(200);
      return { orderId, paymentId };
    }

    it('a full refund works once; anything further is rejected', async () => {
      const { orderId, paymentId } = await paidOrder();
      const total = (await ctx.model('Order').findById(orderId).lean())!.total as number;

      await ctx.http
        .post(`${API}/org/orders/${orderId}/refund`)
        .set(bearer(owner.token))
        .send({ amount: total, reason: 'Customer returned the part' })
        .expect(201);

      const order = await ctx.model('Order').findById(orderId).lean();
      expect(order!.refundedTotal).toBe(total);
      expect((await paymentOf(paymentId)).status).toBe('refunded');
      expect(await refundsOf(paymentId)).toHaveLength(1);

      // The order is now `refunded`, which is not a refundable status: 409 (not a refund-amount error).
      await ctx.http.post(`${API}/org/orders/${orderId}/refund`).set(bearer(owner.token)).send({ amount: 1, reason: 'Second attempt' }).expect(409);
      expect(await refundsOf(paymentId)).toHaveLength(1);
    });

    it('refunding more than was paid is rejected and nothing is refunded', async () => {
      const { orderId, paymentId } = await paidOrder();
      const total = (await ctx.model('Order').findById(orderId).lean())!.total as number;

      await ctx.http
        .post(`${API}/org/orders/${orderId}/refund`)
        .set(bearer(owner.token))
        .send({ amount: total + 1, reason: 'Too much' })
        .expect(400);

      expect((await paymentOf(paymentId)).refundedAmount ?? 0).toBe(0);
      expect(await refundsOf(paymentId)).toHaveLength(0);
    });

    it("another organization's order is a 404 for the refund endpoint", async () => {
      const { orderId, paymentId } = await paidOrder();

      await ctx.http.post(`${API}/org/orders/${orderId}/refund`).set(bearer(ridgeOwner.token)).send({ amount: 100, reason: 'Hijack attempt' }).expect(404);

      expect(await refundsOf(paymentId)).toHaveLength(0);
      expect((await paymentOf(paymentId)).status).toBe('succeeded');
    });
  });

  describe('subscriptions (simulation: activates immediately, no Stripe Checkout)', () => {
    it('a customer membership checkout activates a subscription visible on GET /me/subscription', async () => {
      const customer = await newCustomer();
      const checkout = await ctx.http
        .post(`${API}/me/subscription/checkout`)
        .set(bearer(customer.token))
        .send({ planCode: 'rider', interval: 'month' })
        .expect(201);
      expect(checkout.body.data.checkoutUrl).toBeNull();

      const res = await ctx.http.get(`${API}/me/subscription`).set(bearer(customer.token)).expect(200);
      expect(res.body.data.subscription).toMatchObject({ status: 'active', planCode: 'rider', audience: 'customer', interval: 'month' });
      expect(res.body.data.plan.code).toBe('rider');

      // One live subscription at a time.
      await ctx.http.post(`${API}/me/subscription/checkout`).set(bearer(customer.token)).send({ planCode: 'rider', interval: 'month' }).expect(409);
    });

    it('a business subscription activates for the owner and moves the organization onto the plan', async () => {
      await ctx.http
        .post(`${API}/org/subscription/checkout`)
        .set(bearer(owner.token))
        .send({ planCode: 'pro', interval: 'year' })
        .expect(201);

      const res = await ctx.http.get(`${API}/org/subscription`).set(bearer(owner.token)).expect(200);
      expect(res.body.data.subscription).toMatchObject({ status: 'active', planCode: 'pro', audience: 'business', interval: 'year' });
      expect((await ctx.model('Organization').findById(iron).lean())!.planCode).toBe('pro');
    });

    it('staff cannot start a business subscription (billing:manage is owner-only)', async () => {
      await ctx.http.post(`${API}/org/subscription/checkout`).set(bearer(riley.token)).send({ planCode: 'starter', interval: 'month' }).expect(403);
    });

    // Not covered here: cancelling and the Stripe Customer Portal (`/me/subscription/portal`,
    // `/org/subscription/portal`). Simulation has no cancel endpoint and the portal needs real Stripe.
  });
});
