// The town on the home page has to hold together like real bricks.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { H, layout, partOf, unconnected } from "../src/scripts/world/layout.ts";

const { ground, bricks } = layout();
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

// real-parts.json is written by tools/check-parts.mjs from Rebrickable's catalogue.
test("every brick, plate, tile and fitting is a real LEGO part in a colour it was made in", () => {
  const real = JSON.parse(readFileSync(new URL("./real-parts.json", import.meta.url)));
  const loose = layout().loose.map(([x, z, w, d, c]) => ({ x, y: 0, z, w, h: H, d, c, studs: true }));
  const unknown = [...ground, ...bricks.filter((b) => !b.fit || b.part), ...loose].filter((b) => !real[partOf(b)]?.includes(b.c));
  assert.deepEqual(unknown.slice(0, 5), []);
});

test("nothing is built from 1 x 1 bricks where a longer one belongs", () => {
  assert.deepEqual(built.filter((b) => b.h === H && b.w === 1 && b.d === 1), []);
});
