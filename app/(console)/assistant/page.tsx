import { AgentPanel } from "@/components/agent-panel";
import { aiConnected, aiModel } from "@/lib/providers";

export const dynamic = "force-dynamic";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ prompt?: string }> }) {
  const query = await searchParams;
  return (
    <>
      <h1>Assistant</h1>
      <p className="lede">Ask who to call, for a draft, or for a price. It uses the same book as the desk. Sensitive sends still wait for you.</p>
      <div style={{ marginTop: 16 }}>
        <AgentPanel connected={aiConnected()} model={aiModel()} starter={query.prompt ?? ""} />
      </div>
    </>
  );
}
