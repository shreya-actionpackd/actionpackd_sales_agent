import { defineTool } from "eve/tools";
import { z } from "zod";
import { queueManual } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description:
    "Queue WhatsApp or email to specific leads. Opt-outs and the hourly rate limit are enforced. Sensitive or bulk sends wait for approval. Test mode only logs the message.",
  inputSchema: z.object({
    leadIds: z.array(z.string()).min(1).max(25),
    channel: z.enum(["whatsapp", "email"]),
    body: z.string().min(1).max(2000),
    sensitive: z.boolean().optional(),
  }),
  approval: {
    request: ({ toolInput }) => {
      const count = Array.isArray(toolInput?.leadIds) ? toolInput.leadIds.length : 1;
      if (toolInput?.sensitive === true || count > 3) return "user-approval";
      return "not-applicable";
    },
    prompt: ({ input }) => `Queue this ${input.channel} message to ${input.leadIds.length} lead${input.leadIds.length === 1 ? "" : "s"}?`,
  },
  async execute(input, ctx) {
    const actor = actorFrom(ctx.session.auth);
    const results: { leadId: string; ok: boolean; detail: string }[] = [];
    for (const leadId of input.leadIds) {
      try {
        const receipt = await queueManual(actor, { leadId, channel: input.channel, body: input.body });
        results.push({ leadId, ok: true, detail: `${receipt.mode} ${receipt.status}` });
      } catch (error) {
        results.push({ leadId, ok: false, detail: error instanceof Error ? error.message : "Not queued." });
      }
    }
    return { results };
  },
});
