import { ingestLog } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => ({ events: await ingestLog(await requireApiUser()) }));
}
