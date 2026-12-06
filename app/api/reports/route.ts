import { reports, saveReport } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => reports(await requireApiUser()));
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { narrative?: string; source?: "rules" | "agent" };
  return handle(async () => saveReport(await requireApiUser(), body.narrative, body.source ?? "rules"));
}
