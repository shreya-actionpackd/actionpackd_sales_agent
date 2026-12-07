"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { EmptyState } from "@/components/empty-state";
import type { Enrollment, Lead, OutboundMessage, SendApproval, Sequence } from "@/lib/types";

type Props = {
  now: string;
  sequences: Sequence[];
  enrollments: Enrollment[];
  approvals: SendApproval[];
  messages: OutboundMessage[];
  leads: Pick<Lead, "id" | "name" | "company" | "stage" | "optedOut">[];
  modes: { whatsapp: "test" | "live"; email: "test" | "live" };
};

export function SequencesView(props: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const names = new Map(props.leads.map((lead) => [lead.id, lead.company]));

  async function run(action: string, extra?: object) {
    setBusy(action);
    setError("");
    try {
      const result = await api<Record<string, number>>("/api/sequences", {
        method: "POST",
        body: JSON.stringify({ action, ...extra }),
      });
      if (action !== "clock") {
        setSummary(
          `Sent ${result.sent ?? 0} · stopped on reply ${result.stoppedReply ?? 0} · stopped on opt-out ${result.stoppedOptOut ?? 0} · waiting for approval ${result.awaitingApproval ?? 0} · deferred ${result.deferred ?? 0}`,
        );
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1>Sequences</h1>
          <p className="lede">
            WhatsApp is {props.modes.whatsapp}. Email is {props.modes.email}. A reply or an opt-out stops the sequence. Sensitive steps wait here before anything is logged.
          </p>
        </div>
        <div className="row">
          <button className="ghost" type="button" disabled={busy !== ""} onClick={() => void run("clock", { days: 1 })}>
            {busy === "clock" ? "Shifting…" : "Advance demo clock 1 day"}
          </button>
          <button className="primary" type="button" disabled={busy !== ""} onClick={() => void run("run")}>
            {busy === "run" ? "Running…" : "Run due steps"}
          </button>
        </div>
      </div>
      <p className="label">Demo clock: {new Date(props.now).toLocaleString("en-IN")}</p>
      {summary ? <div className="banner">{summary}</div> : null}
      {error ? <p className="error">{error}</p> : null}
      {props.leads.length === 0 ? (
        <EmptyState
          title="Add leads first"
          body="Sequences send to people on the book. Import companies, then enroll them here or from Outreach."
          href="/leads"
          action="Go to Leads"
        />
      ) : props.enrollments.length === 0 ? (
        <EmptyState
          title="Nobody is enrolled"
          body="Pick people and a template on Outreach. Sensitive steps wait in Pause for approval before anything is logged."
          href="/outreach"
          action="Start outreach"
        />
      ) : null}
      <div className="grid cards-2" style={{ marginTop: 14 }}>
        <article className="card">
          <h2>Pause for approval</h2>
          {props.approvals.length === 0 ? <p className="label">Nothing is waiting.</p> : null}
          {props.approvals.map((item) => (
            <div key={item.id} style={{ marginTop: 12 }}>
              <strong>{names.get(item.leadId) ?? item.leadId}</strong>
              <span className="pill">{item.channel}</span>
              <p>{item.preview}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() =>
                    void api("/api/approvals", { method: "POST", body: JSON.stringify({ id: item.id, approved: true }) }).then(() => router.refresh())
                  }
                >
                  Approve
                </button>
                <button
                  className="danger"
                  type="button"
                  onClick={() =>
                    void api("/api/approvals", { method: "POST", body: JSON.stringify({ id: item.id, approved: false }) }).then(() => router.refresh())
                  }
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </article>
        <article className="card">
          <h2>Sequences</h2>
          {props.sequences.map((sequence) => (
            <p key={sequence.id}>
              <strong>{sequence.name}</strong>
              <span className="label">
                {" "}
                · {sequence.steps.map((step) => `day ${step.delayDays}${step.sensitive ? " (approval)" : ""}`).join(", ")}
              </span>
            </p>
          ))}
        </article>
      </div>
      <article className="card" style={{ marginTop: 14, overflowX: "auto" }}>
        <h2>Enrollments</h2>
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Sequence</th>
              <th>Status</th>
              <th>Step</th>
            </tr>
          </thead>
          <tbody>
            {props.enrollments.map((item) => (
              <tr key={item.id}>
                <td>{names.get(item.leadId) ?? item.leadId}</td>
                <td>{props.sequences.find((sequence) => sequence.id === item.sequenceId)?.name}</td>
                <td>{item.status.replaceAll("_", " ")}</td>
                <td>{item.stepIndex + 1}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
      <article className="card" style={{ marginTop: 14 }}>
        <h2>Send log</h2>
        {props.messages.map((message) => (
          <p key={message.id}>
            <span className={message.mode === "test" ? "pill" : "pill good"}>{message.mode === "test" ? "Test mode" : "Live"}</span>{" "}
            <strong>{names.get(message.leadId) ?? message.to}</strong>
            <span className="label">
              {" "}
              · {message.channel} · {message.status} · {new Date(message.at).toLocaleString("en-IN")}
            </span>
            <br />
            {message.body}
          </p>
        ))}
      </article>
    </>
  );
}
