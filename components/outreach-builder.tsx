"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { EmptyState } from "@/components/empty-state";
import type { Enrollment, Lead, OutboundMessage, SendApproval, Sequence } from "@/lib/types";

type Props = {
  sequences: Sequence[];
  enrollments: Enrollment[];
  approvals: SendApproval[];
  messages: OutboundMessage[];
  leads: Pick<Lead, "id" | "name" | "company" | "stage" | "optedOut">[];
  testMode: boolean;
};

export function OutreachBuilder(props: Props) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [sequenceId, setSequenceId] = useState(props.sequences[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const names = new Map(props.leads.map((lead) => [lead.id, lead.company]));
  const sequence = props.sequences.find((item) => item.id === sequenceId);

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function start() {
    setBusy(true);
    setNote("");
    let started = 0;
    const problems: string[] = [];
    for (const leadId of picked) {
      try {
        await api("/api/sequences", { method: "POST", body: JSON.stringify({ action: "enroll", leadId, sequenceId }) });
        started += 1;
      } catch (error) {
        problems.push(error instanceof Error ? error.message : "Skipped");
      }
    }
    setBusy(false);
    setNote(`Started ${started} of ${picked.length}.${problems[0] ? ` ${problems[0]}` : ""}`);
    router.refresh();
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1>Outreach</h1>
          <p className="lede">Pick people, pick a template, then start. A reply or an opt-out stops the sequence.</p>
        </div>
        {props.testMode ? <span className="pill" title="Sends are logged on this machine until Reach or email is connected.">Test mode</span> : <span className="pill good">Live</span>}
      </div>
      <p className="label">Step {step} of 3</p>
      {note ? <div className="banner">{note}</div> : null}
      {step === 1 ? (
        <article className="card">
          <h2>Who should hear from us?</h2>
          {props.leads.filter((lead) => !lead.optedOut).length === 0 ? (
            <EmptyState
              title="Add leads first"
              body="Outreach step 1 needs companies to write to. Import a CSV, then come back and pick who should hear from you."
              href="/leads"
              action="Go to Leads"
            />
          ) : null}
          {props.leads.filter((lead) => !lead.optedOut).map((lead) => (
            <label key={lead.id} style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input type="checkbox" checked={picked.includes(lead.id)} onChange={() => toggle(lead.id)} />
              <span>{lead.company} · {lead.name}</span>
            </label>
          ))}
          <button className="primary" type="button" disabled={picked.length === 0} onClick={() => setStep(2)}>Continue</button>
        </article>
      ) : null}
      {step === 2 ? (
        <article className="card">
          <h2>Which sequence?</h2>
          {props.sequences.map((item) => (
            <label key={item.id} style={{ display: "block", marginTop: 10 }}>
              <input type="radio" name="sequence" checked={sequenceId === item.id} onChange={() => setSequenceId(item.id)} /> {item.name}
              <div className="label">{item.steps.map((stepItem) => `Day ${stepItem.delayDays} ${stepItem.channel}${stepItem.sensitive ? " · needs approval" : ""}`).join(" · ")}</div>
            </label>
          ))}
          <button className="primary" type="button" onClick={() => setStep(3)}>Review</button>
        </article>
      ) : null}
      {step === 3 ? (
        <article className="card">
          <h2>Review and start</h2>
          <p>{picked.length} people will join {sequence?.name}. The first sensitive step waits for your approval below.</p>
          <button className="primary" type="button" disabled={busy} onClick={() => void start()}>{busy ? "Starting…" : "Start sequence"}</button>
        </article>
      ) : null}
      <section className="grid cards-2" style={{ marginTop: 18 }}>
        <article className="card">
          <h2>Waiting for approval</h2>
          {props.approvals.length === 0 ? <p className="label">Nothing is waiting.</p> : null}
          {props.approvals.map((item) => (
            <div key={item.id}>
              <strong>{names.get(item.leadId)}</strong>
              <p>{item.preview}</p>
              <button className="primary" type="button" onClick={() => void api("/api/approvals", { method: "POST", body: JSON.stringify({ id: item.id, approved: true }) }).then(() => router.refresh())}>Approve</button>
            </div>
          ))}
        </article>
        <article className="card">
          <h2>Recent sends</h2>
          {props.messages.slice(0, 6).map((message) => (
            <p key={message.id}>
              <span className="pill">{message.mode === "test" ? "Test mode" : "Live"}</span> {names.get(message.leadId) ?? message.to}
              <span className="label"> · {message.channel}</span>
            </p>
          ))}
        </article>
      </section>
      <p className="label">{props.enrollments.length} people are in a sequence.</p>
    </>
  );
}
