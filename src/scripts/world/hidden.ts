// What no camera can ever see, so that it needn't be drawn. Only what can neither move nor be
// smashed counts, as anything else might one day get out of the way.
import { PLATE, studCells, type Brick } from "./layout.ts";

const solid = (b: Brick) => !b.of && !b.door;
const level = (y: number) => Math.round(y / PLATE);
export const studKey = (x: number, y: number, z: number) => `${x},${level(y)},${z}`;

/** Studs shut in while the doors are: those on the floors of the houses. */
export function sealedStuds(bricks: Brick[]) {
  const walls = bricks.filter((b) => !b.of);
  const filled = new Set<string>();
  for (const b of walls)
    for (let x = Math.floor(b.x); x < b.x + b.w - 0.01; x++)
      for (let z = Math.floor(b.z); z < b.z + b.d - 0.01; z++)
        for (let y = level(b.y); y < level(b.y + b.h); y++) filled.add(`${x},${y},${z}`);
  const least = (of: (b: Brick) => number) => walls.reduce((n, b) => Math.min(n, of(b)), Infinity);
  const x0 = Math.floor(least((b) => b.x)) - 1;
  const x1 = -Math.floor(least((b) => -b.x - b.w)) + 1;
  const z0 = Math.floor(least((b) => b.z)) - 1;
  const z1 = -Math.floor(least((b) => -b.z - b.d)) + 1;
  const sky = -least((b) => -level(b.y + b.h)) + 2;
  // All the air that can be got to from the open sky.
  const air = new Set<string>();
  const todo: [number, number, number][] = [[x0, sky, z0]];
  while (todo.length) {
    const [x, y, z] = todo.pop()!;
    const key = `${x},${y},${z}`;
    if (x < x0 || x > x1 || y < 0 || y > sky || z < z0 || z > z1 || air.has(key) || filled.has(key)) continue;
    air.add(key);
    todo.push([x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]);
  }
  const sealed = new Set<string>();
  for (const b of walls)
    for (const [x, z] of studCells(b)) {
      const y = b.y + b.h;
      const key = studKey(x, y, z);
      if (!filled.has(key) && !air.has(key)) sealed.add(key);
    }
  return sealed;
}

export type Side = { axis: 0 | 1 | 2; way: -1 | 1 };

/** The faces of a brick that one neighbour covers whole. (Two sharing a face would leave a
 *  groove between them to peep through, so that doesn't count.) */
export function buried(b: Brick, neighbours: Brick[]): Side[] {
  if (!solid(b) || b.slope || b.fit) return [];
  const from = (of: Brick) => [of.x, of.y, of.z];
  const to = (of: Brick) => [of.x + of.w, of.y + of.h, of.z + of.d];
  const near = 0.001;
  const sides: Side[] = [];
  for (const axis of [0, 1, 2] as const)
    for (const way of [-1, 1] as const) {
      const face = (way < 0 ? from(b) : to(b))[axis];
      const across = [0, 1, 2].filter((a) => a !== axis);
      const covered = neighbours.some(
        (o) =>
          o !== b && solid(o) && !o.slope && !o.fit &&
          Math.abs((way < 0 ? to(o) : from(o))[axis] - face) < near &&
          across.every((a) => from(o)[a] <= from(b)[a] + near && to(o)[a] >= to(b)[a] - near),
      );
      if (covered) sides.push({ axis, way });
    }
  return sides;
}
