import { usesPostgres } from "./database-url";
import type { DB } from "./types";

export const SCHEMA_VERSION = 1;

async function backend() {
  if (usesPostgres()) return import("./store-postgres");
  return import("./store-file");
}

export async function ensureStoreReady(): Promise<void> {
  const store = await backend();
  await store.ensureStoreReady();
}

export async function readDb(): Promise<DB> {
  const store = await backend();
  return store.readDb();
}

export async function updateDb<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const store = await backend();
  return store.updateDb(fn);
}

export async function resetDb(): Promise<DB> {
  const store = await backend();
  return store.resetDb();
}

export async function seedDemo(): Promise<DB> {
  const store = await backend();
  return store.seedDemo();
}

export function tenantNow(db: DB, tenantId: string): Date {
  const tenant = db.tenants.find((item) => item.id === tenantId);
  return new Date(Date.now() + (tenant?.demoOffsetMs ?? 0));
}
