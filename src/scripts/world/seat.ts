// Where a figure can sit. In studs (1 = the pitch of the baseplate): the two holes in the backs
// of its legs are one stud apart and 0.9 ahead of the hip, and each has to drop onto a stud.
// Studs sit at half numbers, so the hip centre lands on a whole number across and the figure
// faces square to the grid. No 3D code here, so a test can check it.
export const HOLE = 0.9; // hip axle to the leg holes, ahead
export const UNDER = 0.45; // hip axle above the surface the legs rest on

export interface Seat {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export function seatNear(
  surfaceAt: (x: number, z: number) => number,
  blocked: (x: number, z: number) => boolean,
  from: { x: number; y: number; z: number },
  facing: number,
  // How far ahead of the hip the two studs are: the legs' holes when sitting, 0 for the feet.
  reach = HOLE,
): Seat | null {
  const heading = Math.round(facing / (Math.PI / 2)) * (Math.PI / 2);
  const ahead = [Math.round(Math.sin(heading)), Math.round(Math.cos(heading))];
  const across = [ahead[1], -ahead[0]];
  const lengthwise = ahead[0] ? 0 : 1; // the axis the figure faces along: x or z
  const at = [from.x, from.z];
  const spots: number[][] = [];
  for (let a = -3; a <= 3; a++)
    for (let b = -3; b <= 3; b++) {
      const spot = [Math.round(at[0]) + a, Math.round(at[1]) + b];
      // Along the facing axis the holes, not the hip, sit on the half numbers.
      spot[lengthwise] = Math.floor(at[lengthwise]) + [a, b][lengthwise] + 0.5 - reach * ahead[lengthwise];
      spots.push(spot);
    }
  spots.sort((p, q) => Math.hypot(p[0] - at[0], p[1] - at[1]) - Math.hypot(q[0] - at[0], q[1] - at[1]));

  for (const [x, z] of spots) {
    const point = (forward: number, side: number) =>
      [x + ahead[0] * forward + across[0] * side, z + ahead[1] * forward + across[1] * side] as const;
    const y = surfaceAt(...point(reach, 0.5));
    if (Math.abs(surfaceAt(...point(reach, -0.5)) - y) > 0.01 || Math.abs(y - from.y) > 0.8) continue;
    // Nothing may stick up into the hips or the legs.
    if ([-0.4, 0, 0.45].some((f) => [-0.5, 0.5].some((s) => surfaceAt(...point(f, s)) > y + 0.01))) continue;
    if (blocked(x, z) || blocked(...point(reach, 0))) continue;
    return { x, y, z, heading };
  }
  return null;
}
