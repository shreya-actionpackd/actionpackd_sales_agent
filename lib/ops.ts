import { productById } from "./config";
import { estimateProject, type EstimateInput } from "./estimator";
import { normalizeIngest, type NormalizedLead } from "./ingest";
import { dayKey, monthKey, startOfWeek } from "./money";
import { newId } from "./password";
import { normalizeEmail, normalizePhone } from "./phones";
import { approachList, reminders, weekStats } from "./planner";
import { buildPackage, messageMargin, renewalViews } from "./pricing";
import {
  appendSheet,
  createGoogleEvent,
  createPaymentLink,
  emailMode,
  exchangeGoogleCode,
  getProvider,
  googleAuthUrl,
  googleEnvReady,
  listGoogleEvents,
  razorpayMode,
  refreshGoogleAccess,
  sheetsEnvReady,
  whatsappMode,
  aiConnected,
  aiModel,
} from "./providers";
import { applyScore, isHot } from "./scoring";
import { applyPass, commitSend, failSend, leadOptedOut, sentInLastHour } from "./sequences";
import { readDb, resetDb, tenantNow, updateDb } from "./store";
import type {
  Channel,
  DailyPlanItem,
  DB,
  IngestEvent,
  Lead,
  PublicUser,
  Quote,
  Stage,
  Tenant,
  TenantConfig,
  WhatsAppCategory,
} from "./types";
import type { IncomingLead } from "./csv";

export class OpsError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

function tenant(db: DB, tenantId: string): Tenant {
  const found = db.tenants.find((item) => item.id === tenantId);
  if (!found) throw new OpsError("Unknown business.", 404);
  return found;
}

function assertAdmin(actor: PublicUser): void {
  if (actor.role !== "admin") throw new OpsError("An admin has to do that.", 403);
}

function leadsOf(db: DB, tenantId: string): Lead[] {
  return db.leads.filter((lead) => lead.tenantId === tenantId);
}

function duplicateOf(leads: Lead[], row: { phone: string; email: string }): Lead | undefined {
  const phone = normalizePhone(row.phone);
  const email = normalizeEmail(row.email);
  return leads.find((lead) => {
    if (phone && normalizePhone(lead.phone) === phone) return true;
    if (email && normalizeEmail(lead.email) === email) return true;
    return false;
  });
}

function touchLead(lead: Lead, config: Tenant["config"], now: Date): void {
  lead.updatedAt = now.toISOString();
  applyScore(lead, config, now);
}

export async function brandFor(tenantId?: string) {
  const db = await readDb();
  const found = (tenantId && db.tenants.find((item) => item.id === tenantId)) || db.tenants[0];
  if (!found) throw new OpsError("No business is configured.", 500);
  const { config } = found;
  return {
    id: found.id,
    brandName: config.brandName,
    tagline: config.tagline,
    city: config.city,
    domain: config.domain,
    colors: config.colors,
    logoUrl: found.logoDataUrl ? `/api/brand/logo?tenant=${found.id}` : config.logoPath,
  };
}

export async function logoData(tenantId: string): Promise<string | null> {
  const db = await readDb();
  return db.tenants.find((item) => item.id === tenantId)?.logoDataUrl || null;
}

export function providerSnapshot(connected: boolean) {
  return {
    whatsapp: whatsappMode(),
    email: emailMode(),
    razorpay: razorpayMode(),
    googleConfigured: googleEnvReady(),
    googleConnected: connected,
    sheets: sheetsEnvReady() && connected ? "live" : "test",
    ai: aiConnected(),
    model: aiModel(),
    provider: "openrouter",
  };
}

async function currentGoogleToken(userId: string): Promise<string | null> {
  const db = await readDb();
  const connection = db.google.find((item) => item.userId === userId);
  if (!connection) return null;
  if (new Date(connection.expiry).getTime() > Date.now() + 60_000) return connection.accessToken;
  if (!connection.refreshToken) return null;
  const next = await refreshGoogleAccess(connection.refreshToken);
  await updateDb((draft) => {
    const row = draft.google.find((item) => item.userId === userId);
    if (!row) return;
    row.accessToken = next.accessToken;
    row.expiry = next.expiry;
  });
  return next.accessToken;
}

export async function dashboard(actor: PublicUser) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  const now = tenantNow(db, actor.tenantId);
  const leads = leadsOf(db, actor.tenantId);
  const month = monthKey(now);
  const won = db.deals.filter((deal) => deal.tenantId === actor.tenantId && deal.stage === "won" && deal.month === month);
  const revenue = won.reduce((sum, deal) => sum + deal.revenueInr, 0);
  const cost = won.reduce((sum, deal) => sum + deal.costInr, 0);
  const target = db.targets.find((item) => item.tenantId === actor.tenantId && item.month === month);
  const reached = new Set(
    db.messages.filter((m) => m.tenantId === actor.tenantId && (m.status === "sent" || m.status === "test_sent")).map((m) => m.leadId),
  );
  const weekly = Array.from({ length: 8 }, (_, index) => {
    const cursor = new Date(now.getTime() - (7 - index) * 7 * 86400000);
    const stats = weekStats(db, actor.tenantId, startOfWeek(cursor));
    return { label: stats.weekStart.slice(5), reached: stats.reached, replies: stats.replies };
  });
  const plan = db.plans.find((item) => item.tenantId === actor.tenantId && item.date === dayKey(now));
  return {
    now: now.toISOString(),
    leads: leads.length,
    hot: leads.filter((lead) => isHot(lead)).length,
    reached: reached.size,
    replies: leads.filter((lead) => lead.repliedAt).length,
    meetings: leads.filter((lead) => lead.stage === "meeting").length,
    won: leads.filter((lead) => lead.stage === "won").length,
    revenue,
    cost,
    margin: revenue === 0 ? 0 : (revenue - cost) / revenue,
    target: target?.revenueInr ?? 0,
    funnel: (["new", "contacted", "replied", "meeting", "proposal", "won", "lost"] as Stage[]).map((stage) => ({
      stage,
      count: leads.filter((lead) => lead.stage === stage).length,
    })),
    weekly,
    today: plan?.items ?? approachList(db, actor.tenantId, config, now),
    renewals: renewalViews(
      db.renewals.filter((item) => item.tenantId === actor.tenantId),
      now,
      config.limits.renewalAlertDays,
    ).filter((item) => item.alert).slice(0, 4),
    messages: db.messages.filter((item) => item.tenantId === actor.tenantId).slice(-6).reverse(),
    reminders: reminders(db, actor.tenantId, now),
    providers: providerSnapshot(db.google.some((item) => item.tenantId === actor.tenantId)),
  };
}

export async function listLeads(actor: PublicUser) {
  const db = await readDb();
  const leads = leadsOf(db, actor.tenantId).sort((a, b) => b.score - a.score || a.company.localeCompare(b.company));
  const reached = new Set(
    db.messages.filter((m) => m.tenantId === actor.tenantId && (m.status === "sent" || m.status === "test_sent")).map((m) => m.leadId),
  );
  return {
    leads,
    counters: {
      total: leads.length,
      reached: reached.size,
      replies: leads.filter((lead) => lead.repliedAt).length,
      conversions: leads.filter((lead) => lead.stage === "won").length,
      hot: leads.filter((lead) => isHot(lead)).length,
    },
  };
}

export async function getLead(actor: PublicUser, id: string) {
  const db = await readDb();
  const lead = db.leads.find((item) => item.id === id && item.tenantId === actor.tenantId);
  if (!lead) throw new OpsError("Lead not found.", 404);
  const config = tenant(db, actor.tenantId).config;
  return {
    lead,
    messages: db.messages.filter((item) => item.leadId === id),
    enrollments: db.enrollments.filter((item) => item.leadId === id),
    product: productById(config, lead.suggestedProductId) ?? null,
    sequences: db.sequences.filter((item) => item.tenantId === actor.tenantId),
  };
}

export async function importLeads(actor: PublicUser, rows: IncomingLead[]) {
  return updateDb((db) => {
    const config = tenant(db, actor.tenantId).config;
    const now = tenantNow(db, actor.tenantId);
    const slice = rows.slice(0, config.limits.importRowCap);
    const duplicates: { row: number; matchId: string; company: string }[] = [];
    const invalid: { row: number; error: string }[] = [];
    let created = 0;
    slice.forEach((row, index) => {
      if (!row.name.trim() || (!row.phone.trim() && !row.email.trim())) {
        invalid.push({ row: index + 2, error: "Name and a phone or email are required." });
        return;
      }
      const match = duplicateOf(leadsOf(db, actor.tenantId), row);
      if (match) {
        duplicates.push({ row: index + 2, matchId: match.id, company: match.company });
        return;
      }
      const lead: Lead = {
        id: newId("lead"),
        tenantId: actor.tenantId,
        name: row.name.trim(),
        company: row.company.trim() || row.name.trim(),
        email: normalizeEmail(row.email),
        phone: row.phone.trim(),
        city: row.city.trim(),
        industry: row.industry.trim().toLowerCase(),
        source: row.source.trim() || "csv",
        stage: "new",
        tags: [],
        notes: row.notes.trim()
          ? [{ id: newId("note"), at: now.toISOString(), author: actor.name, body: row.notes.trim() }]
          : [],
        score: 0,
        scoreReasons: [],
        suggestedProductId: "wa-qualifier",
        optedOut: false,
        optOutChannels: [],
        repliedAt: null,
        ownerId: actor.id,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        lastContactedAt: null,
      };
      applyScore(lead, config, now);
      db.leads.push(lead);
      created += 1;
    });
    return { created, duplicates, invalid, truncated: rows.length > slice.length };
  });
}

export async function updateLead(
  actor: PublicUser,
  id: string,
  patch: Partial<Pick<Lead, "name" | "company" | "email" | "phone" | "city" | "industry" | "stage" | "tags" | "ownerId">>,
) {
  return updateDb((db) => {
    const lead = db.leads.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    const config = tenant(db, actor.tenantId).config;
    const now = tenantNow(db, actor.tenantId);
    if (patch.name !== undefined) lead.name = patch.name.trim();
    if (patch.company !== undefined) lead.company = patch.company.trim();
    if (patch.email !== undefined) lead.email = normalizeEmail(patch.email);
    if (patch.phone !== undefined) lead.phone = patch.phone.trim();
    if (patch.city !== undefined) lead.city = patch.city.trim();
    if (patch.industry !== undefined) lead.industry = patch.industry.trim().toLowerCase();
    if (patch.stage !== undefined) lead.stage = patch.stage;
    if (patch.tags !== undefined) lead.tags = patch.tags.map((tag) => tag.trim()).filter(Boolean).slice(0, 12);
    if (patch.ownerId !== undefined) lead.ownerId = patch.ownerId;
    touchLead(lead, config, now);
    return lead;
  });
}

export async function addNote(actor: PublicUser, id: string, body: string) {
  const text = body.trim();
  if (!text) throw new OpsError("Write a note first.");
  return updateDb((db) => {
    const lead = db.leads.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    const note = { id: newId("note"), at: new Date().toISOString(), author: actor.name, body: text.slice(0, 2000) };
    lead.notes.push(note);
    lead.updatedAt = note.at;
    return note;
  });
}

export async function logReply(actor: PublicUser, id: string) {
  return updateDb((db) => {
    const lead = db.leads.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    const now = tenantNow(db, actor.tenantId);
    lead.repliedAt = now.toISOString();
    if (lead.stage === "new" || lead.stage === "contacted") lead.stage = "replied";
    let stopped = 0;
    for (const enrollment of db.enrollments) {
      if (enrollment.leadId !== id) continue;
      if (enrollment.status === "completed" || enrollment.status.startsWith("stopped")) continue;
      enrollment.status = "stopped_reply";
      enrollment.nextDueAt = null;
      enrollment.lastError = "Lead replied. Sequence stopped.";
      stopped += 1;
    }
    touchLead(lead, tenant(db, actor.tenantId).config, now);
    return { lead, stopped };
  });
}

export async function optOut(actor: PublicUser, id: string, channel?: Channel) {
  return updateDb((db) => {
    const lead = db.leads.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    const now = tenantNow(db, actor.tenantId);
    if (!channel) {
      lead.optedOut = true;
      lead.optOutChannels = ["whatsapp", "email"];
    } else if (!lead.optOutChannels.includes(channel)) {
      lead.optOutChannels.push(channel);
    }
    let stopped = 0;
    for (const enrollment of db.enrollments) {
      if (enrollment.leadId !== id || enrollment.status.startsWith("stopped") || enrollment.status === "completed") continue;
      const sequence = db.sequences.find((item) => item.id === enrollment.sequenceId);
      const step = sequence?.steps[enrollment.stepIndex];
      if (!channel || !step || step.channel === channel || lead.optedOut) {
        enrollment.status = "stopped_opt_out";
        enrollment.nextDueAt = null;
        enrollment.lastError = channel ? `Opted out of ${channel}` : "Opted out";
        stopped += 1;
      }
    }
    touchLead(lead, tenant(db, actor.tenantId).config, now);
    return { lead, stopped };
  });
}

export async function sequences(actor: PublicUser) {
  let db = await readDb();
  if (!db.sequences.some((item) => item.tenantId === actor.tenantId)) {
    const { defaultSequences } = await import("./seed");
    await updateDb((current) => {
      if (!current.sequences.some((item) => item.tenantId === actor.tenantId)) {
        current.sequences.push(...defaultSequences(actor.tenantId));
      }
    });
    db = await readDb();
  }
  const now = tenantNow(db, actor.tenantId);
  return {
    now: now.toISOString(),
    offsetMs: tenant(db, actor.tenantId).demoOffsetMs,
    sequences: db.sequences.filter((item) => item.tenantId === actor.tenantId),
    enrollments: db.enrollments.filter((item) => item.tenantId === actor.tenantId),
    approvals: db.approvals.filter((item) => item.tenantId === actor.tenantId && item.status === "pending"),
    messages: db.messages.filter((item) => item.tenantId === actor.tenantId).slice(-40).reverse(),
    leads: leadsOf(db, actor.tenantId).map((lead) => ({
      id: lead.id,
      name: lead.name,
      company: lead.company,
      stage: lead.stage,
      optedOut: lead.optedOut,
    })),
    modes: { whatsapp: whatsappMode(), email: emailMode() },
  };
}

export async function enroll(actor: PublicUser, leadId: string, sequenceId: string) {
  return updateDb((db) => {
    const lead = db.leads.find((item) => item.id === leadId && item.tenantId === actor.tenantId);
    const sequence = db.sequences.find((item) => item.id === sequenceId && item.tenantId === actor.tenantId);
    if (!lead || !sequence) throw new OpsError("Lead or sequence not found.", 404);
    if (lead.optedOut) throw new OpsError("This lead is opted out.");
    const channels = new Set(sequence.steps.map((step) => step.channel));
    if ([...channels].every((channel) => leadOptedOut(lead, channel))) {
      throw new OpsError("This lead is opted out of that channel.");
    }
    const existing = db.enrollments.find(
      (item) => item.leadId === leadId && item.sequenceId === sequenceId && (item.status === "active" || item.status === "paused_approval" || item.status === "dispatching"),
    );
    if (existing) throw new OpsError("Already enrolled in that sequence.");
    const now = tenantNow(db, actor.tenantId).toISOString();
    const enrollment = {
      id: newId("enr"),
      tenantId: actor.tenantId,
      sequenceId,
      leadId,
      status: "active" as const,
      stepIndex: 0,
      startedAt: now,
      nextDueAt: now,
      approvedStepIds: [],
    };
    db.enrollments.push(enrollment);
    return enrollment;
  });
}

export async function runOutreach(tenantId: string) {
  const modes = { whatsapp: whatsappMode(), email: emailMode() };
  const pass = await updateDb((db) => applyPass(db, tenantId, tenantNow(db, tenantId), modes));
  let liveSent = 0;
  let liveFailed = 0;
  for (const item of pass.pending) {
    try {
      const receipt = await getProvider(item.channel).send({
        to: item.to,
        body: item.body,
        idempotencyKey: item.idempotencyKey,
      });
      await updateDb((db) => commitSend(db, item.messageId, receipt.id, tenantNow(db, tenantId)));
      liveSent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Send failed";
      await updateDb((db) => failSend(db, item.messageId, message, tenantNow(db, tenantId)));
      liveFailed += 1;
    }
  }
  return {
    sent: pass.sent + liveSent,
    stoppedReply: pass.stoppedReply,
    stoppedOptOut: pass.stoppedOptOut,
    deferred: pass.deferred,
    awaitingApproval: pass.awaitingApproval,
    completed: pass.completed,
    paused: pass.paused,
    liveFailed,
    mode: modes,
  };
}

export async function runOutreachAll() {
  const db = await readDb();
  const results = [];
  for (const item of db.tenants) results.push({ tenantId: item.id, ...(await runOutreach(item.id)) });
  return results;
}

export async function advanceClock(actor: PublicUser, days: number) {
  if (!Number.isFinite(days) || days < -30 || days > 30) throw new OpsError("Shift the demo clock by at most 30 days.");
  return updateDb((db) => {
    const found = tenant(db, actor.tenantId);
    found.demoOffsetMs += days * 86400000;
    return { now: tenantNow(db, actor.tenantId).toISOString(), offsetMs: found.demoOffsetMs };
  });
}

export async function decideApproval(actor: PublicUser, id: string, approved: boolean) {
  return updateDb((db) => {
    const approval = db.approvals.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!approval || approval.status !== "pending") throw new OpsError("That approval is no longer open.", 404);
    const enrollment = db.enrollments.find((item) => item.id === approval.enrollmentId);
    if (!enrollment) throw new OpsError("Enrollment missing.", 404);
    approval.status = approved ? "approved" : "rejected";
    if (approved) {
      if (!enrollment.approvedStepIds.includes(approval.stepId)) enrollment.approvedStepIds.push(approval.stepId);
      enrollment.status = "active";
      enrollment.nextDueAt = tenantNow(db, actor.tenantId).toISOString();
      enrollment.lastError = undefined;
    } else {
      enrollment.status = "paused";
      enrollment.lastError = "A reviewer declined this send.";
    }
    return approval;
  });
}

export async function queueManual(actor: PublicUser, input: { leadId: string; channel: Channel; body: string }) {
  const body = input.body.trim();
  if (!body) throw new OpsError("The message is empty.");
  const mode = input.channel === "whatsapp" ? whatsappMode() : emailMode();
  const reserved = await updateDb((db) => {
    const lead = db.leads.find((item) => item.id === input.leadId && item.tenantId === actor.tenantId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    if (leadOptedOut(lead, input.channel)) throw new OpsError("This lead is opted out of that channel. Nothing was queued.");
    const to = input.channel === "email" ? lead.email.trim() : lead.phone.trim();
    if (!to) throw new OpsError(input.channel === "email" ? "Lead has no email." : "Lead has no phone.");
    const now = tenantNow(db, actor.tenantId);
    const limit = input.channel === "email" ? tenant(db, actor.tenantId).config.limits.emailPerHour : tenant(db, actor.tenantId).config.limits.whatsappPerHour;
    if (sentInLastHour(db, actor.tenantId, input.channel, now) >= limit) {
      throw new OpsError("The hourly rate limit for this channel is full. Nothing was sent.");
    }
    const id = newId("msg");
    const message = {
      id,
      tenantId: actor.tenantId,
      leadId: lead.id,
      channel: input.channel,
      to,
      body: body.slice(0, 2000),
      mode,
      status: mode === "test" ? "test_sent" as const : "pending_dispatch" as const,
      at: now.toISOString(),
      idempotencyKey: id,
      providerId: mode === "test" ? `test_${id}` : undefined,
    };
    db.messages.push(message);
    if (mode === "test") {
      if (lead.stage === "new") lead.stage = "contacted";
      lead.lastContactedAt = now.toISOString();
      touchLead(lead, tenant(db, actor.tenantId).config, now);
    }
    return message;
  });
  if (reserved.status === "pending_dispatch") {
    try {
      const receipt = await getProvider(reserved.channel).send({
        to: reserved.to,
        body: reserved.body,
        idempotencyKey: reserved.idempotencyKey,
      });
      await updateDb((db) => {
        const message = db.messages.find((item) => item.id === reserved.id);
        const lead = db.leads.find((item) => item.id === reserved.leadId);
        if (message) {
          message.status = "sent";
          message.providerId = receipt.id;
        }
        if (lead) {
          if (lead.stage === "new") lead.stage = "contacted";
          lead.lastContactedAt = new Date().toISOString();
        }
      });
      return { id: reserved.id, mode: "live" as const, status: "sent" as const };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Send failed";
      await updateDb((db) => {
        const item = db.messages.find((row) => row.id === reserved.id);
        if (item) {
          item.status = "failed";
          item.error = message;
        }
      });
      throw new OpsError(message);
    }
  }
  return { id: reserved.id, mode: "test" as const, status: "test_sent" as const };
}

export async function today(actor: PublicUser) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  const now = tenantNow(db, actor.tenantId);
  const date = dayKey(now);
  const saved = db.plans.find((item) => item.tenantId === actor.tenantId && item.date === date);
  const suggestion = approachList(db, actor.tenantId, config, now);
  return {
    date,
    saved,
    suggestion,
    products: config.products.map((product) => ({ id: product.id, name: product.name, layer: product.layer, status: product.status })),
    ai: aiConnected(),
  };
}

export async function savePlan(actor: PublicUser, source: "rules" | "agent", items?: DailyPlanItem[]) {
  return updateDb((db) => {
    const config = tenant(db, actor.tenantId).config;
    const now = tenantNow(db, actor.tenantId);
    const date = dayKey(now);
    const suggestion = approachList(db, actor.tenantId, config, now);
    const sourceItems = items === undefined ? suggestion : items;
    const chosen = sourceItems.slice(0, config.limits.dailyApproach).map((item) => {
      const lead = db.leads.find((row) => row.id === item.leadId && row.tenantId === actor.tenantId);
      if (!lead) throw new OpsError(`Unknown lead ${item.leadId}`);
      if (!productById(config, item.productId)) throw new OpsError(`Unknown product ${item.productId}`);
      return {
        leadId: lead.id,
        company: lead.company,
        contact: lead.name,
        why: (item.why || lead.scoreReasons[0] || "Worth a conversation.").slice(0, 400),
        productId: item.productId,
        score: lead.score,
      };
    });
    db.plans = db.plans.filter((item) => !(item.tenantId === actor.tenantId && item.date === date));
    const plan = { id: newId("plan"), tenantId: actor.tenantId, date, source, items: chosen, createdAt: now.toISOString() };
    db.plans.push(plan);
    return plan;
  });
}

export async function calendar(actor: PublicUser) {
  const db = await readDb();
  const now = tenantNow(db, actor.tenantId);
  const local = db.events.filter((item) => item.tenantId === actor.tenantId);
  let remote: { id: string; title: string; start: string; end: string }[] = [];
  let googleError = "";
  const connected = db.google.some((item) => item.userId === actor.id);
  if (connected && googleEnvReady()) {
    try {
      const token = await currentGoogleToken(actor.id);
      if (token) {
        const start = new Date(now);
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setMonth(end.getMonth() + 2);
        remote = await listGoogleEvents(token, start.toISOString(), end.toISOString());
      }
    } catch {
      googleError = "Google Calendar could not be read. The sandbox calendar is still here.";
    }
  }
  return {
    events: local,
    google: remote,
    mode: connected && googleEnvReady() ? "live" : "sandbox",
    configured: googleEnvReady(),
    connected,
    googleError,
    reminders: reminders(db, actor.tenantId, now),
    bookingPath: `/book/${tenant(db, actor.tenantId).config.bookingSlug}`,
  };
}

export async function createEvent(
  actor: PublicUser,
  input: { title: string; start: string; end: string; leadId?: string; notes?: string; reminderMinutes?: number },
) {
  const title = input.title.trim();
  if (!title) throw new OpsError("Give the meeting a title.");
  const start = new Date(input.start);
  const end = new Date(input.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new OpsError("Check the start and end times.");
  let googleEventId = "";
  let source: "sandbox" | "google" = "sandbox";
  if (googleEnvReady()) {
    const token = await currentGoogleToken(actor.id);
    if (token) {
      googleEventId = await createGoogleEvent(token, { title, start: start.toISOString(), end: end.toISOString(), notes: input.notes ?? "" });
      source = "google";
    }
  }
  return updateDb((db) => {
    const event = {
      id: newId("evt"),
      tenantId: actor.tenantId,
      title,
      start: start.toISOString(),
      end: end.toISOString(),
      leadId: input.leadId,
      source,
      googleEventId: googleEventId || undefined,
      reminderMinutes: input.reminderMinutes ?? 60,
      notes: (input.notes ?? "").slice(0, 1000),
    };
    db.events.push(event);
    return event;
  });
}

export async function beginGoogle(actor: PublicUser, redirectUri: string) {
  if (!googleEnvReady()) throw new OpsError("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to connect Calendar. Until then the calendar stays in sandbox mode.");
  const state = newId("oa");
  await updateDb((db) => {
    db.oauthStates = db.oauthStates.filter((item) => Date.now() - new Date(item.createdAt).getTime() < 15 * 60 * 1000);
    db.oauthStates.push({ id: state, userId: actor.id, createdAt: new Date().toISOString() });
  });
  return googleAuthUrl(state, redirectUri);
}

export async function finishGoogle(actor: PublicUser, code: string, state: string, redirectUri: string) {
  const tokens = await exchangeGoogleCode(code, redirectUri);
  await updateDb((db) => {
    const found = db.oauthStates.find((item) => item.id === state && item.userId === actor.id);
    if (!found) throw new OpsError("That Google sign-in was not started from this desk.", 400);
    db.oauthStates = db.oauthStates.filter((item) => item.id !== state);
    const existing = db.google.find((item) => item.userId === actor.id);
    const refreshToken = tokens.refreshToken || existing?.refreshToken || "";
    if (!refreshToken) throw new OpsError("Google did not return a refresh token. Remove the app's access in Google and connect again.");
    const next = {
      id: existing?.id ?? newId("ggl"),
      tenantId: actor.tenantId,
      userId: actor.id,
      refreshToken,
      accessToken: tokens.accessToken,
      expiry: tokens.expiry,
    };
    db.google = db.google.filter((item) => item.userId !== actor.id);
    db.google.push(next);
  });
}

export async function tracker(actor: PublicUser) {
  const db = await readDb();
  const now = tenantNow(db, actor.tenantId);
  const month = monthKey(now);
  const deals = db.deals.filter((item) => item.tenantId === actor.tenantId);
  const expenses = db.expenses.filter((item) => item.tenantId === actor.tenantId);
  const targets = db.targets.filter((item) => item.tenantId === actor.tenantId);
  const target = targets.find((item) => item.month === month);
  const won = deals.filter((deal) => deal.stage === "won" && deal.month === month);
  const revenue = won.reduce((sum, deal) => sum + deal.revenueInr, 0);
  const months = Array.from({ length: 6 }, (_, index) => {
    const cursor = new Date(now);
    cursor.setMonth(cursor.getMonth() - (5 - index));
    const key = monthKey(cursor);
    const rows = deals.filter((deal) => deal.stage === "won" && deal.month === key);
    const goal = targets.find((item) => item.month === key);
    return {
      month: key,
      revenue: rows.reduce((sum, deal) => sum + deal.revenueInr, 0),
      target: goal?.revenueInr ?? 0,
    };
  });
  return {
    month,
    revenue,
    target: target?.revenueInr ?? 0,
    leadsTarget: target?.leads ?? 0,
    meetingsTarget: target?.meetings ?? 0,
    leads: leadsOf(db, actor.tenantId).length,
    meetings: db.events.filter((event) => event.tenantId === actor.tenantId && monthKey(new Date(event.start)) === month).length,
    expenses: expenses.sort((a, b) => b.date.localeCompare(a.date)),
    expenseTotal: expenses.filter((item) => item.date.startsWith(month)).reduce((sum, item) => sum + item.amountInr, 0),
    deals: deals.map((deal) => ({ ...deal, margin: deal.revenueInr === 0 ? 0 : (deal.revenueInr - deal.costInr) / deal.revenueInr })),
    decisions: db.decisions.filter((item) => item.tenantId === actor.tenantId).sort((a, b) => b.at.localeCompare(a.at)),
    months,
    leadsOptions: leadsOf(db, actor.tenantId).map((lead) => ({ id: lead.id, company: lead.company })),
  };
}

export async function addExpense(actor: PublicUser, input: { date: string; category: string; amountInr: number; note: string }) {
  if (!input.category.trim() || !Number.isFinite(input.amountInr) || input.amountInr < 0) throw new OpsError("Check the expense.");
  return updateDb((db) => {
    const expense = {
      id: newId("exp"),
      tenantId: actor.tenantId,
      date: input.date || dayKey(new Date()),
      category: input.category.trim().slice(0, 80),
      amountInr: Math.round(input.amountInr),
      note: input.note.trim().slice(0, 400),
    };
    db.expenses.push(expense);
    return expense;
  });
}

export async function addDeal(actor: PublicUser, input: { name: string; leadId?: string; revenueInr: number; costInr: number; stage: "open" | "won" | "lost"; productIds: string[] }) {
  if (!input.name.trim()) throw new OpsError("Name the deal.");
  return updateDb((db) => {
    const now = tenantNow(db, actor.tenantId);
    const deal = {
      id: newId("deal"),
      tenantId: actor.tenantId,
      leadId: input.leadId,
      name: input.name.trim(),
      productIds: input.productIds,
      revenueInr: Math.round(input.revenueInr),
      costInr: Math.round(input.costInr),
      month: monthKey(now),
      stage: input.stage,
      wonAt: input.stage === "won" ? now.toISOString() : undefined,
    };
    db.deals.push(deal);
    return deal;
  });
}

export async function addDecision(actor: PublicUser, input: { title: string; amountInr: number; rationale: string }) {
  if (!input.title.trim() || !input.rationale.trim()) throw new OpsError("A decision needs a title and a reason.");
  return updateDb((db) => {
    const decision = {
      id: newId("dec"),
      tenantId: actor.tenantId,
      at: tenantNow(db, actor.tenantId).toISOString(),
      title: input.title.trim().slice(0, 140),
      amountInr: Math.round(input.amountInr || 0),
      rationale: input.rationale.trim().slice(0, 1000),
      author: actor.name,
    };
    db.decisions.push(decision);
    return decision;
  });
}

export async function setTarget(actor: PublicUser, input: { revenueInr: number; leads: number; meetings: number }) {
  assertAdmin(actor);
  return updateDb((db) => {
    const month = monthKey(tenantNow(db, actor.tenantId));
    const existing = db.targets.find((item) => item.tenantId === actor.tenantId && item.month === month);
    const target = existing ?? { id: newId("tgt"), tenantId: actor.tenantId, month, revenueInr: 0, leads: 0, meetings: 0 };
    target.revenueInr = Math.round(input.revenueInr);
    target.leads = Math.round(input.leads);
    target.meetings = Math.round(input.meetings);
    if (!existing) db.targets.push(target);
    return target;
  });
}

export async function pricingDesk(actor: PublicUser) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  const now = tenantNow(db, actor.tenantId);
  return {
    products: config.products,
    layers: config,
    renewals: renewalViews(db.renewals.filter((item) => item.tenantId === actor.tenantId), now, config.limits.renewalAlertDays),
    rates: config.pricing,
    illustrative: true,
  };
}

export function quoteMessage(actorConfig: TenantConfig, category: WhatsAppCategory, includeLlm: boolean, volume: number) {
  const unit = messageMargin(actorConfig, category, includeLlm);
  const count = Math.max(0, Math.round(volume));
  return { ...unit, volume: count, totalCost: unit.cost * count, totalPrice: unit.price * count, totalMargin: unit.margin * count };
}

export async function renew(actor: PublicUser, id: string) {
  return updateDb((db) => {
    const item = db.renewals.find((row) => row.id === id && row.tenantId === actor.tenantId);
    if (!item) throw new OpsError("Renewal not found.", 404);
    item.renewed = true;
    return item;
  });
}

export async function estimate(actor: PublicUser, input: EstimateInput) {
  const db = await readDb();
  return estimateProject(tenant(db, actor.tenantId).config, input);
}

export async function packageFor(actor: PublicUser, productIds: string[]) {
  const db = await readDb();
  return buildPackage(tenant(db, actor.tenantId).config, productIds);
}

export async function saveQuote(actor: PublicUser, input: EstimateInput & { clientName: string; leadId?: string; notes?: string }) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  const estimateResult = estimateProject(config, input);
  const reference = newId("quo");
  const link = await createPaymentLink({
    amountInr: estimateResult.price,
    description: `${config.brandName} quote for ${input.clientName}`,
    customer: { name: input.clientName },
    reference,
  });
  return updateDb((draft) => {
    const count = draft.quotes.filter((item) => item.tenantId === actor.tenantId).length + 1042;
    const quote: Quote = {
      id: reference,
      tenantId: actor.tenantId,
      number: `AP-${count}`,
      leadId: input.leadId,
      clientName: input.clientName.trim() || "Untitled client",
      items: estimateResult.lines.map((line) => ({ productId: line.productId, name: line.name, amountInr: line.amountInr, billing: line.billing })),
      hours: input.hours,
      labourInr: estimateResult.labour,
      infraInr: estimateResult.infra,
      apiInr: estimateResult.api,
      costInr: estimateResult.cost,
      priceInr: estimateResult.price,
      margin: estimateResult.margin,
      timelineWeeks: estimateResult.timelineWeeks,
      monthlyInr: estimateResult.monthly,
      notes: (input.notes ?? estimateResult.notes.join(" ")).slice(0, 2000),
      status: "unpaid",
      paymentMode: link.mode,
      paymentUrl: link.url || `/quotes/${reference}`,
      paymentId: link.id,
      createdAt: tenantNow(draft, actor.tenantId).toISOString(),
    };
    draft.quotes.push(quote);
    return { quote, estimate: estimateResult };
  });
}

export async function listQuotes(actor: PublicUser) {
  const db = await readDb();
  return db.quotes.filter((item) => item.tenantId === actor.tenantId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getQuote(actor: PublicUser | null, id: string) {
  const db = await readDb();
  const quote = db.quotes.find((item) => item.id === id && (!actor || item.tenantId === actor.tenantId));
  if (!quote) throw new OpsError("Quote not found.", 404);
  const config = tenant(db, quote.tenantId).config;
  return { quote, brandName: config.brandName, city: config.city };
}

export async function markQuotePaid(id: string, actor?: PublicUser) {
  return updateDb((db) => {
    const quote = db.quotes.find((item) => item.id === id && (!actor || item.tenantId === actor.tenantId));
    if (!quote) throw new OpsError("Quote not found.", 404);
    if (quote.paymentMode === "live") throw new OpsError("Live Razorpay links are confirmed by Razorpay, not by this button.");
    quote.status = "paid";
    if (quote.leadId) {
      for (const enrollment of db.enrollments) {
        if (enrollment.leadId !== quote.leadId || enrollment.sequenceId !== "seq_quote") continue;
        if (enrollment.status.startsWith("stopped") || enrollment.status === "completed") continue;
        enrollment.status = "completed";
        enrollment.lastError = "Quote marked paid in sandbox.";
        enrollment.nextDueAt = null;
      }
    }
    return quote;
  });
}

export async function queueQuoteFollowup(actor: PublicUser, id: string) {
  return updateDb((db) => {
    const quote = db.quotes.find((item) => item.id === id && item.tenantId === actor.tenantId);
    if (!quote) throw new OpsError("Quote not found.", 404);
    if (!quote.leadId) throw new OpsError("Attach the quote to a lead before following up.");
    if (quote.status === "paid") throw new OpsError("This quote is already paid.");
    const lead = db.leads.find((item) => item.id === quote.leadId);
    if (!lead) throw new OpsError("Lead not found.", 404);
    if (leadOptedOut(lead, "email")) throw new OpsError("The lead is opted out of email. No follow-up was queued.");
    const sequence = db.sequences.find((item) => item.id === "seq_quote" && item.tenantId === actor.tenantId);
    if (!sequence) throw new OpsError("The collection sequence is missing.");
    const existing = db.enrollments.find((item) => item.leadId === lead.id && item.sequenceId === sequence.id && item.status === "active");
    if (existing) return existing;
    const now = tenantNow(db, actor.tenantId).toISOString();
    const enrollment = {
      id: newId("enr"),
      tenantId: actor.tenantId,
      sequenceId: sequence.id,
      leadId: lead.id,
      status: "active" as const,
      stepIndex: 0,
      startedAt: now,
      nextDueAt: new Date(new Date(now).getTime() + sequence.steps[0].delayDays * 86400000).toISOString(),
      approvedStepIds: [],
    };
    db.enrollments.push(enrollment);
    quote.status = "sent";
    return enrollment;
  });
}

export async function campaigns(actor: PublicUser) {
  const db = await readDb();
  const dormant = leadsOf(db, actor.tenantId).filter((lead) => lead.stage === "won" && (lead.tags.includes("dormant") || (lead.lastContactedAt && Date.now() - new Date(lead.lastContactedAt).getTime() > 45 * 86400000)));
  return {
    campaigns: db.campaigns.filter((item) => item.tenantId === actor.tenantId),
    candidates: dormant.map((lead) => ({ id: lead.id, company: lead.company, name: lead.name })),
    products: tenant(db, actor.tenantId).config.products.filter((product) => product.layer === 3 || product.id === "wa-broadcast"),
  };
}

export async function launchCampaign(actor: PublicUser, input: { name: string; productId: string; kind: "winback" | "upsell" }) {
  return updateDb((db) => {
    const config = tenant(db, actor.tenantId).config;
    if (!productById(config, input.productId)) throw new OpsError("Unknown product.");
    const sequence = db.sequences.find((item) => item.id === "seq_winback" && item.tenantId === actor.tenantId);
    if (!sequence) throw new OpsError("Win-back sequence is missing.");
    const now = tenantNow(db, actor.tenantId).toISOString();
    let enrolled = 0;
    for (const lead of leadsOf(db, actor.tenantId)) {
      const stale = lead.lastContactedAt && Date.now() - new Date(lead.lastContactedAt).getTime() > 45 * 86400000;
      if (lead.stage !== "won" || (!lead.tags.includes("dormant") && !stale)) continue;
      if (lead.optedOut || leadOptedOut(lead, "whatsapp")) continue;
      const already = db.enrollments.some((item) => item.leadId === lead.id && item.sequenceId === sequence.id && (item.status === "active" || item.status === "paused_approval"));
      if (already) continue;
      lead.suggestedProductId = input.productId;
      db.enrollments.push({
        id: newId("enr"),
        tenantId: actor.tenantId,
        sequenceId: sequence.id,
        leadId: lead.id,
        status: "active",
        stepIndex: 0,
        startedAt: now,
        nextDueAt: now,
        approvedStepIds: [],
      });
      enrolled += 1;
    }
    const campaign = {
      id: newId("cmp"),
      tenantId: actor.tenantId,
      name: input.name.trim() || "Win-back",
      kind: input.kind,
      productId: input.productId,
      sequenceId: sequence.id,
      createdAt: now,
      enrolled,
      status: "running" as const,
    };
    db.campaigns.push(campaign);
    return campaign;
  });
}

export async function reports(actor: PublicUser) {
  const db = await readDb();
  const now = tenantNow(db, actor.tenantId);
  return {
    saved: db.reports.filter((item) => item.tenantId === actor.tenantId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    preview: weekStats(db, actor.tenantId, now),
    ai: aiConnected(),
  };
}

export async function saveReport(actor: PublicUser, narrative: string | undefined, source: "rules" | "agent") {
  return updateDb((db) => {
    const now = tenantNow(db, actor.tenantId);
    const stats = weekStats(db, actor.tenantId, now);
    const text = (narrative && narrative.trim()) || `Reached ${stats.reached} leads, ${stats.replies} replies, ${stats.meetings} meetings. Revenue this month is ₹${stats.revenueInr.toLocaleString("en-IN")} against a target of ₹${stats.targetInr.toLocaleString("en-IN")}.`;
    const report = {
      id: newId("rep"),
      tenantId: actor.tenantId,
      ...stats,
      narrative: text.slice(0, 1500),
      source,
      createdAt: now.toISOString(),
    };
    db.reports.push(report);
    return report;
  });
}

export async function mirrorSheets(actor: PublicUser, target: "leads" | "tracker") {
  const db = await readDb();
  const leads = leadsOf(db, actor.tenantId);
  const rows =
    target === "leads"
      ? [
          ["Company", "Contact", "Phone", "Email", "Stage", "Score", "Source", "City"],
          ...leads.map((lead) => [lead.company, lead.name, lead.phone, lead.email, lead.stage, lead.score, lead.source, lead.city]),
        ]
      : [
          ["Deal", "Revenue", "Cost", "Stage", "Month"],
          ...db.deals.filter((deal) => deal.tenantId === actor.tenantId).map((deal) => [deal.name, deal.revenueInr, deal.costInr, deal.stage, deal.month]),
        ];
  let token = "";
  if (sheetsEnvReady()) {
    try {
      token = (await currentGoogleToken(actor.id)) ?? "";
    } catch {
      token = "";
    }
  }
  const result = await appendSheet({ accessToken: token, title: target === "leads" ? "Leads" : "Tracker", rows });
  await updateDb((draft) => {
    draft.sheets.unshift({
      id: newId("sheet"),
      tenantId: actor.tenantId,
      at: new Date().toISOString(),
      target,
      rows: rows.length - 1,
      mode: result.mode,
      detail: result.detail,
    });
  });
  return result;
}

export async function sheetsLog(actor: PublicUser) {
  const db = await readDb();
  return db.sheets.filter((item) => item.tenantId === actor.tenantId).slice(0, 20);
}

export async function ingestLead(source: IngestEvent["source"], payload: unknown, verified: boolean, tenantId = "actionpackd") {
  const normalized: NormalizedLead = normalizeIngest(source, payload);
  return updateDb((db) => {
    const found = db.tenants.find((item) => item.id === tenantId) ?? db.tenants[0];
    if (!found) throw new OpsError("No business is configured.", 500);
    const now = tenantNow(db, found.id);
    const owner = db.users.find((user) => user.tenantId === found.id && user.role === "admin") ?? db.users[0];
    const match = duplicateOf(leadsOf(db, found.id), normalized);
    let leadId = match?.id;
    if (!match && (normalized.phone || normalized.email) && normalized.name) {
      const lead: Lead = {
        id: newId("lead"),
        tenantId: found.id,
        name: normalized.name,
        company: normalized.company || normalized.name,
        email: normalizeEmail(normalized.email),
        phone: normalized.phone,
        city: normalized.city,
        industry: normalized.industry.toLowerCase(),
        source: normalized.source,
        stage: "new",
        tags: ["ingested"],
        notes: normalized.notes ? [{ id: newId("note"), at: now.toISOString(), author: "Ingest", body: normalized.notes }] : [],
        score: 0,
        scoreReasons: [],
        suggestedProductId: "wa-qualifier",
        optedOut: false,
        optOutChannels: [],
        repliedAt: null,
        ownerId: owner?.id ?? "usr_admin",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        lastContactedAt: null,
      };
      applyScore(lead, found.config, now);
      db.leads.push(lead);
      leadId = lead.id;
    }
    const event: IngestEvent = {
      id: newId("ing"),
      tenantId: found.id,
      source,
      receivedAt: now.toISOString(),
      verified,
      leadId,
      summary: `${normalized.company || normalized.name} — ${normalized.source}`,
      duplicate: Boolean(match),
    };
    db.ingest.unshift(event);
    db.ingest = db.ingest.slice(0, 100);
    return { event, created: !match };
  });
}

export async function ingestLog(actor: PublicUser) {
  const db = await readDb();
  return db.ingest.filter((item) => item.tenantId === actor.tenantId).slice(0, 40);
}

export async function settings(actor: PublicUser) {
  const db = await readDb();
  const found = tenant(db, actor.tenantId);
  return {
    config: found.config,
    hasLogo: Boolean(found.logoDataUrl),
    role: actor.role,
  };
}

export async function updateSettings(actor: PublicUser, patch: {
  brandName?: string;
  tagline?: string;
  city?: string;
  domain?: string;
  supportEmail?: string;
  colors?: { accent?: string; ink?: string; cream?: string };
  logoDataUrl?: string;
  limits?: Partial<Tenant["config"]["limits"]>;
  prices?: { id: string; priceInr: number | null }[];
}) {
  assertAdmin(actor);
  return updateDb((db) => {
    const found = tenant(db, actor.tenantId);
    const config = found.config;
    if (patch.brandName) config.brandName = patch.brandName.trim().slice(0, 80);
    if (patch.tagline !== undefined) config.tagline = patch.tagline.trim().slice(0, 160);
    if (patch.city) config.city = patch.city.trim().slice(0, 80);
    if (patch.domain) config.domain = patch.domain.trim().slice(0, 120);
    if (patch.supportEmail) config.supportEmail = patch.supportEmail.trim().slice(0, 120);
    if (patch.colors?.accent && /^#[0-9a-fA-F]{6}$/.test(patch.colors.accent)) config.colors.accent = patch.colors.accent;
    if (patch.colors?.ink && /^#[0-9a-fA-F]{6}$/.test(patch.colors.ink)) config.colors.ink = patch.colors.ink;
    if (patch.colors?.cream && /^#[0-9a-fA-F]{6}$/.test(patch.colors.cream)) config.colors.cream = patch.colors.cream;
    if (patch.logoDataUrl !== undefined) {
      if (patch.logoDataUrl === "") found.logoDataUrl = "";
      else if (!patch.logoDataUrl.startsWith("data:image/") || patch.logoDataUrl.length > 500_000) {
        throw new OpsError("Logo must be an image under 400KB.");
      } else found.logoDataUrl = patch.logoDataUrl;
    }
    if (patch.limits) {
      for (const key of ["whatsappPerHour", "emailPerHour", "dailyApproach", "renewalAlertDays"] as const) {
        const value = patch.limits[key];
        if (typeof value === "number" && value >= 0 && value < 100000) config.limits[key] = Math.round(value);
      }
    }
    if (patch.prices) {
      for (const price of patch.prices) {
        const product = config.products.find((item) => item.id === price.id);
        if (!product || product.billing === "usage" || product.billing === "custom") continue;
        product.priceInr = price.priceInr === null ? null : Math.max(0, Math.round(price.priceInr));
      }
    }
    return config;
  });
}

export async function restoreDefaults(actor: PublicUser) {
  assertAdmin(actor);
  await resetDb();
}

function slotsFor(events: { start: string; end: string }[], from: Date) {
  const slots: { start: string; end: string }[] = [];
  const cursor = new Date(from);
  cursor.setMinutes(0, 0, 0);
  for (let day = 0; day < 14 && slots.length < 8; day += 1) {
    const date = new Date(cursor);
    date.setDate(cursor.getDate() + day);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    for (const hour of [11, 16]) {
      const start = new Date(date);
      start.setHours(hour, 0, 0, 0);
      if (start.getTime() < from.getTime() + 60 * 60 * 1000) continue;
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      const clash = events.some((event) => new Date(event.start) < end && new Date(event.end) > start);
      if (!clash) slots.push({ start: start.toISOString(), end: end.toISOString() });
    }
  }
  return slots;
}

export async function bookingInfo(slug: string) {
  const db = await readDb();
  const found = db.tenants.find((item) => item.config.bookingSlug === slug);
  if (!found) throw new OpsError("This booking link is not active.", 404);
  const now = tenantNow(db, found.id);
  return {
    brandName: found.config.brandName,
    city: found.config.city,
    tagline: found.config.tagline,
    slots: slotsFor(db.events.filter((event) => event.tenantId === found.id), now),
  };
}

export async function book(slug: string, input: { name: string; company: string; email: string; phone: string; start: string }) {
  if (!input.name.trim() || !input.start) throw new OpsError("Name and a time are required.");
  return updateDb((db) => {
    const found = db.tenants.find((item) => item.config.bookingSlug === slug);
    if (!found) throw new OpsError("This booking link is not active.", 404);
    const start = new Date(input.start);
    if (Number.isNaN(start.getTime())) throw new OpsError("Pick a listed time.");
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const now = tenantNow(db, found.id);
    let lead = duplicateOf(leadsOf(db, found.id), input);
    if (!lead) {
      lead = {
        id: newId("lead"),
        tenantId: found.id,
        name: input.name.trim(),
        company: input.company.trim() || input.name.trim(),
        email: normalizeEmail(input.email),
        phone: input.phone.trim(),
        city: found.config.city,
        industry: "",
        source: "website",
        stage: "meeting",
        tags: ["booked"],
        notes: [],
        score: 0,
        scoreReasons: [],
        suggestedProductId: "wa-qualifier",
        optedOut: false,
        optOutChannels: [],
        repliedAt: null,
        ownerId: db.users.find((user) => user.tenantId === found.id)?.id ?? "usr_admin",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        lastContactedAt: null,
      };
      applyScore(lead, found.config, now);
      db.leads.push(lead);
    } else if (lead.stage === "new" || lead.stage === "contacted" || lead.stage === "replied") {
      lead.stage = "meeting";
    }
    const event = {
      id: newId("evt"),
      tenantId: found.id,
      title: `${lead.company} — intro`,
      start: start.toISOString(),
      end: end.toISOString(),
      leadId: lead.id,
      source: "sandbox" as const,
      reminderMinutes: 60,
      notes: "Booked from the public link.",
    };
    db.events.push(event);
    lead.notes.push({ id: newId("note"), at: now.toISOString(), author: "Booking link", body: `Booked ${start.toISOString()}` });
    return { event, brandName: found.config.brandName };
  });
}

export async function catalogue(actor: PublicUser) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  return config.products.map((product) => ({
    id: product.id,
    layer: product.layer,
    name: product.name,
    summary: product.summary,
    pitch: product.pitch,
    billing: product.billing,
    priceInr: product.priceInr,
    recurringInr: product.recurringInr ?? 0,
    status: product.status,
  }));
}

export async function renewalsForAgent(actor: PublicUser) {
  const db = await readDb();
  const config = tenant(db, actor.tenantId).config;
  return renewalViews(db.renewals.filter((item) => item.tenantId === actor.tenantId), tenantNow(db, actor.tenantId), config.limits.renewalAlertDays);
}

export async function searchLeads(actor: PublicUser, query: string) {
  const q = query.trim().toLowerCase();
  const { leads } = await listLeads(actor);
  const filtered = q
    ? leads.filter((lead) => `${lead.company} ${lead.name} ${lead.industry} ${lead.city} ${lead.tags.join(" ")}`.toLowerCase().includes(q))
    : leads;
  return filtered.slice(0, 20).map((lead) => ({
    id: lead.id,
    company: lead.company,
    name: lead.name,
    stage: lead.stage,
    score: lead.score,
    industry: lead.industry,
    suggestedProductId: lead.suggestedProductId,
    optedOut: lead.optedOut,
    phone: lead.phone,
    email: lead.email,
    why: lead.scoreReasons.slice(0, 2),
  }));
}
