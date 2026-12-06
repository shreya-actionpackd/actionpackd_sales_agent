"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";

export function TodayActions({ ai }: { ai: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="row">
      <button
        className="ghost"
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void api("/api/today", { method: "POST", body: JSON.stringify({ source: "rules" }) })
            .then(() => router.refresh())
            .finally(() => setBusy(false));
        }}
      >
        {busy ? "Saving…" : "Save the ranked list"}
      </button>
      {ai ? (
        <a className="primary" href="/agent?prompt=Write%20today%27s%20approach%20list%20and%20save%20it." style={{ textDecoration: "none" }}>
          Ask the agent
        </a>
      ) : (
        <a className="primary" href="/agent" style={{ textDecoration: "none" }}>
          Agent status
        </a>
      )}
    </div>
  );
}
