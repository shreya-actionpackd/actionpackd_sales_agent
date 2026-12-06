import { OutreachBuilder } from "@/components/outreach-builder";
import { emailMode, whatsappMode } from "@/lib/providers";
import { sequences } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const data = await sequences(await requireUser());
  return <OutreachBuilder {...data} testMode={whatsappMode() !== "live" && emailMode() !== "live"} />;
}
