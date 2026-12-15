import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const isCI = Boolean(process.env.CI);

/** Test-only credentials for the throwaway server below. Never real values. */
export const E2E_ADMIN_PASSWORD = 'e2e-admin-password';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // PW_CHANNEL=msedge (or chrome) runs the tests in an installed browser instead of the bundled one.
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined },
    },
  ],
  webServer: {
    // CI builds in an earlier step; locally, build first so the tests run against production output.
    command: isCI ? `npm run start -- -p ${PORT}` : `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: !isCI,
    env: {
      ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
      SESSION_SECRET: 'e2e-session-secret-at-least-32-characters',
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      // Empty values keep .env from supplying real services: the site serves the bundled seed content
      // and sends no email.
      SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      SMTP_PASS: '',
      SMTP_USER: '',
      ADMIN_EMAIL: '',
      UPSTASH_REDIS_REST_URL: '',
      UPSTASH_REDIS_REST_TOKEN: '',
    },
  },
});
