import { TodayDesk } from "@/components/today-desk";
import { productById } from "@/lib/config";
import { emailMode, googleEnvReady, whatsappMode } from "@/lib/providers";
import { renewalViews } from "@/lib/pricing";
import { today } from "@/lib/ops";
import { requireUser } from "@/lib/server/session";
import { readDb, tenantNow } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const data = await today(user);
  const db = await readDb();
  const config = db.tenants.find((item) => item.id === user.tenantId)?.config;
  const now = tenantNow(db, user.tenantId);
  const items = (data.saved?.items ?? data.suggestion).map((item) => {
    const lead = db.leads.find((row) => row.id === item.leadId);
    const product = config ? productById(config, item.productId) : undefined;
    const draft = `Hi ${lead?.name ?? item.contact}, this is ${user.name} from ${config?.brandName ?? "the team"}. We help ${item.company} with ${product?.name ?? "a next step"}. Open to 15 minutes this week? Reply STOP to opt out.`;
    return { ...item, product: product?.name ?? "Suggested product", draft };
  });
  const replies = db.leads
    .filter((lead) => lead.tenantId === user.tenantId && lead.stage === "replied")
    .map((lead) => ({ id: lead.id, company: lead.company, name: lead.name }));
  const meetings = db.events
    .filter((event) => event.tenantId === user.tenantId && new Date(event.start).toDateString() === now.toDateString())
    .map((event) => ({ id: event.id, title: event.title, start: event.start }));
  const renewals = config
    ? renewalViews(
        db.renewals.filter((item) => item.tenantId === user.tenantId),
        now,
        config.limits.renewalAlertDays,
      )
        .filter((item) => item.alert)
        .map((item) => ({ id: item.id, client: item.client, label: item.label, daysUntil: item.daysUntil, overdue: item.overdue }))
    : [];
  const steps = [
    { id: "leads", label: "Import leads", href: "/leads", done: db.leads.some((lead) => lead.tenantId === user.tenantId), hint: "Upload a CSV. We skip duplicates." },
    { id: "email", label: "Connect email", href: "/settings", done: emailMode() === "live", hint: "Until then, outreach stays in test mode." },
    { id: "calendar", label: "Connect calendar", href: "/calendar", done: googleEnvReady() && db.google.some((item) => item.userId === user.id), hint: "Or keep the sandbox calendar." },
    { id: "sequence", label: "Create a first sequence", href: "/outreach", done: db.enrollments.some((item) => item.tenantId === user.tenantId), hint: "Pick people, pick a template, start." },
    { id: "target", label: "Set a target", href: "/money", done: db.targets.some((item) => item.tenantId === user.tenantId), hint: "Revenue, leads, and meetings for the month." },
  ];
  return (
    <TodayDesk
      items={items}
      replies={replies}
      meetings={meetings}
      renewals={renewals}
      steps={steps}
      testMode={whatsappMode() !== "live" && emailMode() !== "live"}
    />
  );
}
