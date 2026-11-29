import { Types } from 'mongoose';
import { actAs, API, bearer, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

/**
 * Oversell protection (server/README "Concurrency rules"): stock is reserved with a conditional
 * update (`onHand - reserved >= qty`), so concurrent checkouts can never reserve more than is on hand.
 */
describe('stock concurrency', () => {
  const ON_HAND = 3;
  const SHOPPERS = 5;

  let ctx: TestContext;
  let productId: Types.ObjectId;
  let branchId: Types.ObjectId;

  const stockLevel = async () => {
    const level = await ctx.model('StockLevel').findOne({ productId, branchId }).lean();
    return { onHand: level!.onHand, reserved: level!.reserved };
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    productId = (await ctx.model('Product').findOne({ sku: 'APX-BP-1301' }).lean())!._id;
    branchId = (await ctx.model('Branch').findOne({ slug: 'denver' }).lean())!._id;
    await ctx.model('StockLevel').updateOne({ productId, branchId }, { onHand: ON_HAND, reserved: 0 });
  });
  afterAll(async () => ctx?.close());

  it(`${ON_HAND} units on hand and ${SHOPPERS} shoppers checking out at once: exactly ${ON_HAND} succeed`, async () => {
    const shoppers = await Promise.all(Array.from({ length: SHOPPERS }, (_, i) => createCustomer(ctx, `shopper-${i}@example.com`, `Shopper ${i}`)));
    for (const s of shoppers) {
      await ctx.http
        .put(`${API}/me/cart/items`)
        .set(bearer(s.token))
        .send({ productId: String(productId), quantity: 1, branchId: String(branchId) })
        .expect(200);
    }

    const responses = await Promise.all(shoppers.map((s) => ctx.http.post(`${API}/me/checkout`).set(bearer(s.token)).send({ fulfilment: 'pickup' })));
    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([...Array(ON_HAND).fill(201), ...Array(SHOPPERS - ON_HAND).fill(409)].sort((a, b) => a - b));
    expect(await stockLevel()).toEqual({ onHand: ON_HAND, reserved: ON_HAND });

    // A rejected checkout leaves no order behind: orders and reservations commit together.
    for (let i = 0; i < SHOPPERS; i++) {
      const orders = await ctx.model('Order').countDocuments({ customerId: shoppers[i]!.userId });
      expect(orders).toBe(responses[i]!.status === 201 ? 1 : 0);
    }
  });

  /** The two oldest checkouts still awaiting payment, with the customers who placed them. */
  async function winners() {
    const pending = await ctx.model('Order').find({ 'items.productId': productId, status: 'pending_payment' }).sort({ createdAt: 1 }).lean();
    expect(pending.length).toBeGreaterThanOrEqual(2);
    const [first, second] = pending as [any, any];
    const payerOf = async (order: { customerId: unknown }) => actAs(ctx, (await ctx.model('User').findById(order.customerId).lean())!.email);
    return { paid: first, expired: second, payer: await payerOf(first), canceller: await payerOf(second) };
  }
  const payPath = (order: { paymentId: unknown }) => `${API}/payments/${String(order.paymentId)}/simulate`;

  it('a paid checkout commits stock once and issues one invoice; repeating success changes nothing', async () => {
    const { paid, payer } = await winners();

    await ctx.http.post(payPath(paid)).set(bearer(payer.token)).send({ outcome: 'succeeded' }).expect(200);
    expect(await stockLevel()).toEqual({ onHand: ON_HAND - 1, reserved: ON_HAND - 1 });
    expect((await ctx.model('Order').findById(paid._id).lean())!.status).toBe('paid');
    expect(await ctx.model('Invoice').countDocuments({ source: 'order', sourceId: String(paid._id) })).toBe(1);

    // Simulating success again must not sell the unit twice or re-invoice.
    await ctx.http.post(payPath(paid)).set(bearer(payer.token)).send({ outcome: 'succeeded' }).expect(200);
    expect(await stockLevel()).toEqual({ onHand: ON_HAND - 1, reserved: ON_HAND - 1 });
    expect(await ctx.model('Invoice').countDocuments({ source: 'order', sourceId: String(paid._id) })).toBe(1);
  });

  it('an expired checkout releases its stock reservation', async () => {
    const { expired, canceller } = await winners();

    await ctx.http.post(payPath(expired)).set(bearer(canceller.token)).send({ outcome: 'expired' }).expect(200);
    expect(await stockLevel()).toEqual({ onHand: ON_HAND - 1, reserved: ON_HAND - 2 });
    expect((await ctx.model('Order').findById(expired._id).lean())!.status).toBe('expired');
  });
});
