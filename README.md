# Portfolio builder

A Next.js app where anyone can sign up, fill in their developer portfolio, and share it at their own address (`yoursite.com/username`). Every section is edited in a dashboard, with no redeploy.

## Features

- **Accounts.** Sign up with an emailed code, log in with email and password, and reset a forgotten password with an emailed code. Supabase Auth stores the accounts and checks the codes; the site sends the code emails itself through your SMTP account, so Supabase needs no email setup.
- **One portfolio per account.** Pick a username, fill in about, skills, experience, projects, resume and contact details, upload a photo and PDFs, preview privately, then publish to `/username`.
- **Fast, indexable public pages.** Each portfolio is rendered on its first visit and cached (ISR). Saving or publishing refreshes it immediately. Per-person titles, descriptions and social preview images, and published portfolios are listed in `sitemap.xml`.
- **Reports and privacy.** `/report` emails the site's owner about a profile or an account, `/privacy` says what is collected (keep it true when that changes), and `/delete-account` explains deletion.
- **Private inbox.** Members with a portfolio write to each other from the Message button on the cards in Published profiles, shown once logged in (inbox: `/dashboard/messages`). The server checks on every request that the person is one of the two in the conversation; the tables are closed to browsers. Deleting messages (a sent one for both people, a received one only for oneself), blocking, reporting, an off switch and daily limits. Messages stay in the inbox; none are emailed, except a conversation someone reports.
- **Contact form.** Messages go to the owner's verified sign-in email (never an address typed into the content, so the form cannot relay mail to strangers), and that address is never sent to the browser. Validation, a spam trap and rate limits.
- **Safe editing.** Saves carry the version they started from, so a stale tab or second device cannot overwrite newer work. Usernames can be changed from the dashboard's Settings tab (with a live availability check). Each user keeps at most 40 files per kind; uploads never saved into the portfolio are removed after a day.
- **Security.** Every change is checked against the signed-in user on the server; users' files live in their own storage folders and cleanup can never touch anyone else's. Same-origin checks, zod validation, URL sanitizing, file-type sniffing, rate limits and strict security headers (CSP, HSTS, frame denial).
- **Account deletion.** Removes the account, the portfolio and every uploaded file.

## Colour themes

Each portfolio has a `theme`, chosen in the dashboard's Design tab. Themes are described in
`src/lib/content/themes.ts`; `tailwind.config.ts` turns them into CSS variables, so `data-theme` on an
element recolours everything inside it. `SITE_THEME` is the look of the site's own
pages. Classes are written for a dark page; themes marked `light` turn every colour scale around, so use
`text-pure` where text must stay white and `text-on-accent` on plain accent colours. To add one, add its id to `THEME_IDS` and describe it in `THEMES`.

## Tech stack

Next.js 16 · React 19 · TypeScript (strict) · Tailwind CSS 3 · zod · Supabase (Auth, Postgres, Storage) · Nodemailer · Vitest · Playwright

## Getting started

Requires Node.js 20.9 or newer and a Supabase project (the free tier is fine).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Without Supabase settings the home page works, but nobody can sign up.

## Environment variables

| Variable                                             | Required         | Purpose                                                                                                                  |
| ---------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `SUPABASE_URL`                                       | yes              | Supabase project URL.                                                                                                    |
| `SUPABASE_PUBLISHABLE_KEY`                           | yes              | Publishable key (`sb_publishable_…`) used to sign users in. Legacy: `SUPABASE_ANON_KEY`.                                 |
| `SUPABASE_SERVICE_ROLE_KEY`                          | yes              | Secret key for portfolios, files and account deletion. Server-only.                                                      |
| `DATABASE_URL`                                       | no               | Database address (Supabase → Connect → Session pooler). Lets the site create missing tables when it starts. Server-only. |
| `NEXT_PUBLIC_SITE_URL`                               | recommended      | Public URL for email links, canonical links, sitemap and social cards (auto on Vercel).                                  |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`   | yes              | Sends sign-up and reset codes, and contact-form messages. Gmail needs an App Password.                                   |
| `REPORT_EMAIL`                                       | no               | Where reports about profiles go. Without it, to `SMTP_USER`.                                                             |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | strongly advised | Shared rate limits across serverless instances. Otherwise limits are per instance.                                       |

## Supabase setup

1. Create a project. From **Project Settings → API**, copy the **Project URL**, the **publishable** key and a **secret** key into the environment (API Keys page; the legacy anon and service_role keys also work until Supabase retires them).
2. Set `DATABASE_URL` and the tables are created when the site starts or builds (`npm run db:setup` does it by hand; nothing is ever deleted). Or, in **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql) once, and again after an update that changes it. It creates the `portfolios` table, the private message tables (Row Level Security on, server-only access) and the `resume`, `project-docs` and `images` storage buckets.
3. **Authentication → Providers → Email:** keep **Confirm email** on. Passwords need at least 6 characters (Supabase's minimum; raise it there and in `src/lib/passwordPolicy.ts` together).
4. Nothing else: the site emails the codes itself (see `SMTP_*`), so Supabase's own SMTP, templates and email rate limits are not used. Codes are 6–10 digits (Supabase → Authentication → Emails sets the length) and expire after an hour.

### Backups

`npm run db:backup` saves every table and uploaded file in `backups/` on this computer (needs `DATABASE_URL`). Do it regularly: Supabase's free plan keeps none. The copy holds private messages, so git ignores it; keep it private and delete old ones. Logins and passwords are not in it.

`npm run db:restore -- backups/<name>` puts back rows that are missing. It never changes or deletes any, and leaves out accounts that no longer exist. Messages and portfolios deleted since the copy come back too, so use it only after a loss. Uploaded files are put back by hand in Supabase → Storage.

### Region

[`vercel.json`](vercel.json) runs the server code in Mumbai (`bom1`), next to the database. Change both together.

### Moving the original single-owner site over

1. Sign up and choose your username.
2. In **SQL Editor**, copy the old content into your portfolio and publish it (replace `your-username`):

   ```sql
   update public.portfolios
     set data = (select data from public.portfolio_content where id = 1), published = true
     where username = 'your-username';
   ```

Old `/admin/...` addresses redirect to `/login` and `/dashboard`.

## Scripts

| Command                           | What it does                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Development server.                                                                                                                                                    |
| `npm run build` / `npm start`     | Production build and server.                                                                                                                                           |
| `npm run lint`                    | ESLint (Next.js core-web-vitals + TypeScript rules).                                                                                                                   |
| `npm run typecheck`               | Generates route types and runs `tsc`.                                                                                                                                  |
| `npm run format` / `format:check` | Prettier.                                                                                                                                                              |
| `npm test`                        | Unit tests (Vitest).                                                                                                                                                   |
| `npm run test:e2e`                | Browser smoke tests (Playwright) against a production build. Run `npx playwright install chromium` once first, or set `PW_CHANNEL=msedge` to use an installed browser. |
| `npm run check`                   | Typecheck, lint, format check and unit tests together.                                                                                                                 |

CI runs all of these on every push to `main` and every pull request (`.github/workflows/ci.yml`).

## Project structure

```
src/
├── app/
│   ├── page.tsx                     # Home page
│   ├── portfolios/                  # Every published portfolio, by category
│   ├── [username]/                  # Public portfolios (ISR) and their social images
│   ├── login, signup, forgot-password/
│   ├── auth/confirm/                # Where email links land
│   ├── dashboard/                   # Editor, private preview, account settings
│   ├── robots.ts, sitemap.ts        # SEO routes
│   └── api/
│       ├── auth/                    # signup, verify, resend, login, logout, forgot, reset, password
│       ├── portfolio/               # POST create, PUT save, publish
│       ├── uploads/                 # POST: resume, project PDFs, profile photo
│       ├── account/                 # DELETE: delete the account
│       └── contact/                 # POST: message a portfolio's owner
├── components/
│   ├── sections/                    # Portfolio sections (server components)
│   ├── site/                        # Portfolio view, header, PDF viewer, contact form
│   ├── admin/                       # Dashboard, editors, account forms
│   └── ui/                          # Icons, modal behaviour
├── lib/
│   ├── supabase/                    # Auth (per-request, cookies) and service-role clients
│   ├── portfolios.ts                # Portfolio storage, always scoped to the owner
│   ├── authApi.ts                   # Route helpers: current user, error responses
│   ├── username.ts, passwordPolicy.ts
│   ├── content/                     # Schema (zod), section kinds, categories, defaults
│   ├── rateLimit.ts, http.ts        # Request guards
│   ├── storage.ts, uploads.ts       # Supabase Storage, per-user folders
│   └── mailer.ts, contact.ts        # Contact form
└── proxy.ts                         # Refreshes sessions and guards /dashboard
supabase/schema.sql                  # Database and storage setup
tests/unit, e2e/                     # Vitest and Playwright tests
```

## Deployment (Vercel)

1. Import the repository in Vercel.
2. Add the environment variables above for **Production** (and Preview if you use it).
3. Finish the Supabase setup above, with your production address in the URL settings.
4. Deploy. Portfolio edits go live without a redeploy.

The Vercel Hobby plan is for non-commercial use; a site that charges users or shows ads needs Pro.
