"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/client";

type Person = { id: string; name: string; email: string; role: "admin" | "sales"; verified: boolean };

export function SettingsDesk(props: {
  role: "admin" | "sales";
  domains: string[];
  inviteOnly: boolean;
  integrations: { name: string; state: string; unlocks: string }[];
}) {
  const [people, setPeople] = useState<Person[]>([]);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "sales">("sales");
  const [note, setNote] = useState("");

  function load() {
    void fetch("/api/team").then((response) => response.json()).then((body: { people?: Person[] }) => setPeople(body.people ?? []));
  }
  useEffect(load, []);

  return (
    <>
      <h1>Settings</h1>
      <p className="lede">Who is on the team, and which connections are live. A connection that is not set up stays in test mode. Nothing is marked connected until the credentials are present.</p>
      <section className="grid" style={{ marginTop: 16 }}>
        {props.integrations.map((item) => (
          <article key={item.name} className="card">
            <div className="spread">
              <h2>{item.name}</h2>
              <span className={item.state === "connected" ? "pill good" : "pill"}>{item.state}</span>
            </div>
            <p className="label">{item.unlocks}</p>
          </article>
        ))}
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>Team</h2>
        <p className="label">
          {props.domains.length ? `New accounts must use ${props.domains.join(", ")}.` : "No email domain limit is set."}
          {props.inviteOnly ? " Invites are required." : " An invite can also admit an address outside that list."}
        </p>
        {people.map((person) => (
          <div key={person.id} className="spread">
            <p>
              <strong>{person.name}</strong> · {person.email}
              <span className="label"> · {person.verified ? "verified" : "not verified"}</span>
            </p>
            {props.role === "admin" ? (
              <select
                value={person.role}
                aria-label={`Role for ${person.name}`}
                onChange={(event) => {
                  const role = event.target.value === "admin" ? "admin" : "sales";
                  void api("/api/team", { method: "PATCH", body: JSON.stringify({ id: person.id, role }) }).then(load);
                }}
              >
                <option value="sales">Sales</option>
                <option value="admin">Admin</option>
              </select>
            ) : (
              <span className="label">{person.role}</span>
            )}
          </div>
        ))}
        {props.role === "admin" ? (
          <form
            className="row"
            style={{ marginTop: 12 }}
            onSubmit={(event) => {
              event.preventDefault();
              setNote("");
              void api("/api/team", { method: "POST", body: JSON.stringify({ email, role: inviteRole }) })
                .then(() => {
                  setNote(`Invite sent to ${email}. In dev, the link is in the server log.`);
                  setEmail("");
                })
                .catch((error: Error) => setNote(error.message));
            }}
          >
            <label className="field">
              Invite email
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
            </label>
            <label className="field">
              Role
              <select value={inviteRole} onChange={(event) => setInviteRole(event.target.value === "admin" ? "admin" : "sales")}>
                <option value="sales">Sales</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <button className="primary" type="submit">Send invite</button>
          </form>
        ) : (
          <p className="label">Ask an admin to invite someone or change a role.</p>
        )}
        {note ? <p>{note}</p> : null}
      </section>
    </>
  );
}
