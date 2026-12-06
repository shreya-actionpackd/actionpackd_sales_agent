import { addDeal, addDecision, addExpense, setTarget, tracker } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => tracker(await requireApiUser()));
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "expense" | "deal" | "decision" | "target";
    date?: string;
    category?: string;
    amountInr?: number;
    note?: string;
    name?: string;
    leadId?: string;
    revenueInr?: number;
    costInr?: number;
    stage?: "open" | "won" | "lost";
    productIds?: string[];
    title?: string;
    rationale?: string;
    leads?: number;
    meetings?: number;
  };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "expense") {
      return addExpense(actor, { date: body.date ?? "", category: body.category ?? "", amountInr: body.amountInr ?? 0, note: body.note ?? "" });
    }
    if (body.action === "deal") {
      return addDeal(actor, {
        name: body.name ?? "",
        leadId: body.leadId,
        revenueInr: body.revenueInr ?? 0,
        costInr: body.costInr ?? 0,
        stage: body.stage ?? "open",
        productIds: body.productIds ?? [],
      });
    }
    if (body.action === "target") {
      return setTarget(actor, { revenueInr: body.revenueInr ?? 0, leads: body.leads ?? 0, meetings: body.meetings ?? 0 });
    }
    return addDecision(actor, { title: body.title ?? "", amountInr: body.amountInr ?? 0, rationale: body.rationale ?? "" });
  });
}
