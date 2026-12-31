// How the skateboard rolls: it gathers speed, carries on by itself, brakes, and can only turn so
// fast. No 3D code here.
export interface Ride {
  speed: number; // studs a second
  heading: number; // radians, 0 towards +z
  turn: number; // radians a second, for the lean
  pushing: boolean;
}
export const MAX = 17;
const PUSH = 11; // studs a second, every second
const BRAKE = 30;
const TURN = 2.8;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Moves the ride on by dt, steering towards `want`, or rolling free if nothing is held. */
export function drive(ride: Ride, want: { x: number; z: number } | null, dt: number) {
  ride.pushing = false;
  ride.turn = 0;
  if (!want) {
    ride.speed = Math.max(0, ride.speed * Math.exp(-0.45 * dt) - 0.8 * dt);
    return;
  }
  const towards = Math.atan2(want.x, want.z);
  const off = wrap(towards - ride.heading);
  // Standing still it can be set down any way round.
  if (ride.speed < 0.5 && Math.abs(off) > 1.2) ride.heading = towards;
  else if (Math.abs(off) > 2.5) return void (ride.speed = Math.max(0, ride.speed - BRAKE * dt));
  else {
    ride.turn = Math.max(-TURN, Math.min(TURN, off * 6));
    ride.heading = wrap(ride.heading + ride.turn * dt);
  }
  ride.pushing = ride.speed < MAX * 0.7;
  ride.speed = Math.min(MAX, ride.speed + PUSH * dt);
}
