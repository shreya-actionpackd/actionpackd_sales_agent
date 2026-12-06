import { mirrorSheets } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as { target?: "leads" | "tracker" };
  return handle(async () => mirrorSheets(await requireApiUser(), body.target ?? "leads"));
}
