// How many sides a ground stud needs to look round, given how big it is on the screen.
export const RADIUS = 0.3;
/** Finest first. */
export const SIDES = [32, 24, 18, 14] as const;
/** The most a flat side may stray from a true circle, in dots of the screen. */
const STRAY = 0.25;
/** A patch is judged from its middle, but its nearest stud is closer than that. */
const PATCH = 12;

/** From how far off each of SIDES is enough. `scale` is the screen's height in dots over the
 *  tangent of half the camera's angle of view: a bigger or sharper screen needs more sides. */
export function fromDistances(scale: number) {
  return SIDES.map((sides, i) => (i ? (RADIUS * scale * (1 - Math.cos(Math.PI / sides))) / (2 * STRAY) + PATCH : 0));
}
