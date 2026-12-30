import { test } from "node:test";
import assert from "node:assert/strict";
import { HOLE, seatNear } from "../src/scripts/world/seat.ts";

const stud = (value) => Math.abs((((value % 1) + 1) % 1) - 0.5) < 1e-9;
const open = () => false;

test("sitting drops both leg holes onto studs, whichever way the figure faces", () => {
  for (const facing of [0.2, 1.4, 3.3, -1.7]) {
    const seat = seatNear(() => 0, open, { x: 2.37, y: 0.3, z: -4.81 }, facing);
    const ahead = [Math.sin(seat.heading), Math.cos(seat.heading)].map(Math.round);
    for (const side of [-0.5, 0.5]) {
      assert.ok(stud(seat.x + ahead[0] * HOLE + ahead[1] * side), `x, facing ${facing}`);
      assert.ok(stud(seat.z + ahead[1] * HOLE - ahead[0] * side), `z, facing ${facing}`);
    }
    assert.ok(Math.hypot(seat.x - 2.37, seat.z + 4.81) < 1.5, "it stays close by");
  }
});

test("it never sits half on a step or where something is in the way", () => {
  const step = (x, z) => (z > 2 ? 1.2 : 0);
  const seat = seatNear(step, open, { x: 0.2, y: 0.3, z: 1.6 }, 0);
  assert.ok(step(0, seat.z + HOLE) === seat.y && seat.z + HOLE < 2, "the legs stay off the edge");
  assert.equal(seatNear(() => 0, () => true, { x: 0, y: 0.3, z: 0 }, 0), null);
});
