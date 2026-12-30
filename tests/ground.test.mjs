import { test } from "node:test";
import assert from "node:assert/strict";
import { LOOSE, TREES } from "../src/scripts/world/layout.ts";
import { terrain } from "../src/scripts/world/ground.ts";

const land = terrain();

test("figures can't walk into walls, trees or the pencil", () => {
  assert.ok(land.blocked(34, -5), "the pencil");
  for (const [x, z] of TREES) assert.ok(land.blocked(x + 2, z + 2) && land.blocked(x - 0.5, z + 4.5), `tree at ${x}, ${z}`);
});

test("from the start, every door can be walked to", () => {
  const seen = new Set(["0,16"]);
  const queue = [[0, 16]];
  for (const [x, z] of queue)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = [x + dx, z + dz];
      if (seen.has(`${next}`) || land.blocked(...next)) continue;
      seen.add(`${next}`);
      queue.push(next);
    }
  for (const door of ["-22,2", "22,2", "0,-1", "27,22"]) assert.ok(seen.has(door), door);
  assert.ok(seen.has("0,40"), "the square at the front");
});

test("no loose brick starts inside the town or on the smooth tiles", () => {
  for (const [x, z, w, d] of LOOSE) {
    assert.ok(!land.taken(x, 0, z, w, d), `${x}, ${z}`);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) assert.equal(land.surface(x + i + 0.5, z + j + 0.5), 0, `${x}, ${z}`);
  }
});
