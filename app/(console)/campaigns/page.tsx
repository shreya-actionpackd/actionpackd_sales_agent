"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { EmptyState } from "@/components/empty-state";

type Payload = {
  campaigns: { id: string; name: string; kind: string; enrolled: number; status: string; createdAt: string }[];
  candidates: { id: string; company: string; name: string }[];
  products: { id: string; name: string }[];
};

export default function CampaignsPage() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/campaigns")
      .then((response) => response.json())
      .then((body) => setData(body as Payload));
  }, []);

  if (!data) return <div className="skel" style={{ height: 240 }} />;
  return (
    <>
      <h1>Campaigns</h1>
      <p className="lede">Won customers who went quiet can be enrolled in the win-back sequence. The first step waits for approval, and an opt-out is skipped.</p>
      {error ? <p className="error">{error}</p> : null}
      {data.candidates.length === 0 && data.campaigns.length === 0 ? (
        <EmptyState
          title="Add leads first"
          body="Win-back needs a customer who already bought and then went quiet. Import leads, mark one won, then launch a campaign."
          href="/leads"
          action="Go to Leads"
        />
      ) : null}
      <div className="grid cards-2" style={{ marginTop: 16 }}>
        <article className="card">
          <h2>Quiet customers</h2>
          {data.candidates.length === 0 ? <p className="label">No dormant customers right now.</p> : null}
          {data.candidates.map((lead) => (
            <p key={lead.id}>
              <strong>{lead.company}</strong> · {lead.name}
            </p>
          ))}
          <form
            className="grid"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void api("/api/campaigns", {
                method: "POST",
                body: JSON.stringify({ name: form.get("name"), productId: form.get("productId"), kind: form.get("kind") }),
              })
                .then(() => router.refresh())
                .then(() => fetch("/api/campaigns").then((response) => response.json()).then((body) => setData(body as Payload)))
                .catch((caught: Error) => setError(caught.message));
            }}
          >
            <label className="field">Campaign<input name="name" defaultValue="Bring quiet accounts back" required /></label>
            <label className="field">Kind
              <select name="kind" defaultValue="winback"><option value="winback">Win-back</option><option value="upsell">Upsell</option></select>
            </label>
            <label className="field">Product
              <select name="productId">
                {data.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
            </label>
            <button className="primary" type="submit">Launch</button>
          </form>
        </article>
        <article className="card">
          <h2>Launched</h2>
          {data.campaigns.map((item) => (
            <p key={item.id}>
              <strong>{item.name}</strong> · {item.kind} · {item.enrolled} enrolled · {item.status}
            </p>
          ))}
        </article>
      </div>
    </>
  );
}
