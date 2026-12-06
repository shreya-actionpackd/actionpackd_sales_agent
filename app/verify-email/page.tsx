"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

function VerifyEmail() {
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [devLink, setDevLink] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!email) return;
    void fetch(`/api/dev/mailbox?email=${encodeURIComponent(email)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { url?: string | null } | null) => setDevLink(body?.url ?? null));
  }, [email]);

  async function resend() {
    setBusy(true);
    setNotice("");
    const result = await authClient.sendVerificationEmail({ email, callbackURL: "/login?verified=1" });
    setBusy(false);
    setNotice(result.error ? result.error.message || "Could not resend." : "A new link is on its way. The previous one no longer works.");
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
        <h1>Check your email</h1>
        <p className="lede" style={{ color: "#b7aea3" }}>
          We sent a one-time link to {email || "your inbox"}. It expires in one hour. Sign-in stays closed until you open it.
        </p>
        {devLink ? (
          <div className="banner" style={{ marginTop: 16 }}>
            <span>Dev only: no email provider is configured. The link was also printed in the server log.</span>
            <a href={devLink}>Open verification link</a>
          </div>
        ) : null}
        {notice ? <p>{notice}</p> : null}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="primary" type="button" disabled={busy || !email} onClick={() => void resend()}>
            {busy ? "Sending…" : "Resend link"}
          </button>
          <Link href="/login">Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
