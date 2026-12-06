"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await authClient.signUp.email({
      name,
      email,
      password,
      callbackURL: "/login?verified=1",
    });
    setBusy(false);
    if (result.error) {
      setError(result.error.message || "Could not create the account.");
      return;
    }
    router.push(`/verify-email?email=${encodeURIComponent(email)}`);
  }

  return (
    <div className="login">
      <div className="login-hero">
        <div className="row">
          <img src="/actionpackd-logo.png" alt="" className="logo-mark" />
          <span style={{ fontFamily: "var(--display)", fontSize: 28 }}>Actionpackd</span>
        </div>
        <p style={{ color: "#b7aea3", maxWidth: 420 }}>
          Use your work email. The first person to verify becomes the admin. Everyone else starts as sales unless an admin invites them with a role.
        </p>
      </div>
      <div className="login-card">
        <h1>Create an account</h1>
        <form onSubmit={(event) => void submit(event)}>
          <label className="field">
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
          </label>
          <label className="field">
            Work email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" required />
          </label>
          <label className="field">
            Password
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={8} required />
          </label>
          <p className="label">At least 8 characters. We email a one-time link before you can sign in.</p>
          {error ? <p className="error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
        <p style={{ marginTop: 16 }}>
          <Link href="/login">Already have an account</Link>
        </p>
      </div>
    </div>
  );
}
