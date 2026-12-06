import { defineTool } from "eve/tools";
import { z } from "zod";
import { enroll } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description:
    "Enroll a lead in a follow-up sequence (WhatsApp first conversation, email founder note, unpaid quote, or win-back). The sequence stops on reply or opt-out. Pass sequenceId from list_sequences.",
  inputSchema: z.object({ leadId: z.string(), sequenceId: z.string() }),
  approval: {
    request: () => "user-approval",
    prompt: ({ input }) => `Enroll lead ${input.leadId} in sequence ${input.sequenceId}?`,
  },
  async execute(input, ctx) {
    const enrollment = await enroll(actorFrom(ctx.session.auth), input.leadId, input.sequenceId);
    return { id: enrollment.id, status: enrollment.status, nextDueAt: enrollment.nextDueAt };
  },
});
