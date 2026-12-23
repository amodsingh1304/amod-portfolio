import { expect, test, type Page } from '@playwright/test';

// All of these use the stand-in's one account, so they run one after another.
test.describe.configure({ mode: 'serial' });

async function logIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('owner test password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });
const openTab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();

test('the home page links to the dashboard once logged in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await logIn(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Log in' })).toBeHidden();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('next steps open the right tab and count what is done', async ({ page }) => {
  await logIn(page);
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
  await logIn(page);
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
  await logIn(page);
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
  await logIn(page);
  await openTab(page, 'Design');
  await page.getByLabel('Ocean').check();
  await save(page).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.goto('/dashboard/preview');
  await expect(page.locator('[data-theme="ocean"]')).toBeVisible();
});

test('a large photo is made small before it is uploaded', async ({ page }) => {
  await logIn(page);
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
