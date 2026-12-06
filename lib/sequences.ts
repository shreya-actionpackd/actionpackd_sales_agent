import { productById } from "./config";
import { newId } from "./password";
import type {
  Channel,
  DB,
  DeliveryModes,
  Enrollment,
  Lead,
  Sequence,
  SequenceStep,
  TenantConfig,
} from "./types";

export type StepDecision =
  | { type: "wait" }
  | { type: "defer"; until: string }
  | { type: "stop"; status: "stopped_reply" | "stopped_opt_out"; reason: string }
  | { type: "complete" }
  | { type: "pause"; reason: string }
  | { type: "needs_approval"; step: SequenceStep; preview: string }
  | { type: "send"; step: SequenceStep; preview: string; to: string };

const HOUR = 3600000;

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function leadOptedOut(lead: Lead, channel: Channel): boolean {
  return lead.optedOut || lead.optOutChannels.includes(channel);
}

export function repliedSinceStart(lead: Lead, startedAt: string): boolean {
  if (!lead.repliedAt) return false;
  return new Date(lead.repliedAt).getTime() >= new Date(startedAt).getTime();
}

function dueAt(startedAt: string, step: SequenceStep): string {
  return new Date(new Date(startedAt).getTime() + step.delayDays * 86400000).toISOString();
}

export function sentInLastHour(db: DB, tenantId: string, channel: Channel, now: Date): number {
  const cutoff = now.getTime() - HOUR;
  return db.messages.filter((message) => {
    if (message.tenantId !== tenantId || message.channel !== channel) return false;
    if (message.status === "failed") return false;
    return new Date(message.at).getTime() >= cutoff;
  }).length;
}

export function decideStep(args: {
  enrollment: Enrollment;
  sequence: Sequence;
  lead: Lead;
  now: Date;
  sentThisHour: number;
  limit: number;
  preview: string;
}): StepDecision {
  const { enrollment, sequence, lead, now, sentThisHour, limit, preview } = args;
  const step = sequence.steps[enrollment.stepIndex];
  if (!step) return { type: "complete" };
  if (leadOptedOut(lead, step.channel)) {
    return { type: "stop", status: "stopped_opt_out", reason: `Opted out of ${step.channel}` };
  }
  if (repliedSinceStart(lead, enrollment.startedAt)) {
    return { type: "stop", status: "stopped_reply", reason: "Lead replied. Sequence stopped." };
  }
  const when = enrollment.nextDueAt ?? dueAt(enrollment.startedAt, step);
  if (now.getTime() < new Date(when).getTime()) return { type: "wait" };
  const to = step.channel === "email" ? lead.email.trim() : lead.phone.trim();
  if (!to) return { type: "pause", reason: step.channel === "email" ? "Lead has no email." : "Lead has no phone." };
  if (sentThisHour >= limit) {
    return { type: "defer", until: new Date(now.getTime() + HOUR).toISOString() };
  }
  if (step.sensitive && !enrollment.approvedStepIds.includes(step.id)) {
    return { type: "needs_approval", step, preview };
  }
  return { type: "send", step, preview, to };
}

export type PendingSend = {
  messageId: string;
  enrollmentId: string;
  leadId: string;
  channel: Channel;
  to: string;
  body: string;
  idempotencyKey: string;
};

export type PassResult = {
  sent: number;
  stoppedReply: number;
  stoppedOptOut: number;
  deferred: number;
  awaitingApproval: number;
  completed: number;
  paused: number;
  pending: PendingSend[];
};

function previewFor(db: DB, config: TenantConfig, lead: Lead, step: SequenceStep, sender: string): string {
  const product = productById(config, lead.suggestedProductId);
  return renderTemplate(step.template, {
    name: lead.name,
    company: lead.company,
    product: product?.name ?? "the right package",
    sender,
    brand: config.brandName,
  });
}

function advance(enrollment: Enrollment, sequence: Sequence): void {
  enrollment.stepIndex += 1;
  enrollment.dispatchingMessageId = undefined;
  enrollment.lastError = undefined;
  const next = sequence.steps[enrollment.stepIndex];
  if (!next) {
    enrollment.status = "completed";
    enrollment.nextDueAt = null;
    return;
  }
  enrollment.status = "active";
  enrollment.nextDueAt = dueAt(enrollment.startedAt, next);
}

export function applyPass(db: DB, tenantId: string, now: Date, modes: DeliveryModes): PassResult {
  const tenant = db.tenants.find((item) => item.id === tenantId);
  if (!tenant) throw new Error(`Unknown tenant ${tenantId}`);
  const config = tenant.config;
  const result: PassResult = {
    sent: 0,
    stoppedReply: 0,
    stoppedOptOut: 0,
    deferred: 0,
    awaitingApproval: 0,
    completed: 0,
    paused: 0,
    pending: [],
  };
  const hourCount: Record<Channel, number> = {
    whatsapp: sentInLastHour(db, tenantId, "whatsapp", now),
    email: sentInLastHour(db, tenantId, "email", now),
  };

  const enrollments = db.enrollments.filter(
    (item) => item.tenantId === tenantId && (item.status === "active" || item.status === "dispatching"),
  );

  for (const enrollment of enrollments) {
    const sequence = db.sequences.find((item) => item.id === enrollment.sequenceId);
    const lead = db.leads.find((item) => item.id === enrollment.leadId);
    if (!sequence || !lead) {
      enrollment.status = "paused";
      enrollment.lastError = "Missing sequence or lead.";
      result.paused += 1;
      continue;
    }
    if (enrollment.status === "dispatching") {
      const stuck = db.messages.find((item) => item.id === enrollment.dispatchingMessageId);
      const age = stuck ? now.getTime() - new Date(stuck.at).getTime() : HOUR;
      if (stuck && stuck.status === "pending_dispatch" && age < 2 * 60 * 1000) continue;
      if (stuck && stuck.status === "pending_dispatch") {
        result.pending.push({
          messageId: stuck.id,
          enrollmentId: enrollment.id,
          leadId: lead.id,
          channel: stuck.channel,
          to: stuck.to,
          body: stuck.body,
          idempotencyKey: stuck.idempotencyKey,
        });
      } else {
        enrollment.status = "active";
        enrollment.dispatchingMessageId = undefined;
      }
      continue;
    }

    const sender = db.users.find((user) => user.id === lead.ownerId)?.name ?? config.brandName;
    let guard = 0;
    while (guard < sequence.steps.length + 1) {
      guard += 1;
      const step = sequence.steps[enrollment.stepIndex];
      const preview = step ? previewFor(db, config, lead, step, sender) : "";
      const limit = step?.channel === "email" ? config.limits.emailPerHour : config.limits.whatsappPerHour;
      const decision = decideStep({
        enrollment,
        sequence,
        lead,
        now,
        sentThisHour: step ? hourCount[step.channel] : 0,
        limit,
        preview,
      });
      if (decision.type === "wait") break;
      if (decision.type === "defer") {
        enrollment.nextDueAt = decision.until;
        result.deferred += 1;
        break;
      }
      if (decision.type === "stop") {
        enrollment.status = decision.status;
        enrollment.lastError = decision.reason;
        enrollment.nextDueAt = null;
        if (decision.status === "stopped_reply") result.stoppedReply += 1;
        else result.stoppedOptOut += 1;
        break;
      }
      if (decision.type === "complete") {
        enrollment.status = "completed";
        enrollment.nextDueAt = null;
        result.completed += 1;
        break;
      }
      if (decision.type === "pause") {
        enrollment.status = "paused";
        enrollment.lastError = decision.reason;
        result.paused += 1;
        break;
      }
      if (decision.type === "needs_approval") {
        enrollment.status = "paused_approval";
        const existing = db.approvals.find(
          (item) =>
            item.enrollmentId === enrollment.id &&
            item.stepId === decision.step.id &&
            item.status === "pending",
        );
        if (!existing) {
          db.approvals.push({
            id: newId("apr"),
            tenantId,
            enrollmentId: enrollment.id,
            leadId: lead.id,
            stepId: decision.step.id,
            channel: decision.step.channel,
            preview: decision.preview,
            createdAt: now.toISOString(),
            status: "pending",
          });
        }
        result.awaitingApproval += 1;
        break;
      }

      const mode = modes[decision.step.channel];
      const messageId = newId("msg");
      const idempotencyKey = messageId;
      if (mode === "test") {
        db.messages.push({
          id: messageId,
          tenantId,
          leadId: lead.id,
          enrollmentId: enrollment.id,
          channel: decision.step.channel,
          to: decision.to,
          body: decision.preview,
          mode: "test",
          status: "test_sent",
          at: now.toISOString(),
          idempotencyKey,
          providerId: `test_${messageId}`,
        });
        if (lead.stage === "new") lead.stage = "contacted";
        lead.lastContactedAt = now.toISOString();
        lead.updatedAt = now.toISOString();
        hourCount[decision.step.channel] += 1;
        result.sent += 1;
        advance(enrollment, sequence);
        if (enrollment.status !== "active") break;
        continue;
      }

      db.messages.push({
        id: messageId,
        tenantId,
        leadId: lead.id,
        enrollmentId: enrollment.id,
        channel: decision.step.channel,
        to: decision.to,
        body: decision.preview,
        mode: "live",
        status: "pending_dispatch",
        at: now.toISOString(),
        idempotencyKey,
      });
      enrollment.status = "dispatching";
      enrollment.dispatchingMessageId = messageId;
      hourCount[decision.step.channel] += 1;
      result.pending.push({
        messageId,
        enrollmentId: enrollment.id,
        leadId: lead.id,
        channel: decision.step.channel,
        to: decision.to,
        body: decision.preview,
        idempotencyKey,
      });
      break;
    }
  }
  return result;
}

export function commitSend(db: DB, messageId: string, providerId: string, now: Date): void {
  const message = db.messages.find((item) => item.id === messageId);
  if (!message) return;
  message.status = "sent";
  message.providerId = providerId;
  message.at = now.toISOString();
  const enrollment = message.enrollmentId
    ? db.enrollments.find((item) => item.id === message.enrollmentId)
    : undefined;
  const lead = db.leads.find((item) => item.id === message.leadId);
  if (lead) {
    if (lead.stage === "new") lead.stage = "contacted";
    lead.lastContactedAt = now.toISOString();
    lead.updatedAt = now.toISOString();
  }
  if (!enrollment) return;
  const sequence = db.sequences.find((item) => item.id === enrollment.sequenceId);
  if (!sequence) return;
  advance(enrollment, sequence);
}

export function failSend(db: DB, messageId: string, error: string, now: Date): void {
  const message = db.messages.find((item) => item.id === messageId);
  if (!message) return;
  message.status = "failed";
  message.error = error;
  message.at = now.toISOString();
  const enrollment = message.enrollmentId
    ? db.enrollments.find((item) => item.id === message.enrollmentId)
    : undefined;
  if (!enrollment) return;
  enrollment.status = "active";
  enrollment.dispatchingMessageId = undefined;
  enrollment.lastError = error;
  enrollment.nextDueAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
}
