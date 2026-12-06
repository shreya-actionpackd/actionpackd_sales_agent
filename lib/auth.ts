import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import Database from "better-sqlite3";
import { sendAuthEmail } from "./auth-mail";
import { allowedDomains, inviteOnly, signupDecision } from "./auth-policy";
import { hasOpenInvite, takeInviteRole } from "./invites";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function authDatabasePath(): string {
  if (process.env.AUTH_DB_PATH) return path.resolve(process.env.AUTH_DB_PATH);
  const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
  return path.join(dir, "auth.sqlite");
}

function authSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is required in production.");
  }
  return "dev-only-actionpackd-sales-secret-change-me";
}

export function openAuthDatabase(file = authDatabasePath()): Database.Database {
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  return db;
}

export function createAuth(file = authDatabasePath()) {
  const database = openAuthDatabase(file);
  return betterAuth({
    database,
    secret: authSecret(),
    baseURL: process.env.BETTER_AUTH_URL,
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Reset your Actionpackd password",
          url,
          text: `Reset your password. This link expires in one hour.\n\n${url}\n`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Verify your Actionpackd email",
          url,
          text: `Confirm this email to sign in. The link expires in one hour.\n\n${url}\n`,
        });
      },
      afterEmailVerification: async (user) => {
        promoteFirstAdmin(database, user.id);
      },
    },
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "sales", input: false },
        tenantId: { type: "string", required: false, defaultValue: "actionpackd", input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const decision = signupDecision({
              email: user.email,
              domains: allowedDomains(),
              inviteOnly: inviteOnly(),
              hasInvite: hasOpenInvite(database, user.email),
            });
            if (!decision.ok) {
              throw new APIError("BAD_REQUEST", { message: decision.reason });
            }
            const invited = takeInviteRole(database, user.email);
            return {
              data: {
                ...user,
                role: invited ?? "sales",
                tenantId: "actionpackd",
              },
            };
          },
        },
      },
    },
    session: {
      cookieCache: { enabled: true, maxAge: 60 },
    },
    plugins: [nextCookies()],
  });
}

function promoteFirstAdmin(database: Database.Database, userId: string): void {
  const admins = database.prepare("select id from user where role = 'admin'").all() as { id: string }[];
  if (admins.length === 0) {
    database.prepare("update user set role = 'admin' where id = ?").run(userId);
  }
}

export const auth = createAuth();

let ready: Promise<void> | null = null;

export function ensureAuthReady(): Promise<void> {
  ready ??= (async () => {
    const { getMigrations } = await import("better-auth/db/migration");
    const plan = await getMigrations(auth.options);
    await plan.runMigrations();
  })();
  return ready;
}

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "sales";
  tenantId: string;
  emailVerified: boolean;
};
