import { defineTool } from "eve/tools";
import { z } from "zod";
import { dashboard } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Summarise the pipeline: counts, revenue against target, hot leads, and renewals inside the alert window.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const data = await dashboard(actorFrom(ctx.session.auth));
    return {
      leads: data.leads,
      hot: data.hot,
      reached: data.reached,
      replies: data.replies,
      meetings: data.meetings,
      won: data.won,
      revenue: data.revenue,
      target: data.target,
      renewals: data.renewals,
      funnel: data.funnel,
    };
  },
});
