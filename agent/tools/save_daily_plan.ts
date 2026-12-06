import { defineTool } from "eve/tools";
import { z } from "zod";
import { savePlan } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Save today's approach list. Every lead id and product id must already exist. Include a short reason for each company.",
  inputSchema: z.object({
    items: z
      .array(
        z.object({
          leadId: z.string(),
          productId: z.string(),
          why: z.string().min(1).max(400),
        }),
      )
      .min(1)
      .max(12),
  }),
  async execute({ items }, ctx) {
    const plan = await savePlan(
      actorFrom(ctx.session.auth),
      "agent",
      items.map((item) => ({ ...item, company: "", contact: "", score: 0 })),
    );
    return { date: plan.date, count: plan.items.length, items: plan.items };
  },
});
