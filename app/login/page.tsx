"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("demo-admin");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = (await response.json()) as { error?: string };
    setBusy(false);
    if (!response.ok) {
      setError(body.error || "Sign-in failed.");
      return;
    }
    router.push(params.get("next") || "/");
    router.refresh();
  }

  return (
    <div className="login">
      <div className="login-hero">
        <div className="row">
          <img src="/actionpackd-logo.png" alt="" className="logo-mark" />
          <span style={{ fontFamily: "var(--display)", fontSize: 28 }}>Actionpackd</span>
        </div>
        <div>
          <p style={{ fontFamily: "var(--display)", fontSize: 48, lineHeight: 1.05, margin: 0 }}>
            The sales desk,
            <br />
            while the team is in meetings.
          </p>
          <p style={{ color: "#b7aea3", maxWidth: 460 }}>
            Leads, sequences, renewals, and a durable agent. Demo data is fictional. Messages stay on this machine until Reach and email are configured.
          </p>
        </div>
      </div>
      <div className="login-card">
        <p className="label">Internal</p>
        <h1>Sign in</h1>
        <p className="lede" style={{ color: "#b7aea3" }}>
          Admin sees white-label settings. Sales sees the book. Both roles are scoped to the tenant.
        </p>
        <form onSubmit={(event) => void submit(event)}>
          <label className="field">
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" type="email" required />
          </label>
          <label className="field">
            Password
            <input value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" type="password" required />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Enter the desk"}
          </button>
        </form>
        <div className="demo-accounts">
          <button type="button" className="ghost" onClick={() => { setEmail("admin@example.com"); setPassword("demo-admin"); }}>
            Admin · admin@example.com
          </button>
          <button type="button" className="ghost" onClick={() => { setEmail("sales@example.com"); setPassword("demo-sales"); }}>
            Sales · sales@example.com
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
