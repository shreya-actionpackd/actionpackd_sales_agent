import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, userFromToken } from "../auth";
import { OpsError } from "../ops";
import type { PublicUser } from "../types";

export async function currentUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  return userFromToken(jar.get(SESSION_COOKIE)?.value);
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
