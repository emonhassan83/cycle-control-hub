import { expect, expectNotFound, signIn, test } from './fixtures';

test.describe('authentication and access control', () => {
  test('signed-out visitors are sent to login with a return path', async ({ page }) => {
    for (const path of ['/account', '/business', '/staff', '/mechanic', '/admin', '/checkout']) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/%/g, '%')}`));
    }
  });

  test('a wrong password shows an error and sets no session', async ({ page, context }) => {
    await page.goto('/login');
    await page.locator('#email').fill('jordan@example.com');
    await page.locator('#password').fill('not-the-password');
    await page.locator('button[type=submit]').click();
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
    const names = (await context.cookies()).map((c) => c.name);
    expect(names).not.toContain('ch_at');
    expect(names).not.toContain('ch_rt');
  });

  test('session tokens are httpOnly cookies and never readable by page scripts', async ({ page, context, browserName }) => {
    await signIn(page, 'customer');
    await expect(page).toHaveURL(/\/account/);
    const cookies = await context.cookies();
    for (const name of ['ch_at', 'ch_rt']) {
      const c = cookies.find((x) => x.name === name);
      expect(c, `${name} cookie`).toBeTruthy();
      expect(c!.httpOnly).toBe(true);
      // Playwright's WebKit on Windows does not report SameSite; Chromium and Firefox verify it.
      if (browserName !== 'webkit') expect(c!.sameSite).toBe('Lax');
    }
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/ch_(at|rt)=/);
  });

  test('an expired access token is refreshed silently', async ({ page, context }) => {
    await signIn(page, 'owner');
    await expect(page).toHaveURL(/\/business/);
    const keep = (await context.cookies()).filter((c) => c.name !== 'ch_at');
    await context.clearCookies();
    await context.addCookies(keep);
    await page.goto('/business/fleet');
    await expect(page).toHaveURL(/\/business\/fleet/);
    expect((await context.cookies()).some((c) => c.name === 'ch_at')).toBe(true);
  });

  test('signing out ends the session', async ({ page, context }) => {
    await signIn(page, 'staff');
    await expect(page).toHaveURL(/\/staff/);
    // The dropdown animates open; a tap during the animation can miss on mobile WebKit, so retry.
    await expect(async () => {
      const item = page.getByRole('menuitem', { name: 'Sign out' });
      if (!(await item.isVisible())) await page.getByRole('button', { name: 'Account menu' }).click();
      await item.click();
      await expect(page).toHaveURL(/\/login/, { timeout: 5_000 });
    }).toPass({ timeout: 30_000 });
    await page.waitForLoadState('load'); // let the sign-out redirect finish before navigating again
    expect((await context.cookies()).filter((c) => c.name.startsWith('ch_'))).toHaveLength(0);
    await page.goto('/staff');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  for (const [who, home, other] of [
    ['customer', '/account', '/admin'],
    ['staff', '/staff', '/business'],
    ['mechanic', '/mechanic', '/staff'],
    ['owner', '/business', '/admin'],
  ] as const) {
    test(`${who} cannot open another role's portal`, async ({ page }) => {
      await signIn(page, who);
      await page.goto(other);
      await expect(page).toHaveURL(new RegExp(`${home}\\?denied=1`));
    });
  }

  test('a login link cannot redirect into another portal or off-site', async ({ page }) => {
    await signIn(page, 'customer', '/admin');
    await expect(page).toHaveURL(/\/account/);
    await page.context().clearCookies();
    await signIn(page, 'customer', '//evil.example.com');
    expect(new URL(page.url()).host).toBe('localhost:3300');
  });
});

test.describe('tenant isolation in the UI', () => {
  test("another business's fleet unit shows not found", async ({ page, api }) => {
    const token = await api.login('owner@ironhorizon.example');
    const units = await api.call<any[]>('GET', '/org/inventory?limit=1', { token });
    await signIn(page, 'owner2');
    await page.goto(`/business/fleet/${units[0].id ?? units[0]._id}`);
    await expectNotFound(page);
  });

  test("another customer's rental shows not found", async ({ page, api }) => {
    const { reference } = await api.confirmedBooking('denver');
    await signIn(page, 'customer2');
    await page.goto(`/account/rentals/${reference}`);
    await expectNotFound(page);
  });

  test("staff can't open a booking outside their branch", async ({ page, api }) => {
    const { reference } = await api.confirmedBooking('las-vegas');
    await signIn(page, 'staff');
    await page.goto(`/staff/bookings/${reference}`);
    await expectNotFound(page);
  });
});
