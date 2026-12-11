# Amod Kumar Singh — Portfolio

A personal portfolio built with Next.js (App Router), React and Tailwind CSS, with a password-protected admin panel for editing every section without a redeploy.

## Features

- **Fast, indexable public page.** Rendered on the server and cached (ISR). Saving in the admin panel refreshes it immediately.
- **Admin panel.** Edit the about text, skills, experience, projects, resume and contact details. Show, hide and reorder any section or item, and upload a profile photo, a resume and project PDFs.
- **Contact form.** Sends email over SMTP, with validation, a spam trap and rate limiting.
- **SEO.** Per-page metadata, Open Graph image, `sitemap.xml`, `robots.txt` and a favicon.
- **Security.** Signed httpOnly session cookie, server-side route protection, same-origin checks, zod validation of all input, URL sanitizing, file-type sniffing on uploads, rate limits and strict security headers (CSP, HSTS, frame denial).

## Tech stack

Next.js 16 · React 19 · TypeScript (strict) · Tailwind CSS 3 · zod · Supabase (Postgres + Storage) · Nodemailer · Vitest · Playwright

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Without Supabase settings, development saves content to `.data/content.json` and file uploads are disabled. The admin panel is at `/admin`.

## Environment variables

| Variable                                             | Required         | Purpose                                                                                          |
| ---------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------ |
| `ADMIN_PASSWORD`                                     | yes              | Admin panel password.                                                                            |
| `SESSION_SECRET`                                     | yes              | 32+ random characters that sign admin sessions. Changing it, or the password, logs everyone out. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`          | production       | Content storage and file uploads. Server-only; never exposed to the browser.                     |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`   | for contact form | Outgoing mail. Gmail needs an App Password.                                                      |
| `NEXT_PUBLIC_SITE_URL`                               | recommended      | Public URL for canonical links, sitemap and social cards (auto-detected on Vercel).              |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | optional         | Shared rate limits across serverless instances. Otherwise limits are per instance.               |

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Supabase setup

1. Create a project and copy the **Project URL** and **service_role** key into the environment.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql). It creates the `portfolio_content` table (with Row Level Security on) and the public `resume`, `project-docs` and `images` buckets.
3. Log in to `/admin` and click **Save changes** once to store the initial content.

Until the first save, the site shows the bundled content in [`src/lib/content/seed.json`](src/lib/content/seed.json).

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

CI runs all of these on every push and pull request (`.github/workflows/ci.yml`).

## Project structure

```
src/
├── app/
│   ├── page.tsx                 # Public page (server component, ISR)
│   ├── layout.tsx               # Root layout, fonts, base metadata
│   ├── opengraph-image.tsx      # Social preview image
│   ├── robots.ts, sitemap.ts    # SEO routes
│   ├── admin/                   # Login and dashboard pages
│   └── api/
│       ├── auth/login, logout   # Session cookie
│       ├── content/             # PUT: validate and publish content
│       ├── uploads/             # POST: resume, project PDFs, profile photo
│       └── contact/             # POST: contact form email
├── components/
│   ├── sections/                # Public page sections (server components)
│   ├── site/                    # Interactive pieces: header, PDF viewer, contact form
│   ├── admin/                   # Dashboard, editors, form fields
│   └── ui/                      # Icons, modal behaviour
├── lib/
│   ├── content/                 # Schema (zod), storage, view helpers, seed content
│   ├── session.ts               # Signed session tokens
│   ├── rateLimit.ts, http.ts    # Request guards
│   ├── storage.ts, uploads.ts   # Supabase Storage
│   └── mailer.ts, contact.ts    # Contact form
└── proxy.ts                     # Redirects for /admin routes
supabase/schema.sql              # Database and storage setup
tests/unit, e2e/                 # Vitest and Playwright tests
```

## Deployment (Vercel)

1. Import the repository in Vercel.
2. Add the environment variables above for **Production** (and Preview if you use it).
3. Deploy. Content edits in the admin panel go live without a redeploy.

## License

Personal portfolio. All rights reserved.
