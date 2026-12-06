import { createEvent } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as { title: string; start: string; end: string; leadId?: string; notes?: string };
  return handle(async () => createEvent(await requireApiUser(), body));
}
