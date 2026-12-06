import { advanceClock, enroll, runOutreach } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as { action?: string; leadId?: string; sequenceId?: string; days?: number };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "enroll" && body.leadId && body.sequenceId) return enroll(actor, body.leadId, body.sequenceId);
    if (body.action === "clock") return advanceClock(actor, body.days ?? 1);
    return runOutreach(actor.tenantId);
  });
}
