import assert from "node:assert/strict";
import { test } from "node:test";
import { terrain } from "../src/scripts/world/ground.ts";
import { layout } from "../src/scripts/world/layout.ts";

test("trees, flowers and the name wall can be smashed, and houses cannot", () => {
  const { bricks, houses, trees } = layout(7);
  const things = new Set(bricks.map((b) => b.of));
  for (const h of houses) assert.ok(!things.has(h.id), h.id);
  assert.ok([...things].filter((id) => id?.startsWith("name")).length > 4, "the name comes apart in stretches");
  assert.equal(trees.filter((_, i) => things.has(`tree${i}`)).length, trees.length);
  assert.ok([...things].some((id) => id?.startsWith("flower")));
});

test("nothing bumps into what is smashed", () => {
  const { trees } = layout(7);
  const [x, z] = trees[0];
  const gone = new Set();
  const land = terrain(7, gone);
  assert.ok(land.blocked(x + 2, z + 2), "a tree stands in the way");
  gone.add("tree0");
  assert.ok(!land.blocked(x + 2, z + 2), "and no longer once it is in pieces");
});
