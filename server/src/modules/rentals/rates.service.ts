import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { paginate } from '../../common/pagination.js';
import { assertBranchInScope, found, scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Booking, Branch, RentalExtra, RentalRate, VehicleModel } from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import type {
  CreateRentalExtraDto,
  CreateRentalRateDto,
  RentalExtraQueryDto,
  RentalRateQueryDto,
  UpdateRentalExtraDto,
  UpdateRentalRateDto,
} from './rentals.dto.js';

/** Business-side rental pricing: one rate per branch + model, and org-wide extras (add-ons, insurance tiers). */
@Injectable()
export class RatesService {
  constructor(
    @InjectModel(M.RentalRate) private readonly rates: Model<RentalRate>,
    @InjectModel(M.RentalExtra) private readonly extras: Model<RentalExtra>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    private readonly audit: AuditService,
  ) {}

  /* --------------------------------------------------------------- rates */

  listRates(t: TenantContext, q: RentalRateQueryDto) {
    const filter: Record<string, unknown> = scope(t);
    if (q.branchId) {
      assertBranchInScope(t, q.branchId);
      filter.branchId = new Types.ObjectId(q.branchId);
    }
    if (q.modelId) filter.modelId = new Types.ObjectId(q.modelId);
    if (q.active !== undefined) filter.active = q.active;
    return paginate(this.rates, filter, q, {
      sortable: ['dailyRate', 'weeklyRate', 'createdAt'],
      populate: [
        { path: 'modelId', select: 'make model year slug category media' },
        { path: 'branchId', select: 'name slug city state' },
      ],
    });
  }

  async getRate(t: TenantContext, id: string) {
    return found(
      await this.rates
        .findOne({ _id: id, ...scope(t) })
        .populate('modelId', 'make model year slug category media')
        .populate('branchId', 'name slug city state rentalRules')
        .lean(),
      'Rental rate',
    );
  }

  async createRate(t: TenantContext, user: AuthUser, dto: CreateRentalRateDto) {
    assertBranchInScope(t, dto.branchId);
    const branch = found(await this.branches.findOne({ _id: dto.branchId, organizationId: t.organizationId }).lean(), 'Branch');
    if (!(await this.models.exists({ _id: dto.modelId }))) throw new BadRequestException('Model not found');
    if (await this.rates.exists({ branchId: dto.branchId, modelId: dto.modelId })) {
      throw new ConflictException('This branch already has a rate for that model');
    }
    this.assertWeekly(dto.dailyRate, dto.weeklyRate);
    const rules = branch.rentalRules;
    const rate = await this.rates.create({
      organizationId: t.organizationId,
      branchId: dto.branchId,
      modelId: dto.modelId,
      dailyRate: dto.dailyRate,
      weeklyRate: dto.weeklyRate,
      deposit: dto.deposit,
      seasonal: dto.seasonal ?? [],
      active: dto.active ?? true,
      mileageLimitPerDay: dto.mileageLimitPerDay ?? rules?.mileageLimitPerDay ?? 250,
      overagePerMile: dto.overagePerMile ?? rules?.overagePerMileCents ?? 35,
      minAge: dto.minAge ?? rules?.minAge ?? 21,
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_rate.create', entity: 'RentalRate', entityId: String(rate._id) });
    return rate.toObject();
  }

  async updateRate(t: TenantContext, user: AuthUser, id: string, dto: UpdateRentalRateDto) {
    const current = found(await this.rates.findOne({ _id: id, ...scope(t) }).lean(), 'Rental rate');
    this.assertWeekly(dto.dailyRate ?? current.dailyRate, dto.weeklyRate ?? current.weeklyRate);
    const rate = found(await this.rates.findOneAndUpdate({ _id: id, ...scope(t) }, dto, { returnDocument: 'after', runValidators: true }).lean(), 'Rental rate');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_rate.update', entity: 'RentalRate', entityId: id, data: { fields: Object.keys(dto) } });
    return rate;
  }

  /** Bookings snapshot their price, but keep rates with booking history so reports can link back. */
  async deleteRate(t: TenantContext, user: AuthUser, id: string) {
    const rate = found(await this.rates.findOne({ _id: id, ...scope(t) }).lean(), 'Rental rate');
    if (await this.bookings.exists({ rateId: rate._id })) throw new ConflictException('This rate has bookings; deactivate it instead');
    await this.rates.deleteOne({ _id: rate._id });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_rate.delete', entity: 'RentalRate', entityId: id });
    return { deleted: true };
  }

  /** A weekly rate above seven daily rates would make longer rentals cost more per day. */
  private assertWeekly(daily: number, weekly: number) {
    if (weekly > daily * 7) throw new BadRequestException('weeklyRate cannot exceed 7 × dailyRate');
  }

  /* -------------------------------------------------------------- extras */

  listExtras(t: TenantContext, q: RentalExtraQueryDto) {
    const filter: Record<string, unknown> = scope(t, { branchField: false });
    if (q.kind) filter.kind = q.kind;
    return this.extras.find(filter).sort({ kind: 1, pricePerDay: 1 }).lean();
  }

  async createExtra(t: TenantContext, user: AuthUser, dto: CreateRentalExtraDto) {
    // Insurance tiers use their tier as the code, so the unique index allows one Basic and one Premium.
    const code = dto.kind === 'insurance' ? dto.tier! : dto.code!;
    if (await this.extras.exists({ organizationId: t.organizationId, kind: dto.kind, code })) {
      throw new ConflictException(dto.kind === 'insurance' ? `The ${code} insurance tier already exists` : `Add-on "${code}" already exists`);
    }
    const extra = await this.extras.create({
      organizationId: t.organizationId,
      kind: dto.kind,
      code,
      tier: dto.kind === 'insurance' ? dto.tier : null,
      name: dto.name,
      description: dto.description ?? '',
      pricePerDay: dto.pricePerDay,
      deductible: dto.deductible ?? null,
      coverage: dto.coverage ?? [],
      active: dto.active ?? true,
    });
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_extra.create', entity: 'RentalExtra', entityId: String(extra._id) });
    return extra.toObject();
  }

  async updateExtra(t: TenantContext, user: AuthUser, id: string, dto: UpdateRentalExtraDto) {
    const extra = found(
      await this.extras.findOneAndUpdate({ _id: id, ...scope(t, { branchField: false }) }, dto, { returnDocument: 'after', runValidators: true }).lean(),
      'Rental extra',
    );
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_extra.update', entity: 'RentalExtra', entityId: id, data: { fields: Object.keys(dto) } });
    return extra;
  }

  /** Bookings snapshot add-on names and prices, so deleting an extra never changes past bookings. */
  async deleteExtra(t: TenantContext, user: AuthUser, id: string) {
    found(await this.extras.findOneAndDelete({ _id: id, ...scope(t, { branchField: false }) }).lean(), 'Rental extra');
    await this.audit.log({ actor: user, organizationId: t.organizationId, action: 'rental_extra.delete', entity: 'RentalExtra', entityId: id });
    return { deleted: true };
  }
}
