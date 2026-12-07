import { AgentPanel } from "@/components/agent-panel";
import { EmptyState } from "@/components/empty-state";
import { listLeads } from "@/lib/ops";
import { aiConnected, aiModel } from "@/lib/providers";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ prompt?: string }> }) {
  const query = await searchParams;
  const book = await listLeads(await requireUser());
  return (
    <>
      <h1>Assistant</h1>
      <p className="lede">Ask who to call, for a draft, or for a price. It uses the same book as the desk. Sensitive sends still wait for you.</p>
      {book.leads.length === 0 ? (
        <EmptyState
          title="Add leads first"
          body="The assistant reads the same book as the desk. Import companies so it has someone to call."
          href="/leads"
          action="Go to Leads"
        />
      ) : null}
      <div style={{ marginTop: 16 }}>
        <AgentPanel connected={aiConnected()} model={aiModel()} starter={query.prompt ?? ""} />
      </div>
    </>
  );
}
