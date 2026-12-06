import { defineTool } from "eve/tools";
import { z } from "zod";
import { sequences } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "List outreach sequences and their step timings, so a lead can be enrolled in the right one.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const data = await sequences(actorFrom(ctx.session.auth));
    return {
      sequences: data.sequences.map((sequence) => ({
        id: sequence.id,
        name: sequence.name,
        purpose: sequence.purpose,
        steps: sequence.steps.map((step) => ({ id: step.id, day: step.delayDays, channel: step.channel, sensitive: step.sensitive })),
      })),
    };
  },
});
