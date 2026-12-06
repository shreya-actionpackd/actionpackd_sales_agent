import { LAYERS, productById } from "./config";
import { roundTo } from "./money";
import type { Product, TenantConfig, WhatsAppCategory } from "./types";

export type MessageQuote = {
  category: WhatsAppCategory;
  includeLlm: boolean;
  metaCost: number;
  metaPrice: number;
  llmCost: number;
  llmPrice: number;
  cost: number;
  price: number;
  margin: number;
  marginPct: number;
};

export function messageMargin(
  config: TenantConfig,
  category: WhatsAppCategory,
  includeLlm: boolean,
): MessageQuote {
  const band = config.pricing.whatsapp[category];
  const llmCost = includeLlm ? config.pricing.llmCostPerMessage : 0;
  const llmPrice = includeLlm ? config.pricing.llmPricePerMessage : 0;
  const cost = band.cost + llmCost;
  const price = band.price + llmPrice;
  const margin = price - cost;
  return {
    category,
    includeLlm,
    metaCost: band.cost,
    metaPrice: band.price,
    llmCost,
    llmPrice,
    cost,
    price,
    margin,
    marginPct: price === 0 ? 0 : margin / price,
  };
}

export type PackageQuote = {
  products: Product[];
  layers: { id: number; name: string; included: boolean }[];
  oneTime: number;
  monthly: number;
  discount: number;
  discountedOneTime: number;
  discountedMonthly: number;
  custom: string[];
  usage: string[];
  backlog: string[];
};

export function buildPackage(config: TenantConfig, productIds: string[]): PackageQuote {
  const products = productIds.map((id) => {
    const product = productById(config, id);
    if (!product) throw new Error(`Unknown product ${id}`);
    return product;
  });
  const layerIds = new Set(products.map((product) => product.layer));
  const discount = layerIds.size >= config.pricing.packageMinLayers ? config.pricing.packageDiscount : 0;
  let oneTime = 0;
  let monthly = 0;
  const custom: string[] = [];
  const usage: string[] = [];
  const backlog: string[] = [];
  for (const product of products) {
    if (product.status === "backlog") backlog.push(product.name);
    if (product.billing === "custom" || product.priceInr === null && product.billing !== "usage") {
      custom.push(product.name);
    }
    if (product.billing === "usage") usage.push(product.name);
    if (product.billing === "one_time" && product.priceInr !== null) oneTime += product.priceInr;
    if (product.billing === "monthly" && product.priceInr !== null) monthly += product.priceInr;
    if (product.recurringInr) monthly += product.recurringInr;
  }
  return {
    products,
    layers: LAYERS.map((layer) => ({
      id: layer.id,
      name: layer.name,
      included: layer.id === 7 || layerIds.has(layer.id as 1 | 2 | 3 | 4 | 5 | 6),
    })),
    oneTime,
    monthly,
    discount,
    discountedOneTime: roundTo(oneTime * (1 - discount), 1),
    discountedMonthly: roundTo(monthly * (1 - discount), 1),
    custom,
    usage,
    backlog,
  };
}

export type RenewalView = {
  id: string;
  client: string;
  kind: string;
  label: string;
  amountInr: number;
  dueOn: string;
  daysUntil: number;
  alert: boolean;
  overdue: boolean;
  renewed: boolean;
};

export function renewalViews(
  items: { id: string; client: string; kind: string; label: string; amountInr: number; dueOn: string; renewed: boolean }[],
  now: Date,
  alertDays: number,
): RenewalView[] {
  const today = new Date(now);
  today.setHours(12, 0, 0, 0);
  return items
    .map((item) => {
      const due = new Date(item.dueOn);
      due.setHours(12, 0, 0, 0);
      const daysUntil = Math.round((due.getTime() - today.getTime()) / 86400000);
      return {
        ...item,
        daysUntil,
        overdue: !item.renewed && daysUntil < 0,
        alert: !item.renewed && daysUntil <= alertDays,
      };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil);
}
