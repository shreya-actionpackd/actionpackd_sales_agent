import { SOURCE_SCORE, productById } from "./config";
import type { Lead, TenantConfig } from "./types";

export type ScoreResult = {
  score: number;
  reasons: string[];
  productId: string;
};

const TERMINAL = new Set(["won", "lost"]);

export function scoreLead(lead: Pick<Lead, "phone" | "email" | "industry" | "source" | "stage" | "createdAt" | "optedOut" | "tags">, config: TenantConfig, now: Date): ScoreResult {
  const industry = lead.industry.trim().toLowerCase();
  const productId = config.industryPitch[industry] ?? "wa-qualifier";
  const product = productById(config, productId);
  if (lead.optedOut || lead.stage === "lost") {
    return {
      score: 0,
      reasons: [lead.optedOut ? "Opted out" : "Marked lost"],
      productId,
    };
  }
  if (lead.stage === "won") {
    return {
      score: 0,
      reasons: ["Already a customer — use win-back, not a cold approach"],
      productId: "ai-reactivation",
    };
  }

  let score = 0;
  const reasons: string[] = [];
  if (lead.phone.trim()) {
    score += 12;
    reasons.push("Has a phone number we can WhatsApp");
  }
  if (lead.email.trim()) {
    score += 8;
    reasons.push("Has an email for the slower follow-up");
  }
  if (config.industryPitch[industry]) {
    score += 18;
    reasons.push(`Industry fits ${product?.name ?? "the catalogue"}`);
  } else if (industry) {
    score += 6;
    reasons.push("Industry is set, catalogue match is a judgement call");
  }
  const sourceKey = lead.source.trim().toLowerCase();
  const sourcePoints = SOURCE_SCORE[sourceKey] ?? 4;
  score += sourcePoints;
  reasons.push(`Source “${lead.source || "unknown"}”`);

  if (lead.stage === "replied") {
    score += 16;
    reasons.push("They already replied");
  } else if (lead.stage === "meeting") {
    score += 12;
    reasons.push("A meeting is on the table");
  } else if (lead.stage === "proposal") {
    score += 10;
    reasons.push("A proposal is out");
  } else if (lead.stage === "contacted") {
    score += 4;
    reasons.push("Contacted, still waiting");
  } else {
    score += 8;
    reasons.push("Fresh lead, not yet contacted");
  }

  const ageDays = (now.getTime() - new Date(lead.createdAt).getTime()) / 86400000;
  if (ageDays <= 3) {
    score += 10;
    reasons.push("Arrived in the last three days");
  } else if (ageDays <= 14) {
    score += 6;
    reasons.push("Still inside a two-week window");
  }

  if (lead.tags.some((tag) => tag.toLowerCase() === "dormant")) {
    score = Math.min(score, 40);
    reasons.push("Tagged dormant — pitch reactivation, not a cold intro");
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, productId };
}

export function applyScore(lead: Lead, config: TenantConfig, now: Date): void {
  const result = scoreLead(lead, config, now);
  lead.score = result.score;
  lead.scoreReasons = result.reasons;
  lead.suggestedProductId = result.productId;
}

export function isHot(lead: Pick<Lead, "score" | "stage" | "optedOut">): boolean {
  return lead.score >= 72 && !lead.optedOut && !TERMINAL.has(lead.stage);
}
