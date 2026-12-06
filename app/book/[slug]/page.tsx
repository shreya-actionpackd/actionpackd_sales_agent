"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type Info = { brandName: string; city: string; tagline: string; slots: { start: string; end: string }[] };

export default function BookPage() {
  const params = useParams<{ slug: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [start, setStart] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    void fetch(`/api/book?slug=${params.slug}`).then((response) => response.json()).then((body) => setInfo(body as Info));
  }, [params.slug]);

  if (!info) return <main className="public"><div className="skel" style={{ height: 180 }} /></main>;
  return (
    <main className="public">
      <img src="/actionpackd-logo.png" alt="" style={{ height: 48 }} />
      <h1>Book time with {info.brandName}</h1>
      <p className="lede">{info.tagline} {info.city}.</p>
      {done ? <p>{done}</p> : (
        <form className="grid" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fetch("/api/book", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              slug: params.slug,
              name: form.get("name"),
              company: form.get("company"),
              email: form.get("email"),
              phone: form.get("phone"),
              start,
            }),
          }).then(async (response) => {
            const body = await response.json();
            setDone(response.ok ? `Booked with ${body.brandName}.` : body.error || "Could not book.");
          });
        }}>
          <label className="field">Name<input name="name" required /></label>
          <label className="field">Company<input name="company" /></label>
          <label className="field">Email<input name="email" type="email" /></label>
          <label className="field">Phone<input name="phone" /></label>
          <div className="chips">
            {info.slots.map((slot) => (
              <button key={slot.start} type="button" className={start === slot.start ? "chip on" : "chip"} onClick={() => setStart(slot.start)}>
                {new Date(slot.start).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </button>
            ))}
          </div>
          <button className="primary" type="submit" disabled={!start}>Confirm</button>
        </form>
      )}
    </main>
  );
}
