# Actionpackd Sales Agent

An internal sales desk plus a durable [eve](https://eve.dev) agent. Actionpackd uses it first. The brand, catalogue, prices, and limits live in tenant config, so the same kit can be white-labelled for another business.

Messages, payments, calendars, and sheets stay in **test / sandbox mode** until the matching environment variables are set. Nothing is sent just because the app is running.

## What you need

- Node.js 24 or newer (`node -v`)
- npm

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and create an account. There is no demo password.

## Accounts

Sign-up asks for a name, work email, and a password of at least 8 characters. Better Auth hashes the password. Locally, accounts live in `data/auth.sqlite`. On Vercel they live in Postgres (`DATABASE_URL`). A one-time verification link is sent and expires after one hour. Sign-in stays closed until that link is opened. Forgot password sends another one-time link.

`ALLOWED_EMAIL_DOMAINS` (comma-separated) rejects other domains. `INVITE_ONLY=true` also requires an admin invite. An invite can admit an address outside the list. The first verified person becomes admin. Admins invite teammates and set admin or sales from Settings.

Verification and reset mail use Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set, otherwise SMTP or Gmail. With none of those, and only outside production, the link is printed in the server log and shown on the verify screen as **Open verification link**. That is the real token URL. The account is not verified until it is opened. Production never shows the link.

```bash
npm run seed
```

loads fictional Chennai companies. Locally that is `data/db.json`. When `DATABASE_URL` is set, it writes the same document to Postgres. It does not create a login.

## Daily loop

The home screen is the dashboard: greeting, revenue against target, pipeline, and due outreach. Today is the ranked approach list. Leads is a table and a stage board, with a 3-step CSV import. Sequences holds pause-for-approval, enrollments, and the send log. Outreach is pick people, pick a sequence, start. An empty production book does not load demo companies. Each empty page says what to do next.

`npm run seed` is manual. Do not run it against production.

`next dev` does not fire eve cron. Due outreach still runs from Sequences, and `eve start` or a Vercel deploy runs the 15-minute schedule.

## Screens

| Route | What it is |
| --- | --- |
| `/` | Dashboard: revenue, pipeline, due outreach |
| `/today` | Who to approach today |
| `/leads` | Table, board, and CSV import |
| `/sequences` | Approvals, enrollments, send log |
| `/outreach` | Pick people, pick a sequence, start |
| `/ingest` | Meta, IndiaMART, Justdial, website |
| `/calendar` | Month view and booking link |
| `/tracker` | Revenue, target, margins, side expenses |
| `/pricing` | Renewals and the 7-layer package builder |
| `/estimator` | Job cost and recommended price |
| `/quotes` | Saved quotes and payment links |
| `/campaigns` | Win-back and upsell |
| `/money` | Results, pricing, and estimator together |
| `/reports` | Weekly numbers |
| `/assistant` | Eve sales agent |
| `/settings` | Team and integrations |
| `/book/actionpackd` | Public booking link |
| `/capture` | Public website form |

Layer 7 is not a SKU. It is the guardrails on every package: opt-outs, per-channel rate limits, and pause-for-approval.

## Environment variables

See `.env.example`. Empty means test mode.

| Variable | Turns on |
| --- | --- |
| `DATABASE_URL` or `POSTGRES_URL` | Postgres for accounts and the sales book. Required on Vercel. |
| `BETTER_AUTH_SECRET` | Signs sessions and email tokens. Required in production. |
| `BETTER_AUTH_URL` | Public origin. Optional on Vercel: production uses `VERCEL_PROJECT_PRODUCTION_URL`, previews use `VERCEL_URL`. |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated domains that may sign up. |
| `INVITE_ONLY` | `true` requires an admin invite. |
| `RESEND_API_KEY` and `EMAIL_FROM` | Verification and reset email via Resend. |
| `OPENROUTER_API_KEY` | The assistant. Without it, Assistant shows **AI not connected**. |
| `OPENROUTER_MODEL` | Any OpenRouter model id. Default `openai/gpt-4.1-mini`. |
| `OPENROUTER_CONTEXT_TOKENS` | Context window for compaction. Default `128000`. |
| `REACH_API_KEY` and `REACH_API_BASE_URL` | Live WhatsApp. Both are required. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Live email. |
| `GMAIL_USER` and `GMAIL_APP_PASSWORD` | Gmail via `smtp.gmail.com` when SMTP host is unset. |
| `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` | Calendar connect on the Calendar page. Redirect URI: `http://localhost:3000/api/calendar/google/callback`. |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Live Sheets append, using the same Google sign-in. Otherwise **Mirror to Sheets** only writes a sandbox log. |
| `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` | Live payment links. Otherwise the quote link is sandbox and **Simulate payment** marks it paid locally. |
| `INGEST_WEBHOOK_SECRET` | Require `x-ingest-secret` on `/api/ingest/{meta_ads,indiamart,justdial,website}`. Optional `x-tenant-id`. Unset, samples are accepted and marked unverified. |
| `DATA_DIR` | Where `db.json` is stored. Default `./data`. |

### Reach

When both Reach variables are set, WhatsApp sends `POST {REACH_API_BASE_URL}/messages` with `Authorization: Bearer …` and JSON `{ to, text, channel: "whatsapp", clientReference }`. `clientReference` is the message id. Point `REACH_API_BASE_URL` at the real Reach path when you have it; the adapter does not guess a host.

### Agent

The agent is an eve project in `agent/`. Tools read and write the same store as the desk. Sensitive and bulk outreach, sequence enrollment, and calendar creates pause for approval in the chat. Schedules, in Asia/Kolkata:

- 08:30 daily — approach list
- 08:45 Mondays — weekly report
- every 15 minutes — due outreach, including when no model key is set

`npm run dev` starts Next.js, which starts the agent and serves it at `/eve/v1/*`. `npm run dev:eve` is the eve terminal UI only.

The model is OpenRouter through the OpenAI-compatible API. It is chosen in `agent/agent.ts` from the environment, not hard-coded to one vendor account.

## White-label

1. Sign in as admin and open **White-label**, or edit `lib/config.ts` (`defaultTenantConfig`) before the first run.
2. Set the brand name, city, domain, tagline, accent, logo, rate limits, and catalogue prices.
3. Replace `public/actionpackd-logo.png` if the new business has its own mark. Do not redraw the Actionpackd wordmark; it is the official file.
4. Products, prices, and limits are read from the tenant record. Screens do not hard-code Actionpackd prices.
5. Every lead, sequence, quote, and renewal is stored with a `tenantId`. A second business is another tenant on the same deployment, with its own users.

**Reset demo data** on the settings page rebuilds the fictional book from `lib/config.ts`.

## Scripts

```bash
npm test          # pricing, estimator, stop-on-reply, opt-out, rate limit, approval hold
npm run typecheck
npm run dev       # desk + agent
npm run build && npm start
```

## Deploy to Vercel

Framework: **Next.js**. Build command: `npm run build` (`next build`). `next.config.ts` uses `withEve`, so the same build compiles the eve agent and registers its schedules (daily plan 08:30 IST, weekly report Monday 08:45 IST, outreach every 15 minutes). Node.js **24**. No custom output directory. Install command: default `npm install`.

Connect Neon from the Vercel Marketplace so it injects `DATABASE_URL` (and `POSTGRES_URL`). Production and preview both refuse to boot without one of those: the filesystem on Vercel does not keep SQLite or `data/db.json`.

Then set env vars and deploy `main`.

Required to boot:

| Variable | Why |
| --- | --- |
| `DATABASE_URL` | Postgres for Better Auth and the sales book. `POSTGRES_URL` is accepted if `DATABASE_URL` is empty. |
| `BETTER_AUTH_SECRET` | Signs session cookies and email tokens. `openssl rand -base64 32` |

Required for signup to send a verification email (otherwise the signup page shows “Email sending isn't configured. Contact an admin.”):

| Variable | Why |
| --- | --- |
| `RESEND_API_KEY` and `EMAIL_FROM` | Verification and password reset. SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) or Gmail (`GMAIL_USER`, `GMAIL_APP_PASSWORD`) can replace Resend. |

Optional:

| Variable | Why |
| --- | --- |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated domains that may sign up, for example `actionpackd.com`. Unset, any domain can sign up. |
| `BETTER_AUTH_URL` | Override the public origin. If unset, production uses `VERCEL_PROJECT_PRODUCTION_URL` and previews use `VERCEL_URL`. `https://*.vercel.app` is already a trusted origin. |
| `INVITE_ONLY` | `true` requires an admin invite. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_CONTEXT_TOKENS` | Assistant. Omitted, the panel says AI is not connected. |
| `REACH_API_KEY`, `REACH_API_BASE_URL` | Live WhatsApp. Omitted, outreach stays in test mode. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Calendar. Redirect URI: `https://<deployed-host>/api/calendar/google/callback` (the request origin, not localhost). |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Live sheet mirror. Needs the Google sign-in above. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Live payment links. |
| `INGEST_WEBHOOK_SECRET` | Require `x-ingest-secret` on lead webhooks. |

After the first deploy:

```bash
npm run db:migrate   # auth tables + app_store; also runs on the first request
npm run seed         # optional fictional book, against DATABASE_URL when it is set
```

`db:migrate` and the first request both call Better Auth’s migrator, so a fresh database does not need a manual SQL file.

## Project map

```text
agent/            eve instructions, tools, skills, schedules
app/              Next.js desk
components/       shell, chat, interactive views
lib/              tenant config, sequences, pricing, providers, store
lib/config.ts     white-label template (Actionpackd defaults)
tests/            core maths and sequence rules
public/actionpackd-logo.png
```
