import { Injectable, Logger } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

export type PaymentPurpose = 'order' | 'booking' | 'work_order';

/** Plain view of a Payment document passed to hooks. */
export interface PaymentRecord {
  _id: unknown;
  purpose: PaymentPurpose | 'subscription';
  customerId: unknown;
  orderIds?: unknown[];
  bookingId?: unknown;
  workOrderId?: unknown;
  amount: number;
  status: string;
  stripePaymentIntentId?: string | null;
}

export interface PaymentHookHandlers {
  /** Payment captured. Runs inside the webhook's transaction; must be idempotent. */
  succeeded(payment: PaymentRecord, session: ClientSession): Promise<void>;
  /** Checkout expired or failed before payment: release holds (stock, day locks). Idempotent. */
  expired(payment: PaymentRecord, session: ClientSession): Promise<void>;
  /** A refund succeeded (`amount` cents). Idempotent per refund id. */
  refunded?(payment: PaymentRecord, refund: { refundId: string; amount: number; orderId?: string; bookingId?: string }, session: ClientSession): Promise<void>;
}

/**
 * Decouples payments from the domains it settles. Rentals, orders and maintenance register
 * handlers in `onModuleInit`; the payments module calls them when Stripe reports an outcome.
 * This avoids circular module imports (domains call PaymentsService, payments calls back here).
 */
@Injectable()
export class PaymentHooks {
  private readonly logger = new Logger(PaymentHooks.name);
  private readonly handlers = new Map<PaymentPurpose, PaymentHookHandlers>();

  register(purpose: PaymentPurpose, handlers: PaymentHookHandlers) {
    if (this.handlers.has(purpose)) throw new Error(`Payment hooks for "${purpose}" registered twice`);
    this.handlers.set(purpose, handlers);
  }

  get(purpose: PaymentPurpose): PaymentHookHandlers | undefined {
    const h = this.handlers.get(purpose);
    if (!h) this.logger.warn(`No payment hooks registered for "${purpose}"`);
    return h;
  }
}
