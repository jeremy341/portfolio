import assert from "node:assert/strict";
import { test } from "node:test";
import { drive, MAX } from "../src/scripts/world/skate-drive.ts";

const run = (ride, want, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) drive(ride, want, 0.05);
};

test("the skateboard gathers speed, coasts, brakes and turns gradually", () => {
  const ride = { speed: 0, heading: 0, turn: 0, pushing: false };
  run(ride, { x: 0, z: 1 }, 3);
  assert.equal(ride.speed, MAX);
  run(ride, null, 0.5);
  assert.ok(ride.speed > MAX * 0.7 && ride.speed < MAX, "rolls on when nothing is held");
  drive(ride, { x: 1, z: 0 }, 0.05);
  assert.ok(ride.heading > 0 && ride.heading < 0.2, "can't turn on the spot at speed");
  run(ride, { x: -Math.sin(ride.heading), z: -Math.cos(ride.heading) }, 0.2);
  assert.ok(ride.speed < MAX * 0.7, "holding back brakes");
  run(ride, null, 30);
  assert.equal(ride.speed, 0);
});
