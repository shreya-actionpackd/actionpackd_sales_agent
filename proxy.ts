import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATH = [
  /^\/login$/,
  /^\/signup$/,
  /^\/forgot$/,
  /^\/reset-password(\/|$)/,
  /^\/verify-email$/,
  /^\/book(\/|$)/,
  /^\/capture$/,
  /^\/api\/auth(\/|$)/,
  /^\/api\/dev\/mailbox$/,
  /^\/api\/brand/,
  /^\/api\/book/,
  /^\/api\/ingest\//,
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next") || pathname.startsWith("/eve") || pathname.startsWith("/_eve")) return NextResponse.next();
  const open = PUBLIC_PATH.some((pattern) => pattern.test(pathname));
  const session = getSessionCookie(request);
  if (!session && !open) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: { "cache-control": "no-store" } });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (session && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|csv|ico|svg|jpg|jpeg|webp)$).*)"],
};
