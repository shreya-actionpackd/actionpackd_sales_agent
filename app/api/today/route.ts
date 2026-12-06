import { savePlan } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import type { DailyPlanItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { source?: "rules" | "agent"; items?: DailyPlanItem[] };
  return handle(async () => savePlan(await requireApiUser(), body.source ?? "rules", body.items));
}
