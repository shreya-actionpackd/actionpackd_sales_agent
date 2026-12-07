import { createHash, randomBytes } from "node:crypto";
import { readDb, updateDb } from "./store";
import type { Invite } from "./types";

export type InviteRole = "admin" | "sales";

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function openInvite(invites: Invite[] | undefined, email: string): Invite | undefined {
  const now = Date.now();
  return (invites ?? [])
    .filter((invite) => invite.email === email.trim().toLowerCase() && !invite.usedAt && Date.parse(invite.expiresAt) > now)
    .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt))[0];
}

export async function createInvite(input: { email: string; role: InviteRole }): Promise<{ token: string; expiresAt: string }> {
  const token = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  await updateDb((db) => {
    if (!db.invites) db.invites = [];
    db.invites.push({
      id: `inv_${token.slice(0, 8)}`,
      email: input.email.trim().toLowerCase(),
      role: input.role,
      tokenHash: hash(token),
      expiresAt,
      usedAt: null,
    });
  });
  return { token, expiresAt };
}

export async function hasOpenInvite(email: string): Promise<boolean> {
  const db = await readDb();
  return Boolean(openInvite(db.invites, email));
}

/** Marks the invite used and returns its role. Signup consumes it once. */
export async function takeInviteRole(email: string): Promise<InviteRole | null> {
  let role: InviteRole | null = null;
  await updateDb((db) => {
    const invite = openInvite(db.invites, email);
    if (!invite) return;
    invite.usedAt = new Date().toISOString();
    role = invite.role;
  });
  return role;
}
