import { test } from "node:test";
import assert from "node:assert/strict";
import { layout, unconnected } from "../src/scripts/world/layout.ts";
import { terrain } from "../src/scripts/world/ground.ts";

const SEEDS = Array.from({ length: 80 }, (_, i) => i * 7919 + 1);
const meet = (a, b, at, size) => Math.min(a[at] + a[size], b[at] + b[size]) - Math.max(a[at], b[at]) > 0.05;

test("every plan of the town holds together, with nothing inside anything else", () => {
  for (const seed of SEEDS) {
    const { bricks } = layout(seed);
    assert.deepEqual(unconnected(bricks), [], `seed ${seed}`);
    const built = bricks.filter((b) => !b.fit);
    const clashes = built.flatMap((a, i) =>
      built.slice(i + 1).filter((b) => meet(a, b, "x", "w") && meet(a, b, "y", "h") && meet(a, b, "z", "d")).map((b) => [a, b]));
    assert.deepEqual(clashes.slice(0, 3), [], `seed ${seed}`);
  }
});

test("three houses look to the front and four in from the sides, and the spots get shared out", () => {
  const spots = new Set();
  for (const seed of SEEDS) {
    const { houses, trees, loose } = layout(seed);
    assert.deepEqual(houses.map((h) => h.face), ["+z", "+z", "+z", "+x", "-x", "+x", "-x"]);
    assert.ok(houses[3].x + houses[3].w < 0 && houses[4].x > 0, `seed ${seed}`);
    assert.deepEqual(houses.map((h) => h.id).sort(), ["about", "arcade", "blog", "certificates", "visitors", "wardrobe", "work"]);
    assert.ok(trees.length >= 20 && loose.length === 10, `seed ${seed}: ${trees.length} trees, ${loose.length} bricks`);
    const [left, middle, right] = houses;
    const deep = (h) => h.z + h.d / 2;
    assert.ok(deep(right) - deep(left) >= 5 && deep(middle) - deep(right) >= 5, `seed ${seed}: three different depths`);
    spots.add(houses.map((h) => h.id).join());
  }
  assert.ok(spots.size > 30, `${spots.size} different arrangements`);
});

test("from the start, every door can be walked to, and no loose brick starts in the way", () => {
  for (const seed of SEEDS) {
    const { houses, trees, loose } = layout(seed);
    const land = terrain(seed);
    const seen = new Set(["0,16"]);
    const queue = [[0, 16]];
    for (const [x, z] of queue)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [x + dx, z + dz];
        if (seen.has(`${next}`) || land.blocked(...next)) continue;
        seen.add(`${next}`);
        queue.push(next);
      }
    for (const h of houses) {
      const [ox, oz] = h.face === "+z" ? [0, 1] : [h.face === "+x" ? 1 : -1, 0];
      const door = [h.x + h.w / 2 + ox * (h.w / 2 + 2.5), h.z + h.d / 2 + oz * (h.d / 2 + 2.5)].map(Math.round);
      assert.ok(seen.has(`${door}`), `seed ${seed}: ${h.id} door at ${door}`);
    }
    for (const [x, z] of trees) assert.ok(land.blocked(x + 2, z + 2), `seed ${seed}: tree at ${x}, ${z}`);
    for (const [x, z, w, d] of loose) {
      assert.ok(!land.taken(x, 0, z, w, d), `seed ${seed}: ${x}, ${z}`);
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) assert.equal(land.surface(x + i + 0.5, z + j + 0.5), 0, `seed ${seed}: ${x}, ${z}`);
    }
  }
});
