import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { Lean } from '../../common/pagination.js';
import type { Env } from '../../config/env.js';
import { M } from '../../database/models.js';
import type { Branch, InventoryUnit, Organization, RentalExtra, RentalRate, Review, VehicleModel } from '../../database/models.js';
import { INSURANCE_TIERS } from '../../database/schemas/common.js';
import { RentalAvailability } from './availability.service.js';
import { addDays, eachDay, formatDay, MAX_RENTAL_DAYS, nightsBetween, parseDay, priceRental, type PricedExtra } from './pricing.js';
import type { AvailabilityQueryDto, QuoteDto, RentalSearchQueryDto } from './rentals.dto.js';

export const PUBLIC_BRANCH_FIELDS = 'organizationId name slug city state region address phone hours blurb media location timezone rentalRules';
export const PUBLIC_MODEL_FIELDS = 'makeId make makeSlug model year slug category tagline description highlights specs color media';
const PUBLIC_EXTRA_FIELDS = 'kind code tier name description pricePerDay deductible coverage';
const MAX_CALENDAR_DAYS = 92;
type InsuranceTier = (typeof INSURANCE_TIERS)[number];
const DEFAULT_PICKUP_TIMES = ['09:00', '12:00', '15:00'];

export interface ResolvedOffer {
  rate: Lean<RentalRate>;
  branch: Lean<Branch>;
  org: Lean<Organization>;
  model: Lean<VehicleModel>;
}

/** Strictest of the rate and branch minimum ages (Q6: 21 unless configured higher). */
export const effectiveMinAge = (rate: { minAge?: number | null }, branch: { rentalRules?: { minAge?: number | null } | null }) =>
  Math.max(rate.minAge ?? 21, branch.rentalRules?.minAge ?? 21);

export const pickupTimesOf = (branch: { rentalRules?: { pickupTimes?: string[] | null } | null }) =>
  branch.rentalRules?.pickupTimes?.length ? branch.rentalRules.pickupTimes : DEFAULT_PICKUP_TIMES;

export const todayDay = () => formatDay(new Date());

/** Public storefront: search, offer details, availability calendar and quotes. */
@Injectable()
export class RentalsService {
  constructor(
    @InjectModel(M.RentalRate) private readonly rates: Model<RentalRate>,
    @InjectModel(M.RentalExtra) private readonly extras: Model<RentalExtra>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.InventoryUnit) private readonly units: Model<InventoryUnit>,
    @InjectModel(M.Review) private readonly reviews: Model<Review>,
    private readonly availability: RentalAvailability,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /* --------------------------------------------------------------- dates */

  /** Validates a rental range; `bookable` also requires the start to be tomorrow (UTC) or later. */
  assertRange(start: string, end: string, opts: { bookable?: boolean } = {}) {
    try {
      parseDay(start);
      parseDay(end);
    } catch {
      throw new BadRequestException('Invalid date');
    }
    const days = nightsBetween(start, end);
    if (days < 1) throw new BadRequestException('Return date must be after the pickup date');
    if (days > MAX_RENTAL_DAYS) throw new BadRequestException(`Rentals can be at most ${MAX_RENTAL_DAYS} days`);
    if (opts.bookable && start < addDays(todayDay(), 1)) throw new BadRequestException('Bookings must start tomorrow or later');
    return eachDay(start, end);
  }

  /* -------------------------------------------------------------- offers */

  /** Active rate at an active branch of an approved organization, else 404. */
  async resolveOffer(rateId: string): Promise<ResolvedOffer> {
    const missing = new NotFoundException('Rental offer not found');
    if (!Types.ObjectId.isValid(rateId)) throw missing;
    const rate = await this.rates.findOne({ _id: rateId, active: true }).lean();
    if (!rate) throw missing;
    const [branch, org, model] = await Promise.all([
      this.branches.findOne({ _id: rate.branchId, organizationId: rate.organizationId, active: true }).lean(),
      this.orgs.findOne({ _id: rate.organizationId, status: 'approved' }).select('name slug status logo').lean(),
      this.models.findOne({ _id: rate.modelId, active: { $ne: false } }).lean(),
    ]);
    if (!branch || !org || !model) throw missing;
    return { rate, branch, org, model } as ResolvedOffer;
  }

  /** Insurance and add-ons priced for a booking. Unknown or inactive codes are a 400. */
  async resolveExtras(organizationId: Types.ObjectId | string, tier: InsuranceTier | null, addOnCodes: string[] = []) {
    const codes = [...new Set(addOnCodes)];
    const [insurance, addOns] = await Promise.all([
      tier ? this.extras.findOne({ organizationId, kind: 'insurance', tier, active: true }).lean() : null,
      codes.length ? this.extras.find({ organizationId, kind: 'addon', code: { $in: codes }, active: true }).lean() : [],
    ]);
    if (tier && !insurance) throw new BadRequestException(`The ${tier} insurance option is not offered here`);
    const unknown = codes.filter((c) => !addOns.some((a) => a.code === c));
    if (unknown.length) throw new BadRequestException(`Unknown add-ons: ${unknown.join(', ')}`);
    const priced = (x: { code: string; name: string; pricePerDay: number }): PricedExtra => ({ code: x.code, name: x.name, pricePerDay: x.pricePerDay });
    return { insurance: insurance ? priced(insurance) : null, addOns: addOns.map(priced) };
  }

  /** Price a resolved offer. */
  async price(offer: ResolvedOffer, input: { start: string; end: string; insurance: InsuranceTier | null; addOnCodes?: string[] }) {
    const { insurance, addOns } = await this.resolveExtras(offer.rate.organizationId, input.insurance, input.addOnCodes);
    const quote = priceRental({
      rate: offer.rate,
      start: input.start,
      end: input.end,
      insurance,
      addOns,
      taxRateBps: this.config.get('TAX_RATE_BPS', { infer: true }),
    });
    return { quote, insurance, addOns };
  }

  async quote(dto: QuoteDto) {
    this.assertRange(dto.start, dto.end);
    const offer = await this.resolveOffer(dto.rateId);
    let tier: InsuranceTier | null = dto.insurance ?? null;
    // Without an explicit choice, quote Basic cover when the business offers it.
    if (!tier && (await this.extras.exists({ organizationId: offer.rate.organizationId, kind: 'insurance', tier: 'basic', active: true }))) tier = 'basic';
    const { quote } = await this.price(offer, { start: dto.start, end: dto.end, insurance: tier, addOnCodes: dto.addOnCodes });
    return { rateId: String(offer.rate._id), insurance: tier, ...quote };
  }

  /* -------------------------------------------------------------- public */

  /** Published model reviews per model id: average rating (1 decimal) and count. */
  private async modelRatings(modelIds: string[]) {
    const rows = await this.reviews.aggregate<{ _id: string; avg: number; n: number }>([
      { $match: { targetType: 'model', targetId: { $in: modelIds }, status: 'published' } },
      { $group: { _id: '$targetId', avg: { $avg: '$rating' }, n: { $sum: 1 } } },
    ]);
    return new Map(rows.map((r) => [r._id, { rating: Math.round(r.avg * 10) / 10, reviewCount: r.n }]));
  }

  private offerView(
    rate: Lean<RentalRate>,
    branch: { rentalRules?: Branch['rentalRules'] | null },
    unitsAvailable: number,
    ratings?: Map<string, { rating: number; reviewCount: number }>,
  ) {
    const score = ratings?.get(String(rate.modelId));
    return {
      id: rate._id,
      organizationId: rate.organizationId,
      modelId: rate.modelId,
      branchId: rate.branchId,
      dailyRate: rate.dailyRate,
      weeklyRate: rate.weeklyRate,
      deposit: rate.deposit,
      mileageLimitPerDay: rate.mileageLimitPerDay,
      overagePerMile: rate.overagePerMile,
      minAge: effectiveMinAge(rate, branch),
      seasonal: rate.seasonal,
      unitsAvailable,
      // Rating of the motorcycle model across all businesses.
      rating: score?.rating ?? 0,
      reviewCount: score?.reviewCount ?? 0,
    };
  }

  async search(q: RentalSearchQueryDto) {
    if (!!q.start !== !!q.end) throw new BadRequestException('Send both start and end, or neither');
    const days = q.start && q.end ? this.assertRange(q.start, q.end) : [];

    const orgIds = await this.orgs.distinct('_id', { status: 'approved' });
    const branchFilter: Record<string, unknown> = { organizationId: { $in: orgIds }, active: true };
    if (q.location) branchFilter.slug = q.location;
    const branches = await this.branches.find(branchFilter).select(PUBLIC_BRANCH_FIELDS).lean();
    if (branches.length === 0) return [];

    const rates = await this.rates.find({ branchId: { $in: branches.map((b) => b._id) }, active: true }).lean();
    const modelFilter: Record<string, unknown> = { _id: { $in: [...new Set(rates.map((r) => String(r.modelId)))] }, active: { $ne: false } };
    if (q.category) modelFilter.category = q.category;
    if (q.make) modelFilter.makeSlug = q.make;
    const models = await this.models.find(modelFilter).select(PUBLIC_MODEL_FIELDS).lean();
    const modelById = new Map(models.map((m) => [String(m._id), m]));
    const branchById = new Map(branches.map((b) => [String(b._id), b]));
    const matching = rates.filter((r) => modelById.has(String(r.modelId)));
    if (matching.length === 0) return [];

    const fleet = await this.units
      .find({
        branchId: { $in: [...new Set(matching.map((r) => String(r.branchId)))] },
        modelId: { $in: [...modelById.keys()] },
        purpose: { $in: ['rental', 'both'] },
        status: { $nin: ['sold', 'retired', 'maintenance'] },
      })
      .select('_id branchId modelId')
      .lean();
    const locked = await this.availability.lockedUnitIds(
      fleet.map((u) => u._id),
      days,
    );
    const ratings = await this.modelRatings([...modelById.keys()]);
    const free = new Map<string, number>();
    for (const u of fleet) {
      if (locked.has(String(u._id))) continue;
      const key = `${String(u.branchId)}:${String(u.modelId)}`;
      free.set(key, (free.get(key) ?? 0) + 1);
    }

    return matching
      .map((r) => {
        const branch = branchById.get(String(r.branchId))!;
        return {
          offer: this.offerView(r, branch, free.get(`${String(r.branchId)}:${String(r.modelId)}`) ?? 0, ratings),
          model: modelById.get(String(r.modelId))!,
          branch,
        };
      })
      .sort((a, b) => a.offer.dailyRate - b.offer.dailyRate);
  }

  async offer(id: string) {
    const { rate, branch, org, model } = await this.resolveOffer(id);
    const [fleet, extras, ratings] = await Promise.all([
      this.availability.fleet(rate.branchId, rate.modelId),
      this.extras.find({ organizationId: rate.organizationId, active: true }).select(PUBLIC_EXTRA_FIELDS).sort({ kind: 1, pricePerDay: 1 }).lean(),
      this.modelRatings([String(rate.modelId)]),
    ]);
    const publicBranch = Object.fromEntries(PUBLIC_BRANCH_FIELDS.split(' ').map((k) => [k, (branch as Record<string, unknown>)[k]]));
    return {
      offer: this.offerView(rate, branch, fleet.length, ratings),
      model,
      branch: { _id: branch._id, ...publicBranch },
      organization: org,
      insurance: extras.filter((e) => e.kind === 'insurance'),
      addOns: extras.filter((e) => e.kind === 'addon'),
      rules: {
        minAge: effectiveMinAge(rate, branch),
        pickupTimes: pickupTimesOf(branch),
        mileageLimitPerDay: rate.mileageLimitPerDay,
        overagePerMile: rate.overagePerMile,
        deposit: rate.deposit,
        maxDays: MAX_RENTAL_DAYS,
        roundTripOnly: true,
      },
    };
  }

  /** Units free on each day of [from, to] (inclusive) for the booking calendar. */
  async calendar(id: string, q: AvailabilityQueryDto) {
    try {
      parseDay(q.from);
      parseDay(q.to);
    } catch {
      throw new BadRequestException('Invalid date');
    }
    const span = nightsBetween(q.from, q.to) + 1;
    if (span < 1) throw new BadRequestException('`to` must not be before `from`');
    if (span > MAX_CALENDAR_DAYS) throw new BadRequestException(`At most ${MAX_CALENDAR_DAYS} days at a time`);
    const { rate } = await this.resolveOffer(id);
    const fleet = await this.availability.fleet(rate.branchId, rate.modelId);
    const days = eachDay(q.from, addDays(q.to, 1));
    const locked = await this.availability.lockedPerDay(
      fleet.map((u) => u._id),
      days,
    );
    return { rateId: rate._id, fleet: fleet.length, days: days.map((day) => ({ day, available: Math.max(0, fleet.length - (locked.get(day) ?? 0)) })) };
  }
}
