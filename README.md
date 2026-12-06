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

Open http://localhost:3000.

| | |
| --- | --- |
| Admin | `admin@example.com` / `demo-admin` |
| Sales | `sales@example.com` / `demo-sales` |

The first launch writes fictional Chennai companies to `data/db.json`. They are sample data, not customers.

## Try outreach with the demo CSV

1. Sign in and open **Leads**.
2. Download **Demo CSV**, choose **Upload CSV**, confirm the column mapping, and import. One row is a duplicate of Marina Spice Traders and is skipped. One row has no name and is rejected.
3. Open a new lead and enroll it in **Email founder note** (the first step is not sensitive) or **WhatsApp first conversation** (the first step waits for approval).
4. Open **Sequences**. Approve the waiting WhatsApp if you want it logged. Click **Run due steps**.
5. The send log shows **Test mode**. Nothing left the machine.
6. On the lead, **Log a reply** or **Opt out**, then run due steps again. That enrollment stops and no further message is logged.

**Advance demo clock 1 day** makes the day-1 / day-3 / day-7 steps due without waiting. In production, `agent/schedules/outreach_runner.ts` processes due steps every 15 minutes. `next dev` does not fire eve cron; `eve start` and a Vercel deploy do. The Sequences button is the local control.

## Screens

| Route | What it is |
| --- | --- |
| `/` | Dashboard: reached, replies, pipeline, revenue vs target |
| `/today` | Who to approach, and which catalogue product to pitch |
| `/leads` | Pipeline, scores, CSV import, Sheets mirror |
| `/sequences` | WhatsApp and email sequences, approvals, test-mode log |
| `/calendar` | Month view, reminders, booking link, Google when connected |
| `/book/actionpackd` | Public booking link |
| `/tracker` | Targets, margins, side expenses, financial decisions |
| `/pricing` | Renewals, message margin, package builder across 7 layers |
| `/estimator` | Hours, infra, and API cost into a price, margin, and timeline |
| `/quotes` | Quote, sandbox payment, unpaid follow-up |
| `/campaigns` | Win-back and upsell for quiet customers |
| `/reports` | Weekly reached / replies / meetings / revenue vs target |
| `/ingest` | Meta, IndiaMART, Justdial, and website samples |
| `/capture` | Public website form |
| `/agent` | Chat with the eve sales agent |
| `/settings` | White-label (admin) |

Layer 7 is not a SKU. It is the guardrails on every package: opt-outs, per-channel rate limits, and pause-for-approval.

## Environment variables

See `.env.example`. Empty means test mode.

| Variable | Turns on |
| --- | --- |
| `OPENROUTER_API_KEY` | The agent. Without it, `/agent` shows **AI not connected**. Rules still rank today and file the weekly numbers. |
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
