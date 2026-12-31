import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const STUB_PORT = 3101;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // The first pages after the server starts are slow on a busy computer.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // With one running, the tests' own answers to requests can be skipped. app.spec.ts turns it on.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'chromium',
      // PW_CHANNEL=msedge (or chrome) runs the tests in an installed browser instead of the bundled one.
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined },
    },
  ],
  webServer: [
    {
      // Stands in for Supabase, with a few portfolios and one account.
      command: 'node tests/stubs/supabase.mjs',
      url: `http://localhost:${STUB_PORT}/health`,
      reuseExistingServer: !isCI,
      env: { PORT: String(STUB_PORT) },
    },
    {
      // CI builds in an earlier step; locally, build first so the tests run against production output.
      command: isCI ? `npm run start -- -p ${PORT}` : `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      timeout: 240_000,
      reuseExistingServer: !isCI,
      env: {
        NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
        // Test values keep .env from supplying real services: portfolios come from the stand-in,
        // the only account is the stand-in's, and no email is sent.
        SUPABASE_URL: `http://localhost:${STUB_PORT}`,
        SUPABASE_ANON_KEY: '',
        SUPABASE_PUBLISHABLE_KEY: 'test-only',
        SUPABASE_SERVICE_ROLE_KEY: 'test-only',
        // Building and starting the site must never touch a real database.
        DATABASE_URL: '',
        SMTP_PASS: '',
        SMTP_USER: '',
        REPORT_EMAIL: '',
        // The AI service is a stand-in too.
        GROQ_API_KEY: 'test-only',
        GROQ_API_URL: `http://localhost:${STUB_PORT}/ai`,
        GROQ_MODEL: '',
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
      },
    },
  ],
});
