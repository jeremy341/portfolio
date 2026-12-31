import assert from "node:assert/strict";
import { test } from "node:test";
import { drive, still, MAX } from "../src/scripts/world/skate-drive.ts";

const run = (ride, input, seconds) => {
  for (let t = 0; t < seconds; t += 0.02) drive(ride, { push: false, brake: false, steer: 0, ...input }, 0.02);
};

test("the skateboard gathers speed, carves, coasts and brakes", () => {
  const ride = still(0);
  run(ride, { push: true }, 6);
  assert.ok(ride.speed > MAX * 0.75 && ride.speed <= MAX, "pushing builds up speed");
  const fast = ride.speed;
  run(ride, {}, 0.5);
  assert.ok(ride.speed > fast * 0.7 && ride.speed < fast, "rolls on when nothing is held");
  run(ride, { steer: 1 }, 0.3);
  assert.ok(ride.heading > 0.2 && ride.heading < 1, "left is a positive turn, in an arc");
  run(ride, { brake: true }, 0.4);
  assert.ok(ride.braking && ride.speed < fast * 0.5, "the brake bites");
  run(ride, {}, 30);
  assert.equal(ride.speed, 0);
});
