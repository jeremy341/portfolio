// The town on the home page has to hold together like real bricks.
import assert from "node:assert/strict";
import test from "node:test";
import { layout, unconnected } from "../src/scripts/world/layout.ts";

const { bricks } = layout();
const built = bricks.filter((b) => !b.fit);

test("every brick in the town is clicked onto another, down to the ground", () => {
  assert.deepEqual(unconnected(bricks), []);
});

test("no two bricks occupy the same space", () => {
  const overlap = (a, b, at, size) => Math.min(a[at] + a[size], b[at] + b[size]) - Math.max(a[at], b[at]) > 0.05;
  const clashes = built.flatMap((a, i) =>
    built.slice(i + 1).filter((b) => overlap(a, b, "x", "w") && overlap(a, b, "y", "h") && overlap(a, b, "z", "d")).map((b) => [a, b]));
  assert.deepEqual(clashes.slice(0, 5), []);
});

test("the check notices a floating brick", () => {
  assert.equal(unconnected([...bricks, { x: 0, y: 30, z: 0, w: 2, h: 1.2, d: 2, c: "red", studs: true }]).length, 1);
});
