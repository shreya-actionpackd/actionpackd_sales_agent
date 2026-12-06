import Link from "next/link";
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
        {quotes.length === 0 ? <p>No quotes yet. Save one from the estimator.</p> : null}
      </div>
    </>
  );
}
