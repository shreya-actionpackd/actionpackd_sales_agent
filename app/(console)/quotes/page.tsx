import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { inr } from "@/lib/money";
import { listQuotes } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function QuotesPage() {
  const quotes = await listQuotes(await requireUser());
  return (
    <>
      <h1>Quotes</h1>
      <p className="lede">Payment links are sandbox until Razorpay keys are set. Unpaid follow-ups go through the collection sequence and stop on reply, payment, or opt-out.</p>
      <div className="grid" style={{ marginTop: 16 }}>
        {quotes.map((quote) => (
          <article key={quote.id} className="card">
            <div className="spread">
              <h2>
                {quote.number} · {quote.clientName}
              </h2>
              <span className={quote.status === "paid" ? "pill good" : "pill"}>{quote.status} · {quote.paymentMode === "test" ? "test mode" : "live"}</span>
            </div>
            <p style={{ fontFamily: "var(--display)", fontSize: 32 }}>{inr(quote.priceInr)}</p>
            <Link href={`/quotes/${quote.id}`}>Open the quote</Link>
          </article>
        ))}
        {quotes.length === 0 ? (
          <EmptyState
            title="No quotes yet"
            body="Build a price in the estimator, then save it as a quote. Payment links stay in test mode until Razorpay is connected."
            href="/estimator"
            action="Open the estimator"
          />
        ) : null}
      </div>
    </>
  );
}
