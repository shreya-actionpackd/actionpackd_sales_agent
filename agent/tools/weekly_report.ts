import { defineTool } from "eve/tools";
import { z } from "zod";
import { saveReport } from "../../lib/ops";
import { actorFrom } from "../lib/actor";

export default defineTool({
  description: "Save the weekly sales report. Pass a short narrative. Counts are computed from the book, not from the narrative.",
  inputSchema: z.object({ narrative: z.string().min(1).max(1500) }),
  async execute({ narrative }, ctx) {
    return saveReport(actorFrom(ctx.session.auth), narrative, "agent");
  },
});
