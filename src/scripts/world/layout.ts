// Where every brick of the town goes. No 3D code here, so a test can check that each brick
// is held by another: studs under it or a brick clutching it from above, down to the ground.
import { letters } from "../brick-builds.ts";

export const H = 1.2; // a brick is this tall where a stud pitch is 1
export const PLATE = 0.4;
export type Brick = {
  x: number; y: number; z: number; w: number; h: number; d: number; c: string;
  studs: boolean;
  /** A sloped roof brick, falling towards the back or the front, or the ridge along the top. */
  slope?: "-z" | "+z" | "ridge";
  /** A fitting inside an opening or on a face (glass, frames, signs): drawn, not load-bearing. */
  fit?: boolean;
  /** Part of a house's front door, which swings open. */
  door?: boolean;
  /** The LEGO part number, where the size alone doesn't say it. A fitting's extra boxes have none. */
  part?: string;
};
export type House = { id: string; x: number; z: number; w: number; d: number; top: number };

export const SIZE = { x: 60, z: 48 };

/**
 * Fills a stretch of wall the way a builder would: as few bricks as possible, no single stud
 * unless there is no other way, and no joint right above a joint of the course below.
 */
export function split(from: number, to: number, below: ReadonlySet<number> = new Set()): [number, number][] {
  const best: { cost: number; bricks: [number, number][] }[] = [{ cost: 0, bricks: [] }];
  for (let end = 1; end <= to - from; end++)
    for (let long = 1; long <= Math.min(4, end); long++) {
      const before = best[end - long];
      const cost = before.cost + 1 + (long === 1 ? 100 : 0) + (end < to - from && below.has(from + end) ? 10 : 0);
      if (!best[end] || cost < best[end].cost) best[end] = { cost, bricks: [...before.bricks, [from + end - long, long]] };
    }
  return best[Math.max(0, to - from)].bricks;
}
export const TREES = [
  [-34, 12], [29, 14], [-23, 16], [19, 16], [-33, -20], [29, -20],
  [-52, -30], [46, -28], [-48, -4], [50, 14], [-50, 30], [44, 32], [-26, 36], [22, 36], [-8, -40], [12, -42], [-40, -38], [34, -36],
] as const;
/** Bricks lying about, to pick up: x, z, width, depth, colour. */
export const LOOSE: [number, number, number, number, string][] = [
  [-12, 14, 4, 2, "red"], [-9, 18, 2, 2, "yellow"], [8, 13, 4, 2, "blue"], [12, 17, 2, 2, "green"],
  [6, 20, 4, 2, "white"], [-6, 19, 2, 2, "red"], [-20, 12, 4, 2, "yellow"], [27, 2, 2, 2, "blue"],
  [-31, 3, 4, 2, "green"], [13, 20, 2, 2, "black"],
];
// LEGO part numbers by size (short side x long side), for bricks, plates, tiles and roof slopes.
const SIZES: Record<string, Record<string, string>> = {
  brick: { "1x1": "3005", "1x2": "3004", "1x3": "3622", "1x4": "3010", "1x6": "3009", "2x2": "3003", "2x3": "3002", "2x4": "3001", "2x6": "2456" },
  plate: { "1x1": "3024", "2x10": "3832", "6x10": "3033", "6x12": "3028" },
  tile: { "1x2": "3069b", "2x2": "3068b", "2x3": "26603", "2x4": "87079" },
  slope: { "2x2": "3039", "2x4": "3037" },
  ridge: { "2x2": "3043", "2x4": "3041" },
};

/** The real part a brick stands for, or undefined if LEGO makes no such thing. */
export function partOf(b: Brick) {
  if (b.part) return b.part;
  const kind = b.slope === "ridge" ? "ridge" : b.slope ? "slope" : b.h === H ? "brick" : b.h !== PLATE ? "" : b.studs ? "plate" : "tile";
  return SIZES[kind]?.[`${Math.min(b.w, b.d)}x${Math.max(b.w, b.d)}`];
}

/** The wall the name is set into: its front row of studs. */
export const NAME_Z = -24;

export function layout() {
  const bricks: Brick[] = [];
  const add = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, extra: Partial<Brick> = {}) =>
    void bricks.push({ x, y, z, w, h, d, c, studs: true, ...extra });
  const fit = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    add(x, y, z, w, h, d, c, { studs: false, fit: true });

  // The ground: two layers of 6 x 12 plates, laid across each other so that they lock.
  const ground: Brick[] = [];
  for (let x = -SIZE.x; x < SIZE.x; x += 12)
    for (let z = -SIZE.z; z < SIZE.z; z += 6) ground.push({ x, y: -PLATE, z, w: 12, h: PLATE, d: 6, c: "grass", studs: true });
  for (let x = -SIZE.x; x < SIZE.x; x += 6)
    for (let z = -SIZE.z; z < SIZE.z; z += 12) ground.push({ x, y: -PLATE * 2, z, w: 6, h: PLATE, d: 12, c: "brown", studs: true });

  // Paths: smooth tiles clicked onto the baseplate, every other row shifted.
  const path = (x0: number, z0: number, width: number, depth: number) => {
    for (let row = 0; row * 2 < depth; row++) {
      for (let at = 0; at < width; ) {
        const long = Math.min(at === 0 && row % 2 ? 2 : 4, width - at);
        add(x0 + at, 0, z0 + row * 2, long, PLATE, 2, (row + Math.floor((at + 2) / 4)) % 2 ? "grey" : "dark", { studs: false });
        at += long;
      }
    }
  };
  path(-26, 5, 52, 6);
  path(-3, 11, 6, 16);
  path(-3, -1, 6, 6);
  path(-25, 1, 6, 4);
  path(19, 1, 6, 4);
  // The new ground: a street across the front and a square where visitors can gather.
  path(-45, 22, 42, 6);
  path(3, 22, 40, 6);
  path(-13, 28, 10, 12);
  path(3, 28, 10, 12);
  path(-3, 27, 6, 12);
  path(43, 1, 6, 22); // to the Wardrobe

  // One row of bricks from a list of colours, each run of a colour filled like a wall.
  const row = (x: number, y: number, z: number, colours: string[], depth: number, below: Set<number>) => {
    const joints = new Set<number>();
    for (let at = 0; at < colours.length; ) {
      let end = at + 1;
      while (end < colours.length && colours[end] === colours[at]) end++;
      for (const [from, long] of split(at, end, below)) {
        add(x + from, y, z, long, H, depth, colours[at]);
        joints.add(from + long);
      }
      at = end;
    }
    return joints;
  };

  // A house: walls in running bond, a 1 x 4 x 6 door, two 1 x 4 x 3 windows, and over the door two bricks with studs on the side that hold the sign. The
  // openings leave two studs to each corner and between them; beside the windows the front wall
  // owns the corner, so no 1 x 1 is needed.
  const walls = (x: number, z: number, w: number, d: number, courses: number, c: string) => {
    for (const [px, long] of [[0, 12], [12, 10]]) for (const pz of [0, 6]) add(x - 1 + px, 0, z - 1 + pz, long, PLATE, 6, "tan");
    const door = Math.floor(w / 2) - 2;
    const windows = [2, w - 6];
    // The joints of the course below, for each of the four walls.
    const joints = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()];
    const run = (wall: number, from: number, to: number, place: (at: number, long: number) => void, next: Set<number>) => {
      for (const [at, long] of split(from, to, joints[wall])) {
        place(at, long);
        next.add(at).add(at + long);
      }
    };
    for (let n = 0; n < courses; n++) {
      const y = PLATE + n * H;
      // The walls take turns at the corners, except beside the windows.
      const turn = n >= 1 && n < 4 ? 0 : n % 2 === 0 ? 1 : 0;
      // Openings in the front wall, and the bricks that bridge them: [from, to, part].
      const open: [number, number][] = [];
      const lintels: [number, number, string?][] = [];
      if (n < 6) open.push([door, door + 4]);
      if (n === 6) lintels.push([door - 2, door + 2, "30414"], [door + 2, door + 6, "30414"]);
      for (const at of windows) {
        if (n >= 1 && n < 4) open.push([at, at + 4]);
      }
      const gaps = [...open, ...lintels].sort((a, b) => a[0] - b[0]);
      const next = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()];
      let from = turn;
      for (const [start, end] of [...gaps, [w - turn, w - turn] as [number, number]]) {
        run(0, from, Math.min(start, w - turn), (at, long) => add(x + at, y, z + d - 1, long, H, 1, c), next[0]);
        from = Math.max(from, end);
      }
      for (const [start, end, part] of lintels) {
        add(x + start, y, z + d - 1, end - start, H, 1, c, { part });
        next[0].add(start).add(end);
      }
      run(1, turn, w - turn, (at, long) => add(x + at, y, z, long, H, 1, c), next[1]);
      [x, x + w - 1].forEach((side, i) => run(2 + i, 1 - turn, d - 1 + turn, (at, long) => add(side, y, z + at, 1, H, long, c), next[2 + i]));
      joints.splice(0, 4, ...next);
    }
    // A fitting is one real part; its other boxes are the details of its shape.
    const box = (part: string | undefined, bx: number, by: number, bz: number, bw: number, bh: number, bd: number, colour: string) =>
      add(bx, by, bz, bw, bh, bd, colour, { studs: false, fit: true, part });
    const front = z + d;
    for (const at of windows) {
      const [left, bottom, high] = [x + at, PLATE + H, H * 3];
      box("60603", left + 0.2, bottom + 0.2, front - 0.6, 3.6, high - 0.4, 0.1, "glass");
      [[0, 0, 4, 0.3], [0, high - 0.3, 4, 0.3], [0, 0, 0.3, high], [3.7, 0, 0.3, high], [1.28, 0, 0.18, high], [2.54, 0, 0.18, high], [0, high / 2, 4, 0.2]].forEach(
        ([fx, fy, fw, fh], i) => box(i ? undefined : "60594", left + fx, bottom + fy, front - 0.55, fw, fh, 0.45, "white"),
      );
    }
    const left = x + door;
    const hung = bricks.length;
    [[0, 0.3, 0, H * 6], [3.7, 0.3, 0, H * 6], [0, 4, H * 6 - 0.3, 0.3]].forEach(([fx, fw, fy, fh], i) =>
      box(i ? undefined : "60596", left + fx, PLATE + fy, front - 0.8, fw, fh, 0.7, "white"),
    );
    box("60623", left + 0.3, PLATE, front - 0.7, 3.4, H * 6 - 0.3, 0.3, "brown");
    for (const [px, py] of [[0.7, 3.6], [2.1, 3.6], [0.7, 5.2], [2.1, 5.2]]) box(undefined, left + px, PLATE + py, front - 0.42, 1.2, 1.3, 0.08, "glass");
    box(undefined, left + 3, PLATE + 2.6, front - 0.4, 0.4, 0.4, 0.2, "brown");
    // Everything from the door panel on swings; the frame stays.
    for (const b of bricks.slice(hung + 3)) b.door = true;
    // The sign is a 1 x 8 tile on the side studs; town.ts draws it with its lettering.
    box("4162", left - 2, PLATE + H * 6 + 0.1, front, 8, 1, PLATE, "black");
    return PLATE + courses * H;
  };

  // A pitched roof of slope bricks. Each course steps in by one stud, so it clicks onto the
  // back row of studs of the course below; the two sides meet under a ridge.
  const roof = (x: number, z: number, w: number, d: number, y: number, c: string, wall: string) => {
    const [z0, deep] = [z, d]; // flush, so the sign below stays in view from above
    const across = (at: number, high: number, slope: Brick["slope"], n: number) => {
      for (let from = 0; from < w + 2; ) {
        const long = Math.min(from === 0 && n % 2 ? 2 : 4, w + 2 - from);
        add(x - 1 + from, high, at, long, H, 2, c, { slope, studs: slope !== "ridge" });
        from += long;
      }
    };
    const courses = (deep - 2) / 2;
    for (let n = 0; n < courses; n++) {
      across(z0 + n, y + n * H, "-z", n);
      across(z0 + deep - 2 - n, y + n * H, "+z", n);
      // The triangles at each end of the house.
      for (const side of [x, x + w - 1])
        for (const [from, long] of split(0, deep - 2 * n - 4)) add(side, y + n * H, z0 + n + 2 + from, 1, H, long, wall);
    }
    across(z0 + courses, y + courses * H, "ridge", courses);
    return y + (courses + 1) * H;
  };

  const houses: House[] = [];
  const house = (id: string, x: number, z: number, top: number) => houses.push({ id, x, z, w: 20, d: 10, top });

  // Work: a workshop with a flat roof of long plates and a screen built on top.
  {
    const top = walls(-32, -10, 20, 10, 7, "blue");
    for (let at = 0; at < 20; at += 2) add(-32 + at, top, -10, 2, PLATE, 10, "dark");
    const code = ["KKKKKKKKKK", "KKNNNNCCKK", "KKYYYYYYKK", "KKCCCCRRKK", "KKNNNNNNKK", "KKKKKKKKKK"];
    let below = new Set<number>();
    const paint: Record<string, string> = { K: "black", N: "green", C: "sky", Y: "yellow", R: "red" };
    [...code].reverse().forEach((line, i) => (below = row(-27, top + PLATE + i * H, -7, [...line].map((k) => paint[k]), 1, below)));
    house("work", -32, -10, top + PLATE + code.length * H);
  }
  // Blog: a little newsroom with a giant pencil beside it.
  {
    const top = roof(12, -10, 20, 10, walls(12, -10, 20, 10, 7, "yellow"), "dark", "yellow");
    add(33, 0, -6, 2, H, 2, "black");
    add(33, H, -6, 2, H, 2, "tan");
    for (let n = 2; n < 11; n++) add(33, H * n, -6, 2, H, 2, "yellow");
    add(33, H * 11, -6, 2, H, 2, "grey");
    add(33, H * 12, -6, 2, H, 2, "red");
    house("blog", 12, -10, top);
  }
  // The Wardrobe: where visitors dress a figure of their own, with a T-shirt built on the roof.
  {
    const top = walls(36, -10, 20, 10, 7, "white");
    for (let at = 0; at < 20; at += 2) add(36 + at, top, -10, 2, PLATE, 10, "dark");
    const shirt = ["WWRRWWRRWW", "RRRRRRRRRR", "RRRRRRRRRR", "WWRRRRRRWW", "WWRRRRRRWW", "WWRRRRRRWW"];
    let below = new Set<number>();
    [...shirt].reverse().forEach((line, i) => (below = row(41, top + PLATE + i * H, -7, [...line].map((k) => (k === "R" ? "red" : "white")), 1, below)));
    house("wardrobe", 36, -10, top + PLATE + shirt.length * H);
  }
  // About: my house.
  house("about", -10, -13, roof(-10, -13, 20, 10, walls(-10, -13, 20, 10, 7, "white"), "red", "white"));

  // The name is built into the wall at the back, brick by brick like the rest of it.
  const name: string[][] = Array.from({ length: 7 }, () => []);
  [..."JEREMY DARKO"].forEach((letter, n) => {
    for (let line = 0; line < 7; line++) {
      if (letter === " ") name[line].push("white", "white", "white");
      else name[line].push(...[...letters[letter][line]].map((ch) => (ch === "#" ? (n < 6 ? "black" : "red") : "white")), "white");
    }
  });
  const width = name[0].length + 1;
  const plain = Array<string>(width).fill("white");
  const lines = [...Array.from({ length: 3 }, () => Array<string>(width).fill("tan")), plain, ...[...name].reverse().map((line) => ["white", ...line]), plain];
  let below = new Set<number>();
  lines.forEach((colours, n) => (below = row(-Math.floor(width / 2), n * H, NAME_Z, colours, 2, below)));

  for (const [x, z] of TREES) {
    for (let n = 0; n < 3; n++) add(x + 1, n * H, z + 1, 2, H, 2, "brown");
    for (let at = -1; at < 5; at += 2) add(x - 1, H * 3, z + at, 6, H, 2, "green");
    for (const at of [0, 2]) add(x + at, H * 4, z, 2, H, 4, "green");
    add(x + 1, H * 5, z + 1, 2, H, 2, "green");
  }
  for (const [x, z, c] of [
    [-16, 15, "red"], [16, 14, "yellow"], [-30, 19, "white"], [30, 3, "white"], [11, 1, "yellow"], [-13, 1, "white"],
    [-42, 10, "yellow"], [40, 10, "red"], [-18, 32, "white"], [17, 33, "red"], [-44, -16, "white"], [42, -14, "yellow"],
    [-2, 43, "yellow"], [36, 40, "white"], [-38, 40, "red"], [54, 6, "yellow"], [-54, 16, "white"],
  ] as const) {
    add(x, 0, z, 1, PLATE, 1, "green");
    add(x, PLATE, z, 1, PLATE, 1, c);
  }

  return { ground, bricks, houses };
}

/** The rows of a brick that have studs on top. */
export const studRows = (b: Brick) =>
  !b.studs ? [] : b.slope === "+z" ? [b.z] : b.slope === "-z" ? [b.z + 1] : Array.from({ length: Math.ceil(b.d) }, (_, i) => b.z + i);

/** Bricks that nothing holds: not reachable from the ground through studs clicked together. */
export function unconnected(bricks: Brick[]) {
  const built = bricks.filter((b) => !b.fit);
  const clicks = (under: Brick, over: Brick) =>
    Math.abs(under.y + under.h - over.y) < 0.02 &&
    studRows(under).some((z) => z + 1 > over.z && z < over.z + over.d) &&
    under.x < over.x + over.w && over.x < under.x + under.w;
  const held = new Set(built.filter((b) => b.y <= 0.001));
  const queue = [...held];
  for (let b = queue.pop(); b; b = queue.pop())
    for (const other of built)
      if (!held.has(other) && (clicks(b, other) || clicks(other, b))) {
        held.add(other);
        queue.push(other);
      }
  return built.filter((b) => !held.has(b));
}
