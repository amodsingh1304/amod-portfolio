/* eslint-disable no-console -- a command-line script talks to the terminal */
// One-time move of the original single-owner portfolio into a normal account.
//
//   node --env-file=.env scripts/move-old-portfolio.mjs amod
//
// It asks for the old admin password (typed here, never shown), checks it against the one saved by
// the old admin, then creates an account for the recovery Gmail with that same password and copies
// the old portfolio into it, published at /<username>. Safe to run again.
import { scrypt, timingSafeEqual } from 'node:crypto';
import { createInterface } from 'node:readline';
import { createClient } from '@supabase/supabase-js';

const username = (process.argv[2] ?? '').trim().toLowerCase();
const fail = (message) => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username) || username.includes('--')) {
  fail('Give a username: node --env-file=.env scripts/move-old-portfolio.mjs amod');
}
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  fail('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.');
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Reads a line without echoing what is typed. */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.includes(question)) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

function verifyOldHash(password, stored) {
  const [scheme, n, r, p, salt, key] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !key) return Promise.resolve(false);
  const expected = Buffer.from(key, 'base64url');
  return new Promise((resolve) =>
    scrypt(
      password.normalize('NFKC'),
      Buffer.from(salt, 'base64url'),
      expected.length,
      { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 },
      (error, derived) => resolve(!error && timingSafeEqual(derived, expected)),
    ),
  );
}

// 1. The old site's content and admin settings.
const { data: rows, error: readError } = await supabase
  .from('portfolio_content')
  .select('id, data')
  .in('id', [1, 2]);
if (readError) fail(`Could not read the old portfolio: ${readError.message}`);
const content = rows.find((row) => row.id === 1)?.data;
const admin = rows.find((row) => row.id === 2)?.data ?? {};
if (!content) fail('The old portfolio content (portfolio_content row 1) was not found.');
const email = typeof admin.recoveryEmail === 'string' ? admin.recoveryEmail.trim().toLowerCase() : '';
if (!email) fail('No recovery Gmail is saved in the old admin. Add one there first.');

// 2. The new table must exist before anything is created.
const probe = await supabase.from('portfolios').select('user_id').limit(1);
if (probe.error) {
  fail(
    'The portfolios table does not exist yet. Run supabase/schema.sql in the Supabase SQL Editor, then run this again.',
  );
}
const { data: taken } = await supabase
  .from('portfolios')
  .select('user_id')
  .eq('username', username)
  .maybeSingle();

console.log(`Moving "${content?.hero?.name ?? 'your portfolio'}" to /${username}, signed in with ${email}.`);

// 3. Prove it's the owner: the old admin password.
const password = await askHidden('Old admin password: ');
const ok = admin.passwordHash
  ? await verifyOldHash(password, admin.passwordHash)
  : Boolean(process.env.ADMIN_PASSWORD) && password === process.env.ADMIN_PASSWORD;
if (!ok) fail('That is not the old admin password.');

// Supabase needs at least 6 characters.
let newPassword = password;
if (newPassword.length < 6 || newPassword.length > 72 || newPassword !== newPassword.trim()) {
  console.log('The new login needs a password of 6–72 characters with no spaces at the ends. Choose one:');
  newPassword = await askHidden('New password: ');
  if (newPassword.length < 6 || newPassword.length > 72 || newPassword !== newPassword.trim()) {
    fail('Password must be 6–72 characters with no spaces at the start or end.');
  }
  if ((await askHidden('Repeat it: ')) !== newPassword) fail("The two passwords don't match.");
}

// 4. The account: create it, or update it if this email already signed up.
let userId;
const created = await supabase.auth.admin.createUser({
  email,
  password: newPassword,
  email_confirm: true,
  user_metadata: { username },
});
if (created.data?.user) {
  userId = created.data.user.id;
} else {
  const { data: list, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find((user) => user.email?.toLowerCase() === email);
  if (error || !existing) fail(`Could not create the account: ${created.error?.message ?? error?.message}`);
  userId = existing.id;
  const updated = await supabase.auth.admin.updateUserById(userId, {
    password: newPassword,
    email_confirm: true,
  });
  if (updated.error) fail(`Could not set the password: ${updated.error.message}`);
}
if (taken && taken.user_id !== userId)
  fail(`/${username} already belongs to another account. Pick another name.`);

// 5. The portfolio, published.
const saved = await supabase
  .from('portfolios')
  .upsert({ user_id: userId, username, data: content, published: true }, { onConflict: 'user_id' });
if (saved.error) fail(`Could not save the portfolio: ${saved.error.message}`);

console.log(
  `\n✓ Done. Log in at /login with ${email} and ${newPassword === password ? 'your old admin password' : 'the new password'}.`,
);
console.log(`  Your portfolio: /${username}   Editor: /dashboard`);
