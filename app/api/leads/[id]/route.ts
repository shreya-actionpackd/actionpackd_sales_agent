import { addNote, getLead, logReply, optOut, updateLead } from "@/lib/ops";
import { handle, requireApiUser } from "@/lib/server/session";
import type { Channel, Stage } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handle(async () => getLead(await requireApiUser(), id));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json()) as {
    action?: "note" | "reply" | "optout" | "update";
    body?: string;
    channel?: Channel;
    stage?: Stage;
    tags?: string[];
    industry?: string;
  };
  return handle(async () => {
    const actor = await requireApiUser();
    if (body.action === "note") return addNote(actor, id, body.body ?? "");
    if (body.action === "reply") return logReply(actor, id);
    if (body.action === "optout") return optOut(actor, id, body.channel);
    return updateLead(actor, id, { stage: body.stage, tags: body.tags, industry: body.industry });
  });
}
