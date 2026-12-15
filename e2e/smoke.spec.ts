import { expect, test } from '@playwright/test';
import { E2E_ADMIN_PASSWORD } from '../playwright.config';

test.describe('public page', () => {
  test('renders every section from the server', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const name of ['Skills', 'Experience', 'Projects', 'Contact']) {
      await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })).toBeVisible();
    }
    await expect(page.locator('#projects li').first()).toBeAttached();
  });

  test('serves SEO files', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /admin');
    expect((await request.get('/sitemap.xml')).ok()).toBe(true);
    expect((await request.get('/opengraph-image')).headers()['content-type']).toBe('image/png');
  });

  test('shows 404 for unknown pages', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('link', { name: /back/i })).toBeVisible();
  });
});

test.describe('contact form', () => {
  async function fillForm(page: import('@playwright/test').Page) {
    await page.goto('/#contact');
    await page.getByLabel('Name').fill('Test Visitor');
    await page.getByLabel('Email').fill('visitor@example.com');
    await page.getByLabel('Message').fill('Hello from the smoke test.');
  }

  test('confirms a sent message', async ({ page }) => {
    await page.route('/api/contact', (route) => route.fulfill({ json: { success: true } }));
    await fillForm(page);
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText('Message sent successfully!')).toBeVisible();
  });

  test("shows the server's error message", async ({ page }) => {
    // No SMTP settings on the test server, so the real route answers 503 with a helpful message.
    await fillForm(page);
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'The contact form is unavailable right now' }),
    ).toBeVisible();
  });
});

test.describe('admin', () => {
  test('redirects signed-out visitors to the login page', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible();
  });

  test('rejects a wrong password, then signs in and out', async ({ page }) => {
    await page.goto('/admin/login');
    const password = page.getByLabel('Password', { exact: true });

    await password.fill('not-the-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Invalid password' })).toBeVisible();

    await password.fill(E2E_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole('tab', { name: 'About' })).toHaveAttribute('aria-selected', 'true');

    await page.getByRole('tab', { name: 'Projects' }).click();
    await expect(page.getByRole('tabpanel')).toHaveAttribute('id', 'panel-projects');

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test('offers a password reset from the login page', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/\/admin\/forgot-password$/);

    // The test server has no email settings, so the request explains that.
    await page.getByRole('button', { name: 'Email me a code' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "isn't set up" })).toBeVisible();
  });

  test('sends old reset links to the code page and rejects unknown codes', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto('/admin/reset-password?token=an-old-link-token');
    await expect(page).toHaveURL(/\/admin\/forgot-password$/);

    const response = await request.post('/api/auth/reset', {
      headers: { Origin: new URL(baseURL!).origin },
      data: { code: '000000', newPassword: 'a perfectly good password' },
    });
    // 410 with a credential store; 503 on the e2e server, which has none.
    expect([410, 503]).toContain(response.status());
  });

  test('protects the change password page', async ({ page }) => {
    await page.goto('/admin/account');
    await expect(page).toHaveURL(/\/admin\/login$/);

    await page.getByLabel('Password', { exact: true }).fill(E2E_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.getByRole('link', { name: 'Account & recovery email' }).click();
    await expect(page).toHaveURL(/\/admin\/account$/);
    const passwordSection = page.getByRole('region', { name: 'Change password' });
    await passwordSection.getByLabel('Current password', { exact: true }).fill('not-the-current-one');
    await passwordSection.getByLabel('New password', { exact: true }).fill('a perfectly good password');
    await passwordSection
      .getByLabel('Confirm new password', { exact: true })
      .fill('a perfectly good password');
    await passwordSection.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'current password is incorrect' })).toBeVisible();

    const recoverySection = page.getByRole('region', { name: 'Password recovery email' });
    await recoverySection.getByLabel('Recovery email', { exact: true }).fill('owner@example.com');
    await recoverySection.getByLabel('Current password', { exact: true }).fill('not-the-current-one');
    await recoverySection.getByRole('button', { name: 'Send code to this email' }).click();
    await expect(
      recoverySection.getByRole('alert').filter({ hasText: 'current password is incorrect' }),
    ).toBeVisible();
  });

  test('rejects content changes without a session', async ({ request }) => {
    const response = await request.put('/api/content', { data: {} });
    expect(response.status()).toBe(401);
  });
});
