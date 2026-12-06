import { defineTool } from "eve/tools";
import { z } from "zod";
import { getLead } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Draft a WhatsApp or email message for one lead. Does not send or log anything.",
  inputSchema: z.object({
    leadId: z.string(),
    channel: z.enum(["whatsapp", "email"]),
  }),
  async execute(input, ctx) {
    const actor = actorFrom(ctx.session.auth);
    const { lead, product } = await getLead(actor, input.leadId);
    if (lead.optedOut || lead.optOutChannels.includes(input.channel)) {
      return { blocked: true, reason: "Lead is opted out of this channel. Do not queue a message." };
    }
    const pitch = product?.name ?? "a conversation";
    const body =
      input.channel === "whatsapp"
        ? `Hi ${lead.name}, this is ${actor.name}. We help ${lead.company} with ${pitch}. Open to 15 minutes this week? Reply STOP to opt out.`
        : `Hello ${lead.name},\n\nI am ${actor.name}. ${pitch} looks like the right starting point for ${lead.company}.\n\nI can send a one-page scope if that is useful. Reply stop to opt out.`;
    return { blocked: false, body, productId: lead.suggestedProductId, product: product?.name ?? null };
  },
});
