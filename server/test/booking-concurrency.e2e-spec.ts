import { Types } from 'mongoose';
import { API, actAs, bearer, createCustomer, createTestApp, type TestContext } from './helpers.js';
import { seedDemo } from '../scripts/seed-data.js';

/**
 * Double booking (server/README "Concurrency rules"): one UnitDayLock per unit per day, unique on
 * (unitId, day). Concurrent bookings for the same fleet must never share a unit-day.
 */
describe('booking concurrency', () => {
  const UNITS = 2;
  const CONCURRENT = UNITS + 2;
  const NIGHTS = 3;

  let ctx: TestContext;
  let rateId: string;
  let unitIds: Types.ObjectId[];
  let start: string;
  let end: string;

  /** The customers whose bookings won the race, with what the simulation endpoints need. */
  let winners: { token: string; bookingId: string; paymentId: string; unitId: string }[] = [];

  const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const bookingBody = () => ({ rateId, start, end, pickupTime: '09:00', insurance: 'basic', acceptAgreement: true });
  const locksOf = (bookingId: string | Types.ObjectId) => ctx.model('UnitDayLock').find({ bookingId }).lean();
  const bookingOf = (id: string | Types.ObjectId) => ctx.model('Booking').findById(id).lean();

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedDemo(ctx.conn, { bcryptRounds: 4 });

    const owner = await actAs(ctx, 'owner@ironhorizon.example');
    const iron = String((await ctx.model('Membership').findOne({ userId: owner.userId, role: 'owner' }).lean())!.organizationId);
    const branch = await ctx.model('Branch').findOne({ organizationId: iron, slug: 'los-angeles' }).lean();

    // A fresh model with its own rate and exactly UNITS rentable motorcycles, so the expected
    // number of successful bookings is known. The dates are far enough out that no seeded booking overlaps.
    const sample = (await ctx.model('VehicleModel').findOne({}).lean()) as Record<string, unknown>;
    const { _id: _ignored, __v: _version, ...fields } = sample;
    const model = await ctx.model('VehicleModel').create({ ...fields, model: 'Concurrency Test', slug: 'concurrency-test-model', year: 2099 });
    const rate = await ctx.model('RentalRate').create({
      organizationId: iron,
      branchId: branch!._id,
      modelId: model._id,
      dailyRate: 10_000,
      weeklyRate: 60_000,
      deposit: 50_000,
      minAge: 21,
      active: true,
    });
    rateId = String(rate._id);

    const units = await ctx.model('InventoryUnit').insertMany(
      Array.from({ length: UNITS }, (_, i) => ({
        organizationId: iron,
        branchId: branch!._id,
        modelId: model._id,
        vin: `CONCTEST${String(i + 1).padStart(9, '0')}`,
        purpose: 'rental',
        condition: 'used',
        status: 'available',
        mileage: 1000,
      })),
    );
    unitIds = units.map((u) => u._id);

    const today = new Date().toISOString().slice(0, 10);
    start = addDays(today, 60);
    end = addDays(start, NIGHTS);
  });
  afterAll(async () => ctx?.close());

  it(`exactly ${UNITS} of ${CONCURRENT} simultaneous bookings succeed; the rest get 409`, async () => {
    const customers = await Promise.all(Array.from({ length: CONCURRENT }, (_, i) => createCustomer(ctx, `race-${i}@example.com`, `Racer ${i}`)));
    const responses = await Promise.all(customers.map((c) => ctx.http.post(`${API}/me/bookings`).set(bearer(c.token)).send(bookingBody())));

    const statuses = responses.map((r) => r.status).sort((a, b) => a - b);
    expect(statuses).toEqual([...Array(UNITS).fill(201), ...Array(CONCURRENT - UNITS).fill(409)].sort((a, b) => a - b));

    winners = await Promise.all(
      responses
        .map((r, i) => ({ r, token: customers[i]!.token }))
        .filter(({ r }) => r.status === 201)
        .map(async ({ r, token }) => {
          const booking = await bookingOf(r.body.data.booking.id);
          return { token, bookingId: String(booking!._id), paymentId: String(r.body.data.paymentId), unitId: String(booking!.unitId) };
        }),
    );
    expect(new Set(winners.map((w) => w.unitId)).size).toBe(UNITS);
    expect(winners.every((w) => unitIds.some((u) => String(u) === w.unitId))).toBe(true);

    // The unique index guarantees one lock per (unit, day); every winner holds one lock per night.
    const locks = await ctx.model('UnitDayLock').find({ unitId: { $in: unitIds } }).lean();
    expect(locks).toHaveLength(UNITS * NIGHTS);
    expect(new Set(locks.map((l) => `${String(l.unitId)}|${l.day}`)).size).toBe(locks.length);
  });

  it('expiring an unpaid booking releases its unit-days for a new booking on that unit', async () => {
    const [expiring] = winners;
    await ctx.http.post(`${API}/payments/${expiring!.paymentId}/simulate`).set(bearer(expiring!.token)).send({ outcome: 'expired' }).expect(200);
    expect((await bookingOf(expiring!.bookingId))!.status).toBe('expired');
    expect(await locksOf(expiring!.bookingId)).toHaveLength(0);

    // Every other unit is held, so the only free unit is the one just released.
    const rebook = await createCustomer(ctx, 'rebook@example.com', 'Rebooker');
    const res = await ctx.http.post(`${API}/me/bookings`).set(bearer(rebook.token)).send(bookingBody()).expect(201);
    expect(String((await bookingOf(res.body.data.booking.id))!.unitId)).toBe(expiring!.unitId);
  });

  it('a repeated succeeded simulation is a no-op and confirmed locks have no expiry', async () => {
    const [, paying] = winners;
    const path = `${API}/payments/${paying!.paymentId}/simulate`;

    await ctx.http.post(path).set(bearer(paying!.token)).send({ outcome: 'succeeded' }).expect(200);
    const first = await bookingOf(paying!.bookingId);
    expect(first!.status).toBe('confirmed');
    const firstLocks = await locksOf(paying!.bookingId);
    expect(firstLocks).toHaveLength(NIGHTS);
    expect(firstLocks.every((l) => l.expiresAt === null)).toBe(true);

    await ctx.http.post(path).set(bearer(paying!.token)).send({ outcome: 'succeeded' }).expect(200);
    const second = await bookingOf(paying!.bookingId);
    expect(second!.status).toBe('confirmed');
    expect(String(second!.unitId)).toBe(String(first!.unitId));
    const secondLocks = await locksOf(paying!.bookingId);
    expect(secondLocks.map((l) => l.day).sort((a, b) => a.localeCompare(b))).toEqual(firstLocks.map((l) => l.day).sort((a, b) => a.localeCompare(b)));
    expect(secondLocks.every((l) => l.expiresAt === null)).toBe(true);
  });
});
