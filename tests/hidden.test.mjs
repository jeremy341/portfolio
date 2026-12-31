import assert from "node:assert/strict";
import { test } from "node:test";
import { buried, sealedStuds, studKey } from "../src/scripts/world/hidden.ts";
import { layout } from "../src/scripts/world/layout.ts";

const brick = (x, y, z, w = 2, h = 1.2, d = 2, more = {}) => ({ x, y, z, w, h, d, c: "red", studs: true, ...more });

test("a face counts as buried only when one still neighbour covers all of it", () => {
  const one = brick(0, 0, 0);
  assert.deepEqual(buried(one, [one, brick(2, 0, 0)]), [{ axis: 0, way: 1 }]);
  assert.deepEqual(buried(one, [brick(2, 0, 0, 2, 1.2, 1), brick(2, 0, 1, 2, 1.2, 1)]), [], "two halves leave a groove");
  assert.deepEqual(buried(one, [brick(2, 0, 0, 2, 1.2, 2, { of: "tree0" })]), [], "it may be smashed");
  assert.deepEqual(buried(one, [brick(2, 0, 0, 2, 1.2, 2, { door: true })]), [], "it swings away");
});

test("the studs shut in by the doors are the floors of the houses, and nothing out in the open", () => {
  const { bricks, houses } = layout(7);
  const sealed = sealedStuds(bricks);
  assert.ok(sealed.size > 100, `${sealed.size} sealed`);
  for (const key of sealed) {
    const [x, , z] = key.split(",").map(Number);
    assert.ok(houses.some((h) => x >= h.x - 1 && x <= h.x + h.w && z >= h.z - 1 && z <= h.z + h.d), `${key} is in a house`);
  }
  assert.ok(!sealed.has(studKey(0, 0, 30)));
});
