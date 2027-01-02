// What the town is like underfoot, per stud cell: how high, smooth or studded, and whether
// something stands there. No 3D code here, so tests can check it.
import { H, PLATE, SIZE, layout, type Brick } from "./layout.ts";

const HEAD = 5.5; // bricks starting higher than this pass over a figure

/** `gone` names what is smashed just now, which nothing bumps into. */
export function terrain(seed?: number, gone: ReadonlySet<string> = new Set()) {
  const { ground, bricks } = layout(seed);
  const flat = new Map<string, { top: number; studs: boolean }>();
  const solid: Brick[] = [];
  const key = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const b of [...ground, ...bricks]) {
    if (b.of?.startsWith("flower")) continue; // too small to stand on
    if (b.y >= 0 && b.y + b.h <= 1) {
      for (let x = Math.floor(b.x); x < b.x + b.w; x++)
        for (let z = Math.floor(b.z); z < b.z + b.d; z++) {
          const under = flat.get(key(x, z));
          if (!under || b.y + PLATE > under.top) flat.set(key(x, z), { top: b.y + PLATE, studs: b.studs });
        }
    } else if (b.y + b.h > 1 && b.y < HEAD) solid.push(b);
  }
  const filled = new Map<string, (string | undefined)[]>();
  for (const b of solid)
    for (let x = Math.floor(b.x + 0.01); x < b.x + b.w - 0.01; x++)
      for (let z = Math.floor(b.z + 0.01); z < b.z + b.d - 0.01; z++) {
        const cell = `${x},${z}`;
        (filled.get(cell) ?? filled.set(cell, []).get(cell)!).push(b.of);
      }
  const there = (of?: string) => !of || !gone.has(of);

  return {
    /** The top of the plates or tiles at a point, without the studs on them. */
    surface: (x: number, z: number) => flat.get(key(x, z))?.top ?? 0,
    studded: (x: number, z: number) => flat.get(key(x, z))?.studs ?? true,
    /** Whether a figure standing here would be inside something, or off the island. */
    blocked(x: number, z: number) {
      if (Math.abs(x) > SIZE.x - 2 || Math.abs(z) > SIZE.z - 2) return true;
      for (const dx of [-0.9, 0, 0.9]) for (const dz of [-0.9, 0, 0.9]) if (filled.get(key(x + dx, z + dz))?.some(there)) return true;
      return false;
    },
    /** Whether a brick put here would pass through part of the town. */
    taken: (x: number, y: number, z: number, w: number, d: number) =>
      Math.abs(x + w / 2) > SIZE.x - 2 ||
      Math.abs(z + d / 2) > SIZE.z - 2 ||
      solid.some((b) => there(b.of) && b.x < x + w - 0.01 && b.x + b.w > x + 0.01 && b.z < z + d - 0.01 && b.z + b.d > z + 0.01 && b.y < y + H - 0.01 && b.y + b.h > y + 0.01),
  };
}
