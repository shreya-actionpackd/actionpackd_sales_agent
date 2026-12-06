import { getQuote, markQuotePaid, queueQuoteFollowup } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import { inr } from "@/lib/money";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const actor = await requireApiUser();
  const data = await getQuote(actor, id);
  if (new URL(request.url).searchParams.get("format") === "md") {
    const quote = data.quote;
    const markdown = [
      `# ${data.brandName} quote ${quote.number}`,
      ``,
      `Client: ${quote.clientName}`,
      `Price: ${inr(quote.priceInr)}`,
      `Cost: ${inr(quote.costInr)}`,
      `Margin: ${Math.round(quote.margin * 100)}%`,
      `Timeline: ${quote.timelineWeeks} weeks`,
      `Monthly: ${inr(quote.monthlyInr)}`,
      ``,
      ...quote.items.map((item) => `- ${item.name} (${item.billing}) ${item.amountInr ? inr(item.amountInr) : "custom"}`),
      ``,
      quote.notes,
      ``,
      `Payment: ${quote.paymentUrl} (${quote.paymentMode})`,
    ].join("\n");
    return new Response(markdown, {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "content-disposition": `attachment; filename="${quote.number}.md"`,
      },
    });
  }
  return handle(async () => data);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as { action?: "pay" | "followup" };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "followup") return queueQuoteFollowup(actor, id);
    return markQuotePaid(id, actor);
  });
}
