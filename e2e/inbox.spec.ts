import { expect, test, type Browser } from '@playwright/test';

// Three people, each in a browser of their own. Their address keeps these logins out of the limit
// that the other tests share.
test.describe.configure({ mode: 'serial' });

async function browserOf(browser: Browser, who: string) {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': `inbox-${who}` } });
  const page = await context.newPage();
  const logIn = async () => {
    await page.getByLabel('Email').fill(`${who}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('owner test password');
    await page.getByRole('button', { name: 'Log in' }).click();
  };
  return { page, logIn };
}

test('two people talk, and a third cannot get in', async ({ browser }) => {
  // Visitors see no way to write, and neither do portfolios themselves.
  const writer = await browserOf(browser, 'hidden');
  await writer.page.goto('/test-person');
  await expect(writer.page.getByRole('link', { name: 'Message' })).toHaveCount(0);
  await writer.page.goto('/portfolios');
  const message = writer.page.getByRole('button', { name: 'Message Test Person' });
  await expect(writer.page.getByRole('link', { name: /Test Person/ })).toBeVisible();
  await expect(message).toHaveCount(0);

  // Once logged in, each card except their own has a small box to write in.
  await writer.page.goto('/login?next=/portfolios');
  await writer.logIn();
  await expect(writer.page).toHaveURL(/\/portfolios$/);
  await expect(writer.page.getByRole('button', { name: 'Message hidden-name' })).toHaveCount(0);
  await message.click();
  await writer.page.getByRole('textbox', { name: 'Message to Test Person' }).fill('Hello <b>Test</b>');
  await writer.page.getByRole('button', { name: 'Send' }).click();
  await expect(writer.page.getByText('Your message was sent.')).toBeVisible();
  await writer.page.getByRole('link', { name: 'Open the conversation' }).click();
  await expect(writer.page).toHaveURL(/\/dashboard\/messages\/[0-9a-f-]{36}$/);
  await expect(writer.page.getByRole('log')).toContainText('Hello <b>Test</b>');
  const address = writer.page.url();

  // The other person sees that something is new, reads it and answers.
  const reader = await browserOf(browser, 'test');
  await reader.page.goto('/login?next=/');
  await reader.logIn();
  const inbox = reader.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Inbox' });
  await expect(inbox).toContainText('1 unread');
  await inbox.click();
  await reader.page.getByRole('link', { name: /hidden-name.*Hello/ }).click();
  await expect(reader.page.getByRole('log')).toContainText('Hello <b>Test</b>');
  await expect(inbox).not.toContainText('unread');
  await reader.page.getByRole('textbox', { name: 'Message to hidden-name' }).fill('Hello to you');
  await reader.page.getByRole('button', { name: 'Send' }).click();
  await expect(reader.page.getByRole('log')).toContainText('Hello to you');
  await writer.page.reload();
  await expect(writer.page.getByRole('log')).toContainText('Hello to you');

  // Someone else with the exact address gets nothing: not the page, and not from the server.
  const outsider = await browserOf(browser, 'outsider');
  await outsider.page.goto('/login?next=/dashboard/messages');
  await outsider.logIn();
  await expect(outsider.page.getByText('No messages yet')).toBeVisible();
  await outsider.page.goto(address);
  await expect(outsider.page.getByText('Hello to you')).toHaveCount(0);
  expect(await outsider.page.content()).not.toContain('Hello to you');
  const answer = await outsider.page.request.post('/api/messages', {
    data: { conversation: address.split('/').at(-1), body: 'Let me in' },
  });
  expect(answer.status()).toBe(404);

  // An answer to one message shows that message above it, for both.
  await writer.page.getByRole('button', { name: 'Reply to: Hello to you' }).click();
  await expect(writer.page.getByText('Replying to Test Person')).toBeVisible();
  await writer.page.getByRole('button', { name: 'Cancel reply' }).click();
  await expect(writer.page.getByText('Replying to Test Person')).toHaveCount(0);
  await writer.page.getByRole('button', { name: 'Reply to: Hello to you' }).click();
  await expect(writer.page.getByRole('textbox', { name: 'Message to Test Person' })).toBeFocused();
  await writer.page.keyboard.type('Thank you!');
  await writer.page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(writer.page.getByRole('log')).toContainText('Thank you!');
  await expect(writer.page.getByText('Replying to Test Person')).toHaveCount(0);
  await reader.page.goto(address);
  await expect(reader.page.getByRole('button', { name: 'In reply to You Hello to you' })).toBeVisible();

  // A received message is deleted only for the person who deletes it.
  await reader.page.goto(address);
  reader.page.once('dialog', (dialog) => {
    expect(dialog.message()).toContain('from your inbox only');
    void dialog.accept();
  });
  await reader.page.getByRole('button', { name: 'Delete message: Thank you!' }).click();
  await expect(reader.page.getByRole('log')).not.toContainText('Thank you!');
  await writer.page.reload();
  await expect(writer.page.getByRole('log')).toContainText('Thank you!');

  // Their own message goes for both.
  reader.page.once('dialog', (dialog) => dialog.accept());
  await reader.page.getByRole('button', { name: 'Delete message: Hello to you' }).click();
  await expect(reader.page.getByRole('log')).not.toContainText('Hello to you');
  await writer.page.reload();
  await expect(writer.page.getByRole('log')).toContainText('Hello <b>Test</b>');
  await expect(writer.page.getByRole('log')).not.toContainText('Hello to you');

  // Blocking stops the other person.
  reader.page.once('dialog', (dialog) => dialog.accept());
  await reader.page.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(reader.page.getByText('You blocked hidden-name')).toBeVisible();
  await writer.page.getByRole('textbox', { name: 'Message to Test Person' }).fill('Are you there?');
  await writer.page.getByRole('button', { name: 'Send' }).click();
  await expect(writer.page.getByText('This person is not accepting new messages')).toBeVisible();
  await expect(writer.page.getByRole('textbox', { name: 'Message to Test Person' })).toHaveValue(
    'Are you there?',
  );
  await reader.page.getByRole('button', { name: 'Unblock' }).click();
  await expect(reader.page.getByRole('textbox', { name: 'Message to hidden-name' })).toBeVisible();
});

test('the inbox needs a login', async ({ page }) => {
  await page.goto('/dashboard/messages');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fmessages$/);
  expect((await page.request.get('/api/messages/unread')).status()).toBe(401);
});
