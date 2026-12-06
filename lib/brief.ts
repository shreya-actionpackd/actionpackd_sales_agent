import { emailMode, whatsappMode } from "./providers";
import { readDb } from "./store";

export async function buildBrief(tenantId: string): Promise<string> {
  const db = await readDb();
  const found = db.tenants.find((item) => item.id === tenantId) ?? db.tenants[0];
  if (!found) return "No tenant is configured.";
  const { config } = found;
  const catalogue = config.products
    .map((product) => {
      const price = product.priceInr === null ? product.billing : `INR ${product.priceInr}${product.billing === "monthly" ? "/mo" : ""}`;
      return `- ${product.id}: ${product.name} [${price}]${product.status === "backlog" ? " BACKLOG" : ""}. ${product.pitch}`;
    })
    .join("\n");
  return [
    `Tenant ${config.brandName} in ${config.city}. ${config.tagline}`,
    `Site ${config.domain}. Booking slug ${config.bookingSlug}.`,
    `WhatsApp mode: ${whatsappMode()}. Email mode: ${emailMode()}.`,
    `Limits: ${config.limits.whatsappPerHour} WhatsApp sends an hour, ${config.limits.emailPerHour} emails an hour, ${config.limits.dailyApproach} companies on the daily list, renewal alerts ${config.limits.renewalAlertDays} days out.`,
    `Target margin ${Math.round(config.pricing.targetMargin * 100)}%. Hourly rate INR ${config.pricing.hourlyRateInr}.`,
    "Catalogue:",
    catalogue,
  ].join("\n");
}
