"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { inr } from "@/lib/money";

type Product = { id: string; name: string; layer: number; priceInr: number | null; billing: string; status: string };
type Estimate = {
  cost: number;
  price: number;
  margin: number;
  timelineWeeks: number;
  labour: number;
  oneTime: number;
  monthly: number;
  notes: string[];
  lines: { name: string; amountInr: number; note: string }[];
};

export function EstimatorForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(["web-shopify", "wa-waba", "ai-shopping"]);
  const [result, setResult] = useState<Estimate | null>(null);
  const [error, setError] = useState("");
  const [clientName, setClientName] = useState("Velachery Cloud Kitchen");

  function body(form: FormData) {
    return {
      productIds: picked,
      hours: Number(form.get("hours")),
      infraCost: Number(form.get("infra")),
      apiCost: Number(form.get("api")),
      targetMargin: Number(form.get("margin")) / 100,
      clientName,
      notes: String(form.get("notes") ?? ""),
    };
  }

  return (
    <form
      className="grid cards-2"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        void api<Estimate>("/api/estimator", { method: "POST", body: JSON.stringify(body(new FormData(event.currentTarget))) })
          .then(setResult)
          .catch((caught: Error) => setError(caught.message));
      }}
    >
      <article className="card">
        <h2>What they asked for</h2>
        <div style={{ maxHeight: 280, overflow: "auto", marginBottom: 16 }}>
          {products.map((product) => (
            <label key={product.id} style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <input type="checkbox" checked={picked.includes(product.id)} onChange={() => setPicked((current) => (current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id]))} />
              <span>
                L{product.layer} · {product.name}
                {product.status === "backlog" ? " (backlog)" : ""}
              </span>
            </label>
          ))}
        </div>
        <label className="field">Hours<input name="hours" type="number" min="0" defaultValue={80} /></label>
        <label className="field">Infra cost (INR)<input name="infra" type="number" min="0" defaultValue={12000} /></label>
        <label className="field">API cost for the build (INR)<input name="api" type="number" min="0" defaultValue={4000} /></label>
        <label className="field">Target margin %<input name="margin" type="number" min="0" max="90" defaultValue={42} /></label>
        <label className="field">Notes<textarea name="notes" defaultValue="Demo estimate. Voice stays on the backlog." /></label>
        <button className="primary" type="submit">Estimate</button>
        {error ? <p className="error">{error}</p> : null}
      </article>
      <article className="card">
        <h2>Quote</h2>
        {!result ? <p className="label">Pick features and estimate. Monthly products are shown as a retainer, not as build cost.</p> : null}
        {result ? (
          <>
            <p style={{ fontFamily: "var(--display)", fontSize: 36, margin: "8px 0" }}>{inr(result.price)}</p>
            <p className="label">
              Cost {inr(result.cost)} · margin {Math.round(result.margin * 100)}% · {result.timelineWeeks} weeks
            </p>
            <p>Labour {inr(result.labour)} · catalogue setup {inr(result.oneTime)} · retainer {inr(result.monthly)}/mo</p>
            <ul>
              {result.lines.map((line) => (
                <li key={line.name}>{line.name} — {line.note}{line.amountInr ? ` · ${inr(line.amountInr)}` : ""}</li>
              ))}
            </ul>
            {result.notes.map((note) => (
              <p key={note} className="label">{note}</p>
            ))}
            <label className="field">Client name<input value={clientName} onChange={(event) => setClientName(event.target.value)} /></label>
            <button
              className="ghost"
              type="button"
              onClick={() => {
                const form = (document.querySelector("form") as HTMLFormElement);
                void api("/api/estimator", { method: "POST", body: JSON.stringify({ ...body(new FormData(form)), action: "save" }) })
                  .then(() => router.push("/quotes"))
                  .catch((caught: Error) => setError(caught.message));
              }}
            >
              Save quote and payment link
            </button>
          </>
        ) : null}
      </article>
    </form>
  );
}
