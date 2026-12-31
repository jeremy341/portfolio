// How the skateboard rolls, steered the way skating games do it: push, carve left or right,
// brake. It gathers speed with each push and carries on by itself. No 3D code here.
export interface Ride {
  speed: number; // studs a second
  heading: number; // radians, 0 towards +z
  turn: number; // radians a second, positive is left
  pushing: boolean;
  braking: boolean;
  cycle: number; // how far into the pushing foot's rhythm
}
export interface Steer {
  push: boolean;
  brake: boolean;
  steer: number; // -1 right to 1 left
}
export const MAX = 19;
export const PUSH_EVERY = 0.65; // seconds from one kick to the next
/** The part of each push in which the foot is driving. */
export const KICK = 0.6;
const PUSH = 24; // studs a second, every second, at the middle of a kick
const BRAKE = 24;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const still = (heading: number): Ride => ({ speed: 0, heading, turn: 0, pushing: false, braking: false, cycle: 0 });

export function drive(ride: Ride, { push, brake, steer }: Steer, dt: number) {
  // Sharp when slow, wide when fast, and it eases into the turn.
  const most = 3.3 - (ride.speed / MAX) * 1.4;
  ride.turn += (steer * most - ride.turn) * (1 - Math.exp(-dt * 9));
  ride.heading = wrap(ride.heading + ride.turn * dt);
  ride.braking = brake && ride.speed > 0.5;
  ride.pushing = push && !brake && ride.speed < MAX * 0.85;
  if (ride.pushing) {
    ride.cycle += dt;
    const part = (ride.cycle / PUSH_EVERY) % 1;
    if (part < KICK) ride.speed += PUSH * Math.sin((part / KICK) * Math.PI) * dt;
  } else ride.cycle = 0;
  if (brake) ride.speed -= BRAKE * dt;
  // Rolling resistance: slight while the foot keeps it going, a little more when left alone.
  ride.speed = ride.speed * Math.exp(-(push ? 0.08 : 0.35) * dt) - (push ? 0 : 0.5 * dt);
  ride.speed = Math.max(0, Math.min(MAX, ride.speed));
}
