"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/client";
import { inr } from "@/lib/money";

type Quote = {
  id: string;
  number: string;
  clientName: string;
  items: { name: string; amountInr: number; billing: string }[];
  hours: number;
  labourInr: number;
  costInr: number;
  priceInr: number;
  margin: number;
  timelineWeeks: number;
  monthlyInr: number;
  notes: string;
  status: string;
  paymentMode: string;
  paymentUrl: string;
};

export default function QuotePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [brand, setBrand] = useState("Actionpackd");
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/quotes/${params.id}`)
      .then((response) => response.json())
      .then((body: { quote: Quote; brandName: string }) => {
        setQuote(body.quote);
        setBrand(body.brandName);
      });
  }, [params.id]);

  if (!quote) return <div className="skel" style={{ height: 280 }} />;
  return (
    <article className="card" id="quote-sheet">
      <div className="spread">
        <div>
          <p className="label">{brand}</p>
          <h1>
            {quote.number}
          </h1>
          <p>{quote.clientName}</p>
        </div>
        <div className="row">
          <button className="ghost" type="button" onClick={() => window.print()}>
            Print / save PDF
          </button>
          <a className="ghost" href={`/api/quotes/${quote.id}?format=md`} style={{ textDecoration: "none", padding: "8px 14px" }}>
            Download
          </a>
        </div>
      </div>
      <p style={{ fontFamily: "var(--display)", fontSize: 42 }}>{inr(quote.priceInr)}</p>
      <p className="label">
        Cost {inr(quote.costInr)} · margin {Math.round(quote.margin * 100)}% · {quote.timelineWeeks} weeks · retainer {inr(quote.monthlyInr)}/mo · {quote.hours} hours
      </p>
      <ul>
        {quote.items.map((item) => (
          <li key={item.name}>
            {item.name} · {item.billing} · {item.amountInr ? inr(item.amountInr) : "scoped separately"}
          </li>
        ))}
        <li>Labour {inr(quote.labourInr)}</li>
      </ul>
      <p>{quote.notes}</p>
      <p>
        Payment link ({quote.paymentMode === "test" ? "sandbox, collects nothing" : "Razorpay"}): {quote.paymentUrl}
      </p>
      {error ? <p className="error">{error}</p> : null}
      <div className="row">
        {quote.status !== "paid" && quote.paymentMode === "test" ? (
          <button className="primary" type="button" onClick={() => void api(`/api/quotes/${quote.id}`, { method: "POST", body: JSON.stringify({ action: "pay" }) }).then(() => router.refresh()).then(() => setQuote({ ...quote, status: "paid" }))}>
            Simulate payment
          </button>
        ) : null}
        <button className="ghost" type="button" onClick={() => void api(`/api/quotes/${quote.id}`, { method: "POST", body: JSON.stringify({ action: "followup" }) }).then(() => router.push("/sequences")).catch((caught: Error) => setError(caught.message))}>
          Queue unpaid follow-up
        </button>
      </div>
    </article>
  );
}
