import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATH = [/^\/login$/, /^\/book(\/|$)/, /^\/capture$/, /^\/api\/auth\/login$/, /^\/api\/brand/, /^\/api\/book/, /^\/api\/ingest\//];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next") || pathname.startsWith("/eve") || pathname.startsWith("/_eve")) return NextResponse.next();
  const token = request.cookies.get("aps_session")?.value;
  const open = PUBLIC_PATH.some((pattern) => pattern.test(pathname));
  if (!token && !open) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: { "cache-control": "no-store" } });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (token && pathname === "/login") {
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
