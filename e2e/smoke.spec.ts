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

  test('the about page explains the site', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'See how it works' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'How it works' })).toBeVisible();
    const side = page.getByRole('navigation', { name: 'Main' });
    await expect(side.getByRole('link', { name: 'How it works' })).toHaveAttribute('aria-current', 'page');
    await expect(side.getByRole('link').last()).toHaveText('How it works');

    // Answers open on click, one at a time.
    const free = page.getByText('Creating and publishing your portfolio is free.');
    const coding = page.getByText('You fill in simple boxes');
    await expect(free).toBeHidden();
    await page.getByText('Is it free?').click();
    await expect(free).toBeVisible();
    await page.getByText('Do I need to know coding?').click();
    await expect(coding).toBeVisible();
    await expect(free).toBeHidden();

    await page.getByRole('link', { name: 'Create your portfolio' }).click();
    await expect(page).toHaveURL(/\/signup$/);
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
      page.getByRole('listitem').filter({ hasText: '@hidden-name' }).locator('[data-theme=\"forest\"]'),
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
    for (const path of [
      '/',
      '/portfolios',
      '/test-person',
      '/login',
      '/signup',
      '/forgot-password',
      '/about',
      '/privacy',
      '/delete-account',
      '/report',
      '/contact',
    ]) {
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

test.describe('privacy and reports', () => {
  test('the help pages are linked from every page of the site', async ({ page }) => {
    await page.goto('/');
    for (const [link, heading] of [
      ['Privacy', 'Privacy policy'],
      ['Delete account', 'Delete your account'],
      ['Report a problem', 'Report a profile or contact us'],
    ]) {
      await page.getByRole('navigation', { name: 'Help' }).getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
  });

  test('a profile can be reported from its page', async ({ page }) => {
    await page.goto('/test-person');
    await page.getByRole('link', { name: 'Report this profile' }).click();
    await expect(page.getByLabel('Username of the profile')).toHaveValue('test-person');
    await page.getByLabel('What is it about?').selectOption('It pretends to be someone else');
    await page.getByLabel('What is wrong?').fill('This is not the real person.');

    // No email is set up on the test server, so the real route says it cannot send.
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Reports cannot be sent right now')).toBeVisible();
    await expect(page.getByLabel('What is wrong?')).toHaveValue('This is not the real person.');

    let sent: Record<string, string> = {};
    await page.route('**/api/report', (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill({ json: { success: true } });
    });
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Thank you. We have received your message')).toBeVisible();
    expect(sent).toMatchObject({ reason: 'fake', profile: 'test-person', email: '' });
  });

  test('a visitor can write to the site from its contact page', async ({ page }) => {
    await page.goto('/');
    const button = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact us' });
    await button.click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Contact us' })).toBeVisible();
    await expect(button).toHaveAttribute('aria-current', 'page');
    await page.getByLabel('Your name').fill('Ravi');
    await page.getByLabel('Your email').fill('ravi@example.com');
    await page.getByLabel('Phone number').fill('+91 98765 43210');
    await page.getByLabel('Your message').fill('I want to work with you.');

    // No email is set up on the test server, so the real route says it cannot send.
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Messages cannot be sent right now')).toBeVisible();
    await expect(page.getByLabel('Your message')).toHaveValue('I want to work with you.');

    let sent: Record<string, string> = {};
    await page.route('**/api/contact/site', (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill({ json: { success: true } });
    });
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Thank you. We have received your message')).toBeVisible();
    expect(sent).toMatchObject({ name: 'Ravi', email: 'ravi@example.com', phone: '+91 98765 43210' });
  });

  test('asking for deletion needs an email, not a profile', async ({ page }) => {
    await page.goto('/delete-account');
    await page.getByRole('link', { name: 'ask us to delete it' }).click();
    await expect(page.getByLabel('What is it about?')).toHaveValue('delete');
    await expect(page.getByLabel('Username of the profile')).toHaveCount(0);
    await expect(page.getByLabel('Your email')).toHaveAttribute('required');
  });
});

test('a login filled in before the page has loaded still works', async ({ page }) => {
  // Hold back the page's code, as a slow connection does.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/login', { waitUntil: 'commit' });
  await page.getByLabel('Email').fill('someone@example.com');
  await page.getByLabel('Password', { exact: true }).fill('a password');
  const logIn = page.getByRole('button', { name: 'Log in' });
  await expect(logIn).toBeDisabled();
  release();
  await expect(logIn).toBeEnabled();
  await expect(page.getByLabel('Email')).toHaveValue('someone@example.com');
});

test.describe('contact form', () => {
  async function fillForm(page: import('@playwright/test').Page) {
    await page.goto('/test-person#contact');
    await page.getByLabel('Name').fill('Test Visitor');
    await page.getByLabel('Email').fill('visitor@example.com');
    await page.getByLabel('Your Message').fill('Hello from the smoke test.');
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
