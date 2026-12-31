// Where a smashed brick can really come to rest: square to the studs, flat on what is under the
// whole of it, and never inside the ground or another brick.

/** A brick lying still: its footprint on the grid, and how high its top is. */
export type Lying = { x0: number; x1: number; z0: number; z1: number; top: number };

/** The nearest such place to (x, z) for a brick `w` by `d` studs and `h` high. Clear ground is
 *  taken if there is some close by; failing that, on top of bricks that carry all of it. */
export function settle(x: number, z: number, w: number, h: number, d: number, ground: (x: number, z: number) => number, lying: Lying[], reach = 6) {
  const [wide, deep] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(d))];
  const at = (x0: number, z0: number) => {
    let low = Infinity;
    let high = -Infinity;
    let bare = true;
    for (let i = 0; i < wide; i++)
      for (let j = 0; j < deep; j++) {
        const [cx, cz] = [x0 + i + 0.5, z0 + j + 0.5];
        let top = ground(cx, cz);
        for (const b of lying) if (cx > b.x0 && cx < b.x1 && cz > b.z0 && cz < b.z1 && b.top > top) (top = b.top), (bare = false);
        low = Math.min(low, top);
        high = Math.max(high, top);
      }
    return { x0, z0, high, bare, flat: high - low < 0.05 };
  };
  const [sx, sz] = [Math.round(x - wide / 2), Math.round(z - deep / 2)];
  let stacked: ReturnType<typeof at> | undefined;
  let found: ReturnType<typeof at> | undefined;
  // Ring by ring outwards from where it landed.
  for (let r = 0; r <= reach && !found; r++)
    for (let i = -r; i <= r && !found; i++)
      for (let j = -r; j <= r && !found; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const spot = at(sx + i, sz + j);
        if (spot.flat && spot.bare) found = spot;
        else if (spot.flat) stacked ??= spot;
      }
  const spot = found ?? stacked ?? at(sx, sz);
  const box: Lying = { x0: spot.x0, x1: spot.x0 + wide, z0: spot.z0, z1: spot.z0 + deep, top: spot.high + h };
  return { x: spot.x0 + wide / 2, y: spot.high + h / 2, z: spot.z0 + deep / 2, box };
}
