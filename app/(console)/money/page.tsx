import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import Tracker from "../tracker/page";
import { EstimatorForm } from "@/components/estimator-form";
import { PricingTools, RenewButton } from "@/components/pricing-tools";
import { inr } from "@/lib/money";
import { catalogue, pricingDesk } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "results", label: "Results" },
  { id: "pricing", label: "Pricing & renewals" },
  { id: "estimate", label: "Estimate a job" },
] as const;

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? "results";
  const user = await requireUser();
  return (
    <>
      <h1>Money</h1>
      <p className="lede">Results, what you charge, and what a custom job should cost. One place, three tabs.</p>
      <div className="chips" style={{ margin: "16px 0" }}>
        {TABS.map((item) => (
          <Link key={item.id} href={`/money?tab=${item.id}`} className={tab === item.id ? "chip on" : "chip"} style={{ textDecoration: "none" }}>
            {item.label}
          </Link>
        ))}
      </div>
      {tab === "pricing" ? <Pricing userReady={user.role} /> : null}
      {tab === "estimate" ? <Estimate /> : null}
      {tab === "results" || (tab !== "pricing" && tab !== "estimate") ? <Tracker /> : null}
    </>
  );
}

async function Pricing({ userReady }: { userReady: string }) {
  void userReady;
  const data = await pricingDesk(await requireUser());
  return (
    <>
      <article className="card" style={{ overflowX: "auto" }}>
        <h2>Renewals</h2>
        <p className="label">Domain, tokens, WhatsApp, and subscriptions. Alerts start inside the window set in Settings.</p>
        {data.renewals.length === 0 ? (
          <EmptyState title="No renewals yet" body="Renewals appear after a client is on the book. Add leads first." href="/leads" action="Go to Leads" />
        ) : null}
        <table>
          <thead><tr><th>Client</th><th>Due</th><th>Amount</th><th></th></tr></thead>
          <tbody>
            {data.renewals.map((item) => (
              <tr key={item.id}>
                <td>{item.client}<div className="label">{item.label}</div></td>
                <td>{item.renewed ? "Renewed" : item.overdue ? `${Math.abs(item.daysUntil)}d overdue` : `${item.daysUntil}d`}</td>
                <td>{inr(item.amountInr)}</td>
                <td>{item.renewed ? null : <RenewButton id={item.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
      <div style={{ marginTop: 14 }}>
        <PricingTools products={data.products} />
      </div>
    </>
  );
}

async function Estimate() {
  const products = await catalogue(await requireUser());
  return <EstimatorForm products={products} />;
}
