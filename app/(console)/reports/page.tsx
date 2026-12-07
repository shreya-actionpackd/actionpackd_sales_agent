"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { EmptyState } from "@/components/empty-state";
import { inr } from "@/lib/money";

type Report = { id: string; weekStart: string; reached: number; replies: number; meetings: number; revenueInr: number; targetInr: number; narrative: string; source: string };
type Payload = { saved: Report[]; preview: Omit<Report, "id" | "narrative" | "source">; ai: boolean };

export default function ReportsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [narrative, setNarrative] = useState("");

  function load() {
    void fetch("/api/reports").then((response) => response.json()).then((body) => setData(body as Payload));
  }
  useEffect(load, []);
  if (!data) return <div className="skel" style={{ height: 240 }} />;
  return (
    <>
      <h1>Weekly report</h1>
      <p className="lede">Reached, replies, and meetings are this week. Revenue is this month against the target. The Monday schedule asks the agent to write the narrative when OpenRouter is connected.</p>
      {!data.ai ? <div className="banner">AI not connected. You can still file the numbers from the rules engine.</div> : null}
      {data.saved.length === 0 && data.preview.reached === 0 && data.preview.replies === 0 && data.preview.meetings === 0 && data.preview.revenueInr === 0 ? (
        <EmptyState
          title="Nothing to report yet"
          body="Add leads and run a sequence. This week’s reached, replies, and meetings fill in from that work."
          href="/leads"
          action="Go to Leads"
        />
      ) : null}
      <article className="card" style={{ marginTop: 16 }}>
        <h2>This week</h2>
        <p>
          Reached {data.preview.reached} · replies {data.preview.replies} · meetings {data.preview.meetings}
          <br />
          Revenue {inr(data.preview.revenueInr)} vs target {inr(data.preview.targetInr)}
        </p>
        <label className="field">
          Narrative
          <textarea value={narrative} onChange={(event) => setNarrative(event.target.value)} placeholder="Optional. Leave blank to use the computed summary." />
        </label>
        <button className="primary" type="button" onClick={() => void api("/api/reports", { method: "POST", body: JSON.stringify({ narrative, source: "rules" }) }).then(load)}>
          File the report
        </button>
      </article>
      <div className="grid" style={{ marginTop: 14 }}>
        {data.saved.map((report) => (
          <article key={report.id} className="card">
            <div className="spread">
              <h2>Week of {report.weekStart}</h2>
              <span className="pill">{report.source}</span>
            </div>
            <p className="label">Reached {report.reached} · replies {report.replies} · meetings {report.meetings} · {inr(report.revenueInr)} / {inr(report.targetInr)}</p>
            <p>{report.narrative}</p>
          </article>
        ))}
      </div>
    </>
  );
}
