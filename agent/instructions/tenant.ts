import { defineDynamic, defineInstructions } from "eve/instructions";
import { buildBrief } from "../../lib/brief";

export default defineDynamic(async (ctx) => {
  const value = ctx.session.auth.current?.attributes?.tenantId;
  const tenantId = typeof value === "string" && value ? value : "actionpackd";
  const day = new Date().toISOString().slice(0, 10);
  const content = await ctx.memo(["tenant-brief", tenantId, day], () => buildBrief(tenantId));
  return defineInstructions({ role: "user", content });
});
