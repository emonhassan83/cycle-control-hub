import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import type { AuthUser, TenantContext } from '../../common/access.js';
import { CurrentUser, Permissions, Public, Roles, Tenant } from '../../common/decorators.js';
import { ObjectIdPipe } from '../../common/http.js';
import { PaginationQueryDto } from '../../common/pagination.js';
import { BillingService } from './billing.service.js';
import { ConnectService } from './connect.service.js';
import { FinanceService } from './finance.service.js';
import {
  AdminPaymentQueryDto,
  AdminRefundQueryDto,
  AdminSubscriptionQueryDto,
  CreatePlanDto,
  MyPaymentQueryDto,
  OrgTransactionQueryDto,
  PlanQueryDto,
  SimulatePaymentDto,
  SubscriptionCheckoutDto,
  UpdatePlanDto,
  WebhookEventQueryDto,
} from './payments.dto.js';
import { PaymentsService } from './payments.service.js';
import { StripeGateway } from './stripe.provider.js';
import { WebhooksService } from './webhooks.service.js';

const ORG_HEADER = { name: 'X-Organization-Id', required: false, description: 'Only needed when the caller belongs to several organizations' };

@ApiTags('Payments')
@ApiBearerAuth()
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly webhooks: WebhooksService,
    private readonly billing: BillingService,
    private readonly finance: FinanceService,
    private readonly gateway: StripeGateway,
  ) {}

  /** Stripe → API. Signature-verified against the raw body; throttling would drop retries. */
  @Public()
  @SkipThrottle()
  @ApiExcludeEndpoint()
  @Post('payments/webhook')
  @HttpCode(200)
  webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) {
    const event = this.webhooks.verify(req.rawBody, signature);
    return this.webhooks.handle(event);
  }

  @Public()
  @Get('payments/config')
  @ApiOperation({ summary: 'How payments run: `stripe` (test mode), `simulation` (local dev) or `disabled`' })
  config() {
    return { mode: this.gateway.mode, currency: 'usd' };
  }

  @Post('payments/:id/simulate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Simulation mode only: settle your pending payment as succeeded or expired (404 when Stripe is live)' })
  simulate(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string, @Body() dto: SimulatePaymentDto) {
    return this.payments.simulate(id, user, dto.outcome);
  }

  @Get('me/payments')
  @ApiOperation({ summary: 'Your payments' })
  myPayments(@CurrentUser() user: AuthUser, @Query() q: MyPaymentQueryDto) {
    return this.finance.myPayments(user, q);
  }

  @Get('me/payments/:id')
  @ApiOperation({ summary: 'One of your payments' })
  myPayment(@CurrentUser() user: AuthUser, @Param('id', ObjectIdPipe) id: string) {
    return this.finance.myPayment(user, id);
  }

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'Active membership (customer) and SaaS (business) plans' })
  plans(@Query() q: PlanQueryDto) {
    return this.billing.listPublicPlans(q);
  }

  @Get('me/subscription')
  @ApiOperation({ summary: 'Your membership and its plan' })
  mySubscription(@CurrentUser() user: AuthUser) {
    return this.billing.getForUser(user);
  }

  @Post('me/subscription/checkout')
  @ApiOperation({ summary: 'Start a membership checkout (Stripe Checkout, mode subscription)' })
  myCheckout(@CurrentUser() user: AuthUser, @Body() dto: SubscriptionCheckoutDto) {
    return this.billing.checkoutForUser(user, dto);
  }

  @Post('me/subscription/portal')
  @HttpCode(200)
  @ApiOperation({ summary: 'Stripe Customer Portal link to manage your membership' })
  myPortal(@CurrentUser() user: AuthUser) {
    return this.billing.portalForUser(user);
  }
}

@ApiTags('Business · Finance')
@ApiBearerAuth()
@ApiHeader(ORG_HEADER)
@Controller('org')
export class OrgPaymentsController {
  constructor(
    private readonly billing: BillingService,
    private readonly connect: ConnectService,
    private readonly finance: FinanceService,
  ) {}

  @Get('subscription')
  @Permissions('finance:read')
  @ApiOperation({ summary: 'The organization’s SaaS plan subscription' })
  subscription(@Tenant() t: TenantContext) {
    return this.billing.getForOrg(t);
  }

  @Post('subscription/checkout')
  @Permissions('billing:manage')
  @ApiOperation({ summary: 'Start a business plan checkout (Stripe Checkout, mode subscription)' })
  checkout(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser, @Body() dto: SubscriptionCheckoutDto) {
    return this.billing.checkoutForOrg(t, user, dto);
  }

  @Post('subscription/portal')
  @HttpCode(200)
  @Permissions('billing:manage')
  @ApiOperation({ summary: 'Stripe Customer Portal link to manage the business plan' })
  portal(@Tenant() t: TenantContext) {
    return this.billing.portalForOrg(t);
  }

  @Post('payouts/connect')
  @HttpCode(200)
  @Permissions('billing:manage')
  @ApiOperation({ summary: 'Create the Stripe Connect Express account (once) and get an onboarding link' })
  connectAccount(@Tenant() t: TenantContext, @CurrentUser() user: AuthUser) {
    return this.connect.onboard(t, user);
  }

  @Get('payouts/account')
  @Permissions('finance:read')
  @ApiOperation({ summary: 'Connect status, effective commission and payout totals' })
  account(@Tenant() t: TenantContext) {
    return this.connect.account(t);
  }

  @Get('payouts')
  @Permissions('finance:read')
  @ApiOperation({ summary: 'Payout shares per payment (gross, fee, net, transfer status, refunded)' })
  payouts(@Tenant() t: TenantContext, @Query() q: PaginationQueryDto) {
    return this.finance.orgPayouts(t, q);
  }

  @Get('transactions')
  @Permissions('finance:read')
  @ApiOperation({ summary: 'Unified ledger: rentals, orders, services, refunds (negative) and payouts — cents' })
  transactions(@Tenant() t: TenantContext, @Query() q: OrgTransactionQueryDto) {
    return this.finance.orgTransactions(t, q);
  }
}

@ApiTags('Admin · Payments')
@ApiBearerAuth()
@Roles('super_admin')
@Controller('admin')
export class AdminPaymentsController {
  constructor(
    private readonly finance: FinanceService,
    private readonly billing: BillingService,
  ) {}

  @Get('payments')
  payments(@Query() q: AdminPaymentQueryDto) {
    return this.finance.adminPayments(q);
  }

  @Get('payments/:id')
  payment(@Param('id', ObjectIdPipe) id: string) {
    return this.finance.adminPayment(id);
  }

  @Get('refunds')
  refunds(@Query() q: AdminRefundQueryDto) {
    return this.finance.adminRefunds(q);
  }

  @Get('webhook-events')
  @ApiOperation({ summary: 'Stripe webhook log (filter `status=failed` to find stuck events)' })
  webhookEvents(@Query() q: WebhookEventQueryDto) {
    return this.finance.adminWebhookEvents(q);
  }

  @Get('plans')
  plans() {
    return this.billing.adminListPlans();
  }

  @Post('plans')
  createPlan(@CurrentUser() user: AuthUser, @Body() dto: CreatePlanDto) {
    return this.billing.createPlan(user, dto);
  }

  @Patch('plans/:code')
  @ApiOperation({ summary: 'Update a plan; a changed price unsets its Stripe price until re-synced' })
  updatePlan(@CurrentUser() user: AuthUser, @Param('code') code: string, @Body() dto: UpdatePlanDto) {
    return this.billing.updatePlan(user, code, dto);
  }

  @Post('plans/:code/sync-stripe')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create/refresh the Stripe Product and monthly/yearly Prices for a plan (idempotent)' })
  syncPlan(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.billing.syncPlanToStripe(user, code);
  }

  @Get('subscriptions')
  subscriptions(@Query() q: AdminSubscriptionQueryDto) {
    return this.billing.adminList(q);
  }
}
