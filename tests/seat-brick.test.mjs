import assert from "node:assert/strict";
import { test } from "node:test";
import { seatNear } from "../src/scripts/world/seat.ts";

test("a figure can sit on top of a loose brick", () => {
  // A 2 x 4 brick lying across x 0..2, z 0..4, its top 1.5 above the ground.
  const surface = (x, z) => (x >= 0 && x <= 2 && z >= 0 && z <= 4 ? 1.5 : 0.3);
  const seat = seatNear(surface, () => false, { x: 1, y: 1.5, z: 2 }, 0);
  assert.equal(seat.y, 1.5);
  assert.equal(seat.x, 1, "both leg holes are over the brick's two rows of studs");
  assert.ok(seat.z > 0 && seat.z < 4, "the hips are on the brick");
});
