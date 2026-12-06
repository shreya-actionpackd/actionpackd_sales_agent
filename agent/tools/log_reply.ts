import { defineTool } from "eve/tools";
import { z } from "zod";
import { logReply } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Record that a lead replied. Stops every open sequence for that lead.",
  inputSchema: z.object({ leadId: z.string() }),
  async execute({ leadId }, ctx) {
    const result = await logReply(actorFrom(ctx.session.auth), leadId);
    return { company: result.lead.company, stopped: result.stopped };
  },
});
