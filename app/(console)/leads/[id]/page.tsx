"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { STAGE_LABEL, STAGES, type Lead, type Sequence, type Stage } from "@/lib/types";

type Payload = {
  lead: Lead;
  messages: { id: string; channel: string; body: string; mode: string; status: string; at: string }[];
  sequences: Sequence[];
  product: { name: string; pitch: string } | null;
};

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/leads/${params.id}`);
    if (response.status === 404) {
      setError("Lead not found.");
      return;
    }
    if (!response.ok) return;
    setData((await response.json()) as Payload);
  }

  useEffect(() => {
    void load();
  }, [params.id]);

  async function act(body: object) {
    setError("");
    try {
      await api(`/api/leads/${params.id}`, { method: "PATCH", body: JSON.stringify(body) });
      await load();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed");
    }
  }

  if (!data) return <div className="skel" style={{ height: 240 }} />;
  const { lead } = data;
  return (
    <>
      <Link href="/leads">Back to leads</Link>
      <div className="spread" style={{ marginTop: 8 }}>
        <div>
          <h1>{lead.company}</h1>
          <p className="lede">
            {lead.name} · {lead.city} · {lead.industry || "industry not set"} · score {lead.score}
          </p>
        </div>
        {lead.optedOut ? <span className="pill">Opted out</span> : lead.score >= 72 ? <span className="pill hot">Hot</span> : null}
      </div>
      <div className="stepper" style={{ margin: "16px 0" }}>
        {STAGES.map((stage) => (
          <button key={stage} className={lead.stage === stage ? "chip on" : "chip"} type="button" onClick={() => void act({ stage: stage as Stage })}>
            {STAGE_LABEL[stage]}
          </button>
        ))}
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="grid cards-2">
        <article className="card">
          <h2>Why this score</h2>
          <ul>
            {lead.scoreReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {data.product ? (
            <p>
              Suggested pitch: <strong>{data.product.name}</strong>. {data.product.pitch}
            </p>
          ) : null}
          <p className="label">
            {lead.phone || "No phone"} · {lead.email || "No email"} · {lead.source}
          </p>
          <div className="row">
            <button className="primary" type="button" onClick={() => void act({ action: "reply" })}>
              Log a reply
            </button>
            <button className="danger" type="button" onClick={() => void act({ action: "optout" })}>
              Opt out
            </button>
          </div>
          <h3 style={{ marginTop: 18 }}>Enroll</h3>
          <div className="row">
            {data.sequences.map((sequence) => (
              <button
                key={sequence.id}
                className="ghost"
                type="button"
                onClick={() =>
                  void api("/api/sequences", { method: "POST", body: JSON.stringify({ action: "enroll", leadId: lead.id, sequenceId: sequence.id }) })
                    .then(() => router.push("/sequences"))
                    .catch((caught: Error) => setError(caught.message))
                }
              >
                {sequence.name}
              </button>
            ))}
          </div>
        </article>
        <article className="card">
          <h2>Timeline</h2>
          <p className="label">Notes and messages, newest last.</p>
          {lead.notes.map((item) => (
            <p key={item.id}>
              <strong>{item.author}</strong>
              <span className="label"> · {new Date(item.at).toLocaleString("en-IN")}</span>
              <br />
              {item.body}
            </p>
          ))}
          <label className="field">
            Add a note
            <textarea value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <button className="primary" type="button" onClick={() => void act({ action: "note", body: note }).then(() => setNote(""))}>
            Save note
          </button>
          <h3 style={{ marginTop: 18 }}>Messages</h3>
          {data.messages.length === 0 ? <p className="label">No sends yet.</p> : null}
          {data.messages.map((message) => (
            <p key={message.id}>
              <span className="pill">{message.mode === "test" ? "Test mode" : "Live"}</span> {message.channel} · {message.status}
              <br />
              {message.body}
            </p>
          ))}
        </article>
      </div>
    </>
  );
}
