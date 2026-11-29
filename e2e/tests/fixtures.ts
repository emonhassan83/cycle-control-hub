import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { API_PORT, GATEWAY_SECRET } from '../playwright.config';

export const API = `http://localhost:${API_PORT}/api/v1`;
export const PASSWORD = 'Password123';
export const USERS = {
  admin: 'admin@cyclehub.example',
  owner: 'owner@ironhorizon.example',
  owner2: 'hello@blueridgerides.example',
  staff: 'riley@ironhorizon.example',
  mechanic: 'sam@ironhorizon.example',
  customer: 'jordan@example.com',
  customer2: 'samira@example.com',
} as const;
export type Persona = keyof typeof USERS;

let ipCounter = 0;
/**
 * A distinct client IP per test. The API rate-limits logins per client IP (10/min); the Next.js
 * gateway forwards the browser's X-Forwarded-For, so parallel tests don't share one bucket.
 */
function freshIp(workerIndex: number) {
  ipCounter += 1;
  return `10.${(workerIndex % 250) + 1}.${Math.floor(ipCounter / 250) % 250}.${(ipCounter % 250) + 1}`;
}

/** Unique suffix for records a test creates (the database is shared by all projects in a run). */
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Thin API client used to arrange test data; calls the API directly as one client IP. */
export class Api {
  constructor(
    private readonly req: APIRequestContext,
    private readonly ip: string,
  ) {}

  private headers(token?: string) {
    return {
      'X-Gateway-Secret': GATEWAY_SECRET,
      'X-Client-IP': this.ip,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  async call<T = any>(method: string, path: string, opts: { token?: string; body?: unknown; expect?: number } = {}): Promise<T> {
    const res = await this.req.fetch(`${API}${path}`, { method, headers: this.headers(opts.token), data: opts.body });
    const json = await res.json().catch(() => null);
    const want = opts.expect;
    if (want ? res.status() !== want : !res.ok()) {
      throw new Error(`${method} ${path} → ${res.status()} ${JSON.stringify(json)?.slice(0, 300)}`);
    }
    return json?.data as T;
  }

  async login(email: string, password = PASSWORD): Promise<string> {
    const data = await this.call<{ accessToken: string }>('POST', '/auth/login', { body: { email, password } });
    return data.accessToken;
  }

  /** A brand-new customer old enough to rent, with a licence on file. */
  async newCustomer(label = 'Rider') {
    const email = `e2e-${uid()}@example.com`;
    const name = `E2E ${label} ${uid().slice(-4)}`;
    await this.call('POST', '/auth/register', { body: { name, email, password: PASSWORD } });
    const token = await this.login(email);
    const licence = `CO-E2E-${uid().slice(-6).toUpperCase()}`;
    await this.call('PATCH', '/me/profile', { token, body: { name, phone: '+1 303 555 0199', dateOfBirth: '1990-04-12' } });
    await this.call('PUT', '/me/licence', { token, body: { number: licence, state: 'CO', expiresAt: '2030-01-31' } });
    return { email, name, token, licence };
  }

  /**
   * A paid (confirmed) rental at the given branch for a fresh customer, on random future dates so
   * parallel tests don't compete for the same unit-days.
   */
  async confirmedBooking(branchSlug: string) {
    const customer = await this.newCustomer('Renter');
    const results = await this.call<any[]>('GET', `/rentals/search?location=${branchSlug}`);
    const offers = results.filter((r) => r.offer.unitsAvailable > 0).sort((a, b) => b.offer.unitsAvailable - a.offer.unitsAvailable);
    if (!offers.length) throw new Error(`no rental offers at ${branchSlug}`);
    const offer = await this.call<any>('GET', `/rentals/offers/${offers[0].offer.id}`);
    const pickupTime = offer.rules.pickupTimes[0];
    for (let attempt = 0; attempt < 8; attempt++) {
      const startIn = 20 + Math.floor(Math.random() * 300);
      const start = day(startIn);
      const end = day(startIn + 2);
      const res = await this.req.fetch(`${API}/me/bookings`, {
        method: 'POST',
        headers: this.headers(customer.token),
        data: { rateId: offers[0].offer.id, start, end, pickupTime, insurance: 'basic', acceptAgreement: true },
      });
      if (res.status() === 409) continue; // those days were taken by a parallel test
      const json = await res.json();
      if (!res.ok()) throw new Error(`booking failed ${res.status()} ${JSON.stringify(json).slice(0, 300)}`);
      const booking = json.data.booking ?? json.data;
      const paymentId = json.data.paymentId ?? json.data.payment?.id;
      await this.call('POST', `/payments/${paymentId}/simulate`, { token: customer.token, body: { outcome: 'succeeded' } });
      return { customer, booking, reference: booking.reference as string };
    }
    throw new Error('could not find free rental dates');
  }
}

export const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** Signs in through the real login form and waits for the portal or the `next` page. */
export async function signIn(page: Page, who: Persona | { email: string }, next?: string) {
  const email = typeof who === 'string' ? USERS[who] : who.email;
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 45_000 }), page.locator('button[type=submit]').click()]);
}

type Fixtures = { api: Api; consoleErrors: string[] };

export const test = base.extend<Fixtures>({
  // Each test acts from its own client IP, for the browser and for direct API calls.
  context: async ({ context }, use, info) => {
    await context.setExtraHTTPHeaders({ 'X-Forwarded-For': freshIp(info.workerIndex) });
    await use(context);
  },
  api: async ({ playwright }, use, info) => {
    const req = await playwright.request.newContext();
    await use(new Api(req, freshIp(info.workerIndex + 100)));
    await req.dispose();
  },
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    // WebKit reports Next.js link prefetches (`?_rsc=`) cancelled by a navigation as page errors
    // ("... due to access control checks"); they are aborted background fetches, not app errors.
    const abortedPrefetch = (t: string) => /_rsc=/.test(t) && /access control checks/.test(t);
    page.on('pageerror', (e) => {
      if (!abortedPrefetch(e.message)) errors.push(`pageerror: ${e.message}`);
    });
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      // Expected 404 resources on not-found pages are asserted by the tests themselves.
      if (/status of 404/.test(text) || abortedPrefetch(text)) return;
      errors.push(`console: ${text}`);
    });
    await use(errors);
  },
});

export { expect };

/** The record is hidden: the app's 404 page or a portal "not found" state. */
export async function expectNotFound(page: Page) {
  await expect(page.getByText(/wrong turn|could(n't| not) find|not found/i).first()).toBeVisible();
}
