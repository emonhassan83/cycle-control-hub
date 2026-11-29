import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { paginate, type PaginationQueryDto } from '../../common/pagination.js';
import { found, scope } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Coupon } from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import type { CreateCouponDto, UpdateCouponDto } from './orders.dto.js';
import { evaluateCoupon, type CouponRule, type PricedGroup } from './pricing.js';

const toRule = (c: Coupon): CouponRule => ({
  kind: c.kind,
  value: c.value,
  organizationId: c.organizationId ? String(c.organizationId) : null,
  appliesTo: c.appliesTo,
  minSubtotal: c.minSubtotal,
  maxRedemptions: c.maxRedemptions ?? null,
  redemptions: c.redemptions,
  startsAt: c.startsAt ?? null,
  endsAt: c.endsAt ?? null,
  active: c.active,
});

@Injectable()
export class CouponsService {
  constructor(
    @InjectModel(M.Coupon) private readonly coupons: Model<Coupon>,
    private readonly audit: AuditService,
  ) {}

  /**
   * Finds the best coupon for `code` among platform coupons and those of the organizations in the cart.
   * Throws 400 with the reason when none is usable.
   */
  async apply(code: string, groups: PricedGroup[]) {
    const orgIds = [...new Set(groups.map((g) => g.organizationId))];
    const candidates = await this.coupons.find({ code: code.trim().toUpperCase(), organizationId: { $in: [null, ...orgIds] } }).lean();
    if (!candidates.length) throw new BadRequestException('Invalid coupon code');
    let best: { coupon: (typeof candidates)[number]; discounts: number[]; total: number } | null = null;
    let reason = 'Invalid coupon code';
    for (const coupon of candidates) {
      const r = evaluateCoupon(toRule(coupon as Coupon), groups);
      if (!r.ok) {
        reason = r.reason;
        continue;
      }
      const total = r.discounts.reduce((a, b) => a + b, 0);
      if (!best || total > best.total) best = { coupon, discounts: r.discounts, total };
    }
    if (!best) throw new BadRequestException(reason);
    return best;
  }

  /* ------------------------------------------------------------- CRUD */

  private validate(dto: { kind?: string; value?: number }) {
    if (dto.kind === 'percent' && dto.value !== undefined && dto.value > 100) throw new BadRequestException('A percent coupon cannot exceed 100');
  }

  private body(dto: CreateCouponDto | UpdateCouponDto) {
    const { startsAt, endsAt, ...rest } = dto;
    return { ...rest, ...(startsAt !== undefined ? { startsAt: new Date(startsAt) } : {}), ...(endsAt !== undefined ? { endsAt: new Date(endsAt) } : {}) };
  }

  /** `organizationId` null = platform coupon (admin). Org callers pass their tenant. */
  private filter(t: TenantContext | null) {
    return t ? scope(t, { branchField: false }) : { organizationId: null };
  }

  list(t: TenantContext | null, q: PaginationQueryDto) {
    return paginate(this.coupons, this.filter(t) as never, q, { sortable: ['createdAt', 'code', 'redemptions'], searchFields: ['code'] });
  }

  async get(t: TenantContext | null, id: string) {
    return found(await this.coupons.findOne({ _id: id, ...this.filter(t) }).lean(), 'Coupon');
  }

  async create(t: TenantContext | null, user: AuthUser, dto: CreateCouponDto) {
    this.validate(dto);
    const organizationId = t?.organizationId ?? null;
    if (await this.coupons.exists({ code: dto.code, organizationId })) throw new ConflictException(`Coupon ${dto.code} already exists`);
    const coupon = await this.coupons.create({ ...this.body(dto), organizationId } as never);
    await this.audit.log({ actor: user, organizationId, action: 'coupon.create', entity: 'Coupon', entityId: String(coupon._id), data: { code: dto.code } });
    return coupon.toObject();
  }

  async update(t: TenantContext | null, user: AuthUser, id: string, dto: UpdateCouponDto) {
    const current = await this.get(t, id);
    this.validate({ kind: dto.kind ?? current.kind, value: dto.value ?? current.value });
    const coupon = found(await this.coupons.findOneAndUpdate({ _id: id, ...this.filter(t) }, this.body(dto), { returnDocument: 'after', runValidators: true }).lean(), 'Coupon');
    await this.audit.log({ actor: user, organizationId: t?.organizationId ?? null, action: 'coupon.update', entity: 'Coupon', entityId: id, data: { fields: Object.keys(dto) } });
    return coupon;
  }

  /** Redeemed coupons are deactivated instead, so past orders keep their reference. */
  async remove(t: TenantContext | null, user: AuthUser, id: string) {
    const current = await this.get(t, id);
    if (current.redemptions > 0) await this.coupons.updateOne({ _id: id, ...this.filter(t) }, { active: false });
    else await this.coupons.deleteOne({ _id: id, ...this.filter(t) });
    await this.audit.log({ actor: user, organizationId: t?.organizationId ?? null, action: 'coupon.delete', entity: 'Coupon', entityId: id });
    return { deleted: current.redemptions === 0, deactivated: current.redemptions > 0 };
  }
}
