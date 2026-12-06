"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (result.error) {
      setError(result.error.message || "Could not start a reset.");
      return;
    }
    setSent(true);
    const response = await fetch(`/api/dev/mailbox?email=${encodeURIComponent(email)}`);
    if (response.ok) {
      const body = (await response.json()) as { url?: string | null };
      setDevLink(body.url ?? null);
    }
  }

  return (
    <div className="login">
      <div className="login-hero">
        <div className="row">
          <img src="/actionpackd-logo.png" alt="" className="logo-mark" />
          <span style={{ fontFamily: "var(--display)", fontSize: 28 }}>Actionpackd</span>
        </div>
      </div>
      <div className="login-card">
        <h1>Reset password</h1>
        {sent ? (
          <>
            <p>If that email has an account, a reset link is on its way. It expires in one hour.</p>
            {devLink ? (
              <div className="banner">
                <span>Dev only: open the reset link from here or the server log.</span>
                <a href={devLink}>Open reset link</a>
              </div>
            ) : null}
          </>
        ) : (
          <form onSubmit={(event) => void submit(event)}>
            <label className="field">
              Email
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <button className="primary" type="submit">
              Send reset link
            </button>
          </form>
        )}
        <p style={{ marginTop: 16 }}>
          <Link href="/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}
