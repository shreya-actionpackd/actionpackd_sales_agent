import { productById } from "./config";
import { roundTo } from "./money";
import type { Billing, Product, TenantConfig } from "./types";

export type EstimateInput = {
  productIds: string[];
  hours: number;
  infraCost: number;
  apiCost: number;
  hourlyRate?: number;
  targetMargin?: number;
};

export type EstimateLine = {
  productId: string;
  name: string;
  billing: Billing;
  amountInr: number;
  note: string;
};

export type Estimate = {
  lines: EstimateLine[];
  labour: number;
  oneTime: number;
  monthly: number;
  infra: number;
  api: number;
  cost: number;
  price: number;
  margin: number;
  timelineWeeks: number;
  hourlyRate: number;
  targetMargin: number;
  notes: string[];
};

export function estimateProject(config: TenantConfig, input: EstimateInput): Estimate {
  if (!Number.isFinite(input.hours) || input.hours < 0 || input.hours > 10000) {
    throw new Error("Hours must be between 0 and 10000.");
  }
  if (!Number.isFinite(input.infraCost) || input.infraCost < 0) throw new Error("Infra cost cannot be negative.");
  if (!Number.isFinite(input.apiCost) || input.apiCost < 0) throw new Error("API cost cannot be negative.");
  const targetMargin = input.targetMargin ?? config.pricing.targetMargin;
  if (!Number.isFinite(targetMargin) || targetMargin < 0 || targetMargin >= 0.95) {
    throw new Error("Target margin must be between 0 and 0.95.");
  }
  const hourlyRate = input.hourlyRate ?? config.pricing.hourlyRateInr;
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) throw new Error("Hourly rate cannot be negative.");

  const notes: string[] = [];
  const lines: EstimateLine[] = [];
  let oneTime = 0;
  let monthly = 0;
  const products: Product[] = input.productIds.map((id) => {
    const product = productById(config, id);
    if (!product) throw new Error(`Unknown product ${id}`);
    return product;
  });

  for (const product of products) {
    if (product.status === "backlog") notes.push(`${product.name} is on the backlog. Price it as an enterprise add-on, not a committed date.`);
    if (product.billing === "usage" || (product.billing !== "custom" && product.priceInr === null)) {
      notes.push(`${product.name} is usage-priced. Message margin is on the pricing desk, not in this build cost.`);
      lines.push({ productId: product.id, name: product.name, billing: product.billing, amountInr: 0, note: "Usage, priced per message" });
      continue;
    }
    if (product.billing === "custom" || product.priceInr === null) {
      notes.push(`${product.name} is custom. The hours below are the estimate; there is no catalogue price.`);
      lines.push({ productId: product.id, name: product.name, billing: "custom", amountInr: 0, note: "Scoped in hours" });
      continue;
    }
    if (product.billing === "one_time") {
      oneTime += product.priceInr;
      lines.push({ productId: product.id, name: product.name, billing: "one_time", amountInr: product.priceInr, note: "Catalogue setup" });
    } else {
      monthly += product.priceInr;
      lines.push({ productId: product.id, name: product.name, billing: "monthly", amountInr: product.priceInr, note: "Monthly, not in the build cost" });
    }
    if (product.recurringInr) {
      monthly += product.recurringInr;
      notes.push(`${product.name} also carries ₹${product.recurringInr.toLocaleString("en-IN")}/mo after go-live.`);
    }
  }

  const labour = roundTo(input.hours * hourlyRate, 1);
  const cost = labour + input.infraCost + input.apiCost + oneTime;
  const rawPrice = targetMargin === 0 ? cost : cost / (1 - targetMargin);
  const price = roundTo(rawPrice, cost >= 10000 ? 1000 : 1);
  const margin = price === 0 ? 0 : (price - cost) / price;
  const timelineWeeks = Math.max(
    1,
    Math.ceil(input.hours / config.pricing.hoursPerWeek) + config.pricing.timelineBufferWeeks,
  );

  return {
    lines,
    labour,
    oneTime,
    monthly,
    infra: input.infraCost,
    api: input.apiCost,
    cost,
    price,
    margin,
    timelineWeeks,
    hourlyRate,
    targetMargin,
    notes,
  };
}
