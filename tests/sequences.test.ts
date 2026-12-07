import assert from "node:assert/strict";
import test from "node:test";
import { cloneConfig } from "../lib/config";
import { applyPass } from "../lib/sequences";
import type { DB, Lead, Sequence } from "../lib/types";

function emptyDb(): DB {
  return {
    schemaVersion: 1,
    tenants: [{ id: "t", demoOffsetMs: 0, logoDataUrl: "", config: cloneConfig() }],
    users: [],
    sessions: [],
    leads: [],
    sequences: [],
    enrollments: [],
    messages: [],
    approvals: [],
    plans: [],
    events: [],
    deals: [],
    expenses: [],
    targets: [],
    decisions: [],
    renewals: [],
    quotes: [],
    campaigns: [],
    reports: [],
    ingest: [],
    sheets: [],
    google: [],
    oauthStates: [],
    invites: [],
  };
}

function lead(partial: Partial<Lead> = {}): Lead {
  return {
    id: "lead_1",
    tenantId: "t",
    name: "Asha",
    company: "Asha Foods",
    email: "asha@example.com",
    phone: "9000000001",
    city: "Chennai",
    industry: "food",
    source: "website",
    stage: "new",
    tags: [],
    notes: [],
    score: 80,
    scoreReasons: [],
    suggestedProductId: "ai-shopping",
    optedOut: false,
    optOutChannels: [],
    repliedAt: null,
    ownerId: "usr",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastContactedAt: null,
    ...partial,
  };
}

const sequence: Sequence = {
  id: "seq",
  tenantId: "t",
  name: "Intro",
  purpose: "outreach",
  steps: [
    { id: "s0", channel: "whatsapp", delayDays: 0, sensitive: false, template: "Hi {{name}}" },
    { id: "s1", channel: "whatsapp", delayDays: 3, sensitive: true, template: "Again {{name}}" },
  ],
};

const modes = { whatsapp: "test" as const, email: "test" as const };
const now = new Date("2026-06-01T12:00:00.000Z");

test("a reply stops the sequence and sends nothing", () => {
  const db = emptyDb();
  db.leads.push(lead({ repliedAt: "2026-06-01T09:00:00.000Z" }));
  db.sequences.push(sequence);
  db.enrollments.push({
    id: "enr",
    tenantId: "t",
    sequenceId: "seq",
    leadId: "lead_1",
    status: "active",
    stepIndex: 0,
    startedAt: "2026-06-01T08:00:00.000Z",
    nextDueAt: "2026-06-01T08:00:00.000Z",
    approvedStepIds: [],
  });
  const result = applyPass(db, "t", now, modes);
  assert.equal(result.stoppedReply, 1);
  assert.equal(result.sent, 0);
  assert.equal(db.messages.length, 0);
  assert.equal(db.enrollments[0].status, "stopped_reply");
});

test("an opt-out stops the sequence and sends nothing", () => {
  const db = emptyDb();
  db.leads.push(lead({ optedOut: true, optOutChannels: ["whatsapp", "email"] }));
  db.sequences.push(sequence);
  db.enrollments.push({
    id: "enr",
    tenantId: "t",
    sequenceId: "seq",
    leadId: "lead_1",
    status: "active",
    stepIndex: 0,
    startedAt: "2026-06-01T08:00:00.000Z",
    nextDueAt: "2026-06-01T08:00:00.000Z",
    approvedStepIds: [],
  });
  const result = applyPass(db, "t", now, modes);
  assert.equal(result.stoppedOptOut, 1);
  assert.equal(result.sent, 0);
  assert.equal(db.messages.length, 0);
  assert.equal(db.enrollments[0].status, "stopped_opt_out");
});

test("a channel opt-out does not block the other channel", () => {
  const db = emptyDb();
  db.leads.push(lead({ optOutChannels: ["email"] }));
  db.sequences.push(sequence);
  db.enrollments.push({
    id: "enr",
    tenantId: "t",
    sequenceId: "seq",
    leadId: "lead_1",
    status: "active",
    stepIndex: 0,
    startedAt: "2026-06-01T08:00:00.000Z",
    nextDueAt: "2026-06-01T08:00:00.000Z",
    approvedStepIds: [],
  });
  const result = applyPass(db, "t", now, modes);
  assert.equal(result.sent, 1);
  assert.equal(db.messages[0]?.status, "test_sent");
  assert.equal(db.messages[0]?.mode, "test");
});

test("a sensitive step waits for approval and does not send", () => {
  const db = emptyDb();
  db.leads.push(lead());
  db.sequences.push({
    ...sequence,
    steps: [{ id: "s0", channel: "whatsapp", delayDays: 0, sensitive: true, template: "Hi {{name}}" }],
  });
  db.enrollments.push({
    id: "enr",
    tenantId: "t",
    sequenceId: "seq",
    leadId: "lead_1",
    status: "active",
    stepIndex: 0,
    startedAt: "2026-06-01T08:00:00.000Z",
    nextDueAt: "2026-06-01T08:00:00.000Z",
    approvedStepIds: [],
  });
  const result = applyPass(db, "t", now, modes);
  assert.equal(result.awaitingApproval, 1);
  assert.equal(result.sent, 0);
  assert.equal(db.messages.length, 0);
  assert.equal(db.approvals.length, 1);
  assert.equal(db.enrollments[0].status, "paused_approval");
});

test("the hourly rate limit defers a due step", () => {
  const db = emptyDb();
  const config = db.tenants[0].config;
  config.limits.whatsappPerHour = 1;
  db.leads.push(lead());
  db.sequences.push(sequence);
  db.messages.push({
    id: "older",
    tenantId: "t",
    leadId: "someone",
    channel: "whatsapp",
    to: "9000000099",
    body: "earlier",
    mode: "test",
    status: "test_sent",
    at: "2026-06-01T11:30:00.000Z",
    idempotencyKey: "older",
  });
  db.enrollments.push({
    id: "enr",
    tenantId: "t",
    sequenceId: "seq",
    leadId: "lead_1",
    status: "active",
    stepIndex: 0,
    startedAt: "2026-06-01T08:00:00.000Z",
    nextDueAt: "2026-06-01T08:00:00.000Z",
    approvedStepIds: [],
  });
  const result = applyPass(db, "t", now, modes);
  assert.equal(result.deferred, 1);
  assert.equal(result.sent, 0);
  assert.equal(db.messages.length, 1);
});
