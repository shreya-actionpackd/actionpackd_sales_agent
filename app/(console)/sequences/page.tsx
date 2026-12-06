import { SequencesView } from "@/components/sequences-view";
import { sequences } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function SequencesPage() {
  const data = await sequences(await requireUser());
  return <SequencesView {...data} />;
}
