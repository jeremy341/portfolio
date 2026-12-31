// Figures are solid: nobody walks through anybody.
export const ELBOW_ROOM = 1.8; // studs between the middles of two figures
const HEADROOM = 4.5; // jump higher than this and you clear them

type At = { x: number; y: number; z: number };

/** Who a step from one place to another would walk into. Stepping away is always allowed, so two
 *  figures that start out overlapping can still part. */
export function bumpsInto(from: At, x: number, z: number, others: At[]) {
  return others.findIndex((other) => {
    const next = Math.hypot(other.x - x, other.z - z);
    return next < ELBOW_ROOM && next < Math.hypot(other.x - from.x, other.z - from.z) && Math.abs(from.y - other.y) < HEADROOM;
  });
}
