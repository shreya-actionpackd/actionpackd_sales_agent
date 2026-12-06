import { beginGoogle } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return handle(async () => ({ url: await beginGoogle(await requireApiUser(), `${origin}/api/calendar/google/callback`) }));
}
