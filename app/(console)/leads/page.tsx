import { LeadsView } from "@/components/leads-view";
import { listLeads } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const data = await listLeads(await requireUser());
  return <LeadsView leads={data.leads} counters={data.counters} />;
}
