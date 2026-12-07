import { pgQuery } from "./postgres";

type Row = { id: string; name: string; email: string; role: string | null; verified: unknown };

export type AuthDriver =
  | { kind: "sqlite"; db: import("better-sqlite3").Database }
  | { kind: "postgres" };

let driver: AuthDriver | null = null;

export function setAuthDriver(next: AuthDriver): void {
  driver = next;
}

export function authDriver(): AuthDriver {
  if (!driver) throw new Error("Auth database is not ready.");
  return driver;
}

function verified(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "t" || value === "true";
}

export type ListedUser = { id: string; name: string; email: string; role: "admin" | "sales"; verified: boolean };

export async function listAuthUsers(): Promise<ListedUser[]> {
  const current = authDriver();
  const rows =
    current.kind === "sqlite"
      ? (current.db.prepare("select id, name, email, role, emailVerified as verified from user").all() as Row[])
      : await pgQuery<Row>(`select id, name, email, role, "emailVerified" as verified from "user"`);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role === "admin" ? "admin" : "sales",
    verified: verified(row.verified),
  }));
}

export async function setAuthUserRole(id: string, role: "admin" | "sales"): Promise<void> {
  const current = authDriver();
  if (current.kind === "sqlite") {
    current.db.prepare("update user set role = ? where id = ?").run(role, id);
    return;
  }
  await pgQuery(`update "user" set role = $1 where id = $2`, [role, id]);
}

export async function promoteFirstAdmin(userId: string): Promise<void> {
  const current = authDriver();
  if (current.kind === "sqlite") {
    const admins = current.db.prepare("select id from user where role = 'admin'").all() as { id: string }[];
    if (admins.length === 0) current.db.prepare("update user set role = 'admin' where id = ?").run(userId);
    return;
  }
  const admins = await pgQuery<{ id: string }>(`select id from "user" where role = 'admin'`);
  if (admins.length === 0) await pgQuery(`update "user" set role = 'admin' where id = $1`, [userId]);
}
