import { PricingTools, RenewButton } from "@/components/pricing-tools";
import { inr } from "@/lib/money";
import { pricingDesk } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const data = await pricingDesk(await requireUser());
  return (
    <>
      <h1>Pricing and renewals</h1>
      <p className="lede">Catalogue prices are illustrative demo figures stored in tenant config. Change them in White-label settings before this kit is sold to another business.</p>
      <article className="card" style={{ margin: "16px 0", overflowX: "auto" }}>
        <h2>Renewals</h2>
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Kind</th>
              <th>Due</th>
              <th>Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.renewals.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.client}
                  <div className="label">{item.label}</div>
                </td>
                <td>{item.kind.replaceAll("_", " ")}</td>
                <td>
                  {item.renewed ? <span className="pill good">Renewed</span> : item.overdue ? <span className="pill hot">{Math.abs(item.daysUntil)}d overdue</span> : item.alert ? <span className="pill">{item.daysUntil}d</span> : <span className="label">{item.daysUntil}d</span>}
                </td>
                <td>{inr(item.amountInr)}</td>
                <td>{item.renewed ? null : <RenewButton id={item.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
      <PricingTools products={data.products} />
    </>
  );
}
