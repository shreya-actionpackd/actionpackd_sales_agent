/** Public origin for auth links and OAuth redirects. */

export function publicOrigin(): string | undefined {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return undefined;
}

export function trustedOrigins(): string[] {
  const origins = new Set<string>(["https://*.vercel.app"]);
  const add = (value?: string) => {
    if (!value) return;
    origins.add(value.replace(/\/$/, ""));
  };
  add(process.env.BETTER_AUTH_URL);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (process.env.VERCEL_URL) add(`https://${process.env.VERCEL_URL}`);
  return [...origins];
}

export function requestOrigin(request: Request): string {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (host) return `${proto || "https"}://${host}`;
  const fromRequest = new URL(request.url).origin;
  return publicOrigin() || fromRequest;
}
