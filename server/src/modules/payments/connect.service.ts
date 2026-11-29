import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Types, type ClientSession, type Model } from 'mongoose';
import type Stripe from 'stripe';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { M } from '../../database/models.js';
import type { Organization, Payment } from '../../database/models.js';
import { AuditService } from '../core/audit.service.js';
import { PaymentsService } from './payments.service.js';
import { isSimulatedId, StripeGateway } from './stripe.provider.js';

export type ConnectStatus = 'not_started' | 'pending' | 'active' | 'restricted';

/** Organization status for a Connect account: payable only once Stripe enables charges and payouts. */
export function connectStatusOf(account: Pick<Stripe.Account, 'charges_enabled' | 'payouts_enabled' | 'requirements'>): ConnectStatus {
  if (account.charges_enabled && account.payouts_enabled) return 'active';
  if (account.requirements?.past_due?.length || account.requirements?.disabled_reason) return 'restricted';
  return 'pending';
}

/** Stripe Connect (Express) onboarding for businesses, so CycleHub can transfer their payouts (Q4). */
@Injectable()
export class ConnectService {
  constructor(
    @InjectModel(M.Organization) private readonly orgs: Model<Organization>,
    @InjectModel(M.Payment) private readonly payments: Model<Payment>,
    private readonly stripe: StripeGateway,
    private readonly paymentsService: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Creates the organization's Express account once and returns a fresh onboarding link
   * (links are single-use and short-lived, so the client calls this every time).
   * In simulation mode the organization is marked connected with a local account id.
   */
  async onboard(t: TenantContext, actor: AuthUser) {
    const stripe = this.stripe.maybe();
    const org = await this.orgs.findById(t.organizationId).select('name email stripeAccountId stripeConnectStatus').lean();
    if (!org) throw new NotFoundException('Organization not found');

    if (!stripe) {
      const accountId = isSimulatedId(org.stripeAccountId) ? org.stripeAccountId! : `sim_acct_${t.organizationId}`;
      await this.orgs.updateOne({ _id: org._id }, { stripeAccountId: accountId, stripeConnectStatus: 'active' });
      await this.audit.log({ actor, organizationId: t.organizationId, action: 'connect.simulate', entity: 'Organization', entityId: t.organizationId });
      return { url: null, accountId, status: 'active' as ConnectStatus };
    }

    let accountId = org.stripeAccountId && !isSimulatedId(org.stripeAccountId) ? org.stripeAccountId : null;
    let status = (org.stripeConnectStatus ?? 'not_started') as ConnectStatus;
    if (!accountId) {
      const account = await stripe.accounts.create(
        {
          type: 'express',
          country: 'US',
          email: org.email,
          capabilities: { transfers: { requested: true }, card_payments: { requested: true } },
          metadata: { organizationId: t.organizationId },
        },
        { idempotencyKey: `connect:${t.organizationId}` },
      );
      accountId = account.id;
      status = 'pending';
      await this.orgs.updateOne({ _id: org._id }, { stripeAccountId: accountId, stripeConnectStatus: status });
      await this.audit.log({ actor, organizationId: t.organizationId, action: 'connect.create_account', entity: 'Organization', entityId: t.organizationId });
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      type: 'account_onboarding',
      refresh_url: this.paymentsService.appUrl('/business/finance?connect=refresh'),
      return_url: this.paymentsService.appUrl('/business/finance?connect=return'),
    });
    return { url: link.url, accountId, status };
  }

  /** Connect status plus payout totals for the finance dashboard. */
  async account(t: TenantContext) {
    const org = await this.orgs.findById(t.organizationId).select('stripeAccountId stripeConnectStatus commissionBps planCode').lean();
    if (!org) throw new NotFoundException('Organization not found');
    const bps = await this.paymentsService.commissionBps([t.organizationId]);
    const orgId = new Types.ObjectId(t.organizationId);
    const totals = await this.payments.aggregate<{ _id: string; net: number; fee: number; gross: number; count: number }>([
      { $match: { 'transfers.organizationId': orgId, status: { $in: ['succeeded', 'partially_refunded', 'refunded'] } } },
      { $unwind: '$transfers' },
      { $match: { 'transfers.organizationId': orgId } },
      { $group: { _id: '$transfers.status', net: { $sum: '$transfers.net' }, fee: { $sum: '$transfers.fee' }, gross: { $sum: '$transfers.gross' }, count: { $sum: 1 } } },
    ]);
    const byStatus = Object.fromEntries(totals.map(({ _id, ...rest }) => [_id, rest]));
    return {
      connected: !!org.stripeAccountId,
      stripeConnectStatus: org.stripeConnectStatus,
      commissionBps: bps.get(t.organizationId),
      /** Net per transfer status: `paid` reached Stripe, `skipped`/`failed` are still owed by the platform. */
      totals: byStatus,
    };
  }

  /** `account.updated` webhook: mirrors onboarding progress onto the organization. */
  async syncAccount(account: Stripe.Account, session: ClientSession): Promise<boolean> {
    const status = connectStatusOf(account);
    const res = await this.orgs.updateOne({ stripeAccountId: account.id }, { stripeConnectStatus: status }, { session });
    if (res.matchedCount) return true;
    // The account id may not be stored yet if the webhook beat our own write.
    const orgId = account.metadata?.organizationId;
    if (!orgId || !isValidObjectId(orgId)) return false;
    const linked = await this.orgs.updateOne({ _id: orgId, stripeAccountId: null }, { stripeAccountId: account.id, stripeConnectStatus: status }, { session });
    return linked.matchedCount > 0;
  }
}
