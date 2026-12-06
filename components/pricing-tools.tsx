"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/client";
import { inr, inrExact } from "@/lib/money";
import { LAYERS } from "@/lib/config";
import type { Product } from "@/lib/types";

export function PricingTools({ products }: { products: Product[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(["web-website", "wa-waba", "ai-faq"]);
  const [pack, setPack] = useState<{ discountedOneTime: number; discountedMonthly: number; discount: number; layers: { id: number; name: string; included: boolean }[]; custom: string[]; backlog: string[] } | null>(null);
  const [message, setMessage] = useState<{ cost: number; price: number; margin: number; marginPct: number; volume: number; totalCost: number; totalPrice: number; totalMargin: number } | null>(null);

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div className="grid cards-2">
      <article className="card">
        <h2>Package builder</h2>
        <p className="label">Seven layers. The seventh — opt-outs, rate limits, pause-for-approval — is included on every package.</p>
        {LAYERS.map((layer) => (
          <div key={layer.id} style={{ marginTop: 10 }}>
            <strong>
              {layer.id}. {layer.name}
            </strong>
            <div className="label">{layer.blurb}</div>
            {products
              .filter((product) => product.layer === layer.id)
              .map((product) => (
                <label key={product.id} style={{ display: "flex", gap: 8, marginTop: 4 }}>
                  <input type="checkbox" checked={picked.includes(product.id)} onChange={() => toggle(product.id)} />
                  <span>
                    {product.name}
                    {product.status === "backlog" ? " (backlog)" : ""} · {product.priceInr === null ? product.billing : inr(product.priceInr)}
                    {product.billing === "monthly" ? "/mo" : ""}
                  </span>
                </label>
              ))}
          </div>
        ))}
        <button className="primary" type="button" onClick={() => void api<NonNullable<typeof pack>>("/api/pricing", { method: "POST", body: JSON.stringify({ action: "package", productIds: picked }) }).then(setPack)}>
          Price the package
        </button>
        {pack ? (
          <p>
            One-time {inr(pack.discountedOneTime)} · monthly {inr(pack.discountedMonthly)}
            {pack.discount ? ` · ${Math.round(pack.discount * 100)}% multi-layer discount` : ""}
            <br />
            Layers in: {pack.layers.filter((layer) => layer.included).map((layer) => layer.name).join(", ")}
            {pack.backlog.length ? ` · Backlog: ${pack.backlog.join(", ")}` : ""}
            {pack.custom.length ? ` · Custom scope: ${pack.custom.join(", ")}` : ""}
          </p>
        ) : null}
      </article>
      <article className="card">
        <h2>API cost vs selling price</h2>
        <p className="label">Illustrative Meta WhatsApp rates plus LLM tokens, against the catalogue selling price. Not a live rate card.</p>
        <form
          className="grid"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void api<NonNullable<typeof message>>("/api/pricing", {
              method: "POST",
              body: JSON.stringify({
                action: "message",
                category: form.get("category"),
                includeLlm: form.get("llm") === "on",
                volume: Number(form.get("volume")),
              }),
            }).then((value) => setMessage(value));
          }}
        >
          <label className="field">
            Category
            <select name="category" defaultValue="marketing">
              <option value="marketing">Marketing</option>
              <option value="utility">Utility</option>
              <option value="authentication">Authentication</option>
              <option value="service">Service</option>
            </select>
          </label>
          <label className="field">
            Volume
            <input name="volume" type="number" min="1" defaultValue={1000} />
          </label>
          <label>
            <input name="llm" type="checkbox" defaultChecked /> Include LLM token cost
          </label>
          <button className="primary" type="submit">
            Compare
          </button>
        </form>
        {message ? (
          <p>
            Per message cost {inrExact(message.cost)} · price {inrExact(message.price)} · margin {inrExact(message.margin)} ({Math.round(message.marginPct * 100)}%)
            <br />
            At {message.volume.toLocaleString("en-IN")}: cost {inr(message.totalCost)} · sell {inr(message.totalPrice)} · margin {inr(message.totalMargin)}
          </p>
        ) : null}
        <p className="label">Renew a row from the list to clear the alert. </p>
        <button className="ghost" type="button" onClick={() => router.refresh()}>
          Refresh renewals
        </button>
      </article>
    </div>
  );
}

export function RenewButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button className="ghost" type="button" onClick={() => void api("/api/pricing", { method: "POST", body: JSON.stringify({ action: "renew", id }) }).then(() => router.refresh())}>
      Mark renewed
    </button>
  );
}
