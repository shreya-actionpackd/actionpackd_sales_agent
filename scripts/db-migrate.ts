import { ensureAuthReady } from "../lib/auth";
import { databaseUrl } from "../lib/database-url";
import { ensureStoreReady } from "../lib/store";

await ensureAuthReady();
await ensureStoreReady();
console.log(databaseUrl() ? "Auth tables and app_store are ready on Postgres." : "Auth tables are ready on local SQLite. App data stays in data/db.json.");
