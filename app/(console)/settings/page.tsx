"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/client";
import type { TenantConfig } from "@/lib/types";

export default function SettingsPage() {
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [message, setMessage] = useState("");
  const [role, setRole] = useState("sales");

  useEffect(() => {
    void fetch("/api/settings").then((response) => response.json()).then((body: { config: TenantConfig; role: string }) => {
      setConfig(body.config);
      setRole(body.role);
    });
  }, []);

  if (!config) return <div className="skel" style={{ height: 240 }} />;
  if (role !== "admin") return <p>White-label settings are for admins.</p>;

  return (
    <>
      <h1>White-label</h1>
      <p className="lede">
        Brand, colours, limits, and prices live on the tenant, not in the screens. Another business can replace this configuration and the logo. Every lead, sequence, and quote is already stored against a tenant id.
      </p>
      <form
        className="grid cards-2"
        style={{ marginTop: 16 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void api("/api/settings", {
            method: "PATCH",
            body: JSON.stringify({
              brandName: form.get("brandName"),
              tagline: form.get("tagline"),
              city: form.get("city"),
              domain: form.get("domain"),
              colors: { accent: form.get("accent") },
              limits: {
                whatsappPerHour: Number(form.get("whatsapp")),
                emailPerHour: Number(form.get("email")),
                dailyApproach: Number(form.get("daily")),
                renewalAlertDays: Number(form.get("renewal")),
              },
            }),
          }).then(() => setMessage("Saved. Reload to see the accent on new pages."));
        }}
      >
        <article className="card grid">
          <label className="field">Brand<input name="brandName" defaultValue={config.brandName} /></label>
          <label className="field">Tagline<input name="tagline" defaultValue={config.tagline} /></label>
          <label className="field">City<input name="city" defaultValue={config.city} /></label>
          <label className="field">Domain<input name="domain" defaultValue={config.domain} /></label>
          <label className="field">Accent<input name="accent" defaultValue={config.colors.accent} /></label>
          <label className="field">WhatsApp / hour<input name="whatsapp" type="number" defaultValue={config.limits.whatsappPerHour} /></label>
          <label className="field">Email / hour<input name="email" type="number" defaultValue={config.limits.emailPerHour} /></label>
          <label className="field">Daily approaches<input name="daily" type="number" defaultValue={config.limits.dailyApproach} /></label>
          <label className="field">Renewal alert days<input name="renewal" type="number" defaultValue={config.limits.renewalAlertDays} /></label>
          <button className="primary" type="submit">Save tenant</button>
          {message ? <p>{message}</p> : null}
        </article>
        <article className="card">
          <h2>Catalogue prices</h2>
          <p className="label">Illustrative INR amounts. Usage and custom items stay unpriced.</p>
          <div style={{ maxHeight: 420, overflow: "auto" }}>
            {config.products.filter((product) => product.priceInr !== null).map((product) => (
              <label key={product.id} className="field">
                {product.name}
                <input
                  type="number"
                  defaultValue={product.priceInr ?? 0}
                  onBlur={(event) => {
                    void api("/api/settings", {
                      method: "PATCH",
                      body: JSON.stringify({ prices: [{ id: product.id, priceInr: Number(event.target.value) }] }),
                    });
                  }}
                />
              </label>
            ))}
          </div>
          <label className="field">
            Replace logo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  void api("/api/settings", { method: "PATCH", body: JSON.stringify({ logoDataUrl: String(reader.result) }) }).then(() => setMessage("Logo saved."));
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          <button className="danger" type="button" onClick={() => void api("/api/settings", { method: "POST" }).then(() => window.location.reload())}>
            Reset demo data
          </button>
        </article>
      </form>
    </>
  );
}
