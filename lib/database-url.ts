/** Postgres connection used on Vercel. Local dev falls back when this is unset. */

export function databaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  return url && url.trim().length > 0 ? url.trim() : undefined;
}

export function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

/** Vercel and production must not silently use the ephemeral filesystem. */
export function requiresPostgres(): boolean {
  if (isBuildPhase()) return false;
  return Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
}

export function usesPostgres(): boolean {
  if (databaseUrl()) return true;
  if (requiresPostgres()) {
    throw new Error(
      "DATABASE_URL is required on Vercel and in production. Connect Neon (or another Postgres database) and set DATABASE_URL. POSTGRES_URL is accepted as a fallback.",
    );
  }
  return false;
}
