import { expect, test } from '@playwright/test';

// The test server sends no email. Its portfolios and its one account come from
// tests/stubs/supabase.mjs.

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
    // Each card has its owner's colours.
    await expect(
      page.getByRole('link', { name: /@hidden-name/ }).locator('[data-theme="forest"]'),
    ).toBeVisible();

    await filter.selectOption('Doctor');
    await expect(page.getByText('No profiles in Doctor yet.')).toBeVisible();
    await expect(profile).toBeHidden();

    await filter.selectOption('Engineer');
    await expect(page).toHaveURL(/\/portfolios\?category=engineer$/);
    // The portfolio opens in a new tab, and the list stays where it was.
    const [opened] = await Promise.all([page.waitForEvent('popup'), profile.click()]);
    await expect(opened).toHaveURL(/\/test-person$/);
    await expect(page).toHaveURL(/\/portfolios\?category=engineer$/);
  });

  test('published profiles can be searched', async ({ page }) => {
    await page.goto('/portfolios');
    const search = page.getByLabel('Search profiles');
    const person = page.getByRole('link', { name: /@test-person/ });
    const hidden = page.getByRole('link', { name: /@hidden-name/ });
    await expect(hidden).toBeVisible();

    // Results follow the typing, in any order and case.
    await search.pressSequentially('PERSON tes');
    await expect(hidden).toBeHidden();
    await expect(person).toBeVisible();
    await expect(page).toHaveURL(/\?q=PERSON\+tes$/);

    // Works together with the category.
    await page.getByLabel('Category').selectOption('Teacher');
    await expect(page.getByText('No profiles found for “PERSON tes” in Teacher.')).toBeVisible();
    await expect(page).toHaveURL(/q=PERSON\+tes&category=teacher$/);
    await page.getByRole('link', { name: 'Show all profiles' }).click();
    await expect(hidden).toBeVisible();
    await expect(search).toHaveValue('');

    // What an owner has hidden cannot be found, but their username and category can.
    await search.fill('Secret');
    await expect(page.getByText('No profiles found for “Secret”.')).toBeVisible();
    await search.fill('teacher');
    await expect(hidden).toBeVisible();
    await expect(person).toBeHidden();

    // Clearing the box while a search is still loading brings everyone back.
    await page.route(/portfolios\?q=zz/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue().catch(() => undefined);
    });
    await search.fill('zz');
    await page.waitForRequest(/portfolios\?q=zz/);
    await search.fill('');
    await expect(page).toHaveURL(/\/portfolios$/);
    await expect(person).toBeVisible();
    await expect(hidden).toBeVisible();

    // Symbols that mean something to the database are harmless.
    await page.goto(`/portfolios?q=${encodeURIComponent('test),(%*"')}`);
    await expect(person).toBeVisible();
  });

  test('on a phone, the side menu opens, closes and moves between pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(menu.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await page.getByRole('button', { name: 'Open menu' }).click();
    await menu.getByRole('link', { name: 'Published profiles' }).click();
    await expect(page).toHaveURL(/\/portfolios$/);
    await expect(menu).toBeHidden();
  });

  test('a hidden name and title stay hidden, and the theme applies', async ({ page }) => {
    const response = await page.goto('/hidden-name');
    expect(await response?.text()).not.toContain('Secret');
    await expect(page).toHaveTitle('hidden-name');
    await expect(page.locator('body')).toHaveCSS('background-image', /rgb\(14, 38, 29\)/);
  });

  test('pages load without script errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const path of ['/', '/portfolios', '/test-person', '/login', '/signup', '/forgot-password']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
    }
    expect(errors).toEqual([]);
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

  test('log in refuses a wrong password', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('someone@example.com');
    await page.getByLabel('Password', { exact: true }).fill('a password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Wrong email or password' })).toBeVisible();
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
