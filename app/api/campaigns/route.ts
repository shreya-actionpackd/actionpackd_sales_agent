import { campaigns, launchCampaign } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => campaigns(await requireApiUser()));
}

export async function POST(request: Request) {
  const body = (await request.json()) as { name?: string; productId?: string; kind?: "winback" | "upsell" };
  return handle(async () =>
    launchCampaign(await requireApiUser(), {
      name: body.name ?? "Win-back",
      productId: body.productId ?? "ai-reactivation",
      kind: body.kind ?? "winback",
    }),
  );
}
