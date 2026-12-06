import { hashToken, newId, newToken, verifyPassword } from "./password";
import { readDb, updateDb } from "./store";
import type { PublicUser } from "./types";

const FOURTEEN_DAYS = 14 * 24 * 3600 * 1000;

export function toPublicUser(user: { id: string; tenantId: string; name: string; email: string; role: PublicUser["role"] }): PublicUser {
  return { id: user.id, tenantId: user.tenantId, name: user.name, email: user.email, role: user.role };
}

export async function login(email: string, password: string): Promise<{ token: string; user: PublicUser } | null> {
  const normalized = email.trim().toLowerCase();
  return updateDb((db) => {
    const user = db.users.find((item) => item.email === normalized);
    if (!user || !verifyPassword(password, user.passwordHash)) return null;
    const token = newToken();
    db.sessions.push({
      id: newId("ses"),
      tokenHash: hashToken(token),
      userId: user.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + FOURTEEN_DAYS).toISOString(),
    });
    return { token, user: toPublicUser(user) };
  });
}

export async function userFromToken(token: string | undefined | null): Promise<PublicUser | null> {
  if (!token) return null;
  const db = await readDb();
  const session = db.sessions.find((item) => item.tokenHash === hashToken(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) return null;
  const user = db.users.find((item) => item.id === session.userId);
  return user ? toPublicUser(user) : null;
}

export async function logout(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const hash = hashToken(token);
  await updateDb((db) => {
    db.sessions = db.sessions.filter((item) => item.tokenHash !== hash);
  });
}

export function readCookie(header: string, name: string): string | null {
  const parts = header.split(/;\s*/);
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return null;
}

export const SESSION_COOKIE = "aps_session";
