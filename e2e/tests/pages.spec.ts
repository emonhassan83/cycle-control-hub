import { expect, signIn, test, type Persona } from './fixtures';
import type { Page } from '@playwright/test';

/** Primary pages per role: they must render, log no errors and not scroll sideways. */
const PAGES: Record<Persona | 'anon', string[]> = {
  anon: [
    '/', '/rentals', 'RENTAL_DETAIL', '/rentals/location/denver', '/experiences', '/experiences/blue-ridge-parkway',
    '/locations', '/motorcycles', '/motorcycles/finder', '/compare', '/parts', '/parts/p/nordvik-ridgeline-gloves',
    '/parts/brand/apex-moto-works', '/parts/category/luggage', '/deals', '/membership', '/service', '/for-business', '/help',
    '/legal/terms', '/cart', '/login', '/register', '/forgot-password',
  ],
  customer: ['/account', '/account/rentals', '/account/orders', '/account/garage', '/account/service', '/account/wishlist', '/account/membership', '/account/billing', '/account/company', '/account/profile', '/checkout'],
  owner: [
    '/business', '/business/analytics', '/business/branches', '/business/finance', '/business/fleet', '/business/listings', '/business/listings/new',
    '/business/maintenance', '/business/orders', '/business/rentals', '/business/rentals/calendar', '/business/rentals/rates', '/business/settings',
    '/business/stock', '/business/subscription', '/business/suppliers', '/business/team',
  ],
  staff: ['/staff', '/staff/bookings', '/staff/customers', '/staff/handover', '/staff/inventory', '/staff/orders', '/staff/tasks'],
  mechanic: ['/mechanic', '/mechanic/history', '/mechanic/parts', '/mechanic/schedule'],
  admin: ['/admin', '/admin/businesses', '/admin/users', '/admin/catalog', '/admin/payments', '/admin/subscriptions', '/admin/commissions', '/admin/reports', '/admin/reviews', '/admin/audit-log', '/admin/settings'],
  owner2: [],
  customer2: [],
};

async function check(page: Page, path: string, errors: string[]) {
  errors.length = 0;
  const res = await page.goto(path, { waitUntil: 'load' });
  expect(res?.status(), `${path} status`).toBeLessThan(400);
  await expect(page.locator('main').first(), `${path} main`).toBeVisible();
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${path} horizontal overflow (px)`).toBeLessThanOrEqual(1);
  expect(errors, `${path} console errors`).toEqual([]);
}

for (let [role, paths] of Object.entries(PAGES)) {
  if (!paths.length) continue;
  test(`pages render cleanly: ${role}`, async ({ page, api, consoleErrors }) => {
    test.setTimeout(paths.length * 20_000 + 30_000);
    const [first] = await api.call<any[]>('GET', '/rentals/search');
    paths = paths.map((p) => (p === 'RENTAL_DETAIL' ? `/rentals/${first.model.slug}` : p));
    if (role !== 'anon') await signIn(page, role as Persona);
    const failures: string[] = [];
    for (const path of paths) {
      try {
        await check(page, path, consoleErrors);
      } catch (e) {
        failures.push(`${path}: ${(e as Error).message.split('\n')[0]}`);
      }
    }
    expect(failures).toEqual([]);
  });
}
