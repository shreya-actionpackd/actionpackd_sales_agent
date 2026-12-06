import { estimate, saveQuote } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "save";
    productIds: string[];
    hours: number;
    infraCost: number;
    apiCost: number;
    targetMargin?: number;
    clientName?: string;
    leadId?: string;
    notes?: string;
  };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "save") {
      return saveQuote(actor, { ...body, clientName: body.clientName ?? "Untitled client" });
    }
    return estimate(actor, body);
  });
}
