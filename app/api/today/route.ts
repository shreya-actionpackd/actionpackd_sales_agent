import { queueManual, savePlan } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import type { DailyPlanItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "send";
    source?: "rules" | "agent";
    items?: DailyPlanItem[];
    leadId?: string;
    channel?: "whatsapp" | "email";
    message?: string;
  };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "send" && body.leadId && body.message) {
      return queueManual(actor, { leadId: body.leadId, channel: body.channel ?? "whatsapp", body: body.message });
    }
    return savePlan(actor, body.source ?? "rules", body.items);
  });
}
