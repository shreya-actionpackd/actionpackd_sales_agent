import { requestOrigin } from "@/lib/origin";
import { finishGoogle, OpsError } from "@/lib/ops";
import { currentUser } from "@/lib/server/session";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = requestOrigin(request);
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin));
  try {
    await finishGoogle(user, url.searchParams.get("code") ?? "", url.searchParams.get("state") ?? "", `${origin}/api/calendar/google/callback`);
    return NextResponse.redirect(new URL("/calendar?connected=1", origin));
  } catch (error) {
    const message = error instanceof OpsError ? error.message : "Google connection failed.";
    return NextResponse.redirect(new URL(`/calendar?error=${encodeURIComponent(message)}`, origin));
  }
}
