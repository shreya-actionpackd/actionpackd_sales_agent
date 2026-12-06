"use client";

import dynamic from "next/dynamic";

const Live = dynamic(() => import("./agent-live").then((mod) => mod.AgentLive), {
  ssr: false,
  loading: () => <div className="skel" style={{ height: 320 }} />,
});

export function AgentPanel({ connected, model, starter }: { connected: boolean; model: string; starter: string }) {
  if (!connected) {
    return (
      <div className="card">
        <h1>AI not connected</h1>
        <p className="lede">
          The sales agent is installed and its tools are ready. It will not call a model until <code>OPENROUTER_API_KEY</code> is set. Optional: <code>OPENROUTER_MODEL</code> (default {model}).
        </p>
        <p>Until then, Today, the weekly report, and outreach still run on the rules engine. Nothing is sent to a provider.</p>
        <ul>
          <li>Query leads and the pipeline</li>
          <li>Draft and queue outreach, with approval on sensitive sends</li>
          <li>Stop a sequence when someone replies or opts out</li>
          <li>Save the daily plan and the weekly report</li>
          <li>Estimate a project from the catalogue</li>
        </ul>
      </div>
    );
  }
  return <Live model={model} starter={starter} />;
}
