import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('the browser accepts the site as an app that can be installed', async ({ page, request }) => {
  await page.goto('/');
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ id: '/', start_url: '/', display: 'standalone' });
  for (const { src, sizes } of manifest.icons) {
    const icon = await (await request.get(src)).body();
    // The size is written in the first bytes of a PNG file.
    expect(`${icon.readUInt32BE(16)}x${icon.readUInt32BE(20)}`, src).toBe(sizes);
  }
  const browser = await page.context().newCDPSession(page);
  const { installabilityErrors } = await browser.send('Page.getInstallabilityErrors');
  const problems = installabilityErrors.map(({ errorId }) => errorId);
  // Tests run in a private window, where nothing can be installed.
  expect(problems.filter((problem) => problem !== 'in-incognito')).toEqual([]);
});

test('without internet a friendly page is shown, and nothing private is kept', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.goto('/about');

  await context.setOffline(true);
  await page.goto('/portfolios');
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  const kept = await page.evaluate(async () => {
    const names = await caches.keys();
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return lists.flat().map(({ url }) => new URL(url).pathname);
  });
  expect(kept).toEqual(['/offline.html']);

  await context.setOffline(false);
  await expect(page.getByRole('heading', { level: 1, name: 'Published profiles' })).toBeVisible();
});

test('the install button shows only when the browser offers it', async ({ page }) => {
  await page.goto('/about');
  const button = page.getByRole('main').getByRole('button', { name: 'Install app' });
  await expect(page.getByRole('heading', { name: 'Use it as an app' })).toBeVisible();
  await expect(button).toBeHidden();
  await expect(async () => {
    await page.evaluate(() => {
      const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => void (document.title = 'asked'),
      });
      window.dispatchEvent(offer);
    });
    await expect(button).toBeVisible({ timeout: 1000 });
  }).toPass();
  await button.click();
  await expect(page).toHaveTitle('asked');
  await expect(button).toBeHidden();
});

test('a phone that cannot install it from a button is shown the steps', async ({ page }) => {
  // As on an address without https, where the browser never offers it.
  await page.addInitScript(() =>
    window.addEventListener('beforeinstallprompt', (event) => event.stopImmediatePropagation()),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Install app' }).click();
  await expect(page).toHaveURL(/\/about#app$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Use it as an app' })).toBeInViewport();
});

test.describe('on an iPhone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    viewport: { width: 390, height: 844 },
  });

  test('the menu says how to add the app', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog').getByText('Add to Home Screen')).toBeVisible();
  });
});
