import { importLeads } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import type { IncomingLead } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as { rows?: IncomingLead[] };
  return handle(async () => importLeads(await requireApiUser(), body.rows ?? []));
}
