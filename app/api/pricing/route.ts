import { packageFor, quoteMessage, renew } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import { readDb } from "@/lib/store";
import type { WhatsAppCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "package" | "message" | "renew";
    productIds?: string[];
    category?: WhatsAppCategory;
    includeLlm?: boolean;
    volume?: number;
    id?: string;
  };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "renew") return renew(actor, body.id ?? "");
    if (body.action === "package") return packageFor(actor, body.productIds ?? []);
    const db = await readDb();
    const config = db.tenants.find((item) => item.id === actor.tenantId)?.config;
    if (!config) throw new Error("Unknown business.");
    return quoteMessage(config, body.category ?? "marketing", Boolean(body.includeLlm), body.volume ?? 1000);
  });
}
