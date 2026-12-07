/** Shared domain types. Business values live in tenant config, not in these shapes. */

export const STAGES = [
  "new",
  "contacted",
  "replied",
  "meeting",
  "proposal",
  "won",
  "lost",
] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  proposal: "Proposal",
  won: "Won",
  lost: "Lost",
};

export type Channel = "whatsapp" | "email";

export type Role = "admin" | "sales";

export type Billing = "one_time" | "monthly" | "usage" | "custom";

export type Product = {
  id: string;
  layer: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  summary: string;
  pitch: string;
  billing: Billing;
  /** Illustrative INR amount. Null for usage-priced or fully custom items. */
  priceInr: number | null;
  /** Optional monthly amount that sits on top of a one-time setup. */
  recurringInr?: number;
  status: "live" | "backlog";
  industries: string[];
};

export type WhatsAppCategory = "marketing" | "utility" | "authentication" | "service";

export type TenantConfig = {
  id: string;
  brandName: string;
  legalName: string;
  domain: string;
  city: string;
  tagline: string;
  logoPath: string;
  colors: { accent: string; ink: string; cream: string };
  supportEmail: string;
  bookingSlug: string;
  products: Product[];
  industryPitch: Record<string, string>;
  limits: {
    whatsappPerHour: number;
    emailPerHour: number;
    dailyApproach: number;
    renewalAlertDays: number;
    importRowCap: number;
  };
  pricing: {
    hourlyRateInr: number;
    targetMargin: number;
    hoursPerWeek: number;
    timelineBufferWeeks: number;
    packageDiscount: number;
    packageMinLayers: number;
    whatsapp: Record<WhatsAppCategory, { cost: number; price: number }>;
    llmCostPerMessage: number;
    llmPricePerMessage: number;
  };
};

export type User = {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
};

export type Session = {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

export type Note = {
  id: string;
  at: string;
  author: string;
  body: string;
};

export type Lead = {
  id: string;
  tenantId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
  industry: string;
  source: string;
  stage: Stage;
  tags: string[];
  notes: Note[];
  score: number;
  scoreReasons: string[];
  suggestedProductId: string;
  optedOut: boolean;
  optOutChannels: Channel[];
  repliedAt: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  lastContactedAt: string | null;
};

export type SequenceStep = {
  id: string;
  channel: Channel;
  /** Days after the enrollment started. */
  delayDays: number;
  sensitive: boolean;
  template: string;
};

export type Sequence = {
  id: string;
  tenantId: string;
  name: string;
  purpose: "outreach" | "followup" | "winback" | "collection";
  steps: SequenceStep[];
};

export type EnrollmentStatus =
  | "active"
  | "paused_approval"
  | "dispatching"
  | "stopped_reply"
  | "stopped_opt_out"
  | "completed"
  | "paused";

export type Enrollment = {
  id: string;
  tenantId: string;
  sequenceId: string;
  leadId: string;
  status: EnrollmentStatus;
  stepIndex: number;
  startedAt: string;
  nextDueAt: string | null;
  approvedStepIds: string[];
  lastError?: string;
  dispatchingMessageId?: string;
};

export type MessageStatus = "test_sent" | "sent" | "failed" | "pending_dispatch";

export type OutboundMessage = {
  id: string;
  tenantId: string;
  leadId: string;
  enrollmentId?: string;
  channel: Channel;
  to: string;
  body: string;
  mode: "test" | "live";
  status: MessageStatus;
  at: string;
  idempotencyKey: string;
  providerId?: string;
  error?: string;
};

export type SendApproval = {
  id: string;
  tenantId: string;
  enrollmentId: string;
  leadId: string;
  stepId: string;
  channel: Channel;
  preview: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
};

export type DailyPlanItem = {
  leadId: string;
  company: string;
  contact: string;
  why: string;
  productId: string;
  score: number;
};

export type DailyPlan = {
  id: string;
  tenantId: string;
  date: string;
  source: "rules" | "agent";
  items: DailyPlanItem[];
  createdAt: string;
};

export type CalEvent = {
  id: string;
  tenantId: string;
  title: string;
  start: string;
  end: string;
  leadId?: string;
  source: "sandbox" | "google";
  googleEventId?: string;
  reminderMinutes: number;
  notes: string;
};

export type Deal = {
  id: string;
  tenantId: string;
  leadId?: string;
  name: string;
  productIds: string[];
  revenueInr: number;
  costInr: number;
  month: string;
  stage: "open" | "won" | "lost";
  wonAt?: string;
};

export type Expense = {
  id: string;
  tenantId: string;
  date: string;
  category: string;
  amountInr: number;
  note: string;
};

export type Target = {
  id: string;
  tenantId: string;
  month: string;
  revenueInr: number;
  leads: number;
  meetings: number;
};

export type Decision = {
  id: string;
  tenantId: string;
  at: string;
  title: string;
  amountInr: number;
  rationale: string;
  author: string;
};

export type RenewalKind = "domain" | "ai_tokens" | "waba" | "subscription";

export type Renewal = {
  id: string;
  tenantId: string;
  client: string;
  leadId?: string;
  kind: RenewalKind;
  label: string;
  amountInr: number;
  dueOn: string;
  renewed: boolean;
};

export type QuoteStatus = "draft" | "sent" | "unpaid" | "paid" | "lost";

export type Quote = {
  id: string;
  tenantId: string;
  number: string;
  leadId?: string;
  clientName: string;
  items: { productId: string; name: string; amountInr: number; billing: Billing }[];
  hours: number;
  labourInr: number;
  infraInr: number;
  apiInr: number;
  costInr: number;
  priceInr: number;
  margin: number;
  timelineWeeks: number;
  monthlyInr: number;
  notes: string;
  status: QuoteStatus;
  paymentMode: "test" | "live";
  paymentUrl: string;
  paymentId?: string;
  createdAt: string;
};

export type Campaign = {
  id: string;
  tenantId: string;
  name: string;
  kind: "winback" | "upsell";
  productId: string;
  sequenceId: string;
  createdAt: string;
  enrolled: number;
  status: "draft" | "running" | "done";
};

export type WeeklyReport = {
  id: string;
  tenantId: string;
  weekStart: string;
  reached: number;
  replies: number;
  meetings: number;
  revenueInr: number;
  targetInr: number;
  narrative: string;
  source: "rules" | "agent";
  createdAt: string;
};

export type IngestEvent = {
  id: string;
  tenantId: string;
  source: "meta_ads" | "indiamart" | "justdial" | "website";
  receivedAt: string;
  verified: boolean;
  leadId?: string;
  summary: string;
  duplicate: boolean;
};

export type SheetsLog = {
  id: string;
  tenantId: string;
  at: string;
  target: "leads" | "tracker";
  rows: number;
  mode: "test" | "live";
  detail: string;
};

export type GoogleConnection = {
  id: string;
  tenantId: string;
  userId: string;
  refreshToken: string;
  accessToken: string;
  expiry: string;
};

export type OauthState = {
  id: string;
  userId: string;
  createdAt: string;
};

export type Invite = {
  id: string;
  email: string;
  role: "admin" | "sales";
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
};

export type Tenant = {
  id: string;
  demoOffsetMs: number;
  /** Data-URL logo override. Empty uses config.logoPath. */
  logoDataUrl: string;
  config: TenantConfig;
};

export type DB = {
  schemaVersion: number;
  tenants: Tenant[];
  users: User[];
  sessions: Session[];
  leads: Lead[];
  sequences: Sequence[];
  enrollments: Enrollment[];
  messages: OutboundMessage[];
  approvals: SendApproval[];
  plans: DailyPlan[];
  events: CalEvent[];
  deals: Deal[];
  expenses: Expense[];
  targets: Target[];
  decisions: Decision[];
  renewals: Renewal[];
  quotes: Quote[];
  campaigns: Campaign[];
  reports: WeeklyReport[];
  ingest: IngestEvent[];
  sheets: SheetsLog[];
  google: GoogleConnection[];
  oauthStates: OauthState[];
  invites: Invite[];
};

export type PublicUser = {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: Role;
};

export type ChannelMode = "test" | "live";

export type DeliveryModes = { whatsapp: ChannelMode; email: ChannelMode };
