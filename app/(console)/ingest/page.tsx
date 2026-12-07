"use client";

import { useEffect, useState } from "react";
import { samplePayload } from "@/lib/ingest";

const SOURCES = ["meta_ads", "indiamart", "justdial", "website"] as const;

type EventRow = { id: string; source: string; summary: string; duplicate: boolean; verified: boolean; receivedAt: string };

export default function IngestPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    void fetch("/api/ingest/log").then((response) => response.json()).then((body) => setEvents(body.events as EventRow[]));
  }
  useEffect(load, []);

  return (
    <>
      <h1>Lead capture</h1>
      <p className="lede">
        Webhooks for Meta lead forms, IndiaMART, Justdial, and the website form. If INGEST_WEBHOOK_SECRET is unset, samples are accepted and marked unverified. Set the secret before this desk is reachable beyond localhost.
      </p>
      <div className="grid cards-2" style={{ marginTop: 16 }}>
        {SOURCES.map((source) => (
          <article key={source} className="card">
            <h2>{source.replace("_", " ")}</h2>
            <p className="label">POST /api/ingest/{source}</p>
            <button
              className="primary"
              type="button"
              onClick={() =>
                void fetch(`/api/ingest/${source}`, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify(samplePayload(source)),
                })
                  .then((response) => response.json())
                  .then((body) => {
                    setMessage(body.duplicate ? "Duplicate skipped." : body.created ? "Lead created." : body.error || "Done.");
                    load();
                  })
              }
            >
              Send sample
            </button>
          </article>
        ))}
      </div>
      {message ? <p>{message}</p> : null}
      <article className="card" style={{ marginTop: 14 }}>
        <h2>Recent</h2>
        {events.length === 0 ? <p className="label">Nothing has arrived. Send a sample above, or open the public website form.</p> : null}
        {events.map((event) => (
          <p key={event.id}>
            <strong>{event.summary}</strong>
            <span className="label"> · {event.source} · {event.duplicate ? "duplicate" : "new"} · {event.verified ? "verified" : "unverified"}</span>
          </p>
        ))}
      </article>
      <p>
        <a href="/capture">Open the public website form</a>
      </p>
    </>
  );
}
