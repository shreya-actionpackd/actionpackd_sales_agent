import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function mailboxPath(): string {
  const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
  return path.join(dir, "dev-mailbox.json");
}

export function emailProvider(): "resend" | "smtp" | "dev" {
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return "resend";
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return "smtp";
  return "dev";
}

export function devMailboxEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && emailProvider() === "dev";
}

type Mailbox = Record<string, { url: string; subject: string; at: string }>;

async function rememberDevLink(to: string, url: string, subject: string): Promise<void> {
  if (!devMailboxEnabled()) return;
  const file = mailboxPath();
  await mkdir(path.dirname(file), { recursive: true });
  let current: Mailbox = {};
  try {
    current = JSON.parse(await readFile(file, "utf8")) as Mailbox;
  } catch {
    current = {};
  }
  current[to.trim().toLowerCase()] = { url, subject, at: new Date().toISOString() };
  await writeFile(file, JSON.stringify(current, null, 2));
}

export async function latestDevLink(email: string): Promise<string | null> {
  if (!devMailboxEnabled()) return null;
  try {
    const current = JSON.parse(await readFile(mailboxPath(), "utf8")) as Mailbox;
    return current[email.trim().toLowerCase()]?.url ?? null;
  } catch {
    return null;
  }
}

export const EMAIL_NOT_CONFIGURED = "Email sending isn't configured. Contact an admin.";

export function emailSendBlockReason(nodeEnv = process.env.NODE_ENV): string | null {
  if (nodeEnv === "production" && emailProvider() === "dev") return EMAIL_NOT_CONFIGURED;
  return null;
}

export async function sendAuthEmail(input: { to: string; subject: string; text: string; url: string }): Promise<void> {
  const provider = emailProvider();
  const blocked = emailSendBlockReason();
  if (blocked) throw new Error(blocked);
  if (provider === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: input.to,
        subject: input.subject,
        text: input.text,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Resend rejected the email (${response.status}). ${detail.slice(0, 180)}`);
    }
    return;
  }
  if (provider === "smtp") {
    const gmailUser = process.env.GMAIL_USER;
    const host = process.env.SMTP_HOST || (gmailUser ? "smtp.gmail.com" : "");
    const user = process.env.SMTP_USER || gmailUser || "";
    const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "";
    const port = Number(process.env.SMTP_PORT || (host === "smtp.gmail.com" ? 465 : 587));
    const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || user;
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
    await transport.sendMail({ from, to: input.to, subject: input.subject, text: input.text });
    return;
  }
  console.log(`[auth email] to=${input.to} subject="${input.subject}" link=${input.url}`);
  await rememberDevLink(input.to, input.url, input.subject);
}
