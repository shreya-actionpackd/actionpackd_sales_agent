import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { promoteFirstAdmin, setAuthDriver } from "./auth-users";
import { EMAIL_NOT_CONFIGURED, emailProvider, sendAuthEmail } from "./auth-mail";
import { allowedDomains, inviteOnly, signupDecision } from "./auth-policy";
import { databaseUrl, isBuildPhase, requiresPostgres } from "./database-url";
import { hasOpenInvite, takeInviteRole } from "./invites";
import { publicOrigin, trustedOrigins } from "./origin";
import { getPool } from "./postgres";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function authDatabasePath(): string {
  if (process.env.AUTH_DB_PATH) return path.resolve(process.env.AUTH_DB_PATH);
  const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
  return path.join(dir, "auth.sqlite");
}

function authSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  if (requiresPostgres()) throw new Error("BETTER_AUTH_SECRET is required in production.");
  return "dev-only-actionpackd-sales-secret-change-me";
}

function openSqlite(file: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  const require = createRequire(import.meta.url);
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  return db;
}

export function createAuth(sqliteFile?: string) {
  const url = sqliteFile ? undefined : databaseUrl();
  if (!sqliteFile && !url && requiresPostgres()) {
    throw new Error(
      "DATABASE_URL is required on Vercel and in production. Connect Neon (or another Postgres database) and set DATABASE_URL. POSTGRES_URL is accepted as a fallback.",
    );
  }
  const sqlite = url ? null : openSqlite(sqliteFile ?? authDatabasePath());
  if (sqlite) setAuthDriver({ kind: "sqlite", db: sqlite });
  else setAuthDriver({ kind: "postgres" });

  return betterAuth({
    database: sqlite ?? getPool(),
    secret: authSecret(),
    baseURL: publicOrigin(),
    trustedOrigins: trustedOrigins(),
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      requireEmailVerification: true,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url: resetUrl }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Reset your Actionpackd password",
          url: resetUrl,
          text: `Reset your password. This link expires in one hour.\n\n${resetUrl}\n`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url: verifyUrl }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Verify your Actionpackd email",
          url: verifyUrl,
          text: `Confirm this email to sign in. The link expires in one hour.\n\n${verifyUrl}\n`,
        });
      },
      afterEmailVerification: async (user) => {
        await promoteFirstAdmin(user.id);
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
            if (process.env.NODE_ENV === "production" && emailProvider() === "dev") {
              throw new APIError("BAD_REQUEST", { message: EMAIL_NOT_CONFIGURED });
            }
            const decision = signupDecision({
              email: user.email,
              domains: allowedDomains(),
              inviteOnly: inviteOnly(),
              hasInvite: await hasOpenInvite(user.email),
            });
            if (!decision.ok) throw new APIError("BAD_REQUEST", { message: decision.reason });
            const invited = await takeInviteRole(user.email);
            return { data: { ...user, role: invited ?? "sales", tenantId: "actionpackd" } };
          },
        },
      },
    },
    session: { cookieCache: { enabled: true, maxAge: 60 } },
    plugins: [nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

let instance: AuthInstance | undefined;

export function getAuth(): AuthInstance {
  if (isBuildPhase() && !databaseUrl()) {
    throw new Error("Auth is not available while Next.js is building without DATABASE_URL.");
  }
  instance ??= createAuth();
  return instance;
}

export const auth: AuthInstance = new Proxy({} as AuthInstance, {
  get(_target, property, receiver) {
    const real = getAuth();
    const value = Reflect.get(real, property, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, property) {
    return property in getAuth();
  },
  apply(_target, thisArg, args: unknown[]) {
    const real = getAuth() as unknown as (this: unknown, ...inner: unknown[]) => unknown;
    return real.apply(thisArg, args);
  },
});

let ready: Promise<void> | null = null;

export function ensureAuthReady(): Promise<void> {
  ready ??= (async () => {
    const current = getAuth();
    const { getMigrations } = await import("better-auth/db/migration");
    const plan = await getMigrations(current.options as unknown as BetterAuthOptions);
    await plan.runMigrations();
    if (databaseUrl()) {
      const { ensureStoreReady } = await import("./store");
      await ensureStoreReady();
    }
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
