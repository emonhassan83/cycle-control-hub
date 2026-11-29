import { day, expect, signIn, test } from './fixtures';
import type { Page } from '@playwright/test';

/** Steps through the booking form (it starts later when dates are in the URL) to "Review & pay". */
async function toReview(page: Page) {
  const review = page.getByRole('heading', { name: 'Review & pay' });
  for (let i = 0; i < 3 && !(await review.isVisible()); i++) {
    await page.getByRole('button', { name: /^continue$/i }).click();
  }
  await expect(review).toBeVisible();
}

test.describe('customer journeys', () => {
  test('parts order: cart → checkout with coupon → test payment → paid invoice', async ({ page, api, consoleErrors }) => {
    const customer = await api.newCustomer('Shopper');
    await signIn(page, { email: customer.email });

    await page.goto('/parts/p/nordvik-ridgeline-gloves');
    await page.getByRole('button', { name: /add to cart/i }).first().click();
    await page.goto('/cart');
    await expect(page.getByText(/Ridgeline/i).first()).toBeVisible();

    await page.goto('/checkout');
    await page.locator('input[name=mode][value=pickup]').check();
    await page.getByPlaceholder('Coupon code').fill('WELCOME10');
    await page.getByRole('button', { name: /^apply$/i }).click();
    await expect(page.getByText('WELCOME10').first()).toBeVisible();
    await page.locator('label', { hasText: 'I agree to the' }).locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: /place order/i }).click();

    await expect(page).toHaveURL(/\/checkout\/pay\//, { timeout: 45_000 });
    await expect(page.getByText(/amount due/i)).toBeVisible();
    await page.getByRole('button', { name: /^pay /i }).click();
    await expect(page).toHaveURL(/\/checkout\/success/, { timeout: 45_000 });
    await expect(page.getByText(/payment received/i)).toBeVisible();

    await page.goto('/account/billing');
    await expect(page.getByText(/paid/i).first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('cancelling the test payment leaves the order unpaid', async ({ page, api }) => {
    const customer = await api.newCustomer('Undecided');
    await signIn(page, { email: customer.email });
    await page.goto('/parts/p/nordvik-ridgeline-gloves');
    await page.getByRole('button', { name: /add to cart/i }).first().click();
    await page.goto('/checkout');
    await page.locator('input[name=mode][value=pickup]').check();
    await page.locator('label', { hasText: 'I agree to the' }).locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: /place order/i }).click();
    await expect(page).toHaveURL(/\/checkout\/pay\//, { timeout: 45_000 });
    await page.getByRole('button', { name: /^cancel$/i }).click();
    await expect(page).toHaveURL(/\/cart/);

    const payments = await api.call<any[]>('GET', '/me/payments', { token: customer.token });
    expect(payments[0].status).not.toBe('succeeded');
  });

  test('rental: book → pay → confirmed → cancel with refund', async ({ page, api, consoleErrors }) => {
    const customer = await api.newCustomer('Traveller');
    const results = await api.call<any[]>('GET', '/rentals/search?location=asheville');
    const offer = results.sort((a, b) => b.offer.unitsAvailable - a.offer.unitsAvailable)[0].offer;
    const startIn = 30 + Math.floor(Math.random() * 300);

    await signIn(page, { email: customer.email });
    await page.goto(`/rentals/book?offer=${offer.id}&start=${day(startIn)}&end=${day(startIn + 3)}`);
    await toReview(page);
    await page.locator('label', { hasText: 'I have read and accept the' }).locator('input[type=checkbox]').check();
    await page.getByRole('button', { name: /continue to payment/i }).click();

    await expect(page).toHaveURL(/\/checkout\/pay\//, { timeout: 45_000 });
    await page.getByRole('button', { name: /^pay /i }).click();
    await expect(page).toHaveURL(/\/rentals\/book\/success/, { timeout: 45_000 });
    await expect(page.getByText(/booking confirmed/i)).toBeVisible();

    const bookings = await api.call<any[]>('GET', '/me/bookings', { token: customer.token });
    const ref = bookings[0].reference;
    expect(bookings[0].status).toBe('confirmed');

    await page.goto(`/account/rentals/${ref}`);
    await page.getByRole('button', { name: /cancel rental/i }).click();
    await page.locator('.ant-modal').getByRole('button', { name: /cancel rental|confirm|yes/i }).last().click();
    await expect.poll(async () => (await api.call<any[]>('GET', '/me/bookings', { token: customer.token }))[0].status).toBe('cancelled');
    // The booking flips to cancelled first, then the refund settles.
    await expect
      .poll(async () => (await api.call<any[]>('GET', '/me/payments', { token: customer.token })).find((p) => p.purpose === 'booking')?.status)
      .toBe('refunded');
    expect(consoleErrors).toEqual([]);
  });

  test('a rider without a licence on file cannot pay for a rental', async ({ page, api }) => {
    const results = await api.call<any[]>('GET', '/rentals/search?location=denver');
    const offer = results[0].offer;
    await signIn(page, 'customer2'); // seeded without a licence
    await page.goto(`/rentals/book?offer=${offer.id}&start=${day(40)}&end=${day(42)}`);
    await toReview(page);
    await expect(page.getByRole('link', { name: 'Complete your profile' })).toBeVisible();
    await expect(page.getByRole('button', { name: /continue to payment/i })).toBeDisabled();
  });
});
