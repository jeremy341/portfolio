import assert from "node:assert/strict";
import { test } from "node:test";
import { drive, still, MAX } from "../src/scripts/world/skate-drive.ts";

const run = (ride, input, seconds) => {
  for (let t = 0; t < seconds; t += 0.02) drive(ride, { push: false, brake: false, steer: 0, ...input }, 0.02);
};

test("holding push doesn't make the stance flicker", () => {
  const ride = still(0);
  let changed = 0;
  let last = 0;
  for (let t = 0; t < 30; t += 1 / 60) {
    const was = ride.pushing;
    drive(ride, { push: true, brake: false, steer: 0 }, 1 / 60);
    if (ride.pushing !== was) {
      if (changed++) assert.ok(t - last > 0.6, "each stance is held for a while");
      last = t;
    }
  }
  assert.ok(changed < 20);
});

test("the skateboard gathers speed, carves, coasts and brakes", () => {
  const ride = still(0);
  run(ride, { push: true }, 6);
  assert.ok(ride.speed > MAX * 0.55 && ride.speed <= MAX, "pushing builds up speed, and keeps it");
  const fast = ride.speed;
  run(ride, {}, 0.5);
  assert.ok(ride.speed > fast * 0.7 && ride.speed < fast, "rolls on when nothing is held");
  run(ride, { steer: 1 }, 0.3);
  assert.ok(ride.heading > 0.2 && ride.heading < 1, "left is a positive turn, in an arc");
  run(ride, { brake: true }, 0.25);
  assert.ok(ride.braking && ride.speed < fast * 0.5, "the brake bites");
  run(ride, {}, 30);
  assert.equal(ride.speed, 0);
});
