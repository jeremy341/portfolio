import assert from "node:assert/strict";
import { test } from "node:test";
import { settle } from "../src/scripts/world/rest.ts";

const flat = () => 0.2;

test("a smashed brick lies on the ground, square to the studs, not in it", () => {
  const spot = settle(3.37, -2.81, 4, 1.2, 2, flat, []);
  assert.equal(spot.y, 0.2 + 0.6);
  assert.ok(Number.isInteger(spot.box.x0) && Number.isInteger(spot.box.z0));
});

test("bricks never cut into each other", () => {
  const lying = [];
  for (let i = 0; i < 60; i++) {
    const [w, d] = [1 + (i % 4), 1 + (i % 2)];
    const { box, y } = settle(0.3, 0.3, w, 1.2, d, flat, lying, 3);
    for (const b of lying) {
      const over = box.x0 < b.x1 && box.x1 > b.x0 && box.z0 < b.z1 && box.z1 > b.z0;
      if (over) assert.ok(y - 0.6 >= b.top - 1e-9, `brick ${i} is inside another`);
    }
    lying.push(box);
  }
});

test("next to a step it moves to where all of it is carried", () => {
  const step = (x) => (x > 0 ? 1.4 : 0.2);
  const spot = settle(0, 0, 4, 0.4, 1, step, []);
  assert.ok(spot.box.x1 <= 0 || spot.box.x0 >= 0);
});
