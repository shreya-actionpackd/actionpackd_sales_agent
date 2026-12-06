import { seedDemo } from "../lib/store";

const db = await seedDemo();
console.log(`Seeded ${db.leads.length} fictional leads for ${db.tenants[0]?.config.brandName ?? "the tenant"}.`);
console.log("These are not login accounts. Create a real account from /signup.");
