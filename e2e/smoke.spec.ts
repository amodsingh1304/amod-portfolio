import { expect, test } from '@playwright/test';

// The test server has no accounts or email. Its one portfolio, /test-person, comes from
// tests/stubs/supabase.mjs, and anything that needs an account explains that.

test.describe('public pages', () => {
  test('landing page invites people to sign up', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Create your portfolio' }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('published portfolio renders every section', async ({ page }) => {
    const response = await page.goto('/test-person');
    expect(response?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const name of ['Skills', 'Experience', 'Projects', 'Contact']) {
      await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })).toBeVisible();
    }
    await expect(page.locator('#projects li').first()).toBeAttached();
    await expect(page.getByRole('link', { name: /Make your own portfolio/ })).toBeVisible();
  });

  test('published profiles can be filtered and opened', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Published profiles' }).click();
    await expect(page).toHaveURL(/\/portfolios$/);
    const profile = page.getByRole('link', { name: /@test-person/ });
    const filter = page.getByLabel('Category');
    await expect(profile).toBeVisible();

    await filter.selectOption('Doctor');
    await expect(page.getByText('No profiles in Doctor yet.')).toBeVisible();
    await expect(profile).toBeHidden();

    await filter.selectOption('Engineer');
    await expect(page).toHaveURL(/\/portfolios\?category=engineer$/);
    await profile.click();
    await expect(page).toHaveURL(/\/test-person$/);
  });

  test('serves SEO files', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /dashboard');
    expect((await request.get('/sitemap.xml')).ok()).toBe(true);
  });

  test('shows 404 for unknown usernames and pages', async ({ page }) => {
    for (const path of ['/no-such-person', '/demo', '/Not_A_Username', '/a/b']) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
    }
    await expect(page.getByRole('link', { name: /back/i })).toBeVisible();
  });
});

test.describe('contact form', () => {
  async function fillForm(page: import('@playwright/test').Page) {
    await page.goto('/test-person#contact');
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
    // No email is set up on the test server, so the real route answers 503.
    await fillForm(page);
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'The contact form is unavailable right now' }),
    ).toBeVisible();
  });
});

test.describe('accounts', () => {
  test('dashboard sends signed-out visitors to log in', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('old admin addresses redirect', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('log in explains when accounts are unavailable', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('someone@example.com');
    await page.getByLabel('Password', { exact: true }).fill('a password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'not available' })).toBeVisible();
  });

  test('sign up checks the form before sending it', async ({ page }) => {
    await page.goto('/signup');
    await page.getByLabel('Username').fill('dashboard');
    await page.getByLabel('Email').fill('someone@example.com');
    await page.getByLabel('Password', { exact: true }).fill('a good password');
    await page.getByLabel('Confirm password', { exact: true }).fill('a good password');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'reserved' })).toBeVisible();

    await page.getByLabel('Username').fill('someone');
    await page.getByLabel('Confirm password', { exact: true }).fill('a different password');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "don't match" })).toBeVisible();
  });

  test('forgot password asks for the email first', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole('button', { name: 'Email me a code' })).toBeDisabled();
  });

  test('portfolio, upload and account APIs need a session', async ({ request }) => {
    expect((await request.put('/api/portfolio', { data: {} })).status()).toBe(401);
    expect((await request.post('/api/portfolio/publish', { data: { published: true } })).status()).toBe(401);
    expect((await request.post('/api/uploads?kind=image')).status()).toBe(401);
    expect((await request.delete('/api/account', { data: { password: 'x' } })).status()).toBe(401);
  });
});
