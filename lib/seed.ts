import { cloneConfig } from "./config";
import { applyScore } from "./scoring";
import type { DB, Lead, OutboundMessage } from "./types";

export function createEmpty(): DB {
  return {
    schemaVersion: 1,
    tenants: [{ id: "actionpackd", demoOffsetMs: 0, logoDataUrl: "", config: cloneConfig() }],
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

function isoDays(days: number, hour = 11): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function dateOnly(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthOf(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function createSeed(): DB {
  const now = new Date();
  const config = cloneConfig();
  const adminId = "usr_admin";
  const salesId = "usr_sales";

  const leads: Lead[] = (
    [
      ["lead_marina", "Divya Menon", "Marina Spice Traders", "divya.menon@example.com", "9000001001", "Royapuram", "retail", "Meta Ads", "replied", ["hot", "chennai"], adminId, 6, 1],
      ["lead_kaveri", "Senthil Kumar", "Kaveri Knitworks", "senthil.kumar@example.com", "9000001002", "Tiruppur", "manufacturing", "IndiaMART", "new", ["chennai"], salesId, 2],
      ["lead_auto", "Farhan Ali", "Pallavaram Auto Parts", "farhan.ali@example.com", "9000001003", "Pallavaram", "automotive", "Justdial", "contacted", ["follow-up"], salesId, 9],
      ["lead_dental", "Lakshmi Narayan", "Adyar Dental Studio", "lakshmi.narayan@example.com", "9000001004", "Adyar", "healthcare", "website", "meeting", ["appointment"], adminId, 12],
      ["lead_gold", "Hema Shah", "T Nagar Gold House", "hema.shah@example.com", "9000001005", "T Nagar", "jewellery", "referral", "proposal", ["vip"], adminId, 18],
      ["lead_cloud", "Nikhil Rao", "Velachery Cloud Kitchen", "nikhil.rao@example.com", "9000001006", "Velachery", "food", "Meta Ads", "new", ["hot"], salesId, 1],
      ["lead_freight", "Joseph D'Souza", "Guindy Freight Co", "joseph.dsouza@example.com", "9000001007", "Guindy", "logistics", "referral", "won", ["customer"], adminId, 40],
      ["lead_tuition", "Anitha Rao", "Mylapore Tuition Lab", "anitha.rao@example.com", "9000001008", "Mylapore", "education", "website", "contacted", [], salesId, 8],
      ["lead_steel", "Prakash Jain", "Ambattur Steel Mart", "prakash.jain@example.com", "9000001009", "Ambattur", "manufacturing", "IndiaMART", "lost", ["price"], salesId, 30],
      ["lead_yoga", "Sara Qureshi", "Besant Nagar Yoga House", "sara.qureshi@example.com", "9000001010", "Besant Nagar", "hospitality", "Sheets", "new", [], salesId, 4],
      ["lead_legal", "Arvind Iyer", "Nungambakkam Legal Desk", "arvind.iyer@example.com", "9000001011", "Nungambakkam", "professional services", "referral", "meeting", [], adminId, 11],
      ["lead_packers", "Bala Murugan", "Porur Packers", "bala.murugan@example.com", "9000001012", "Porur", "logistics", "csv", "won", ["dormant", "customer"], salesId, 80],
      ["lead_mobiles", "Imran Khan", "Chromepet Mobiles", "imran.khan@example.com", "9000001013", "Chromepet", "retail", "Justdial", "contacted", ["opt-out"], salesId, 15],
      ["lead_realty", "Kavya Natarajan", "Sholinganallur Realty", "kavya.natarajan@example.com", "9000001014", "Sholinganallur", "real estate", "IndiaMART", "new", ["hot"], adminId, 1],
      ["lead_bakes", "Peter Thomas", "Anna Nagar Bakes", "peter.thomas@example.com", "9000001015", "Anna Nagar", "food", "website", "replied", [], salesId, 5, 2],
      ["lead_print", "Geetha Raman", "Perungudi Print Studio", "geetha.raman@example.com", "9000001016", "Perungudi", "professional services", "Meta Ads", "proposal", ["quote"], adminId, 7],
    ] as const
  ).map((row) => {
    const lead: Lead = {
      id: row[0],
      tenantId: "actionpackd",
      name: row[1],
      company: row[2],
      email: row[3],
      phone: row[4],
      city: row[5],
      industry: row[6],
      source: row[7],
      stage: row[8],
      tags: [...row[9]],
      notes: [],
      score: 0,
      scoreReasons: [],
      suggestedProductId: "wa-qualifier",
      optedOut: row[0] === "lead_mobiles",
      optOutChannels: row[0] === "lead_mobiles" ? ["whatsapp", "email"] : [],
      repliedAt: row[8] === "replied" ? isoDays(-1, 16) : null,
      ownerId: row[10],
      createdAt: isoDays(-row[11], 9),
      updatedAt: isoDays(-1, 9),
      lastContactedAt: row[8] === "new" ? null : isoDays(-Math.min(3, row[11]), 15),
    };
    if (row[0] === "lead_marina") {
      lead.notes.push({
        id: "note_marina",
        at: isoDays(-1, 16),
        author: "Priya Raman",
        body: "Divya asked for a catalogue that her counter staff can edit. She is comparing us with a freelancer.",
      });
    }
    if (row[0] === "lead_gold") {
      lead.notes.push({
        id: "note_gold",
        at: isoDays(-2, 12),
        author: "Priya Raman",
        body: "Proposal sent for the CMS. She wants annual prepay if we hold the price.",
      });
    }
    applyScore(lead, config, now);
    return lead;
  });

  const messages: OutboundMessage[] = [
    ["msg_seed_1", "lead_marina", "whatsapp", "9000001001", isoDays(-5, 10)],
    ["msg_seed_2", "lead_auto", "whatsapp", "9000001003", isoDays(-4, 11)],
    ["msg_seed_3", "lead_dental", "email", "lakshmi.narayan@example.com", isoDays(-8, 9)],
    ["msg_seed_4", "lead_tuition", "email", "anitha.rao@example.com", isoDays(-3, 14)],
    ["msg_seed_5", "lead_bakes", "whatsapp", "9000001015", isoDays(-4, 18)],
    ["msg_seed_6", "lead_legal", "email", "arvind.iyer@example.com", isoDays(-6, 11)],
    ["msg_seed_7", "lead_gold", "email", "hema.shah@example.com", isoDays(-2, 17)],
    ["msg_seed_8", "lead_print", "email", "geetha.raman@example.com", isoDays(-1, 10)],
    ["msg_seed_9", "lead_freight", "whatsapp", "9000001007", isoDays(-20, 11)],
    ["msg_seed_10", "lead_packers", "whatsapp", "9000001012", isoDays(-50, 11)],
  ].map(([id, leadId, channel, to, at]) => ({
    id,
    tenantId: "actionpackd",
    leadId,
    channel: channel as OutboundMessage["channel"],
    to,
    body: channel === "whatsapp"
      ? "Hi — this is a demo message from the Actionpackd sales desk. Reply STOP to opt out. Nothing here was delivered."
      : "Hello — a demo email from the sales desk. This mailbox is in test mode, so it was only logged.",
    mode: "test" as const,
    status: "test_sent" as const,
    at,
    idempotencyKey: id,
    providerId: `test_${id}`,
  }));

  const db: DB = {
    schemaVersion: 1,
    tenants: [{ id: "actionpackd", demoOffsetMs: 0, logoDataUrl: "", config }],
    users: [
      {
        id: adminId,
        tenantId: "actionpackd",
        name: "Priya Raman",
        email: "admin@example.com",
        role: "admin",
        passwordHash: "not-a-login",
      },
      {
        id: salesId,
        tenantId: "actionpackd",
        name: "Arjun Menon",
        email: "sales@example.com",
        role: "sales",
        passwordHash: "not-a-login",
      },
    ],
    sessions: [],
    leads,
    sequences: [
      {
        id: "seq_whatsapp",
        tenantId: "actionpackd",
        name: "WhatsApp first conversation",
        purpose: "outreach",
        steps: [
          {
            id: "wa_d0",
            channel: "whatsapp",
            delayDays: 0,
            sensitive: true,
            template:
              "Hi {{name}}, this is {{sender}} from {{brand}} in Chennai. We help {{company}} with {{product}}. Open to a 15-minute look this week? Reply STOP to opt out.",
          },
          {
            id: "wa_d1",
            channel: "whatsapp",
            delayDays: 1,
            sensitive: false,
            template:
              "Hi {{name}} — a short follow-up. {{product}} is the piece we would start with for {{company}}. Happy to send a one-page outline. Reply STOP to opt out.",
          },
          {
            id: "wa_d3",
            channel: "whatsapp",
            delayDays: 3,
            sensitive: false,
            template:
              "{{name}}, one example: a Chennai retailer moved catalogue questions onto WhatsApp and the counter team stopped retyping the same answers. Worth 15 minutes? Reply STOP to opt out.",
          },
          {
            id: "wa_d7",
            channel: "whatsapp",
            delayDays: 7,
            sensitive: false,
            template:
              "Last note from {{brand}}, {{name}}. I will close the loop on {{company}} unless you want the outline. Reply STOP to opt out.",
          },
        ],
      },
      {
        id: "seq_email",
        tenantId: "actionpackd",
        name: "Email founder note",
        purpose: "followup",
        steps: [
          {
            id: "em_d0",
            channel: "email",
            delayDays: 0,
            sensitive: false,
            template:
              "Hello {{name}},\n\nI am {{sender}} at {{brand}}. {{company}} looks like a fit for {{product}}.\n\nIf useful, I can send a one-page scope and a price range. Reply stop and I will not write again.\n\n{{sender}}\n{{brand}}, {{company}}",
          },
          {
            id: "em_d3",
            channel: "email",
            delayDays: 3,
            sensitive: false,
            template:
              "Hello {{name}},\n\nChecking whether the note about {{product}} landed. I can hold a short slot this week.\n\nReply stop to opt out.\n\n{{sender}}",
          },
          {
            id: "em_d7",
            channel: "email",
            delayDays: 7,
            sensitive: false,
            template:
              "Hello {{name}},\n\nI will pause outreach to {{company}}. The outline stays available if the timing changes.\n\nReply stop to opt out.\n\n{{sender}}",
          },
        ],
      },
      {
        id: "seq_quote",
        tenantId: "actionpackd",
        name: "Unpaid quote follow-up",
        purpose: "collection",
        steps: [
          {
            id: "qt_d1",
            channel: "email",
            delayDays: 1,
            sensitive: true,
            template:
              "Hello {{name}},\n\nThe quote for {{company}} is ready, with a payment link when you want to proceed. I have not marked it paid.\n\nReply stop to opt out.\n\n{{sender}}",
          },
          {
            id: "qt_d3",
            channel: "email",
            delayDays: 3,
            sensitive: true,
            template:
              "Hello {{name}},\n\nA reminder that the {{brand}} quote for {{company}} is still open. Tell me if the scope should change.\n\nReply stop to opt out.",
          },
          {
            id: "qt_d7",
            channel: "email",
            delayDays: 7,
            sensitive: true,
            template:
              "Hello {{name}},\n\nI will close the unpaid quote for {{company}} at the end of the week unless you want it held.\n\nReply stop to opt out.",
          },
        ],
      },
      {
        id: "seq_winback",
        tenantId: "actionpackd",
        name: "Win-back and upsell",
        purpose: "winback",
        steps: [
          {
            id: "wb_d0",
            channel: "whatsapp",
            delayDays: 0,
            sensitive: true,
            template:
              "Hi {{name}}, {{sender}} at {{brand}}. It has been a while since we set {{company}} up. A few customers in your line are adding {{product}}. Worth a look? Reply STOP to opt out.",
          },
          {
            id: "wb_d3",
            channel: "whatsapp",
            delayDays: 3,
            sensitive: false,
            template: "{{name}}, happy to send a two-line comparison of what {{product}} would add for {{company}}. Reply STOP to opt out.",
          },
          {
            id: "wb_d7",
            channel: "whatsapp",
            delayDays: 7,
            sensitive: false,
            template: "Closing the loop, {{name}}. We will stay quiet unless you want the note on {{product}}. Reply STOP to opt out.",
          },
        ],
      },
    ],
    enrollments: [
      {
        id: "enr_cloud",
        tenantId: "actionpackd",
        sequenceId: "seq_whatsapp",
        leadId: "lead_cloud",
        status: "paused_approval",
        stepIndex: 0,
        startedAt: new Date(Date.now() - 60_000).toISOString(),
        nextDueAt: new Date(Date.now() - 60_000).toISOString(),
        approvedStepIds: [],
      },
      {
        id: "enr_kaveri",
        tenantId: "actionpackd",
        sequenceId: "seq_email",
        leadId: "lead_kaveri",
        status: "active",
        stepIndex: 0,
        startedAt: new Date(Date.now() - 60_000).toISOString(),
        nextDueAt: new Date(Date.now() - 60_000).toISOString(),
        approvedStepIds: [],
      },
      {
        id: "enr_marina",
        tenantId: "actionpackd",
        sequenceId: "seq_whatsapp",
        leadId: "lead_marina",
        status: "stopped_reply",
        stepIndex: 1,
        startedAt: isoDays(-5, 10),
        nextDueAt: null,
        approvedStepIds: ["wa_d0"],
        lastError: "Lead replied. Sequence stopped.",
      },
      {
        id: "enr_mobiles",
        tenantId: "actionpackd",
        sequenceId: "seq_whatsapp",
        leadId: "lead_mobiles",
        status: "stopped_opt_out",
        stepIndex: 0,
        startedAt: isoDays(-4, 10),
        nextDueAt: null,
        approvedStepIds: [],
        lastError: "Opted out of whatsapp",
      },
      {
        id: "enr_packers",
        tenantId: "actionpackd",
        sequenceId: "seq_winback",
        leadId: "lead_packers",
        status: "active",
        stepIndex: 1,
        startedAt: isoDays(-1, 9),
        nextDueAt: isoDays(2, 9),
        approvedStepIds: ["wb_d0"],
      },
    ],
    messages,
    approvals: [
      {
        id: "apr_cloud",
        tenantId: "actionpackd",
        enrollmentId: "enr_cloud",
        leadId: "lead_cloud",
        stepId: "wa_d0",
        channel: "whatsapp",
        preview:
          "Hi Nikhil Rao, this is Arjun Menon from Actionpackd in Chennai. We help Velachery Cloud Kitchen with WhatsApp Shopping & Appointment Agent. Open to a 15-minute look this week? Reply STOP to opt out.",
        createdAt: isoDays(0, 8),
        status: "pending",
      },
    ],
    plans: [
      {
        id: "plan_today",
        tenantId: "actionpackd",
        date: now.toISOString().slice(0, 10),
        source: "rules",
        createdAt: now.toISOString(),
        items: [],
      },
    ],
    events: [
      {
        id: "evt_dental",
        tenantId: "actionpackd",
        title: "Adyar Dental Studio — appointment agent",
        start: new Date(Date.now() + 90 * 60000).toISOString(),
        end: new Date(Date.now() + 120 * 60000).toISOString(),
        leadId: "lead_dental",
        source: "sandbox",
        reminderMinutes: 180,
        notes: "Demo meeting. Confirm they want booking inside WhatsApp, not a new website.",
      },
      {
        id: "evt_legal",
        tenantId: "actionpackd",
        title: "Nungambakkam Legal Desk — site and intake",
        start: isoDays(1, 11),
        end: new Date(new Date(isoDays(1, 11)).getTime() + 45 * 60000).toISOString(),
        leadId: "lead_legal",
        source: "sandbox",
        reminderMinutes: 1440,
        notes: "Bring a one-page website scope. They asked about a booking link.",
      },
      {
        id: "evt_pipeline",
        tenantId: "actionpackd",
        title: "Pipeline review",
        start: isoDays(2, 17),
        end: new Date(new Date(isoDays(2, 17)).getTime() + 30 * 60000).toISOString(),
        source: "sandbox",
        reminderMinutes: 60,
        notes: "Internal. Walk the hot list and the unpaid print quote.",
      },
    ],
    deals: [
      {
        id: "deal_freight",
        tenantId: "actionpackd",
        leadId: "lead_freight",
        name: "Guindy Freight — dispatch workflow",
        productIds: ["ops-dispatch", "ops-dashboard"],
        revenueInr: 240000,
        costInr: 132000,
        month: monthOf(0),
        stage: "won",
        wonAt: isoDays(-12, 15),
      },
      {
        id: "deal_packers",
        tenantId: "actionpackd",
        leadId: "lead_packers",
        name: "Porur Packers — WABA and reminders",
        productIds: ["wa-waba", "bill-reminders"],
        revenueInr: 90000,
        costInr: 48000,
        month: monthOf(-40),
        stage: "won",
        wonAt: isoDays(-40, 15),
      },
      {
        id: "deal_gold",
        tenantId: "actionpackd",
        leadId: "lead_gold",
        name: "T Nagar Gold House — catalogue CMS",
        productIds: ["web-cms"],
        revenueInr: 65000,
        costInr: 36000,
        month: monthOf(0),
        stage: "open",
      },
    ],
    expenses: [
      { id: "exp_ads", tenantId: "actionpackd", date: dateOnly(-6), category: "Meta test wallet", amountInr: 6000, note: "Sandbox ad credit. Not a client recharge." },
      { id: "exp_visit", tenantId: "actionpackd", date: dateOnly(-3), category: "Client visit", amountInr: 850, note: "Auto to Adyar and back." },
      { id: "exp_domain", tenantId: "actionpackd", date: dateOnly(-10), category: "Demo domains", amountInr: 1200, note: "Sandbox domains for proposals." },
    ],
    targets: [
      { id: "tgt_now", tenantId: "actionpackd", month: monthOf(0), revenueInr: 400000, leads: 20, meetings: 8 },
      { id: "tgt_prev", tenantId: "actionpackd", month: monthOf(-32), revenueInr: 250000, leads: 16, meetings: 6 },
    ],
    decisions: [
      {
        id: "dec_voice",
        tenantId: "actionpackd",
        at: isoDays(-4, 13),
        title: "Hold the voice add-on",
        amountInr: 0,
        rationale: "Voice Calling AI Agent is backlog. Do not promise a date to Adyar Dental until it is scheduled.",
        author: "Priya Raman",
      },
      {
        id: "dec_gold",
        tenantId: "actionpackd",
        at: isoDays(-2, 18),
        title: "8% prepay on the gold-house CMS",
        amountInr: -5200,
        rationale: "Annual prepay covers the discount. Do not discount the monthly care agent as well.",
        author: "Priya Raman",
      },
    ],
    renewals: [
      { id: "ren_domain", tenantId: "actionpackd", client: "Guindy Freight Co", leadId: "lead_freight", kind: "domain", label: "guindyfreight.example", amountInr: 1499, dueOn: dateOnly(5), renewed: false },
      { id: "ren_waba", tenantId: "actionpackd", client: "Adyar Dental Studio", leadId: "lead_dental", kind: "waba", label: "WABA conversation deposit", amountInr: 8000, dueOn: dateOnly(20), renewed: false },
      { id: "ren_tokens", tenantId: "actionpackd", client: "Porur Packers", leadId: "lead_packers", kind: "ai_tokens", label: "Care-agent token pack", amountInr: 4500, dueOn: dateOnly(-3), renewed: false },
      { id: "ren_sub", tenantId: "actionpackd", client: "Mylapore Tuition Lab", leadId: "lead_tuition", kind: "subscription", label: "Qualifier subscription", amountInr: 9000, dueOn: dateOnly(40), renewed: false },
    ],
    quotes: [
      {
        id: "quo_print",
        tenantId: "actionpackd",
        number: "AP-1042",
        leadId: "lead_print",
        clientName: "Perungudi Print Studio",
        items: [
          { productId: "web-website", name: "Branded Business Website", amountInr: 45000, billing: "one_time" },
          { productId: "wa-waba", name: "WABA Setup", amountInr: 15000, billing: "one_time" },
        ],
        hours: 40,
        labourInr: 100000,
        infraInr: 8000,
        apiInr: 2000,
        costInr: 170000,
        priceInr: 293000,
        margin: (293000 - 170000) / 293000,
        timelineWeeks: 3,
        monthlyInr: 0,
        notes: "Demo quote. Payment link is sandbox and collects nothing.",
        status: "unpaid",
        paymentMode: "test",
        paymentUrl: "/quotes/quo_print",
        createdAt: isoDays(-1, 10),
      },
    ],
    campaigns: [
      {
        id: "cmp_winback",
        tenantId: "actionpackd",
        name: "Quiet logistics customers",
        kind: "winback",
        productId: "ai-reactivation",
        sequenceId: "seq_winback",
        createdAt: isoDays(-1, 9),
        enrolled: 1,
        status: "running",
      },
    ],
    reports: [
      {
        id: "rep_last",
        tenantId: "actionpackd",
        weekStart: dateOnly(-7),
        reached: 4,
        replies: 2,
        meetings: 1,
        revenueInr: 240000,
        targetInr: 400000,
        narrative: "Freight closed. Gold House and Print Studio are the two proposals that need a human this week. Voice stays off the menu.",
        source: "rules",
        createdAt: isoDays(-1, 8),
      },
    ],
    ingest: [
      {
        id: "ing_1",
        tenantId: "actionpackd",
        source: "indiamart",
        receivedAt: isoDays(-1, 8),
        verified: false,
        leadId: "lead_realty",
        summary: "Sholinganallur Realty — IndiaMART enquiry (demo seed).",
        duplicate: false,
      },
      {
        id: "ing_2",
        tenantId: "actionpackd",
        source: "website",
        receivedAt: isoDays(-5, 13),
        verified: false,
        leadId: "lead_bakes",
        summary: "Anna Nagar Bakes — website form (demo seed).",
        duplicate: false,
      },
    ],
    sheets: [
      {
        id: "sheet_1",
        tenantId: "actionpackd",
        at: isoDays(-2, 19),
        target: "leads",
        rows: 16,
        mode: "test",
        detail: "Sandbox mirror of the lead book. No Google Sheet was changed.",
      },
    ],
    google: [],
    oauthStates: [],
    invites: [],
  };

  const plan = db.plans[0];
  if (plan) {
    plan.items = db.leads
      .filter((lead) => !lead.optedOut && lead.stage !== "won" && lead.stage !== "lost")
      .sort((a, b) => b.score - a.score)
      .slice(0, config.limits.dailyApproach)
      .map((lead) => ({
        leadId: lead.id,
        company: lead.company,
        contact: lead.name,
        why: lead.scoreReasons.slice(0, 2).join(". "),
        productId: lead.suggestedProductId,
        score: lead.score,
      }));
  }

  return db;
}
