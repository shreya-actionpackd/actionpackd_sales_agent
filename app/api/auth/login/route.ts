import { login, SESSION_COOKIE } from "@/lib/auth";
import { json } from "@/lib/server/session";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const result = await login(body.email ?? "", body.password ?? "");
  if (!result) return json({ error: "Those credentials were not recognised." }, 401);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 14 * 24 * 3600,
  });
  return json({ user: result.user });
}
