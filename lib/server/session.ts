import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, ensureAuthReady, type AuthUser } from "../auth";
import { OpsError } from "../ops";
import type { PublicUser } from "../types";

function asPublic(user: {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  tenantId?: string | null;
  emailVerified: boolean;
}): PublicUser & { emailVerified: boolean } {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "admin" ? "admin" : "sales",
    tenantId: user.tenantId || "actionpackd",
    emailVerified: user.emailVerified,
  };
}

export async function currentUser(): Promise<(PublicUser & { emailVerified: boolean }) | null> {
  await ensureAuthReady();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.emailVerified) return null;
  return asPublic(session.user);
}

export async function requireUser(): Promise<PublicUser> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireApiUser(): Promise<PublicUser> {
  const user = await currentUser();
  if (!user) throw new OpsError("Sign in required.", 401);
  return user;
}

export async function requireAdmin(): Promise<PublicUser> {
  const user = await requireApiUser();
  if (user.role !== "admin") throw new OpsError("An admin has to do that.", 403);
  return user;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return json(await fn());
  } catch (error) {
    if (error instanceof OpsError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: "Something went wrong." }, 500);
  }
}

void 0 as unknown as AuthUser;
