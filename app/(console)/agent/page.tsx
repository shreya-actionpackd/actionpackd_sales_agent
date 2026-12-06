import { AgentPanel } from "@/components/agent-panel";
import { aiConnected, aiModel } from "@/lib/providers";

export const dynamic = "force-dynamic";

export default async function AgentPage({ searchParams }: { searchParams: Promise<{ prompt?: string }> }) {
  const query = await searchParams;
  return (
    <>
      <h1>Sales agent</h1>
      <p className="lede">A durable eve agent over the same book the desk uses. Schedules write the morning list at 8:30 IST and the Monday report at 8:45, and process due outreach every 15 minutes when the server is running them.</p>
      <div style={{ marginTop: 16 }}>
        <AgentPanel connected={aiConnected()} model={aiModel()} starter={query.prompt ?? ""} />
      </div>
    </>
  );
}
