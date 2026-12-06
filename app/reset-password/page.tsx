"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { authClient } from "@/lib/auth-client";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState(token ? "" : "This reset link is missing a token.");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (result.error) {
      setError(result.error.message || "This link is invalid or expired.");
      return;
    }
    router.push("/login?verified=1");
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
        <h1>Choose a new password</h1>
        <form onSubmit={(event) => void submit(event)}>
          <label className="field">
            New password
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" minLength={8} required />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy || !token}>
            {busy ? "Saving…" : "Save password"}
          </button>
        </form>
        <p style={{ marginTop: 16 }}>
          <Link href="/forgot">Request a new link</Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
