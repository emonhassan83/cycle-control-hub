import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, type ClientSession, type Model } from 'mongoose';
import type Stripe from 'stripe';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { paginate } from '../../common/pagination.js';
import { M } from '../../database/models.js';
import type { Organization, Plan, Subscription, User } from '../../database/models.js';
import { AuditService } from '../core/audit.service.js';
import { NotificationsService } from '../core/notifications.service.js';
import type { AdminSubscriptionQueryDto, CreatePlanDto, PlanQueryDto, SubscriptionCheckoutDto, UpdatePlanDto } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';
import { idOf, StripeGateway } from './stripe.provider.js';

type Audience = 'customer' | 'business';
type Owner = { audience: 'customer'; userId: string } | { audience: 'business'; organizationId: string };

const LIVE_STATUSES = ['incomplete', 'trialing', 'active', 'past_due', 'unpaid'] as const;
/** Plan an organization falls back to when its subscription ends. */
const DEFAULT_BUSINESS_PLAN = 'starter';

/** Customer memberships and business SaaS plans on Stripe Billing (Checkout mode `subscription` + Customer Portal). */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectModel(M.Plan) private readonly plans: Model<Plan>,
    @InjectModel(M.Subscription) private readonly subscriptions: Model<Subscription>,
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.User) private readonly users: Model<User>,
    private readonly stripe: StripeGateway,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /* --------------------------------------------------------------- plans */

  listPublicPlans(q: PlanQueryDto) {
    return this.plans
      .find({ active: true, ...(q.audience ? { audience: q.audience } : {}) })
      .select('-stripePriceMonthly -stripePriceYearly')
      .sort({ audience: 1, priceMonthly: 1 })
      .lean();
  }

  adminListPlans() {
    return this.plans.find().sort({ audience: 1, priceMonthly: 1 }).lean();
  }

  async createPlan(actor: AuthUser, dto: CreatePlanDto) {
    const plan = await this.plans.create(dto);
    await this.audit.log({ actor, action: 'plan.create', entity: 'Plan', entityId: plan.code, data: { audience: dto.audience, priceMonthly: dto.priceMonthly, priceYearly: dto.priceYearly } });
    return plan.toObject();
  }

  async updatePlan(actor: AuthUser, code: string, dto: UpdatePlanDto) {
    const current = await this.plans.findOne({ code }).lean();
    if (!current) throw new NotFoundException('Plan not found');
    const update: Record<string, unknown> = Object.assign({}, dto) as Record<string, unknown>;
    // A changed price needs new Stripe prices; unset the old ones so checkout can't charge the stale amount.
    if (dto.priceMonthly !== undefined && dto.priceMonthly !== current.priceMonthly) update.stripePriceMonthly = null;
    if (dto.priceYearly !== undefined && dto.priceYearly !== current.priceYearly) update.stripePriceYearly = null;
    const plan = await this.plans.findOneAndUpdate({ code }, update, { returnDocument: 'after', runValidators: true }).lean();
    await this.audit.log({ actor, action: 'plan.update', entity: 'Plan', entityId: code, data: { fields: Object.keys(dto) } });
    return plan;
  }

  /**
   * Creates (or reuses) the Stripe Product `cyclehub_plan_<code>` and a monthly and a yearly
   * Price for the plan's current amounts. Safe to repeat: unchanged prices are kept, changed
   * ones are replaced and the old Price is archived.
   */
  async syncPlanToStripe(actor: AuthUser, code: string) {
    const stripe = this.stripe.require('Syncing plans');
    const plan = await this.plans.findOne({ code }).lean();
    if (!plan) throw new NotFoundException('Plan not found');

    const productId = `cyclehub_plan_${plan.code}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const productFields = { name: `CycleHub ${plan.name}`, description: plan.tagline || undefined, metadata: { planCode: plan.code, audience: plan.audience } };
    try {
      await stripe.products.update(productId, { ...productFields, active: true });
    } catch (err) {
      if ((err as { code?: string }).code !== 'resource_missing') throw err;
      await stripe.products.create({ id: productId, ...productFields }, { idempotencyKey: `plan-product:${productId}` });
    }

    const ensurePrice = async (interval: 'month' | 'year', amount: number, existing: string | null | undefined) => {
      if (existing) {
        const price = await stripe.prices.retrieve(existing).catch(() => null);
        if (price && price.active && price.unit_amount === amount && price.recurring?.interval === interval && idOf(price.product) === productId) return existing;
        if (price?.active) await stripe.prices.update(existing, { active: false });
      }
      const created = await stripe.prices.create(
        { product: productId, currency: 'usd', unit_amount: amount, recurring: { interval }, metadata: { planCode: plan.code, interval } },
        { idempotencyKey: `plan-price:${plan.code}:${interval}:${amount}` },
      );
      return created.id;
    };
    const stripePriceMonthly = await ensurePrice('month', plan.priceMonthly, plan.stripePriceMonthly);
    const stripePriceYearly = await ensurePrice('year', plan.priceYearly, plan.stripePriceYearly);

    const updated = await this.plans.findOneAndUpdate({ code }, { stripePriceMonthly, stripePriceYearly }, { returnDocument: 'after' }).lean();
    await this.audit.log({ actor, action: 'plan.sync_stripe', entity: 'Plan', entityId: code, data: { productId, stripePriceMonthly, stripePriceYearly } });
    return updated;
  }

  /* ------------------------------------------------------- subscriptions */

  checkoutForUser(user: AuthUser, dto: SubscriptionCheckoutDto) {
    return this.checkout({ audience: 'customer', userId: user.id }, dto, '/account/membership');
  }

  checkoutForOrg(t: TenantContext, actor: AuthUser, dto: SubscriptionCheckoutDto) {
    return this.checkout({ audience: 'business', organizationId: t.organizationId }, dto, '/business/subscription', actor);
  }

  private async checkout(owner: Owner, dto: SubscriptionCheckoutDto, returnPath: string, actor?: AuthUser) {
    const stripe = this.stripe.maybe();
    const plan = await this.plans.findOne({ code: dto.planCode, audience: owner.audience, active: true }).lean();
    if (!plan) throw new NotFoundException('Plan not found');
    if (await this.subscriptions.exists({ ...this.ownerFilter(owner), status: { $in: ['trialing', 'active', 'past_due'] as const } })) {
      throw new ConflictException('You already have a subscription. Use the billing portal to change plans.');
    }

    if (!stripe) {
      // Simulation: activate immediately so memberships and plan features can be exercised locally.
      const periodEnd = new Date();
      if (dto.interval === 'year') periodEnd.setUTCFullYear(periodEnd.getUTCFullYear() + 1);
      else periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
      const sub = await this.subscriptions.create({
        ...this.ownerFields(owner),
        planCode: plan.code,
        audience: owner.audience,
        interval: dto.interval,
        status: 'active',
        currentPeriodEnd: periodEnd,
      });
      if (owner.audience === 'business') await this.orgs.updateOne({ _id: owner.organizationId }, { planCode: plan.code });
      await this.audit.log({ actor, organizationId: owner.audience === 'business' ? owner.organizationId : null, action: 'subscription.simulate', entity: 'Subscription', entityId: String(sub._id) });
      return { checkoutUrl: null, subscriptionId: String(sub._id) };
    }

    const price = dto.interval === 'year' ? plan.stripePriceYearly : plan.stripePriceMonthly;
    if (!price) throw new BadRequestException('This plan is not available for purchase yet');
    const customer = owner.audience === 'business' ? await this.payments.ensureOrgCustomer(owner.organizationId) : await this.payments.ensureUserCustomer(owner.userId);
    const metadata = { audience: owner.audience, planCode: plan.code, interval: dto.interval, ...this.ownerMetadata(owner) };
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      client_reference_id: owner.audience === 'business' ? owner.organizationId : owner.userId,
      line_items: [{ price, quantity: 1 }],
      metadata,
      subscription_data: { metadata },
      success_url: this.payments.appUrl(`${returnPath}?checkout=success`),
      cancel_url: this.payments.appUrl(`${returnPath}?checkout=cancelled`),
    });
    return { checkoutUrl: session.url, sessionId: session.id };
  }

  getForUser(user: AuthUser) {
    return this.current({ audience: 'customer', userId: user.id });
  }

  getForOrg(t: TenantContext) {
    return this.current({ audience: 'business', organizationId: t.organizationId });
  }

  private async current(owner: Owner) {
    const filter = this.ownerFilter(owner);
    const subscription =
      (await this.subscriptions.findOne({ ...filter, status: { $in: LIVE_STATUSES } }).sort({ createdAt: -1 }).lean()) ??
      (await this.subscriptions.findOne(filter).sort({ createdAt: -1 }).lean());
    const plan = subscription ? await this.plans.findOne({ code: subscription.planCode }).select('-stripePriceMonthly -stripePriceYearly').lean() : null;
    return { subscription, plan };
  }

  async portalForUser(user: AuthUser) {
    const u = await this.users.findById(user.id).select('stripeCustomerId').lean();
    return this.portal(u?.stripeCustomerId, '/account/membership');
  }

  async portalForOrg(t: TenantContext) {
    const org = await this.orgs.findById(t.organizationId).select('stripeCustomerId').lean();
    return this.portal(org?.stripeCustomerId, '/business/subscription');
  }

  private async portal(customer: string | null | undefined, returnPath: string) {
    const stripe = this.stripe.require('The billing portal');
    if (!customer) throw new BadRequestException('There is no billing account yet; subscribe to a plan first');
    const session = await stripe.billingPortal.sessions.create({ customer, return_url: this.payments.appUrl(returnPath) });
    return { url: session.url };
  }

  adminList(q: AdminSubscriptionQueryDto) {
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.audience) filter.audience = q.audience;
    if (q.planCode) filter.planCode = q.planCode;
    return paginate(this.subscriptions, filter, q, {
      sortable: ['createdAt', 'currentPeriodEnd', 'status'],
      populate: [
        { path: 'userId', select: 'name email' },
        { path: 'organizationId', select: 'name slug' },
      ],
    });
  }

  /* --------------------------------------------------------- webhook sync */

  /** Mirrors a Stripe subscription into `Subscription` (and Organization.planCode for business plans). */
  async syncSubscription(sub: Stripe.Subscription, session: ClientSession): Promise<boolean> {
    const item = sub.items?.data?.[0];
    const priceId = item?.price?.id;
    const planByPrice = priceId
      ? await this.plans.findOne({ $or: [{ stripePriceMonthly: priceId }, { stripePriceYearly: priceId }] }).session(session).lean()
      : null;
    const planCode = planByPrice?.code ?? sub.metadata?.planCode;
    const owner = await this.resolveOwner(sub, (planByPrice?.audience as Audience | undefined) ?? (sub.metadata?.audience as Audience | undefined), session);
    if (!planCode || !owner) {
      this.logger.warn(`subscription ${sub.id}: no matching plan or owner, ignored`);
      return false;
    }

    const status = mapStatus(sub.status);
    const fields = {
      ...this.ownerFields(owner),
      planCode,
      audience: owner.audience,
      interval: item?.price?.recurring?.interval === 'year' ? 'year' : 'month',
      status,
      stripeCustomerId: idOf(sub.customer),
      currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: !!sub.cancel_at_period_end,
    };
    const previous = await this.subscriptions
      .findOneAndUpdate({ stripeSubscriptionId: sub.id }, { $set: fields }, { upsert: true, session, returnDocument: 'before' })
      .lean();

    if (owner.audience === 'business') {
      if (status === 'active' || status === 'trialing') {
        await this.orgs.updateOne({ _id: owner.organizationId }, { planCode }, { session });
      } else if (status === 'canceled' || status === 'unpaid') {
        // Only downgrade when no other live subscription keeps the org on a paid plan.
        const other = await this.subscriptions
          .exists({ organizationId: owner.organizationId, stripeSubscriptionId: { $ne: sub.id }, status: { $in: ['active', 'trialing'] as const } })
          .session(session);
        if (!other) await this.orgs.updateOne({ _id: owner.organizationId }, { planCode: DEFAULT_BUSINESS_PLAN }, { session });
      }
    }
    if (status === 'past_due' && previous?.status !== 'past_due') await this.notifyPaymentFailed(owner);
    return true;
  }

  private async resolveOwner(sub: Stripe.Subscription, audience: Audience | undefined, session: ClientSession): Promise<Owner | null> {
    const { userId, organizationId } = sub.metadata ?? {};
    if (audience === 'business' && organizationId && isValidObjectId(organizationId)) return { audience, organizationId };
    if (audience === 'customer' && userId && isValidObjectId(userId)) return { audience, userId };
    // Created outside our checkout (e.g. the dashboard): match the Stripe customer.
    const customer = idOf(sub.customer);
    if (!customer) return null;
    const org = await this.orgs.findOne({ stripeCustomerId: customer }).select('_id').session(session).lean();
    if (org) return { audience: 'business', organizationId: String(org._id) };
    const user = await this.users.findOne({ stripeCustomerId: customer }).select('_id').session(session).lean();
    return user ? { audience: 'customer', userId: String(user._id) } : null;
  }

  private async notifyPaymentFailed(owner: Owner) {
    const input = {
      kind: 'billing' as const,
      title: 'Subscription payment failed',
      body: 'We could not charge your card for your CycleHub plan. Update your payment method to keep your plan active.',
      email: true,
    };
    if (owner.audience === 'business') {
      await this.notifications.notifyOrganization(owner.organizationId, ['owner'], { ...input, link: '/business/subscription' });
    } else {
      await this.notifications.notify({ ...input, userId: owner.userId, link: '/account/membership' });
    }
  }

  private ownerFilter(owner: Owner) {
    return owner.audience === 'business' ? ({ audience: 'business', organizationId: owner.organizationId } as const) : ({ audience: 'customer', userId: owner.userId } as const);
  }

  private ownerFields(owner: Owner) {
    return owner.audience === 'business' ? { organizationId: owner.organizationId } : { userId: owner.userId };
  }

  private ownerMetadata(owner: Owner): Record<string, string> {
    return owner.audience === 'business' ? { organizationId: owner.organizationId } : { userId: owner.userId };
  }
}

const STATUS_MAP: Record<string, 'incomplete' | 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid'> = {
  trialing: 'trialing',
  active: 'active',
  past_due: 'past_due',
  unpaid: 'unpaid',
  incomplete: 'incomplete',
  canceled: 'canceled',
  incomplete_expired: 'canceled',
  paused: 'past_due',
};

const mapStatus = (s: Stripe.Subscription.Status) => STATUS_MAP[s] ?? 'incomplete';
