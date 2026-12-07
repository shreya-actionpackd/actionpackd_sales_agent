import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { TodayActions } from "@/components/today-actions";
import { productById } from "@/lib/config";
import { today } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const user = await requireUser();
  const data = await today(user);
  const db = await readDb();
  const config = db.tenants.find((item) => item.id === user.tenantId)?.config;
  const items = data.saved?.items ?? data.suggestion;
  return (
    <>
      <div className="spread">
        <div>
          <h1>Who to approach today</h1>
          <p className="lede">
            {data.saved ? `Saved by ${data.saved.source === "agent" ? "the agent" : "the ranking rules"} for ${data.date}.` : "Ranked from the scoring rules. The agent rewrites the reasons when OpenRouter is connected."}
          </p>
        </div>
        <TodayActions ai={data.ai} />
      </div>
      {!data.ai ? (
        <div className="banner">AI not connected. The list below is the rules ranking. Set OPENROUTER_API_KEY and the morning schedule will ask the agent to write the pitches.</div>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          title="Add leads first"
          body="Today’s list is ranked from the book. Import companies on Leads, then come back for who to approach."
          href="/leads"
          action="Go to Leads"
        />
      ) : null}
      <div className="grid" style={{ marginTop: 16 }}>
        {items.map((item, index) => {
          const product = config ? productById(config, item.productId) : undefined;
          return (
            <article key={item.leadId} className="card">
              <div className="spread">
                <h2>
                  {index + 1}. {item.company}
                </h2>
                <span className="pill hot">Score {item.score}</span>
              </div>
              <p className="label">{item.contact}</p>
              <p>{item.why}</p>
              <p>
                Pitch <strong>{product?.name ?? item.productId}</strong>
                {product ? ` — ${product.pitch}` : ""}
              </p>
              <Link href={`/leads/${item.leadId}`}>Open the lead</Link>
            </article>
          );
        })}
      </div>
    </>
  );
}
