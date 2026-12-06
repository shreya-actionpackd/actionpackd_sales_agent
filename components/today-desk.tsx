"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";

type Item = { leadId: string; company: string; contact: string; why: string; product: string; productId: string; draft: string; score: number };
type Reply = { id: string; company: string; name: string };
type Meeting = { id: string; title: string; start: string };
type Renewal = { id: string; client: string; label: string; daysUntil: number; overdue: boolean };
type Step = { id: string; label: string; href: string; done: boolean; hint: string };

export function TodayDesk(props: {
  items: Item[];
  replies: Reply[];
  meetings: Meeting[];
  renewals: Renewal[];
  steps: Step[];
  testMode: boolean;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, string>>(Object.fromEntries(props.items.map((item) => [item.leadId, item.draft])));
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const openSteps = props.steps.filter((step) => !step.done);

  async function approve(item: Item) {
    setBusy(item.leadId);
    setNote("");
    try {
      const result = await api<{ mode: string }>("/api/today", {
        method: "POST",
        body: JSON.stringify({ action: "send", leadId: item.leadId, channel: "whatsapp", message: drafts[item.leadId] || item.draft }),
      });
      setNote(result.mode === "test" ? `Logged a test message for ${item.company}. Nothing was delivered.` : `Sent to ${item.company}.`);
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not send.");
    } finally {
      setBusy("");
    }
  }

  async function skip(item: Item) {
    const remaining = props.items
      .filter((row) => row.leadId !== item.leadId)
      .map((row) => ({ leadId: row.leadId, productId: row.productId, why: row.why, company: row.company, contact: row.contact, score: row.score }));
    setBusy(item.leadId);
    try {
      await api("/api/today", { method: "POST", body: JSON.stringify({ source: "rules", items: remaining }) });
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not skip.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1>Today</h1>
          <p className="lede">Who to contact, what to say, and what is waiting. One primary action at a time.</p>
        </div>
        {props.testMode ? <span className="pill" title="Reach and the mailbox are not connected, so sends are only logged.">Test mode</span> : <span className="pill good">Live sending</span>}
      </div>
      {openSteps.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <h2>Get set up</h2>
          <p className="label">Five short steps. You can leave them and come back.</p>
          <ol>
            {props.steps.map((step) => (
              <li key={step.id}>
                {step.done ? "Done" : "To do"} · <Link href={step.href}>{step.label}</Link>
                <span className="label"> — {step.hint}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {note ? <div className="banner">{note}</div> : null}
      <section style={{ marginTop: 18 }}>
        <h2>Contact now</h2>
        <p className="label">Approve sends the suggested WhatsApp message. Edit changes the words first. Skip leaves them for another day.</p>
        {props.items.length === 0 ? <p className="card">No one to contact yet. Import a CSV from Leads.</p> : null}
        <div className="grid">
          {props.items.map((item) => (
            <article key={item.leadId} className="card">
              <div className="spread">
                <h3>
                  {item.company}
                </h3>
                <span className="pill" title="Higher means contact them sooner.">Score {item.score}</span>
              </div>
              <p className="label">{item.contact} · {item.product}</p>
              <p>{item.why}</p>
              {editing === item.leadId ? (
                <label className="field">
                  Message
                  <textarea value={drafts[item.leadId] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [item.leadId]: event.target.value }))} />
                </label>
              ) : (
                <p>{drafts[item.leadId]}</p>
              )}
              <div className="row">
                <button className="primary" type="button" disabled={busy === item.leadId} onClick={() => void approve(item)}>
                  {busy === item.leadId ? "Sending…" : "Approve"}
                </button>
                <button className="ghost" type="button" onClick={() => setEditing(editing === item.leadId ? null : item.leadId)}>
                  {editing === item.leadId ? "Done editing" : "Edit"}
                </button>
                <button className="ghost" type="button" onClick={() => void skip(item)}>
                  Skip
                </button>
                <Link href={`/leads/${item.leadId}`}>Open lead</Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="grid cards-3" style={{ marginTop: 18 }}>
        <article className="card">
          <h2>Replies waiting</h2>
          <p className="label">People who answered and still need a next step.</p>
          {props.replies.length === 0 ? <p>None right now.</p> : null}
          {props.replies.map((lead) => (
            <p key={lead.id}>
              <Link href={`/leads/${lead.id}`}>{lead.company}</Link>
              <span className="label"> · {lead.name}</span>
            </p>
          ))}
        </article>
        <article className="card">
          <h2>Meetings today</h2>
          {props.meetings.length === 0 ? <p>Nothing on the calendar today.</p> : null}
          {props.meetings.map((event) => (
            <p key={event.id}>
              {event.title}
              <span className="label"> · {new Date(event.start).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
            </p>
          ))}
          <Link href="/calendar">Open calendar</Link>
        </article>
        <article className="card">
          <h2>Renewals due</h2>
          {props.renewals.length === 0 ? <p>No renewals inside the alert window.</p> : null}
          {props.renewals.map((item) => (
            <p key={item.id}>
              {item.client}
              <span className="label"> · {item.label} · {item.overdue ? `${Math.abs(item.daysUntil)}d overdue` : `${item.daysUntil}d`}</span>
            </p>
          ))}
          <Link href="/money?tab=pricing">Open money</Link>
        </article>
      </section>
    </>
  );
}
