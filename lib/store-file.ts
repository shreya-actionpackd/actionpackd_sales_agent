import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createEmpty } from "./seed";
import { SCHEMA_VERSION } from "./store-shared";
import type { DB } from "./types";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function dataDir(): string {
  return process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
}

function dbPath(): string {
  return path.join(dataDir(), "db.json");
}

function hydrate(db: DB): DB {
  if (!db.invites) db.invites = [];
  return db;
}

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const dir = dataDir();
  await mkdir(dir, { recursive: true });
  const lock = `${dbPath()}.lock`;
  const start = Date.now();
  for (;;) {
    try {
      const handle = await open(lock, "wx");
      await handle.close();
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      try {
        const info = await stat(lock);
        if (Date.now() - info.mtimeMs > 15000) await unlink(lock).catch(() => undefined);
      } catch {
        /* lock vanished */
      }
      if (Date.now() - start > 10000) throw new Error("Timed out waiting for the data store.");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
  try {
    return await fn();
  } finally {
    await unlink(lock).catch(() => undefined);
  }
}

async function save(db: DB): Promise<void> {
  const file = dbPath();
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 2));
  await rename(tmp, file);
}

async function load(): Promise<DB> {
  try {
    const raw = await readFile(dbPath(), "utf8");
    const parsed = hydrate(JSON.parse(raw) as DB);
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      const fresh = createEmpty();
      await save(fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = createEmpty();
    await save(fresh);
    return fresh;
  }
}

export async function ensureStoreReady(): Promise<void> {
  await withLock(load);
}

export async function readDb(): Promise<DB> {
  return withLock(load);
}

export async function updateDb<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return withLock(async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  });
}

export async function resetDb(): Promise<DB> {
  return withLock(async () => {
    const db = createEmpty();
    await save(db);
    return db;
  });
}

export async function seedDemo(): Promise<DB> {
  return withLock(async () => {
    const { createSeed } = await import("./seed");
    const db = createSeed();
    await save(db);
    return db;
  });
}
