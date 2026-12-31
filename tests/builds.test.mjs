import assert from "node:assert/strict";
import { test } from "node:test";
import { MODELS, PLOT } from "../src/scripts/world/builds.ts";

const over = (a, b) => a[0] < b[0] + b[3] && b[0] < a[0] + a[3] && a[2] < b[2] + b[4] && b[2] < a[2] + a[4];
const sizes = (model) => model.map((p) => `${Math.min(p[3], p[4])}x${Math.max(p[3], p[4])}`).sort().join();

test("every build uses the same bricks, and each one holds together", () => {
  for (const [name, model] of Object.entries(MODELS)) {
    assert.equal(sizes(model), sizes(MODELS.tower), name);
    for (const [i, a] of model.entries()) {
      assert.ok(a[0] >= 0 && a[2] >= 0 && a[0] + a[3] <= PLOT.w && a[2] + a[4] <= PLOT.d, `${name} stays on its plot`);
      assert.ok(!model.some((b, j) => j !== i && b[1] === a[1] && over(a, b)), `${name}: no two bricks in one place`);
    }
    // Starting from the ground, a brick is held if it overlaps a held brick directly above or below.
    const held = new Set(model.filter((p) => p[1] === 0));
    for (let changed = true; changed; )
      for (const p of model.filter((q) => !held.has(q)).concat([null])) {
        changed = false;
        if (p && [...held].some((h) => Math.abs(h[1] - p[1]) === 1 && over(h, p))) {
          held.add(p);
          changed = true;
          break;
        }
      }
    assert.equal(held.size, model.length, `${name}: nothing floats`);
  }
});
