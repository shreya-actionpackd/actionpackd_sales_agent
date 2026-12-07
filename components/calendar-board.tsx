"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { EmptyState } from "@/components/empty-state";

type Event = { id: string; title: string; start: string; end: string; source: string };

export function CalendarBoard({
  events,
  google,
  mode,
  configured,
  connected,
  bookingPath,
  googleError,
  notice,
}: {
  events: Event[];
  google: { id: string; title: string; start: string; end: string }[];
  mode: string;
  configured: boolean;
  connected: boolean;
  bookingPath: string;
  googleError: string;
  notice?: string;
}) {
  const router = useRouter();
  const [cursor, setCursor] = useState(() => new Date());
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [error, setError] = useState("");
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: startPad }, () => null), ...Array.from({ length: days }, (_, index) => index + 1)];
  const all = [
    ...events.map((event) => ({ ...event, source: event.source })),
    ...google.map((event) => ({ ...event, source: "google" })),
  ];

  function onDay(day: number) {
    return all.filter((event) => {
      const date = new Date(event.start);
      return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
    });
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1>Calendar</h1>
          <p className="lede">
            {mode === "live" ? "Google Calendar is connected." : configured ? "Google is configured but this user has not connected." : "Sandbox calendar — set Google OAuth env vars to connect the signed-in account."} Booking link: {bookingPath}
          </p>
        </div>
        <div className="row">
          <button className="ghost" type="button" onClick={() => setCursor(new Date(year, month - 1, 1))}>
            Prev
          </button>
          <strong>
            {cursor.toLocaleString("en-IN", { month: "long", year: "numeric" })}
          </strong>
          <button className="ghost" type="button" onClick={() => setCursor(new Date(year, month + 1, 1))}>
            Next
          </button>
          {configured && !connected ? (
            <button
              className="primary"
              type="button"
              onClick={() =>
                void api<{ url: string }>("/api/calendar/google/start")
                  .then((body) => {
                    window.location.href = body.url;
                  })
                  .catch((caught: Error) => setError(caught.message))
              }
            >
              Connect Google
            </button>
          ) : null}
        </div>
      </div>
      {googleError ? <div className="banner">{googleError}</div> : null}
      {notice ? <div className="banner">{notice}</div> : null}
      {error ? <p className="error">{error}</p> : null}
      {all.length === 0 ? (
        <EmptyState
          title="Nothing on the calendar"
          body="Add a meeting below. Connect Google when you want those events on the signed-in calendar instead of the sandbox."
          href="/settings"
          action="Check Settings"
        />
      ) : null}
      <div className="calendar" style={{ marginTop: 16 }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
          <strong key={label} className="label">
            {label}
          </strong>
        ))}
        {cells.map((day, index) => (
          <div key={index} className={day ? "day" : "day mute"}>
            <strong>{day ?? ""}</strong>
            <ul>
              {day
                ? onDay(day).map((event) => (
                    <li key={event.id}>
                      {new Date(event.start).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} {event.title}
                    </li>
                  ))
                : null}
            </ul>
          </div>
        ))}
      </div>
      <form
        className="card"
        style={{ marginTop: 16 }}
        onSubmit={(event) => {
          event.preventDefault();
          const end = new Date(new Date(start).getTime() + 30 * 60000).toISOString();
          void api("/api/calendar", { method: "POST", body: JSON.stringify({ title, start, end }) })
            .then(() => {
              setTitle("");
              router.refresh();
            })
            .catch((caught: Error) => setError(caught.message));
        }}
      >
        <h2>Add a meeting</h2>
        <div className="grid cards-2">
          <label className="field">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label className="field">
            Start
            <input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required />
          </label>
        </div>
        <button className="primary" type="submit">
          Save on the {mode === "live" ? "Google" : "sandbox"} calendar
        </button>
      </form>
    </>
  );
}
