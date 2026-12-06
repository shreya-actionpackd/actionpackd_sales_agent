import { defineTool } from "eve/tools";
import { z } from "zod";
import { createEvent } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Put a meeting on the calendar. Uses Google Calendar when this user has connected it, otherwise the sandbox calendar.",
  inputSchema: z.object({
    title: z.string().min(1).max(140),
    start: z.string(),
    end: z.string(),
    leadId: z.string().optional(),
    notes: z.string().optional(),
  }),
  approval: {
    request: () => "user-approval",
    prompt: ({ input }) => `Add “${input.title}” to the calendar?`,
  },
  async execute(input, ctx) {
    const event = await createEvent(actorFrom(ctx.session.auth), input);
    return { id: event.id, title: event.title, start: event.start, source: event.source };
  },
});
