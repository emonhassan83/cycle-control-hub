import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { oid } from '../../common/http.js';
import { paginate } from '../../common/pagination.js';
import { found } from '../../common/tenant.js';
import { M } from '../../database/models.js';
import type { Booking, Branch, Experience, Order, Product, Review, VehicleModel } from '../../database/models.js';
import { AuditService } from '../core/core.module.js';
import type {
  AdminReviewQueryDto,
  CreateReviewDto,
  ModerateReviewDto,
  OrgReviewResponseDto,
  ReviewListQueryDto,
  ReviewTarget,
  ReviewTargetQueryDto,
  UpdateReviewDto,
} from './engagement.dto.js';

const PAID_ORDER: Order['status'][] = ['paid', 'processing', 'shipped', 'ready_for_pickup', 'delivered'];
const DONE_BOOKING: Booking['status'][] = ['returned', 'completed'];
const PUBLIC_FIELDS = '-userId -organizationId';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(M.Review) private readonly reviews: Model<Review>,
    @InjectModel(M.Product) private readonly products: Model<Product>,
    @InjectModel(M.VehicleModel) private readonly models: Model<VehicleModel>,
    @InjectModel(M.Branch) private readonly branches: Model<Branch>,
    @InjectModel(M.Experience) private readonly experiences: Model<Experience>,
    @InjectModel(M.Order) private readonly orders: Model<Order>,
    @InjectModel(M.Booking) private readonly bookings: Model<Booking>,
    private readonly audit: AuditService,
  ) {}

  /* --------------------------------------------------------------- public */

  list(q: ReviewListQueryDto) {
    const sorts = {
      newest: { createdAt: -1 },
      highest: { rating: -1, createdAt: -1 },
      lowest: { rating: 1, createdAt: -1 },
    } as const;
    return paginate(this.reviews, { targetType: q.targetType, targetId: q.targetId, status: 'published' }, q, {
      defaultSort: { ...sorts[q.order] },
      select: PUBLIC_FIELDS,
    });
  }

  async summary(q: ReviewTargetQueryDto) {
    const rows = await this.reviews.aggregate<{ _id: number; n: number }>([
      { $match: { targetType: q.targetType, targetId: q.targetId, status: 'published' } },
      { $group: { _id: '$rating', n: { $sum: 1 } } },
    ]);
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let count = 0;
    let sum = 0;
    for (const r of rows) {
      distribution[r._id] = r.n;
      count += r.n;
      sum += r._id * r.n;
    }
    return { average: count ? Math.round((sum / count) * 100) / 100 : 0, count, distribution };
  }

  /** Flagging only moves published reviews to the moderation queue; it never re-opens hidden ones. */
  async flag(id: string) {
    const review = found(await this.reviews.findOneAndUpdate({ _id: id, status: 'published' }, { status: 'flagged' }, { returnDocument: 'after' }).lean(), 'Review');
    await this.refreshRating(review);
    return { id: String(review._id), status: review.status };
  }

  /* ------------------------------------------------------------------- me */

  async create(user: AuthUser, dto: CreateReviewDto) {
    const organizationId = await this.resolveTarget(dto.targetType, dto.targetId);
    if (await this.reviews.exists({ userId: user.id, targetType: dto.targetType, targetId: dto.targetId })) {
      throw new ConflictException('You have already reviewed this');
    }
    const verified = await this.isVerified(user.id, dto.targetType, dto.targetId);
    const review = await this.reviews.create({
      targetType: dto.targetType,
      targetId: dto.targetId,
      organizationId: organizationId ?? undefined,
      userId: user.id,
      author: user.name,
      rating: dto.rating,
      title: dto.title,
      body: dto.body,
      ride: dto.ride ?? null,
      verified,
    });
    await this.refreshRating(review);
    return review.toObject();
  }

  async update(user: AuthUser, id: string, dto: UpdateReviewDto) {
    const review = found(await this.reviews.findOneAndUpdate({ _id: id, userId: user.id }, dto, { returnDocument: 'after', runValidators: true }).lean(), 'Review');
    await this.refreshRating(review);
    return review;
  }

  async remove(user: AuthUser, id: string) {
    const review = found(await this.reviews.findOneAndDelete({ _id: id, userId: user.id }).lean(), 'Review');
    await this.refreshRating(review);
    return { deleted: true };
  }

  /* ------------------------------------------------------------------ org */

  listForOrg(t: TenantContext, q: AdminReviewQueryDto) {
    const filter: Record<string, unknown> = { organizationId: oid(t.organizationId) };
    if (q.status) filter.status = q.status;
    return paginate(this.reviews, filter, q, { select: '-userId' });
  }

  async respond(t: TenantContext, id: string, dto: OrgReviewResponseDto) {
    return found(
      await this.reviews
        .findOneAndUpdate({ _id: id, organizationId: oid(t.organizationId) }, { response: { text: dto.text, at: new Date() } }, { returnDocument: 'after' })
        .select('-userId')
        .lean(),
      'Review',
    );
  }

  /* ---------------------------------------------------------------- admin */

  adminList(q: AdminReviewQueryDto) {
    return paginate(this.reviews, q.status ? { status: q.status } : {}, q, { searchFields: ['title', 'body', 'author'] });
  }

  async moderate(user: AuthUser, id: string, dto: ModerateReviewDto) {
    const review = found(await this.reviews.findByIdAndUpdate(id, { status: dto.status }, { returnDocument: 'after' }).lean(), 'Review');
    await this.refreshRating(review);
    await this.audit.log({
      actor: user,
      organizationId: review.organizationId ? String(review.organizationId) : null,
      action: 'review.moderate',
      entity: 'Review',
      entityId: id,
      data: { status: dto.status },
    });
    return review;
  }

  /* -------------------------------------------------------------- helpers */

  /** Throws 404 unless the target exists; returns the owning organization (null for platform catalog models). */
  private async resolveTarget(type: ReviewTarget, id: string): Promise<Types.ObjectId | null> {
    let doc: { organizationId?: Types.ObjectId } | null;
    switch (type) {
      case 'product':
        doc = await this.products.findOne({ _id: id, status: 'active' }).select('organizationId').lean();
        break;
      case 'model':
        doc = (await this.models.exists({ _id: id })) ? {} : null;
        break;
      case 'branch':
        doc = await this.branches.findById(id).select('organizationId').lean();
        break;
      case 'experience':
        doc = await this.experiences.findById(id).select('organizationId').lean();
        break;
    }
    if (!doc) throw new NotFoundException('Review target not found');
    return doc.organizationId ?? null;
  }

  private async isVerified(userId: string, type: ReviewTarget, id: string): Promise<boolean> {
    if (type === 'product') return !!(await this.orders.exists({ customerId: userId, status: { $in: PAID_ORDER }, 'items.productId': id }));
    if (type === 'model') return !!(await this.bookings.exists({ customerId: userId, modelId: id, status: { $in: DONE_BOOKING } }));
    if (type === 'branch') return !!(await this.bookings.exists({ customerId: userId, branchId: id, status: { $in: DONE_BOOKING } }));
    return false;
  }

  /** Keeps Product.ratingAvg / ratingCount in step with published reviews. */
  private async refreshRating(review: { targetType: string; targetId: string }) {
    if (review.targetType !== 'product') return;
    const [row] = await this.reviews.aggregate<{ avg: number; n: number }>([
      { $match: { targetType: 'product', targetId: review.targetId, status: 'published' } },
      { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
    ]);
    await this.products.updateOne({ _id: review.targetId }, { ratingAvg: row ? Math.round(row.avg * 100) / 100 : 0, ratingCount: row?.n ?? 0 });
  }
}
