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

Sign-up asks for a name, work email, and a password of at least 8 characters. Better Auth hashes the password and stores the account in `data/auth.sqlite`. A one-time verification link is sent and expires after one hour. Sign-in stays closed until that link is opened. Forgot password sends another one-time link.

`ALLOWED_EMAIL_DOMAINS` (comma-separated) rejects other domains. `INVITE_ONLY=true` also requires an admin invite. An invite can admit an address outside the list. The first verified person becomes admin. Admins invite teammates and set admin or sales from Settings.

Verification and reset mail use Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set, otherwise SMTP or Gmail. With none of those, and only outside production, the link is printed in the server log and shown on the verify screen as **Open verification link**. That is the real token URL. The account is not verified until it is opened. Production never shows the link.

```bash
npm run seed
```

loads fictional Chennai companies into `data/db.json`. It does not create a login.

## Daily loop

Today is the home screen: who to contact, with approve, edit, or skip, plus replies, meetings, and renewals. Leads has a 3-step CSV import (upload, map, preview) and a pipeline board. Outreach is pick people, pick a sequence, start. Money holds results, pricing, and the estimator. A short setup checklist sits on Today until leads, email, calendar, a sequence, and a target exist.

`next dev` does not fire eve cron. Due outreach still runs from Outreach, and `eve start` or a Vercel deploy runs the 15-minute schedule.

## Screens

| Route | What it is |
| --- | --- |
| `/` | Today |
| `/leads` | List, board, and CSV import |
| `/outreach` | Sequence builder and approvals |
| `/calendar` | Month view and booking link |
| `/money` | Results, pricing, estimator |
| `/assistant` | Eve sales agent |
| `/settings` | Team and integrations |
| `/book/actionpackd` | Public booking link |
| `/capture` | Public website form |

Layer 7 is not a SKU. It is the guardrails on every package: opt-outs, per-channel rate limits, and pause-for-approval.

## Environment variables

See `.env.example`. Empty means test mode.

| Variable | Turns on |
| --- | --- |
| `BETTER_AUTH_SECRET` | Signs sessions and email tokens. Required in production. |
| `BETTER_AUTH_URL` | Public origin, such as `http://localhost:3000`. |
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

## Persistence and later hosting

The store is a JSON file with a lock, which is the right shape for one local process. Before this runs as more than one server instance, replace `lib/store.ts` with a database and keep the function names the routes and tools already call. Hosting is not set up here. When you deploy, `eve deploy` from this directory ships the Next.js app and the agent together (`next.config.ts` uses `withEve` from `eve/next`). Put the same environment variables on the project. Do not deploy with `INGEST_WEBHOOK_SECRET` empty.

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
