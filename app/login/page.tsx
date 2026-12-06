"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { authClient } from "@/lib/auth-client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const verified = params.get("verified") === "1";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await authClient.signIn.email({ email, password, callbackURL: params.get("next") || "/" });
    setBusy(false);
    if (result.error) {
      if (result.error.code === "EMAIL_NOT_VERIFIED") {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(result.error.message || "Those details were not recognised.");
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
            What to do
            <br />
            today.
          </p>
          <p style={{ color: "#b7aea3", maxWidth: 460 }}>
            One list: who to contact, what to send, and what is waiting. Messages stay in test mode until Reach or email is connected.
          </p>
        </div>
      </div>
      <div className="login-card">
        <p className="label">Team</p>
        <h1>Sign in</h1>
        {verified ? <p className="pill good">Email verified. You can sign in.</p> : null}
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
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="row" style={{ marginTop: 16 }}>
          <Link href="/signup">Create an account</Link>
          <Link href="/forgot">Forgot password</Link>
        </p>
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
