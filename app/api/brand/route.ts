import { brandFor } from "@/lib/ops";
import { handle } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const tenant = new URL(request.url).searchParams.get("tenant") ?? undefined;
  return handle(() => brandFor(tenant));
}
