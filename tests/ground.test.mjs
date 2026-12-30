import { test } from "node:test";
import assert from "node:assert/strict";
import { LOOSE, TREES, layout, unconnected } from "../src/scripts/world/layout.ts";
import { terrain } from "../src/scripts/world/ground.ts";

const land = terrain();

test("figures can't walk into walls, trees or the pencil", () => {
  assert.ok(land.blocked(44, -5), "the pencil");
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
  for (const door of ["-34,2", "32,2", "-2,0", "-34,15", "27,11", "0,40"]) assert.ok(seen.has(door), door);
  assert.ok(seen.has("0,40"), "the square at the front");
});

test("no loose brick starts inside the town or on the smooth tiles", () => {
  for (const [x, z, w, d] of LOOSE) {
    assert.ok(!land.taken(x, 0, z, w, d), `${x}, ${z}`);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) assert.equal(land.surface(x + i + 0.5, z + j + 0.5), 0, `${x}, ${z}`);
  }
});

test("every shuffle of the town holds together and can be walked", () => {
  for (let seed = 0; seed < 60; seed++) {
    const { bricks, houses } = layout(seed);
    const built = bricks.filter((b) => !b.fit);
    assert.deepEqual(unconnected(bricks), [], `seed ${seed}`);
    const meet = (a, b, at, size) => Math.min(a[at] + a[size], b[at] + b[size]) - Math.max(a[at], b[at]) > 0.05;
    const clashes = built.flatMap((a, i) =>
      built.slice(i + 1).filter((b) => meet(a, b, "x", "w") && meet(a, b, "y", "h") && meet(a, b, "z", "d")).map((b) => [a, b]));
    assert.deepEqual(clashes.slice(0, 3), [], `seed ${seed}`);
    const land = terrain(seed);
    const seen = new Set(["0,16"]);
    const queue = [[0, 16]];
    for (const [x, z] of queue)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [x + dx, z + dz];
        if (!seen.has(`${next}`) && !land.blocked(...next)) seen.add(`${next}`), queue.push(next);
      }
    for (const h of houses) {
      assert.ok(h.flip === h.z + h.d / 2 > 8, `seed ${seed}: ${h.id} turns its back on the middle`);
      const door = `${[h.x + h.w / 2, Math.round(h.flip ? h.z - 2.5 : h.z + h.d + 2.5)]}`;
      assert.ok(seen.has(door), `seed ${seed}: ${h.id} door at ${door}`);
    }
    for (const [x, z, w, d] of LOOSE) assert.ok(!land.taken(x, 0, z, w, d), `seed ${seed}: loose brick at ${x}, ${z}`);
  }
});
