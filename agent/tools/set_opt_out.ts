import { defineTool } from "eve/tools";
import { z } from "zod";
import { optOut } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Opt a lead out of WhatsApp, email, or both. Stops matching sequences. Does not send a confirmation message.",
  inputSchema: z.object({
    leadId: z.string(),
    channel: z.enum(["whatsapp", "email"]).optional(),
  }),
  async execute(input, ctx) {
    const result = await optOut(actorFrom(ctx.session.auth), input.leadId, input.channel);
    return { company: result.lead.company, stopped: result.stopped, channels: result.lead.optOutChannels };
  },
});
