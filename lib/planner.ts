import { productById } from "./config";
import { isHot } from "./scoring";
import { dayKey, monthKey, startOfWeek } from "./money";
import type { DB, DailyPlanItem, TenantConfig } from "./types";

export function approachList(db: DB, tenantId: string, config: TenantConfig, now: Date): DailyPlanItem[] {
  const limit = config.limits.dailyApproach;
  return db.leads
    .filter((lead) => lead.tenantId === tenantId && !lead.optedOut && lead.stage !== "won" && lead.stage !== "lost")
    .sort((a, b) => b.score - a.score || a.company.localeCompare(b.company))
    .slice(0, limit)
    .map((lead) => {
      const product = productById(config, lead.suggestedProductId);
      const why = [
        isHot(lead) ? "Hot lead." : "Worth a conversation today.",
        lead.scoreReasons[0],
        product ? `Pitch ${product.name}: ${product.pitch}` : "",
      ]
        .filter(Boolean)
        .join(" ");
      return {
        leadId: lead.id,
        company: lead.company,
        contact: lead.name,
        why,
        productId: lead.suggestedProductId,
        score: lead.score,
      };
    });
}

export function weekStats(db: DB, tenantId: string, weekStart: Date) {
  const start = startOfWeek(weekStart).getTime();
  const end = start + 7 * 86400000;
  const inWeek = (iso: string | null | undefined) => {
    if (!iso) return false;
    const time = new Date(iso).getTime();
    return time >= start && time < end;
  };
  const reachedIds = new Set(
    db.messages
      .filter(
        (message) =>
          message.tenantId === tenantId &&
          (message.status === "sent" || message.status === "test_sent") &&
          inWeek(message.at),
      )
      .map((message) => message.leadId),
  );
  const replies = db.leads.filter((lead) => lead.tenantId === tenantId && inWeek(lead.repliedAt)).length;
  const meetings = db.events.filter((event) => event.tenantId === tenantId && inWeek(event.start)).length;
  const month = monthKey(weekStart);
  const revenueInr = db.deals
    .filter((deal) => deal.tenantId === tenantId && deal.stage === "won" && deal.month === month)
    .reduce((sum, deal) => sum + deal.revenueInr, 0);
  const target = db.targets.find((item) => item.tenantId === tenantId && item.month === month);
  return {
    weekStart: dayKey(startOfWeek(weekStart)),
    reached: reachedIds.size,
    replies,
    meetings,
    revenueInr,
    targetInr: target?.revenueInr ?? 0,
  };
}

export function reminders(db: DB, tenantId: string, now: Date) {
  return db.events
    .filter((event) => event.tenantId === tenantId)
    .map((event) => ({ event, delta: new Date(event.start).getTime() - now.getTime() }))
    .filter((item) => item.delta > 0 && item.delta <= item.event.reminderMinutes * 60 * 1000)
    .map((item) => item.event);
}
