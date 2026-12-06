import assert from "node:assert/strict";
import test from "node:test";
import { defaultTenantConfig } from "../lib/config";
import { buildPackage, messageMargin } from "../lib/pricing";

test("message margin is selling price minus Meta and LLM cost", () => {
  const plain = messageMargin(defaultTenantConfig, "marketing", false);
  assert.equal(plain.cost, 0.88);
  assert.equal(plain.price, 1.5);
  assert.equal(plain.margin, 0.62);
  assert.ok(Math.abs(plain.marginPct - 0.62 / 1.5) < 1e-12);

  const withModel = messageMargin(defaultTenantConfig, "marketing", true);
  assert.equal(withModel.cost, 1);
  assert.equal(withModel.price, 1.75);
  assert.equal(withModel.margin, 0.75);
  assert.ok(Math.abs(withModel.marginPct - 0.75 / 1.75) < 1e-12);
});

test("a package across three layers discounts and always includes guardrails", () => {
  const quote = buildPackage(defaultTenantConfig, ["web-website", "wa-waba", "ai-faq"]);
  assert.equal(quote.oneTime, 60000);
  assert.equal(quote.monthly, 15000);
  assert.equal(quote.discount, 0.08);
  assert.equal(quote.discountedOneTime, 55200);
  assert.equal(quote.discountedMonthly, 13800);
  assert.equal(quote.layers.find((layer) => layer.id === 7)?.included, true);
  assert.equal(quote.layers.filter((layer) => layer.included).length, 4);
});

test("one layer does not get the package discount", () => {
  const quote = buildPackage(defaultTenantConfig, ["web-website", "web-cms"]);
  assert.equal(quote.discount, 0);
  assert.equal(quote.oneTime, 110000);
  assert.equal(quote.discountedOneTime, 110000);
});
