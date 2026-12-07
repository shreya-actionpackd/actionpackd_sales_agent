import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { EmptyState } from "@/components/empty-state";
import { inr } from "@/lib/money";
import { dashboard } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";
import { STAGE_LABEL, type Stage } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await dashboard(user);
  const hour = new Date(data.now).getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const maxFunnel = Math.max(1, ...data.funnel.map((item) => item.count));
  const maxBar = Math.max(1, ...data.weekly.map((item) => item.reached));
  const empty = data.leads === 0;

  return (
    <>
      <div className="spread">
        <div>
          <h1>
            {hello}, {user.name.split(" ")[0]}.
          </h1>
          <p className="lede">
            {empty
              ? "Revenue, pipeline, and due outreach stay at zero until the book has companies."
              : "Revenue against the month’s target, the pipeline, and who is due for outreach."}
          </p>
        </div>
        <Link className="primary" href="/today" style={{ textDecoration: "none" }}>
          Who to approach today
        </Link>
      </div>
      {empty ? (
        <EmptyState
          title="Add leads first"
          body="A new account starts empty. Import a CSV on Leads, or send a sample from Ingest. Nothing here is filled with demo companies."
          href="/leads"
          action="Go to Leads"
        />
      ) : (
        <div className="banner">
          <span>
            {data.providers.whatsapp === "test" && data.providers.email === "test"
              ? "WhatsApp and email are in test mode."
              : "A live channel is configured."}{" "}
            Replies, opt-outs, and approvals still apply.
          </span>
          <Link href="/sequences">Open the queue</Link>
        </div>
      )}
      <section className="grid kpis">
        {(
          [
            ["Leads", data.leads],
            ["Reached", data.reached],
            ["Replies", data.replies],
            ["Meetings", data.meetings],
            ["Won", data.won],
            ["Hot", data.hot],
          ] as const
        ).map(([label, value]) => (
          <article key={label} className="card kpi">
            <span>{label}</span>
            <CountUp value={value} />
          </article>
        ))}
      </section>
      <section className="grid cards-2" style={{ marginTop: 14 }}>
        <article className="card">
          <div className="spread">
            <h2>Revenue vs target</h2>
            <span className="label">This month</span>
          </div>
          <p style={{ fontFamily: "var(--display)", fontSize: 36, margin: "10px 0" }}>
            <CountUp value={data.revenue} kind="inr" />
          </p>
          <p className="label">
            Target {inr(data.target)} · margin {Math.round(data.margin * 100)}%
          </p>
          <div className="funnel" style={{ marginTop: 16 }}>
            <i style={{ width: `${Math.min(100, data.target ? (data.revenue / data.target) * 100 : 0)}%`, background: "var(--good)" }} />
          </div>
        </article>
        <article className="card">
          <h2>Reached, last 8 weeks</h2>
          <div className="bars" style={{ marginTop: 16 }}>
            {data.weekly.map((week) => (
              <div key={week.label}>
                <b style={{ height: `${Math.max(4, (week.reached / maxBar) * 100)}%` }} title={`${week.reached} reached, ${week.replies} replies`} />
                <span>{week.label}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
      <section className="grid cards-2" style={{ marginTop: 14 }}>
        <article className="card">
          <h2>Pipeline</h2>
          <div className="funnel" style={{ marginTop: 14 }}>
            {data.funnel.map((item) => (
              <div key={item.stage}>
                <div className="spread">
                  <span>{STAGE_LABEL[item.stage as Stage]}</span>
                  <strong>{item.count}</strong>
                </div>
                <i style={{ width: `${(item.count / maxFunnel) * 100}%` }} />
              </div>
            ))}
          </div>
        </article>
        <article className="card">
          <div className="spread">
            <h2>Due outreach</h2>
            <Link href="/sequences">Sequences</Link>
          </div>
          {data.today.length === 0 ? <p className="label">Nobody to approach until there are leads.</p> : null}
          {data.today.slice(0, 5).map((item) => (
            <p key={item.leadId}>
              <Link href={`/leads/${item.leadId}`}>
                <strong>{item.company}</strong>
              </Link>
              <span className="label"> · score {item.score}</span>
            </p>
          ))}
          <h3 style={{ marginTop: 18 }}>Due renewals</h3>
          {data.renewals.length === 0 ? <p className="label">Nothing inside the alert window.</p> : null}
          {data.renewals.map((item) => (
            <p key={item.id}>
              <strong>{item.client}</strong>
              <span className="label">
                {" "}
                · {item.label} · {item.overdue ? `${Math.abs(item.daysUntil)}d overdue` : `${item.daysUntil}d`} · {inr(item.amountInr)}
              </span>
            </p>
          ))}
          <h3 style={{ marginTop: 18 }}>Reminders</h3>
          {data.reminders.length === 0 ? <p className="label">No meeting inside its reminder window.</p> : null}
          {data.reminders.map((event) => (
            <p key={event.id}>
              {event.title}
              <span className="label"> · {new Date(event.start).toLocaleString("en-IN", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" })}</span>
            </p>
          ))}
          <p>
            <Link href="/calendar">Calendar and booking link</Link>
          </p>
        </article>
      </section>
    </>
  );
}
