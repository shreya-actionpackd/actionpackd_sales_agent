import { defineTool } from "eve/tools";
import { z } from "zod";
import { updateLead } from "../../lib/ops";
import { STAGES } from "../../lib/types";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Update a lead's stage, industry, or tags. This does not send a message.",
  inputSchema: z.object({
    leadId: z.string(),
    stage: z.enum(STAGES).optional(),
    industry: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
  async execute(input, ctx) {
    const lead = await updateLead(actorFrom(ctx.session.auth), input.leadId, input);
    return { id: lead.id, company: lead.company, stage: lead.stage, score: lead.score, tags: lead.tags };
  },
});
