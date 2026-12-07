import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { APIError } from "better-auth/api";
import { signupDecision } from "../lib/auth-policy";
import { EMAIL_NOT_CONFIGURED, emailSendBlockReason, latestDevLink } from "../lib/auth-mail";
import { usesPostgres } from "../lib/database-url";
import { publicOrigin, trustedOrigins } from "../lib/origin";

test("vercel production and preview urls are trusted auth origins", () => {
  const previous = {
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_URL: process.env.VERCEL_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  };
  delete process.env.BETTER_AUTH_URL;
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_PROJECT_PRODUCTION_URL = "desk.example.com";
  process.env.VERCEL_URL = "desk-git-preview.vercel.app";
  assert.equal(publicOrigin(), "https://desk.example.com");
  const trusted = trustedOrigins();
  assert.ok(trusted.includes("https://*.vercel.app"));
  assert.ok(trusted.includes("https://desk.example.com"));
  assert.ok(trusted.includes("https://desk-git-preview.vercel.app"));
  process.env.VERCEL_ENV = "preview";
  assert.equal(publicOrigin(), "https://desk-git-preview.vercel.app");
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("vercel without DATABASE_URL fails clearly", () => {
  const previousVercel = process.env.VERCEL;
  const previousUrl = process.env.DATABASE_URL;
  const previousPostgres = process.env.POSTGRES_URL;
  process.env.VERCEL = "1";
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  assert.throws(() => usesPostgres(), /DATABASE_URL is required/);
  if (previousVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = previousVercel;
  if (previousUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousUrl;
  if (previousPostgres === undefined) delete process.env.POSTGRES_URL;
  else process.env.POSTGRES_URL = previousPostgres;
});

test("production without an email provider refuses to send", () => {
  const previous = {
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    GMAIL_USER: process.env.GMAIL_USER,
    GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD,
  };
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  assert.equal(emailSendBlockReason("production"), EMAIL_NOT_CONFIGURED);
  assert.equal(emailSendBlockReason("development"), null);
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("signup is limited to the allow-listed domain unless there is an invite", () => {
  assert.equal(
    signupDecision({ email: "a@other.com", domains: ["actionpackd.com"], inviteOnly: false, hasInvite: false }).ok,
    false,
  );
  assert.equal(
    signupDecision({ email: "a@actionpackd.com", domains: ["actionpackd.com"], inviteOnly: false, hasInvite: false }).ok,
    true,
  );
  assert.equal(
    signupDecision({ email: "a@other.com", domains: ["actionpackd.com"], inviteOnly: false, hasInvite: true }).ok,
    true,
  );
  const inviteOnly = signupDecision({ email: "a@actionpackd.com", domains: ["actionpackd.com"], inviteOnly: true, hasInvite: false });
  assert.equal(inviteOnly.ok, false);
});

test("signup, unverified login, verification, and reset", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "aps-auth-"));
  process.env.AUTH_DB_PATH = path.join(dir, "auth.sqlite");
  process.env.DATA_DIR = dir;
  delete process.env.VERCEL;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  process.env.ALLOWED_EMAIL_DOMAINS = "actionpackd.com";
  process.env.INVITE_ONLY = "false";
  process.env.BETTER_AUTH_SECRET = "test-secret-actionpackd-sales-agent";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";

  const { createAuth, ensureAuthReady } = await import("../lib/auth");
  const auth = createAuth(process.env.AUTH_DB_PATH);
  const { getMigrations } = await import("better-auth/db/migration");
  await (await getMigrations(auth.options)).runMigrations();
  void ensureAuthReady;

  await assert.rejects(
    () => auth.api.signUpEmail({ body: { name: "Outsider", email: "ada@example.com", password: "correct-horse" } }),
    (error: unknown) => error instanceof APIError && /actionpackd.com/.test(error.message),
  );

  const signed = await auth.api.signUpEmail({
    body: { name: "Priya Raman", email: "priya@actionpackd.com", password: "correct-horse" },
  });
  assert.equal(signed.user.emailVerified, false);

  await assert.rejects(
    () => auth.api.signInEmail({ body: { email: "priya@actionpackd.com", password: "correct-horse" } }),
    (error: unknown) => error instanceof APIError,
  );

  const link = await latestDevLink("priya@actionpackd.com");
  assert.ok(link, "dev mailbox should hold the verification link");
  const token = new URL(link!).searchParams.get("token");
  assert.ok(token);
  await auth.api.verifyEmail({ query: { token: token! } });
  const session = await auth.api.signInEmail({ body: { email: "priya@actionpackd.com", password: "correct-horse" } });
  assert.equal(session.user.emailVerified, true);
  assert.equal(session.user.role, "admin");

  await auth.api.requestPasswordReset({ body: { email: "priya@actionpackd.com", redirectTo: "http://localhost:3000/" } });
  const resetLink = await latestDevLink("priya@actionpackd.com");
  assert.ok(resetLink?.includes("/reset-password/"));
  const resetToken = resetLink!.split("/reset-password/")[1]?.split("?")[0];
  await auth.api.resetPassword({ body: { token: resetToken!, newPassword: "new-horse-1" } });
  await assert.rejects(() => auth.api.signInEmail({ body: { email: "priya@actionpackd.com", password: "correct-horse" } }));
  await auth.api.signInEmail({ body: { email: "priya@actionpackd.com", password: "new-horse-1" } });
});
