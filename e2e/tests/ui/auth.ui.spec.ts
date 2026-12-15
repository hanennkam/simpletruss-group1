import { EMAIL, PASSWORD } from '../../support/env.ts';
import { expect, test } from '../../support/fixtures.ts';
import { HOME_HEADING, loginViaForm, logOut } from '../../support/ui.ts';

test.describe('authentication (browser)', () => {
  for (const who of ['staff', 'manager', 'agent'] as const) {
    test(`${who} signs in with the form and lands on their own home page`, async ({ page, api }) => {
      await loginViaForm(page, who);

      await expect(page.getByRole('heading', { level: 1, name: HOME_HEADING[who] })).toBeVisible();
      const session = await api.login(who);
      await expect(page.locator('summary', { hasText: session.user.name })).toBeVisible();
      await expect(page).toHaveURL(/\/$/);
    });
  }

  test('wrong password shows an error and stays on the sign-in page', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(EMAIL.staff);
    await page.getByLabel('Password').fill(`${PASSWORD}-wrong`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText(/invalid|incorrect|wrong/i);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('blank form asks for the email and password', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Please enter your email and password.');
  });

  test('a signed-out visitor is sent to the sign-in page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to SmartDesk' })).toBeVisible();
  });

  test('a signed-out visitor cannot open a ticket link either', async ({ page }) => {
    await page.goto('/tickets/T-1001');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('logging out returns to sign-in and the old token stops working', async ({ page, api, request }) => {
    await loginViaForm(page, 'staff');
    const token = await page.evaluate(() => localStorage.getItem('smartdesk.token'));
    expect(token).toBeTruthy();
    const name = (await api.login('staff')).user.name;

    await logOut(page, name);

    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('smartdesk.token'))).toBeNull();
    const res = await request.get('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status()).toBe(401); // through the real frontend proxy

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
