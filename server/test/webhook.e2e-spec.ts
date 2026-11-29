import Stripe from 'stripe';
import { Types } from 'mongoose';
import { API, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

/**
 * Stripe webhook signature verification and idempotency (server/README "Concurrency rules":
 * webhooks are de-duplicated by WebhookEvent.eventId and every handler must be idempotent).
 *
 * The app runs in Stripe mode with dummy keys, so nothing may call the Stripe API. The event
 * carries `payment_intent: null`: settleSession only retrieves the intent when one is present.
 */
describe('stripe webhook', () => {
  const SECRET = 'whsec_test_secret';
  const PATH = `${API}/payments/webhook`;
  const SESSION_ID = 'cs_test_webhook_1';
  const AMOUNT = 6495;

  let ctx: TestContext;
  let paymentId: string;
  let orderId: string;
  let productId: Types.ObjectId;
  let branchId: Types.ObjectId;

  const stockLevel = async () => {
    const level = await ctx.model('StockLevel').findOne({ productId, branchId }).lean();
    return { onHand: level!.onHand, reserved: level!.reserved };
  };

  /** A checkout.session.completed event for the seeded payment, as Stripe would deliver it. */
  const completedEvent = (eventId: string) =>
    JSON.stringify({
      id: eventId,
      object: 'event',
      type: 'checkout.session.completed',
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      pending_webhooks: 1,
      request: { id: null, idempotency_key: null },
      data: {
        object: {
          id: SESSION_ID,
          object: 'checkout.session',
          mode: 'payment',
          status: 'complete',
          payment_status: 'paid',
          client_reference_id: paymentId,
          metadata: { paymentId, purpose: 'order' },
          payment_intent: null,
          amount_total: AMOUNT,
          currency: 'usd',
        },
      },
    });

  const sign = (payload: string, secret = SECRET) => Stripe.webhooks.generateTestHeaderString({ payload, secret });

  const deliver = (payload: string, signature: string | undefined) => {
    const req = ctx.http.post(PATH).set('Content-Type', 'application/json');
    if (signature !== undefined) req.set('stripe-signature', signature);
    return req.send(payload);
  };

  beforeAll(async () => {
    ctx = await createTestApp({ STRIPE_SECRET_KEY: 'sk_test_dummy', STRIPE_WEBHOOK_SECRET: SECRET });
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    const customer = await createCustomer(ctx, 'webhook-buyer@example.com', 'Webhook Buyer');
    const product = await ctx.model('Product').findOne({ sku: 'APX-BP-1301' }).lean();
    const branch = await ctx.model('Branch').findOne({ slug: 'denver' }).lean();
    productId = product!._id;
    branchId = branch!._id;

    // One unit reserved by this checkout (as CheckoutService.checkout would leave it).
    await ctx.model('StockLevel').updateOne({ productId, branchId }, { onHand: 5, reserved: 1 });

    const order = await ctx.model('Order').create({
      number: 'CH-O-9001',
      organizationId: branch!.organizationId,
      branchId,
      customerId: customer.userId,
      status: 'pending_payment',
      fulfilment: 'pickup',
      items: [{ kind: 'product', productId, listingId: null, sku: 'APX-BP-1301', name: 'Brake pads', quantity: 1, unitPrice: AMOUNT, refundedQuantity: 0 }],
      subtotal: AMOUNT,
      total: AMOUNT,
      stockReserved: true,
      reservationExpiresAt: new Date(Date.now() + 30 * 60_000),
      statusHistory: [{ status: 'pending_payment', at: new Date() }],
    });
    orderId = String(order._id);

    const payment = await ctx.model('Payment').create({
      customerId: customer.userId,
      purpose: 'order',
      orderIds: [order._id],
      amount: AMOUNT,
      currency: 'usd',
      status: 'pending',
      stripeCheckoutSessionId: SESSION_ID,
      checkoutUrl: 'https://checkout.stripe.test/unused',
      expiresAt: new Date(Date.now() + 30 * 60_000),
      transfers: [],
      idempotencyKey: 'webhook-test-checkout-1',
    });
    paymentId = String(payment._id);
    await ctx.model('Order').updateOne({ _id: order._id }, { paymentId: payment._id });
  });
  afterAll(async () => ctx?.close());

  it('rejects a bad, missing or mismatched signature with 400 and changes nothing', async () => {
    const payload = completedEvent('evt_test_badsig');
    await deliver(payload, 't=1,v1=00ff').expect(400);
    await deliver(payload, undefined).expect(400);
    // Signature computed over a different body.
    await deliver(payload, sign(completedEvent('evt_test_other_body'))).expect(400);
    // Signed with the wrong secret.
    await deliver(payload, sign(payload, 'whsec_wrong')).expect(400);

    expect((await ctx.model('Payment').findById(paymentId).lean())!.status).toBe('pending');
    expect((await ctx.model('Order').findById(orderId).lean())!.status).toBe('pending_payment');
    expect(await stockLevel()).toEqual({ onHand: 5, reserved: 1 });
  });

  it('a valid checkout.session.completed settles the payment, the order, stock and invoice', async () => {
    const payload = completedEvent('evt_test_completed_1');
    const res = await deliver(payload, sign(payload)).expect(200);
    expect(res.body.data).toEqual({ received: true });

    expect((await ctx.model('Payment').findById(paymentId).lean())!.status).toBe('succeeded');
    expect((await ctx.model('Order').findById(orderId).lean())!.status).toBe('paid');
    expect(await stockLevel()).toEqual({ onHand: 4, reserved: 0 });
    expect(await ctx.model('Invoice').countDocuments({ source: 'order', sourceId: orderId })).toBe(1);
    expect((await ctx.model('WebhookEvent').findOne({ eventId: 'evt_test_completed_1' }).lean())!.status).toBe('processed');
  });

  it('the same event delivered again is acknowledged as a duplicate with no double effects', async () => {
    const payload = completedEvent('evt_test_completed_1');
    const res = await deliver(payload, sign(payload)).expect(200);
    expect(res.body.data).toMatchObject({ received: true, duplicate: true });

    expect(await stockLevel()).toEqual({ onHand: 4, reserved: 0 });
    expect(await ctx.model('Invoice').countDocuments({ source: 'order', sourceId: orderId })).toBe(1);
  });

  it('a different event id for an already settled session does not repeat the effects', async () => {
    const payload = completedEvent('evt_test_completed_2');
    const res = await deliver(payload, sign(payload)).expect(200);
    expect(res.body.data).toEqual({ received: true });

    expect((await ctx.model('Payment').findById(paymentId).lean())!.status).toBe('succeeded');
    expect((await ctx.model('Order').findById(orderId).lean())!.status).toBe('paid');
    expect(await stockLevel()).toEqual({ onHand: 4, reserved: 0 });
    expect(await ctx.model('Invoice').countDocuments({ source: 'order', sourceId: orderId })).toBe(1);
  });
});
