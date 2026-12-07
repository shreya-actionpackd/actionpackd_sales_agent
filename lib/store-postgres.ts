import { createEmpty, createSeed } from "./seed";
import { pgQuery, getPool } from "./postgres";
import { SCHEMA_VERSION } from "./store-shared";
import type { DB } from "./types";

function hydrate(value: unknown): DB {
  const db = (value && typeof value === "object" ? value : createEmpty()) as DB;
  if (!db.invites) db.invites = [];
  if (db.schemaVersion !== SCHEMA_VERSION) return createEmpty();
  return db;
}

export async function ensureStoreReady(): Promise<void> {
  await pgQuery(`
    create table if not exists app_store (
      id text primary key,
      document jsonb not null,
      updated_at timestamptz not null default now()
    )
  `);
  const existing = await pgQuery<{ id: string }>("select id from app_store where id = $1", ["main"]);
  if (existing.length === 0) {
    await pgQuery("insert into app_store (id, document) values ($1, $2::jsonb)", ["main", JSON.stringify(createEmpty())]);
  }
}

async function loadLocked(client: { query: (text: string, params?: unknown[]) => Promise<{ rows: { document: DB }[] }> }): Promise<DB> {
  const result = await client.query("select document from app_store where id = $1 for update", ["main"]);
  if (result.rows.length === 0) {
    const fresh = createEmpty();
    await client.query("insert into app_store (id, document) values ($1, $2::jsonb)", ["main", JSON.stringify(fresh)]);
    return fresh;
  }
  return hydrate(result.rows[0].document);
}

export async function readDb(): Promise<DB> {
  await ensureStoreReady();
  const rows = await pgQuery<{ document: DB }>("select document from app_store where id = $1", ["main"]);
  return hydrate(rows[0]?.document);
}

export async function updateDb<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  await ensureStoreReady();
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const db = await loadLocked(client);
    const result = await fn(db);
    await client.query("update app_store set document = $2::jsonb, updated_at = now() where id = $1", ["main", JSON.stringify(db)]);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export async function resetDb(): Promise<DB> {
  const db = createEmpty();
  await updateDb((current) => {
    Object.assign(current, db);
  });
  return db;
}

export async function seedDemo(): Promise<DB> {
  const db = createSeed();
  await updateDb((current) => {
    Object.assign(current, db);
  });
  return db;
}
