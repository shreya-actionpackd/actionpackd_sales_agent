"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { inr } from "@/lib/money";

type Tracker = {
  month: string;
  revenue: number;
  target: number;
  expenseTotal: number;
  leads: number;
  leadsTarget: number;
  meetings: number;
  meetingsTarget: number;
  months: { month: string; revenue: number; target: number }[];
  deals: { id: string; name: string; revenueInr: number; costInr: number; margin: number; stage: string }[];
  expenses: { id: string; date: string; category: string; amountInr: number; note: string }[];
  decisions: { id: string; title: string; amountInr: number; rationale: string; author: string; at: string }[];
};

export default function TrackerPage() {
  const router = useRouter();
  const [data, setData] = useState<Tracker | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/tracker")
      .then((response) => response.json())
      .then((body) => setData(body as Tracker));
  }, [router]);

  if (!data) return <div className="skel" style={{ height: 280 }} />;
  const max = Math.max(1, ...data.months.map((item) => Math.max(item.revenue, item.target)));

  async function post(body: object) {
    const response = await fetch("/api/tracker", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(payload.error || "Failed");
      return;
    }
    const next = await fetch("/api/tracker").then((item) => item.json());
    setData(next as Tracker);
  }

  return (
    <>
      <div className="spread">
      <h1>Sales tracker</h1>
      <button className="ghost" type="button" onClick={() => void fetch("/api/sheets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target: "tracker" }) }).then((response) => response.json()).then((body) => setError(body.detail || body.error || ""))}>
        Mirror to Sheets
      </button>
      </div>
      <p className="lede">Targets, what closed, side expenses, and the decisions behind custom-agent pricing. {data.month}.</p>
      {error ? <p className="error">{error}</p> : null}
      {data.deals.length === 0 && data.expenses.length === 0 && data.revenue === 0 ? (
        <EmptyState
          title="No revenue on the book"
          body="Set a deal below, or add leads and close one. Targets, margins, and side expenses stay at zero until then."
          href="/leads"
          action="Go to Leads"
        />
      ) : null}
      <section className="grid kpis">
        <article className="card kpi"><span>Revenue</span><b>{inr(data.revenue)}</b></article>
        <article className="card kpi"><span>Target</span><b>{inr(data.target)}</b></article>
        <article className="card kpi"><span>Side expenses</span><b>{inr(data.expenseTotal)}</b></article>
        <article className="card kpi"><span>Leads</span><b>{data.leads}/{data.leadsTarget || "—"}</b></article>
        <article className="card kpi"><span>Meetings</span><b>{data.meetings}/{data.meetingsTarget || "—"}</b></article>
        <article className="card kpi"><span>Deals</span><b>{data.deals.length}</b></article>
      </section>
      <article className="card" style={{ marginTop: 14 }}>
        <h2>Revenue and target</h2>
        <div className="bars">
          {data.months.map((item) => (
            <div key={item.month}>
              <b style={{ height: `${(item.revenue / max) * 100}%` }} title={`Target ${inr(item.target)}`} />
              <span>{item.month.slice(5)}</span>
            </div>
          ))}
        </div>
      </article>
      <div className="grid cards-2" style={{ marginTop: 14 }}>
        <article className="card">
          <h2>Margin per deal</h2>
          {data.deals.length === 0 ? <p className="label">No deals yet. Add the first one under the table.</p> : null}
          <table>
            <thead><tr><th>Deal</th><th>Revenue</th><th>Margin</th></tr></thead>
            <tbody>
              {data.deals.map((deal) => (
                <tr key={deal.id}>
                  <td>{deal.name}<div className="label">{deal.stage}</div></td>
                  <td>{inr(deal.revenueInr)}</td>
                  <td>{Math.round(deal.margin * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <DealForm onSubmit={(body) => void post(body)} />
        </article>
        <article className="card">
          <h2>Side expenses</h2>
          {data.expenses.length === 0 ? <p className="label">No side expenses yet.</p> : null}
          {data.expenses.map((item) => (
            <p key={item.id}><strong>{inr(item.amountInr)}</strong> {item.category}<span className="label"> · {item.date} · {item.note}</span></p>
          ))}
          <form className="grid" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void post({ action: "expense", category: form.get("category"), amountInr: Number(form.get("amount")), note: form.get("note"), date: form.get("date") });
            event.currentTarget.reset();
          }}>
            <label className="field">Category<input name="category" required /></label>
            <label className="field">Amount<input name="amount" type="number" min="0" required /></label>
            <label className="field">Date<input name="date" type="date" required /></label>
            <label className="field">Note<input name="note" /></label>
            <button className="primary" type="submit">Add expense</button>
          </form>
        </article>
      </div>
      <article className="card" style={{ marginTop: 14 }}>
        <h2>Financial decisions</h2>
        {data.decisions.map((item) => (
          <p key={item.id}>
            <strong>{item.title}</strong> {item.amountInr ? `· ${inr(item.amountInr)}` : ""}
            <br />{item.rationale}
            <span className="label"> · {item.author}</span>
          </p>
        ))}
        <form className="grid" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void post({ action: "decision", title: form.get("title"), amountInr: Number(form.get("amount") || 0), rationale: form.get("rationale") });
          event.currentTarget.reset();
        }}>
          <label className="field">Title<input name="title" required /></label>
          <label className="field">Amount impact (INR, negative is a discount)<input name="amount" type="number" /></label>
          <label className="field">Why<textarea name="rationale" required /></label>
          <button className="primary" type="submit">Log the decision</button>
        </form>
      </article>
    </>
  );
}

function DealForm({ onSubmit }: { onSubmit: (body: object) => void }) {
  return (
    <form className="grid" style={{ marginTop: 12 }} onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      onSubmit({
        action: "deal",
        name: form.get("name"),
        revenueInr: Number(form.get("revenue")),
        costInr: Number(form.get("cost")),
        stage: form.get("stage"),
      });
      event.currentTarget.reset();
    }}>
      <label className="field">New deal<input name="name" required /></label>
      <label className="field">Revenue<input name="revenue" type="number" required /></label>
      <label className="field">Cost<input name="cost" type="number" required /></label>
      <label className="field">Stage
        <select name="stage" defaultValue="open"><option value="open">Open</option><option value="won">Won</option><option value="lost">Lost</option></select>
      </label>
      <button className="ghost" type="submit">Add deal</button>
    </form>
  );
}
