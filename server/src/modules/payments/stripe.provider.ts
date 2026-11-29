import { Inject, Injectable, NotFoundException, ServiceUnavailableException, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type { Env } from '../../config/env.js';

export const STRIPE_CLIENT = Symbol('STRIPE_CLIENT');

/** The Stripe client, or null when STRIPE_SECRET_KEY is not set (env.ts only accepts sk_test_ keys). */
export const stripeProvider: Provider = {
  provide: STRIPE_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService<Env, true>) => {
    const key = config.get('STRIPE_SECRET_KEY', { infer: true });
    return key ? new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: 'CycleHub' } }) : null;
  },
};

/**
 * Resolves how payments run:
 * - `stripe`: a test key is configured.
 * - `simulation`: no key outside production. Checkouts have no URL and are settled through
 *   `POST /payments/:id/simulate`; refunds and deposits succeed locally.
 * - `disabled`: production without a key; every payment call is a 503.
 */
@Injectable()
export class StripeGateway {
  readonly mode: 'stripe' | 'simulation' | 'disabled';

  constructor(
    @Inject(STRIPE_CLIENT) private readonly client: Stripe | null,
    config: ConfigService<Env, true>,
  ) {
    this.mode = client ? 'stripe' : config.get('NODE_ENV', { infer: true }) === 'production' ? 'disabled' : 'simulation';
  }

  get simulation() {
    return this.mode === 'simulation';
  }

  /** The Stripe client, or null in simulation mode. Throws 503 when payments are disabled. */
  maybe(): Stripe | null {
    if (this.mode === 'disabled') throw new ServiceUnavailableException('Payments are not configured');
    return this.client;
  }

  /** The Stripe client; 503 when payments run without Stripe (features that cannot be simulated). */
  require(feature = 'This feature'): Stripe {
    if (this.mode === 'disabled') throw new ServiceUnavailableException('Payments are not configured');
    if (!this.client) throw new ServiceUnavailableException(`${feature} requires STRIPE_SECRET_KEY`);
    return this.client;
  }

  /** Guard for simulation-only routes: they do not exist when Stripe is live. */
  assertSimulation() {
    if (!this.simulation) throw new NotFoundException();
  }
}

/** A Stripe id from an expandable field (`string | { id }`). */
export const idOf = (v: string | { id: string } | null | undefined): string | null => (v == null ? null : typeof v === 'string' ? v : v.id);

/** Ids created in simulation mode; never sent to Stripe. */
export const isSimulatedId = (id: string | null | undefined) => !!id && id.startsWith('sim_');
