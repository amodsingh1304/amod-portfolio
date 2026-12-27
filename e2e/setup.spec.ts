import { expect, test, type Page } from '@playwright/test';

// What a new account sees after confirming its email: the page that makes the portfolio.

async function logIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('owner test password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Create your portfolio' })).toBeVisible();
}

test('the username chosen at sign-up is not asked for again', async ({ page }) => {
  await logIn(page, 'newcomer@example.com');
  const username = page.getByLabel('Username', { exact: true });
  const create = page.getByRole('button', { name: 'Create my portfolio' });
  await expect(username).toBeHidden();
  await page.getByLabel('Your name').fill('New Person');
  await page.getByRole('radio', { name: 'Doctor' }).check();

  // Unless someone takes it at the last moment.
  await page.route('**/api/portfolio', (route) =>
    route.fulfill({ status: 409, json: { error: 'That username is taken. Please choose another' } }),
  );
  await create.click();
  await expect(page.getByText('That username is taken. Please choose another')).toBeVisible();
  await expect(username).toHaveValue('new-person');
  await page.unroute('**/api/portfolio');

  await page.reload();
  await expect(username).toBeHidden();
  await page.getByLabel('Your name').fill('New Person');
  await page.getByRole('radio', { name: 'Doctor' }).check();
  await create.click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText('/new-person', { exact: true })).toBeVisible();
});

test('a username that was taken since sign-up has to be replaced', async ({ page }) => {
  await logIn(page, 'late@example.com');
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue('test-person');
  await expect(page.getByText('That username is taken')).toBeVisible();
});
