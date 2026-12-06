import { defineTool } from "eve/tools";
import { z } from "zod";
import { searchLeads } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Search this tenant's leads by company, name, city, industry, or tag. Returns score, stage, opt-out, and the suggested product.",
  inputSchema: z.object({ query: z.string().optional() }),
  async execute({ query }, ctx) {
    return { leads: await searchLeads(actorFrom(ctx.session.auth), query ?? "") };
  },
});
