import { defineTool } from "eve/tools";
import { z } from "zod";
import { today } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Return the rules-ranked companies to approach today, with a suggested catalogue product. Does not save the plan.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const data = await today(actorFrom(ctx.session.auth));
    return { date: data.date, items: data.suggestion };
  },
});
