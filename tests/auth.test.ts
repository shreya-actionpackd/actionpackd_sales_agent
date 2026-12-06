import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { APIError } from "better-auth/api";
import { signupDecision } from "../lib/auth-policy";
import { latestDevLink } from "../lib/auth-mail";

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
