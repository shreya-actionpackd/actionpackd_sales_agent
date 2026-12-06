import { defineTool } from "eve/tools";
import { z } from "zod";
import { catalogue } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "List the tenant catalogue: product id, layer, billing, price, and whether it is backlog.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    return { products: await catalogue(actorFrom(ctx.session.auth)) };
  },
});
