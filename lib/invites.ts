import { createHash, randomBytes } from "node:crypto";
import type Database from "better-sqlite3";

export type InviteRole = "admin" | "sales";

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function ensureInviteTable(database: Database.Database): void {
  database.exec(`
    create table if not exists invite (
      id text primary key,
      email text not null,
      role text not null,
      token_hash text not null,
      expires_at integer not null,
      used_at integer
    )
  `);
}

export function createInvite(database: Database.Database, input: { email: string; role: InviteRole }): { token: string; expiresAt: number } {
  ensureInviteTable(database);
  const token = randomBytes(24).toString("hex");
  const expiresAt = Date.now() + 7 * 24 * 3600 * 1000;
  database
    .prepare("insert into invite (id, email, role, token_hash, expires_at, used_at) values (?, ?, ?, ?, ?, null)")
    .run(`inv_${token.slice(0, 8)}`, input.email.trim().toLowerCase(), input.role, hash(token), expiresAt);
  return { token, expiresAt };
}

export function hasOpenInvite(database: Database.Database, email: string): boolean {
  ensureInviteTable(database);
  const row = database
    .prepare("select id from invite where email = ? and used_at is null and expires_at > ?")
    .get(email.trim().toLowerCase(), Date.now()) as { id: string } | undefined;
  return Boolean(row);
}

/** Marks the invite used and returns its role. Signup consumes it once. */
export function takeInviteRole(database: Database.Database, email: string): InviteRole | null {
  ensureInviteTable(database);
  const row = database
    .prepare("select id, role from invite where email = ? and used_at is null and expires_at > ? order by expires_at desc")
    .get(email.trim().toLowerCase(), Date.now()) as { id: string; role: InviteRole } | undefined;
  if (!row) return null;
  database.prepare("update invite set used_at = ? where id = ?").run(Date.now(), row.id);
  return row.role;
}
