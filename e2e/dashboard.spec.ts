import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { makePdf } from '../tests/stubs/pdf.mjs';

// All of these use the stand-in's one account, so they run one after another.
test.describe.configure({ mode: 'serial' });

async function logIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('owner test password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

let cookies: Awaited<ReturnType<BrowserContext['cookies']>> = [];

/** Opens the dashboard with an earlier login, since repeated logins are soon refused. */
async function openDashboard(page: Page) {
  if (cookies.length === 0) {
    await logIn(page);
    cookies = await page.context().cookies();
    return;
  }
  await page.context().addCookies(cookies);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });
const openTab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();

test('the home page links to the dashboard once logged in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await openDashboard(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Log in' })).toBeHidden();
  await page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('next steps open the right tab and count what is done', async ({ page }) => {
  await openDashboard(page);
  await expect(page.getByText('0 of 5 done')).toBeVisible();
  await page.getByRole('button', { name: 'Fill in Services' }).click();
  await expect(page.getByRole('tab', { name: 'Services', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('button', { name: 'Add your job title' }).click();
  await page.getByLabel('Title', { exact: true }).fill('Dentist');
  await expect(page.getByText('1 of 5 done')).toBeVisible();
});

test('unsaved changes survive a closed page and can be restored', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'About');
  await page.getByLabel('Headline', { exact: true }).fill('Do not lose me');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('portfolio-draft:owner')))
    .toContain('Do not lose me');

  page.on('dialog', (dialog) => dialog.accept());
  await page.reload();
  await page.getByRole('button', { name: 'Restore them' }).click();
  await openTab(page, 'About');
  await expect(page.getByLabel('Headline', { exact: true })).toHaveValue('Do not lose me');

  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('portfolio-draft:owner'))).toBeNull();
});

test('an ended login keeps the changes on screen, and saving works after logging in again', async ({
  page,
  context,
}) => {
  await openDashboard(page);
  await openTab(page, 'About');
  await page.getByLabel('Headline', { exact: true }).fill('Still here');
  await context.clearCookies();
  await save(page).click();
  await expect(page.getByText('Your login has ended')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByLabel('Headline', { exact: true })).toHaveValue('Still here');

  const [other] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('link', { name: 'Log in ↗' }).click(),
  ]);
  await logIn(other);
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
});

test('a theme can be chosen, saved and previewed', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'Design');
  await page.getByLabel('Ocean').check();
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.goto('/dashboard/preview');
  await expect(page.locator('[data-theme="ocean"]')).toBeVisible();
});

test('a page design can be chosen, and shows the same content in its own way', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'About');
  await page.getByLabel('Headline', { exact: true }).fill('Seen in every design');
  await page.getByLabel('Content', { exact: true }).fill(`${'A long introduction. '.repeat(200)}The end.`);
  const sections = page.getByRole('navigation', { name: 'Sections' });
  const menu = page.getByRole('navigation', { name: 'Main' });

  for (const [label, id] of [
    ['Side profile', 'side'],
    ['Spotlight', 'spotlight'],
    ['Classic', 'classic'],
  ] as const) {
    await page.setViewportSize({ width: 1400, height: 800 });
    await openTab(page, 'Design');
    await page.getByRole('radio', { name: label, exact: true }).check();
    await save(page).click();
    await expect(page.getByText('Changes saved.')).toBeVisible();
    await page.goto('/dashboard/preview');
    await expect(page.locator(`[data-design="${id}"]`)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByText('Seen in every design')).toBeVisible();
    // A long introduction scrolls in place.
    const text = page.getByRole('region', { name: 'Introduction' });
    await text.focus();
    await page.keyboard.press('End');
    await expect.poll(() => text.evaluate((box) => box.scrollTop)).toBeGreaterThan(0);
    // One menu at a time: at the side on a wide window, on top everywhere else.
    await expect(sections).toBeVisible({ visible: id === 'side' });
    await expect(menu).toBeVisible({ visible: id !== 'side' });
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(sections).toBeHidden();
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // The portfolio's own bar does not cover the way back.
    await page.getByRole('link', { name: 'Back to dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test('a large photo is made small before it is uploaded', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'About');
  // A noisy 2400 × 1600 picture, over the 2 MB the server takes.
  const picture = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1600;
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(2400, 1600);
    for (let i = 0; i < pixels.data.length; i += 1) pixels.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  const buffer = Buffer.from(picture, 'base64');
  expect(buffer.length).toBeGreaterThan(2 * 1024 * 1024);

  let sent: Buffer = Buffer.alloc(0);
  await page.route('/api/uploads?kind=image', (route) => {
    sent = route.request().postDataBuffer() ?? sent;
    return route.fulfill({ json: { url: 'https://files.example.com/p.webp', fileName: 'p.webp' } });
  });
  await page.getByLabel('Upload photo').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer });
  await expect(page.getByText('File uploaded.')).toBeVisible();
  expect(sent.toString('latin1')).toContain('image/webp');
  expect(sent.length).toBeLessThan(buffer.length / 4);
});

test('switches hide a detail, and the menu works by keyboard and from far down', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'About');
  await page.getByLabel('Show headline').uncheck();
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible();
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Show headline')).not.toBeChecked();

  await page.getByRole('button', { name: 'Add statistic' }).scrollIntoViewIfNeeded();
  await page.getByRole('tab', { name: 'About', exact: true }).press('ArrowDown');
  await expect(page.getByRole('tab', { name: 'Services', exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Services', level: 2 })).toBeInViewport();
});

test('on a phone, the dashboard fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 740 });
  await openDashboard(page);
  for (const name of ['Sections', 'Design', 'About', 'Services', 'Resume', 'Contact', 'Settings']) {
    await openTab(page, name);
    await expect(page.getByRole('tab', { name, exact: true })).toBeInViewport({ ratio: 0.95 });
    const past = await page.evaluate(() =>
      Math.max(
        ...[...document.querySelectorAll('header *, [role="tabpanel"] *')].map(
          (element) => element.getBoundingClientRect().right - innerWidth,
        ),
      ),
    );
    expect(past, name).toBeLessThanOrEqual(0);
  }
});

test('settings change the password and the address, and saving still works after', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  await openDashboard(page);
  await openTab(page, 'About');
  await page.getByLabel('Headline', { exact: true }).fill('Written before moving');
  await openTab(page, 'Settings');
  await expect(page.getByText('owner@example.com')).toBeVisible();

  // Only the names are listed until one is opened, and opening one closes the other.
  const current = page.getByLabel('Current password', { exact: true });
  const username = page.getByLabel('Username', { exact: true });
  const option = (name: string) => page.locator('summary', { hasText: name });
  await expect(option('Delete account')).toBeVisible();
  await expect(current).toBeHidden();
  await option('Change password').click();
  await expect(current).toBeVisible();

  const change = page.getByRole('button', { name: 'Change password' });
  await current.fill('not the password');
  await page.getByLabel('New password', { exact: true }).fill('a brand new password');
  await page.getByLabel('Confirm new password', { exact: true }).fill('a brand new password');
  await change.click();
  await expect(page.getByText('Your current password is incorrect')).toBeVisible();
  await current.fill('owner test password');
  await change.click();
  await expect(page.getByText(/^Password changed/)).toBeVisible();

  await option('Change username').click();
  await expect(username).toBeVisible();
  await expect(current).toBeHidden();
  for (const name of ['owner-two', 'owner']) {
    await username.fill(name);
    await page.getByRole('button', { name: 'Change username' }).click();
    await expect(page.getByText(`Your portfolio is now at /${name}.`)).toBeVisible();
    if (name === 'owner-two') {
      await save(page).click();
      await expect(page.getByText('Changes saved.')).toBeVisible();
    }
  }

  // The old address of these settings leads here too.
  await page.goto('/dashboard/account');
  await expect(page.getByRole('heading', { name: 'Settings', level: 2 })).toBeVisible();
});

test('the side bar is on the dashboard, and asks before leaving unsaved changes', async ({ page }) => {
  await openDashboard(page);
  const side = page.getByRole('navigation', { name: 'Main' });
  await expect(side.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  await openTab(page, 'About');
  await page.getByLabel('Name', { exact: true }).fill('Olive O. Owner');

  page.once('dialog', (dialog) => dialog.dismiss());
  await side.getByRole('link', { name: 'Published profiles' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Olive O. Owner');
  await expect(page).toHaveURL(/\/dashboard$/);

  page.once('dialog', (dialog) => dialog.accept());
  await side.getByRole('link', { name: 'Published profiles' }).click();
  await expect(page).toHaveURL(/\/portfolios$/);
  await side.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('text typed while a save is running is kept', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'About');
  const headline = page.getByLabel('Headline', { exact: true });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/portfolio', async (route) => {
    await held;
    await route.continue();
  });
  await headline.fill('First');
  await save(page).click();
  await headline.fill('First and more');
  release();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await expect(headline).toHaveValue('First and more');

  // The rest is still unsaved, and saves like any other change.
  await save(page).click();
  await expect(save(page)).toBeDisabled();
  await page.reload();
  await openTab(page, 'About');
  await expect(headline).toHaveValue('First and more');
});

test('an old tab cannot undo newer work by publishing or changing the address', async ({ page, context }) => {
  await openDashboard(page);
  // Enough of a portfolio that it could be published.
  await openTab(page, 'About');
  await page.getByLabel('Content', { exact: true }).fill('A few words about me.');
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  const old = await context.newPage();
  old.on('dialog', (dialog) => dialog.accept());
  await openDashboard(old);

  await openTab(page, 'About');
  const headline = page.getByLabel('Headline', { exact: true });
  await headline.fill('Newer work');
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();

  const refused = old.getByText(/was changed in another tab or device/);
  await old.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(refused).toBeVisible();
  await openTab(old, 'Settings');
  await old.locator('summary', { hasText: 'Change username' }).click();
  await old.getByLabel('Username', { exact: true }).fill('owner-old-tab');
  await old.getByRole('button', { name: 'Change username' }).click();
  await expect(refused).toHaveCount(2);

  await openTab(old, 'About');
  await old.getByLabel('Headline', { exact: true }).fill('Older work');
  const [answer] = await Promise.all([old.waitForResponse('**/api/portfolio'), save(old).click()]);
  expect(answer.status()).toBe(409);
  await page.reload();
  await openTab(page, 'About');
  await expect(headline).toHaveValue('Newer work');
});

test('"Try again" on the error page loads the page again', async ({ page, request }) => {
  const database = (broken: boolean) =>
    request.post('http://localhost:3101/test/database', { data: { broken } });
  await openDashboard(page);
  await database(true);
  try {
    await page.goto('/dashboard/preview');
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  } finally {
    await database(false);
  }
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Preview of your saved portfolio')).toBeVisible();
});

test('the contact tab says which address gets the messages', async ({ page }) => {
  await openDashboard(page);
  await openTab(page, 'Contact');
  const note = page.getByText('Messages from your contact form go to owner@example.com, your login email.');
  await expect(note).toBeVisible();
  // The address shown on the page is a separate thing.
  await page.getByLabel('Email', { exact: true }).fill('shown@example.com');
  await expect(note).toBeVisible();
});

test('the top bar shows who is logged in', async ({ page, browser }) => {
  await openDashboard(page);
  const setHero = (hero: object) =>
    page.evaluate(async (data) => {
      const response = await fetch('/api/portfolio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'doctor', hero: data }),
      });
      return response.status;
    }, hero);
  const me = page.getByRole('navigation', { name: 'Account' }).getByRole('link');

  // Their own name, even when they hide it from visitors.
  expect(await setHero({ name: 'Olive Owner', logo: '/icon.svg' })).toBe(200);
  for (const path of ['/', '/portfolios']) {
    await page.goto(path);
    await expect(me).toHaveText(/Olive Owner/);
    await expect(me.locator('img')).toHaveAttribute('src', '/icon.svg');
  }
  expect(await setHero({ name: 'Olive Owner' })).toBe(200);
  await page.goto('/');
  await expect(me).toContainText('OO');
  // They already have a portfolio, so the page does not ask them to make one.
  await expect(page.getByRole('link', { name: 'Create your portfolio' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open my dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/');
  await me.click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // Nobody else sees it, and a login that is no longer valid does not break the page.
  const visitor = await browser.newContext();
  const other = await visitor.newPage();
  await other.goto('/');
  await expect(other.getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(other.getByRole('link', { name: 'Create your portfolio' })).toBeVisible();
  await expect(other.getByText('Olive Owner')).toHaveCount(0);
  const [session] = cookies.filter(({ name }) => name.startsWith('sb-'));
  await visitor.addCookies([{ ...session, value: 'broken' }]);
  expect((await other.goto('/'))?.status()).toBe(200);
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(other.getByText('Olive Owner')).toHaveCount(0);
  await visitor.close();
});

test('logging out from the home page', async ({ page }) => {
  await openDashboard(page);
  await page.goto('/');
  const logOut = page.getByRole('button', { name: 'Log out' });

  // Without a connection it says so, and the login stays.
  await page.route('**/api/auth/logout', (route) => route.abort());
  const [dialog] = await Promise.all([page.waitForEvent('dialog'), logOut.click({ noWaitAfter: true })]);
  expect(dialog.message()).toContain('still logged in');
  await dialog.accept();
  await page.unroute('**/api/auth/logout');

  await logOut.click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(logOut).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Create your portfolio' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('a resume fills in the sections the owner chooses', async ({ page, request }) => {
  await openDashboard(page);
  await openTab(page, 'Resume');
  await expect(page.getByRole('button', { name: 'Read my resume' })).toBeDisabled();
  await openTab(page, 'About');
  await page.getByLabel('Upload my resume').setInputFiles({
    name: 'resume.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([
      'Olive Owner, dentist in Pune. Mail olive.owner@example.com or call +91 98765 43210.',
      'Smile Clinic, Dentist, 2021 - 2025. Treatments: root canal, braces.',
    ]),
  });

  await expect(page.getByRole('heading', { name: 'Choose what to add' })).toBeFocused();
  await expect(page.getByRole('checkbox', { name: 'Dentist' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Treatments' }).uncheck();

  // Looking at another tab does not lose the review or the choices made.
  await openTab(page, 'About');
  await page.getByRole('button', { name: 'Choose what to add' }).click();
  await expect(page.getByRole('checkbox', { name: 'Treatments' })).not.toBeChecked();
  await page.getByRole('button', { name: /^Add \d+ details$/ }).click();
  await expect(page.getByText('Added. Look through your tabs')).toBeVisible();

  await openTab(page, 'Experience');
  await expect(page.getByLabel('Workplace')).toHaveValue('Smile Clinic');
  await expect(page.getByRole('tab', { name: 'Skills', exact: true })).toBeHidden();
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();

  // With a resume there already, the card still takes a newer one.
  await expect(page.getByRole('button', { name: 'Fill from resume' })).toBeVisible();
  await page.getByLabel('Upload new').setInputFiles({
    name: 'newer.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([
      'Olive Owner, dentist in Pune. Mail olive.owner@example.com or call +91 98765 43210.',
      'Newer resume. Smile Clinic, Dentist, 2021 - 2025. Treatments: root canal, braces.',
    ]),
  });
  await expect(page.getByRole('heading', { name: 'Choose what to add' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'newer.pdf' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Dentist' })).not.toBeChecked();

  const sent = await (await request.get('http://localhost:3101/test/ai')).text();
  expect(sent).toContain('Newer resume');
  expect(sent).not.toMatch(/olive\.owner@|98765/);

  // Only the owner's own uploads can be read.
  const other = await page.evaluate(() =>
    fetch('/api/resume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://localhost:3101/storage/v1/object/public/resume/test/1.pdf' }),
    }).then((response) => response.status),
  );
  expect(other).toBe(400);
});
