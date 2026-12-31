// Where a smashed brick can really come to rest: flat on what is under the whole of it, at
// whatever angle it fell, and never inside the ground or another brick. Studs hold nothing
// that isn't pressed on, so it needn't line up with them.

/** A brick lying still: its middle, half its two sides, how it is turned, and its top. */
export type Lying = { x: number; z: number; hw: number; hd: number; yaw: number; top: number };

/** The directions of a footprint's two sides. */
const sides = ({ yaw }: Lying) => [[Math.cos(yaw), -Math.sin(yaw)], [Math.sin(yaw), Math.cos(yaw)]];

/** Whether two footprints share any ground: they don't if one of their sides parts them. */
export function overlap(a: Lying, b: Lying, gap = 0.03) {
  const [au, av] = sides(a);
  const [bu, bv] = sides(b);
  return [au, av, bu, bv].every(([x, z]) => {
    const span = (of: Lying, [u, v]: number[][]) => Math.abs(u[0] * x + u[1] * z) * of.hw + Math.abs(v[0] * x + v[1] * z) * of.hd;
    return Math.abs((a.x - b.x) * x + (a.z - b.z) * z) < span(a, [au, av]) + span(b, [bu, bv]) + gap;
  });
}

/** The nearest such place to (x, z) for a brick `w` by `d` and `h` high, turned by `yaw`. Clear
 *  ground is taken if there is some close by; failing that, on top of what is already there. */
export function settle(x: number, z: number, w: number, h: number, d: number, yaw: number, ground: (x: number, z: number) => number, lying: Lying[], reach = 10, blocked: (x: number, z: number) => boolean = () => false) {
  const at = (cx: number, cz: number) => {
    const box: Lying = { x: cx, z: cz, hw: w / 2, hd: d / 2, yaw, top: 0 };
    const [u, v] = sides(box);
    let low = Infinity;
    let high = -Infinity;
    let taken = false; // by something standing there
    for (const i of [-0.9, 0, 0.9])
      for (const j of [-0.9, 0, 0.9]) {
        const [px, pz] = [cx + u[0] * i * box.hw + v[0] * j * box.hd, cz + u[1] * i * box.hw + v[1] * j * box.hd];
        const g = ground(px, pz);
        taken ||= blocked(px, pz);
        low = Math.min(low, g);
        high = Math.max(high, g);
      }
    let under = -Infinity;
    for (const other of lying) if (overlap(box, other)) under = Math.max(under, other.top);
    return { box, base: Math.max(high, under), clear: !taken && under === -Infinity && high - low < 0.05 };
  };
  let found = at(x, z);
  // Ring by ring outwards from where it landed.
  for (let r = 0.6; r <= reach && !found.clear; r += 0.6)
    for (let i = 0; i < Math.ceil(r * 8); i++) {
      const angle = (i / Math.ceil(r * 8)) * Math.PI * 2;
      const spot = at(x + Math.sin(angle) * r, z + Math.cos(angle) * r);
      if (spot.clear) {
        found = spot;
        break;
      }
    }
  found.box.top = found.base + h;
  return { x: found.box.x, y: found.base + h / 2, z: found.box.z, box: found.box };
}
