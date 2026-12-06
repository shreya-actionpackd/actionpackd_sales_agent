/**
 * Provider interfaces. Live adapters run only when their env vars are set.
 * Otherwise the sales kit stays in test mode and never contacts the network.
 */

import type { Channel, ChannelMode } from "./types";

export type DeliveryRequest = {
  to: string;
  body: string;
  idempotencyKey: string;
  subject?: string;
};

export type DeliveryReceipt = {
  id: string;
  mode: ChannelMode;
};

export interface MessagingProvider {
  channel: Channel;
  mode: ChannelMode;
  send(request: DeliveryRequest): Promise<DeliveryReceipt>;
}

export function whatsappMode(): ChannelMode {
  return process.env.REACH_API_KEY && process.env.REACH_API_BASE_URL ? "live" : "test";
}

export function emailMode(): ChannelMode {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "live";
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return "live";
  return "test";
}

export function razorpayMode(): ChannelMode {
  return process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? "live" : "test";
}

export function googleEnvReady(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function sheetsEnvReady(): boolean {
  return googleEnvReady() && Boolean(process.env.GOOGLE_SHEETS_SPREADSHEET_ID);
}

export function aiConnected(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

export function aiModel(): string {
  return process.env.OPENROUTER_MODEL || "openai/gpt-4.1-mini";
}

class MockMessaging implements MessagingProvider {
  constructor(readonly channel: Channel) {}
  readonly mode = "test" as const;
  async send(request: DeliveryRequest): Promise<DeliveryReceipt> {
    return { id: `test_${request.idempotencyKey}`, mode: "test" };
  }
}

class ReachProvider implements MessagingProvider {
  readonly channel = "whatsapp" as const;
  readonly mode = "live" as const;
  async send(request: DeliveryRequest): Promise<DeliveryReceipt> {
    const key = process.env.REACH_API_KEY;
    const base = process.env.REACH_API_BASE_URL?.replace(/\/$/, "");
    if (!key || !base) throw new Error("Reach is not configured. Set REACH_API_KEY and REACH_API_BASE_URL.");
    const response = await fetch(`${base}/messages`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        "idempotency-key": request.idempotencyKey,
      },
      body: JSON.stringify({
        to: request.to,
        text: request.body,
        channel: "whatsapp",
        clientReference: request.idempotencyKey,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Reach rejected the message (${response.status}). ${detail.slice(0, 180)}`);
    }
    const body = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: body.id ?? request.idempotencyKey, mode: "live" };
  }
}

class SmtpProvider implements MessagingProvider {
  readonly channel = "email" as const;
  readonly mode = "live" as const;
  async send(request: DeliveryRequest): Promise<DeliveryReceipt> {
    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;
    const host = process.env.SMTP_HOST || (gmailUser ? "smtp.gmail.com" : "");
    const user = process.env.SMTP_USER || gmailUser || "";
    const pass = process.env.SMTP_PASS || gmailPass || "";
    const port = Number(process.env.SMTP_PORT || (host === "smtp.gmail.com" ? 465 : 587));
    const from = process.env.SMTP_FROM || user;
    if (!host || !user || !pass) throw new Error("Email is not configured. Set SMTP_* or GMAIL_USER and GMAIL_APP_PASSWORD.");
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    const info = await transport.sendMail({
      from,
      to: request.to,
      subject: request.subject || "A note from our team",
      text: request.body,
      headers: { "X-Idempotency-Key": request.idempotencyKey },
    });
    return { id: info.messageId || request.idempotencyKey, mode: "live" };
  }
}

export function getProvider(channel: Channel): MessagingProvider {
  if (channel === "whatsapp") {
    return whatsappMode() === "live" ? new ReachProvider() : new MockMessaging("whatsapp");
  }
  return emailMode() === "live" ? new SmtpProvider() : new MockMessaging("email");
}

export type PaymentLinkRequest = {
  amountInr: number;
  description: string;
  customer: { name: string; email?: string; phone?: string };
  reference: string;
};

export type PaymentLink = { id: string; url: string; mode: ChannelMode };

export async function createPaymentLink(request: PaymentLinkRequest): Promise<PaymentLink> {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret) {
    return {
      id: `pay_test_${request.reference}`,
      url: `/quotes/${request.reference}`,
      mode: "test",
    };
  }
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: JSON.stringify({
      amount: Math.round(request.amountInr * 100),
      currency: "INR",
      description: request.description,
      reference_id: request.reference,
      customer: {
        name: request.customer.name,
        email: request.customer.email || undefined,
        contact: request.customer.phone || undefined,
      },
      notify: { sms: false, email: false },
      notes: { reference: request.reference },
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Razorpay rejected the payment link (${response.status}). ${detail.slice(0, 180)}`);
  }
  const body = (await response.json()) as { id?: string; short_url?: string };
  return { id: body.id ?? request.reference, url: body.short_url ?? "", mode: "live" };
}

export type SheetRow = (string | number)[];

export async function appendSheet(args: {
  accessToken: string;
  title: string;
  rows: SheetRow[];
}): Promise<{ mode: ChannelMode; detail: string }> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!spreadsheetId || !args.accessToken) {
    return { mode: "test", detail: `Sandbox mirror “${args.title}” (${args.rows.length} rows). No sheet was changed.` };
  }
  const range = encodeURIComponent(`${args.title}!A1`);
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${args.accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({ values: args.rows }),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Sheets rejected the append (${response.status}). ${detail.slice(0, 180)}`);
  }
  return { mode: "live", detail: `Appended ${args.rows.length} rows to ${spreadsheetId}.` };
}

export function googleAuthUrl(state: string, redirectUri: string): string {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("Google OAuth is not configured.");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("scope", [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/spreadsheets",
  ].join(" "));
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeGoogleCode(code: string, redirectUri: string): Promise<{
  refreshToken: string;
  accessToken: string;
  expiry: string;
}> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth is not configured.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!response.ok) throw new Error("Google token exchange failed.");
  const body = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!body.access_token) throw new Error("Google did not return an access token.");
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? "",
    expiry: new Date(Date.now() + (body.expires_in ?? 3600) * 1000).toISOString(),
  };
}

export async function refreshGoogleAccess(refreshToken: string): Promise<{ accessToken: string; expiry: string }> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) throw new Error("Google is not connected.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) throw new Error("Google token refresh failed.");
  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Google did not return an access token.");
  return {
    accessToken: body.access_token,
    expiry: new Date(Date.now() + (body.expires_in ?? 3600) * 1000).toISOString(),
  };
}

export type RemoteEvent = { id: string; title: string; start: string; end: string };

export async function listGoogleEvents(accessToken: string, timeMin: string, timeMax: string): Promise<RemoteEvent[]> {
  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", timeMin);
  url.searchParams.set("timeMax", timeMax);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  const response = await fetch(url, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!response.ok) throw new Error("Google Calendar list failed.");
  const body = (await response.json()) as {
    items?: { id?: string; summary?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } }[];
  };
  return (body.items ?? []).map((item) => ({
    id: item.id ?? "",
    title: item.summary ?? "Busy",
    start: item.start?.dateTime ?? item.start?.date ?? timeMin,
    end: item.end?.dateTime ?? item.end?.date ?? timeMin,
  }));
}

export async function createGoogleEvent(accessToken: string, event: { title: string; start: string; end: string; notes: string }): Promise<string> {
  const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({
      summary: event.title,
      description: event.notes,
      start: { dateTime: event.start },
      end: { dateTime: event.end },
    }),
  });
  if (!response.ok) throw new Error("Google Calendar create failed.");
  const body = (await response.json()) as { id?: string };
  return body.id ?? "";
}
