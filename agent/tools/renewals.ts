import { defineTool } from "eve/tools";
import { z } from "zod";
import { renewalsForAgent } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "List client renewals for domains, AI tokens, WABA, and subscriptions, including which are due or overdue.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    return { renewals: await renewalsForAgent(actorFrom(ctx.session.auth)) };
  },
});
