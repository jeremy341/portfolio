import assert from "node:assert/strict";
import { test } from "node:test";
import { fromDistances, RADIUS, SIDES } from "../src/scripts/world/stud-detail.ts";

test("ground studs only get plainer where the screen can't show it", () => {
  for (const [height, fov] of [[640, 30], [1800, 30], [2160, 60]]) {
    const scale = height / Math.tan((fov * Math.PI) / 360);
    const from = fromDistances(scale);
    assert.equal(from[0], 0);
    for (let i = 1; i < SIDES.length; i++) {
      assert.ok(from[i] > from[i - 1], "each plainer circle starts further off");
      const onScreen = (RADIUS * scale) / (2 * from[i]); // the stud's radius there, in dots
      assert.ok(onScreen * (1 - Math.cos(Math.PI / SIDES[i])) <= 0.25, `${SIDES[i]} sides at ${from[i]}`);
    }
  }
});

test("a sharper screen keeps the finer circles further out", () => {
  const [low, high] = [fromDistances(2000), fromDistances(8000)];
  for (let i = 1; i < SIDES.length; i++) assert.ok(high[i] > low[i]);
});
