import { requestOrigin } from "@/lib/origin";
import { beginGoogle } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = requestOrigin(request);
  return handle(async () => ({ url: await beginGoogle(await requireApiUser(), `${origin}/api/calendar/google/callback`) }));
}
