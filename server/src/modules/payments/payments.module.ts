import { Global, Module } from '@nestjs/common';
import { BillingService } from './billing.service.js';
import { ConnectService } from './connect.service.js';
import { FinanceService } from './finance.service.js';
import { AdminPaymentsController, OrgPaymentsController, PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { StripeGateway, stripeProvider } from './stripe.provider.js';
import { WebhooksService } from './webhooks.service.js';

/**
 * Stripe payments (task 2.11): checkout, webhooks, refunds, deposits, Billing and Connect.
 * Global: rentals, orders and maintenance inject PaymentsService.
 */
@Global()
@Module({
  controllers: [PaymentsController, OrgPaymentsController, AdminPaymentsController],
  providers: [stripeProvider, StripeGateway, PaymentsService, BillingService, ConnectService, FinanceService, WebhooksService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
