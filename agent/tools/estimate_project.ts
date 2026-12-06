import { defineTool } from "eve/tools";
import { z } from "zod";
import { estimate } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Estimate a custom project from catalogue product ids, hours, infra cost, and API cost. Returns cost, recommended price, margin, and timeline.",
  inputSchema: z.object({
    productIds: z.array(z.string()).max(24),
    hours: z.number().min(0).max(10000),
    infraCost: z.number().min(0),
    apiCost: z.number().min(0),
    targetMargin: z.number().min(0).max(0.9).optional(),
  }),
  async execute(input, ctx) {
    const result = await estimate(actorFrom(ctx.session.auth), input);
    return {
      cost: result.cost,
      price: result.price,
      margin: result.margin,
      timelineWeeks: result.timelineWeeks,
      monthly: result.monthly,
      lines: result.lines,
      notes: result.notes,
    };
  },
});
