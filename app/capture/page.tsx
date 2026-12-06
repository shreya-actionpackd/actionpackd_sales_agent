"use client";

import { useState } from "react";

export default function CapturePage() {
  const [done, setDone] = useState("");
  return (
    <main className="public">
      <img src="/actionpackd-logo.png" alt="Actionpackd" style={{ height: 48 }} />
      <h1>Tell us what you need</h1>
      <p className="lede">This is the website form. It lands in the same pipeline as Meta, IndiaMART, and Justdial.</p>
      {done ? <p>{done}</p> : (
        <form
          className="grid"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void fetch("/api/ingest/website", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                name: form.get("name"),
                company: form.get("company"),
                phone: form.get("phone"),
                email: form.get("email"),
                city: form.get("city"),
                industry: form.get("industry"),
                message: form.get("message"),
              }),
            }).then(() => setDone("Received. Someone on the desk will see it with the other new leads."));
          }}
        >
          <label className="field">Name<input name="name" required /></label>
          <label className="field">Company<input name="company" /></label>
          <label className="field">Phone<input name="phone" required /></label>
          <label className="field">Email<input name="email" type="email" /></label>
          <label className="field">City<input name="city" defaultValue="Chennai" /></label>
          <label className="field">Industry<input name="industry" /></label>
          <label className="field">What do you need?<textarea name="message" /></label>
          <button className="primary" type="submit">Send</button>
        </form>
      )}
    </main>
  );
}
