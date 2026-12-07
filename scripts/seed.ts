import { seedDemo } from "../lib/store";

if (process.env.VERCEL || process.env.NODE_ENV === "production") {
  console.error("Refusing to load fictional demo companies in production. This book starts empty.");
  process.exit(1);
}

const db = await seedDemo();
console.log(`Seeded ${db.leads.length} fictional leads for ${db.tenants[0]?.config.brandName ?? "the tenant"}.`);
console.log("These are not login accounts. Create a real account from /signup.");
