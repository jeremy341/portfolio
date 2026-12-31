import assert from "node:assert/strict";
import { test } from "node:test";
import { overlap, settle } from "../src/scripts/world/rest.ts";

const flat = () => 0.2;

test("a smashed brick lies on the ground where and how it fell, not lined up with the studs", () => {
  const spot = settle(3.37, -2.81, 4, 1.2, 2, 0.7, flat, []);
  assert.equal(spot.y, 0.2 + 0.6);
  assert.deepEqual([spot.x, spot.z, spot.box.yaw], [3.37, -2.81, 0.7]);
});

test("bricks never cut into each other", () => {
  const lying = [];
  for (let i = 0; i < 60; i++) {
    const [w, d] = [1 + (i % 4), 1 + (i % 2)];
    const { box, y } = settle(0.3, 0.3, w, 1.2, d, i * 0.77, flat, lying, 4);
    for (const b of lying) if (overlap(box, b, 0)) assert.ok(y - 0.6 >= b.top - 1e-9, `brick ${i} is inside another`);
    lying.push(box);
  }
});

test("turned bricks that only look close by their corners don't count as touching", () => {
  const a = { x: 0, z: 0, hw: 2, hd: 0.5, yaw: Math.PI / 4, top: 1 };
  assert.ok(!overlap(a, { ...a, x: 1.2, z: 1.2 }), "side by side on the slant");
  assert.ok(overlap(a, { ...a, x: 1, z: -1 }), "end over end");
});

test("next to a step it moves to where all of it is carried", () => {
  const step = (x) => (x > 0 ? 1.4 : 0.2);
  const spot = settle(0, 0, 4, 0.4, 1, 0, step, []);
  assert.ok(spot.x + 1.8 <= 0 || spot.x - 1.8 >= 0);
});
