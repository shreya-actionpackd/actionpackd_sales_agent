import assert from "node:assert/strict";
import test from "node:test";
import { defaultTenantConfig } from "../lib/config";
import { estimateProject } from "../lib/estimator";

test("build cost, recommended price, margin, and timeline", () => {
  const estimate = estimateProject(defaultTenantConfig, {
    productIds: ["web-website", "wa-waba"],
    hours: 40,
    infraCost: 8000,
    apiCost: 2000,
  });
  assert.equal(estimate.labour, 100000);
  assert.equal(estimate.oneTime, 60000);
  assert.equal(estimate.cost, 170000);
  assert.equal(estimate.price, 293000);
  assert.equal(estimate.timelineWeeks, 3);
  assert.ok(Math.abs(estimate.margin - (293000 - 170000) / 293000) < 1e-12);
});

test("monthly products stay out of the build cost", () => {
  const estimate = estimateProject(defaultTenantConfig, {
    productIds: ["ai-faq"],
    hours: 10,
    infraCost: 0,
    apiCost: 0,
  });
  assert.equal(estimate.oneTime, 0);
  assert.equal(estimate.monthly, 15000);
  assert.equal(estimate.cost, 25000);
  assert.equal(estimate.price, 43000);
  assert.equal(estimate.timelineWeeks, 2);
});

test("nonsense inputs are rejected", () => {
  assert.throws(() => estimateProject(defaultTenantConfig, { productIds: [], hours: -1, infraCost: 0, apiCost: 0 }));
  assert.throws(() =>
    estimateProject(defaultTenantConfig, { productIds: [], hours: 1, infraCost: 0, apiCost: 0, targetMargin: 0.95 }),
  );
  assert.throws(() => estimateProject(defaultTenantConfig, { productIds: ["nope"], hours: 1, infraCost: 0, apiCost: 0 }));
});
