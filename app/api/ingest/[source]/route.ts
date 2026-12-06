import { ingestLead } from "@/lib/ops";
import { handle, json } from "@/lib/server/session";
import type { IngestEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

const SOURCES = new Set(["meta_ads", "indiamart", "justdial", "website"]);

export async function POST(request: Request, context: { params: Promise<{ source: string }> }) {
  const { source } = await context.params;
  if (!SOURCES.has(source)) return json({ error: "Unknown source." }, 404);
  const secret = process.env.INGEST_WEBHOOK_SECRET;
  const provided = request.headers.get("x-ingest-secret") ?? "";
  if (secret && provided !== secret) return json({ error: "Webhook secret did not match." }, 401);
  const tenant = request.headers.get("x-tenant-id") ?? "actionpackd";
  const payload = await request.json().catch(() => ({}));
  return handle(() => ingestLead(source as IngestEvent["source"], payload, Boolean(secret) && provided === secret, tenant));
}
