import { decideApproval } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as { id?: string; approved?: boolean };
  return handle(async () => decideApproval(await requireApiUser(), body.id ?? "", Boolean(body.approved)));
}
