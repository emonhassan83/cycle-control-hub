import { expect, signIn, test, uid, USERS } from './fixtures';
import type { Page } from '@playwright/test';

/** Marks every inspection item OK and fills the odometer. */
async function inspect(page: Page, odometer: number) {
  for (const item of ['Tyres', 'Brakes', 'Lights', 'Bodywork']) {
    await page.locator('div.rounded-md', { has: page.getByText(item, { exact: true }) }).getByText('OK', { exact: true }).click();
  }
  await page.locator('#odometer').fill(String(odometer));
}

test.describe('staff', () => {
  test('handover then return with overage charges the deposit', async ({ page, api, consoleErrors }) => {
    const { reference, customer } = await api.confirmedBooking('denver');
    await signIn(page, 'staff');

    await page.goto(`/staff/handover/${reference}`);
    await page.getByText(/I have checked the customer/).click();
    await page.locator('#licence-no').fill(customer.licence);
    await page.getByRole('button', { name: /^continue$/i }).click();
    await inspect(page, 1000);
    await page.getByRole('button', { name: /^continue$/i }).click(); // photos (optional)
    await page.getByRole('button', { name: /^continue$/i }).click();
    await page.getByRole('button', { name: /complete handover/i }).click();
    await expect(page.getByText(/handover complete|checked out|on the road/i).first()).toBeVisible({ timeout: 30_000 });

    const staffToken = await api.login(USERS.staff);
    const [booking] = await api.call<any[]>('GET', `/org/bookings?q=${reference}`, { token: staffToken });
    expect(booking.status).toBe('checked_out');
    const allowance = booking.pricing.mileageLimit as number;

    await page.goto(`/staff/handover/${reference}`);
    await inspect(page, 1000 + allowance + 40);
    await page.getByRole('button', { name: /^continue$/i }).click();
    await page.getByRole('button', { name: /^continue$/i }).click();
    await page.getByRole('button', { name: /complete return/i }).click();
    await expect(page.getByText(/40/).first()).toBeVisible({ timeout: 30_000 });

    const [after] = await api.call<any[]>('GET', `/org/bookings?q=${reference}`, { token: staffToken });
    expect(after.status).toBe('completed');
    expect(after.depositStatus).toBe('captured');
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('mechanic', () => {
  test('moves an assigned job forward and adds a note', async ({ page, api, consoleErrors }) => {
    const owner = await api.login(USERS.owner);
    const branches = await api.call<any[]>('GET', '/org/branches', { token: owner });
    const denver = branches.find((b) => b.slug === 'denver');
    const members = await api.call<any[]>('GET', '/org/members', { token: owner });
    const sam = members.find((m) => (m.userId?.email ?? m.email) === USERS.mechanic);
    const units = await api.call<any[]>('GET', `/org/inventory?branchId=${denver._id ?? denver.id}&status=available&limit=50`, { token: owner });
    // A unit can be in only one job; other browser projects may take one at the same time.
    let job: any;
    for (const unit of units.sort(() => Math.random() - 0.5)) {
      job = await api
        .call<any>('POST', '/org/work-orders', {
          token: owner,
          body: {
            branchId: denver._id ?? denver.id,
            unitId: unit._id ?? unit.id,
            complaint: `E2E brake squeal ${uid()}`,
            scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
            mechanicId: String(sam.userId?._id ?? sam.userId?.id ?? sam.userId),
          },
        })
        .catch((e: Error) => (/409/.test(e.message) ? null : Promise.reject(e)));
      if (job) break;
    }
    expect(job, 'an available Denver unit').toBeTruthy();

    await signIn(page, 'mechanic');
    await page.goto(`/mechanic/jobs/${job._id ?? job.id}`);
    await page.getByRole('button', { name: /move to inspecting/i }).click(); // scheduled → inspecting
    await expect(page.getByRole('button', { name: /move to in progress/i })).toBeVisible();
    await page.getByPlaceholder('Add a note for the team').fill('Pads worn to 2 mm, replacing.');
    await page.getByRole('button', { name: /add note/i }).click();
    await expect(page.getByText('Pads worn to 2 mm, replacing.')).toBeVisible();

    const saved = await api.call<any>('GET', `/org/work-orders/${job._id ?? job.id}`, { token: owner });
    expect(saved.status).toBe('inspecting');
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('business owner', () => {
  test('adds a branch', async ({ page, api, consoleErrors }) => {
    const name = `E2E Outpost ${uid()}`;
    await signIn(page, 'owner');
    await page.goto('/business/branches');
    await page.getByRole('button', { name: 'Add branch' }).click();
    const dialog = page.locator('.ant-modal');
    await dialog.getByLabel('Branch name').fill(name);
    await dialog.getByLabel('City').fill('Boulder');
    await dialog.getByLabel('State').fill('CO');
    await dialog.getByLabel('Address').fill('1 Pearl St');
    await dialog.getByLabel('Phone').fill('+1 303 555 0142');
    await dialog.getByRole('button', { name: 'Add branch' }).click();
    await expect(page.getByText(name)).toBeVisible();

    const owner = await api.login(USERS.owner);
    const branches = await api.call<any[]>('GET', '/org/branches', { token: owner });
    expect(branches.some((b) => b.name === name)).toBe(true);
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('super admin', () => {
  test('approves a new business application', async ({ page, api, consoleErrors }) => {
    const applicant = await api.newCustomer('Founder');
    const name = `E2E Moto ${uid()}`;
    const org = await api.call<any>('POST', '/organizations/apply', { token: applicant.token, body: { name, email: applicant.email, planCode: 'starter' } });

    await signIn(page, 'admin');
    await page.goto(`/admin/businesses/${org._id ?? org.id}`);
    await page.getByRole('button', { name: /^approve$/i }).click();
    await expect(page.getByText(/approved/i).first()).toBeVisible();

    const admin = await api.login(USERS.admin);
    const after = await api.call<any>('GET', `/admin/organizations/${org._id ?? org.id}`, { token: admin });
    expect(after.status).toBe('approved');
    expect(consoleErrors).toEqual([]);
  });

  test('a blocked user can no longer sign in', async ({ page, api }) => {
    const victim = await api.newCustomer('Blocked');
    await signIn(page, 'admin');
    await page.goto(`/admin/users?q=${encodeURIComponent(victim.email)}`);
    const row = page.locator('tr', { hasText: victim.email });
    const confirm = page.locator('.ant-modal').getByRole('button', { name: /^block$/i });
    // Server-rendered buttons can be clicked before React hydrates them (slower engines); retry.
    await expect(async () => {
      await row.getByRole('button', { name: /^block$/i }).click();
      await expect(confirm).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await confirm.click();
    await expect(row.getByRole('button', { name: /^unblock$/i })).toBeVisible();

    const res = await page.request.fetch(`http://localhost:5300/api/v1/auth/login`, {
      method: 'POST',
      data: { email: victim.email, password: 'Password123' },
      headers: { 'X-Client-IP': `10.250.${Math.floor(Math.random() * 250)}.9`, 'X-Gateway-Secret': 'e2e-gateway-secret-0123456789' },
    });
    expect([401, 403]).toContain(res.status());
  });
});
