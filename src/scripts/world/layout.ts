// Where every brick of the town goes. No 3D code here, so a test can check that each brick
// is held by another: studs under it or a brick clutching it from above, down to the ground.
import { letters } from "../brick-builds.ts";

export const H = 1.2; // a brick is this tall where a stud pitch is 1
export const PLATE = 0.4;
export type Brick = {
  x: number; y: number; z: number; w: number; h: number; d: number; c: string;
  studs: boolean;
  /** A sloped roof brick, named for the side it falls to, or the ridge along x or along z. */
  slope?: "-z" | "+z" | "-x" | "+x" | "ridge" | "ridge-z";
  /** A fitting inside an opening or on a face (glass, frames, signs): drawn, not load-bearing. */
  fit?: boolean;
  /** Part of a house's front door, which swings open. */
  door?: boolean;
  /** The thing it is part of, which can be smashed as one. */
  of?: string;
  /** The LEGO part number, where the size alone doesn't say it. A fitting's extra boxes have none. */
  part?: string;
};
/** Which way a front door looks. */
export type Face = "+z" | "+x" | "-x";
/** A house and the ground it covers: w along x, d along z. */
export type House = { id: string; x: number; z: number; w: number; d: number; top: number; face: Face };

export const SIZE = { x: 72, z: 60 };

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
/** A brick lying about, to pick up: x, z, width, depth, colour. */
export type Lying = [number, number, number, number, string];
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
  const kind = b.slope?.startsWith("ridge") ? "ridge" : b.slope ? "slope" : b.h === H ? "brick" : b.h !== PLATE ? "" : b.studs ? "plate" : "tile";
  return SIZES[kind]?.[`${Math.min(b.w, b.d)}x${Math.max(b.w, b.d)}`];
}

/** The wall the name is set into: its front row of studs. */
export const NAME_Z = -42;

/** Small seeded dice, so one load's plan is the same for everything that reads it. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where a house can stand: its middle, how far a load may nudge it, and the way it looks. Three
 *  look to the front (back left, forward in the middle, halfway back on the right)
 *  and one in from each side. */
const SPOTS: { x: number; z: number; dx: number; dz: number; face: Face }[] = [
  { x: -40, z: -24, dx: 4, dz: 2, face: "+z" },
  { x: 1, z: -3, dx: 6, dz: 2, face: "+z" },
  { x: 40, z: -14, dx: 4, dz: 2, face: "+z" },
  { x: -50, z: 30, dx: 4, dz: 8, face: "+x" },
  { x: 46, z: 36, dx: 5, dz: 10, face: "-x" },
  // Two more, further out, looking in.
  { x: -63, z: -5, dx: 2, dz: 3, face: "+x" },
  { x: 63, z: 0, dx: 2, dz: 3, face: "-x" },
];
const HOUSES = ["work", "about", "blog", "visitors", "wardrobe", "certificates", "arcade"] as const;

/** The town. The houses swap spots and shift a little with the seed. */
export function layout(seed = 1) {
  const roll = dice(seed);
  const between = (low: number, high: number) => low + Math.floor(roll() * (high - low + 1));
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
    const small = w < 12; // a booth: one plate under it, and no windows
    if (small) add(x, 0, z, 10, PLATE, 6, "tan");
    else for (const [px, long] of [[0, 12], [12, 10]]) for (const pz of [0, 6]) add(x - 1 + px, 0, z - 1 + pz, long, PLATE, 6, "tan");
    const door = Math.floor(w / 2) - 2;
    const windows = small ? [] : [2, w - 6];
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
      const turn = windows.length && n >= 1 && n < 4 ? 0 : n % 2 === 0 ? 1 : 0;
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
  /** The ground that is spoken for: x from, x to, z from, z to. */
  const used: [number, number, number, number][] = [[-48, 48, NAME_Z - 1, NAME_Z + 3], [-12, 12, -SIZE.z, NAME_Z - 1]]; // the name, and the desk behind it
  const free = (x0: number, x1: number, z0: number, z1: number) =>
    used.every(([a, b, c, d]) => x1 <= a || x0 >= b || z1 <= c || z0 >= d);

  // Every house is built with its front on +z. One that looks east or west is then turned a
  // quarter about its back left corner, roof bricks and all.
  const house = (id: string, x: number, z: number, w: number, d: number, face: Face, build: () => number) => {
    const from = bricks.length;
    const top = build();
    if (face !== "+z") {
      const east = face === "+x";
      for (const b of bricks.slice(from)) {
        const [bx, bz] = [b.x - x, b.z - z];
        b.x = x + (east ? bz : d - bz - b.d);
        b.z = z + (east ? w - bx - b.w : bx);
        [b.w, b.d] = [b.d, b.w];
        if (b.slope === "ridge") b.slope = "ridge-z";
        else if (b.slope === "+z") b.slope = face;
        else if (b.slope === "-z") b.slope = east ? "-x" : "+x";
      }
    }
    const turned = face !== "+z";
    const made = { id, x, z, w: turned ? d : w, d: turned ? w : d, top, face };
    houses.push(made);
    // Its own ground, with the plinth and whatever stands beside it.
    const own = bricks.slice(from).filter((b) => b.y < 6);
    used.push([
      Math.min(...own.map((b) => b.x)), Math.max(...own.map((b) => b.x + b.w)),
      Math.min(...own.map((b) => b.z)), Math.max(...own.map((b) => b.z + b.d)),
    ]);
  };
  const plans: Record<(typeof HOUSES)[number], { w: number; d: number; build: (x: number, z: number) => number }> = {
    // A workshop with a flat roof of long plates and a screen built on top.
    work: {
      w: 20,
      d: 10,
      build(x, z) {
        const top = walls(x, z, 20, 10, 7, "blue");
        for (let at = 0; at < 20; at += 2) add(x + at, top, z, 2, PLATE, 10, "dark");
        const code = ["KKKKKKKKKK", "KKNNNNCCKK", "KKYYYYYYKK", "KKCCCCRRKK", "KKNNNNNNKK", "KKKKKKKKKK"];
        let below = new Set<number>();
        const paint: Record<string, string> = { K: "black", N: "green", C: "sky", Y: "yellow", R: "red" };
        [...code].reverse().forEach((line, i) => (below = row(x + 5, top + PLATE + i * H, z + 3, [...line].map((k) => paint[k]), 1, below)));
        return top + PLATE + code.length * H;
      },
    },
    // My house.
    about: { w: 20, d: 10, build: (x, z) => roof(x, z, 20, 10, walls(x, z, 20, 10, 7, "white"), "red", "white") },
    // A little newsroom with a giant pencil beside it.
    blog: {
      w: 20,
      d: 10,
      build(x, z) {
        const top = roof(x, z, 20, 10, walls(x, z, 20, 10, 7, "yellow"), "dark", "yellow");
        ["black", "tan", ...Array<string>(9).fill("yellow"), "grey", "red"].forEach((c, n) => add(x + 21, H * n, z + 4, 2, H, 2, c));
        return top;
      },
    },
    // The showcase of everyone who has moved in: a flat roof with a trophy built on it.
    visitors: {
      w: 20,
      d: 10,
      build(x, z) {
        const top = walls(x, z, 20, 10, 7, "white");
        for (let at = 0; at < 20; at += 2) add(x + at, top, z, 2, PLATE, 10, "dark");
        const cup = ["KKYYYYYYKK", "KKYYYYYYKK", "KKKKYYKKKK", "KKKKYYKKKK", "KKYYYYYYKK"];
        let below = new Set<number>();
        [...cup].reverse().forEach((line, i) => (below = row(x + 5, top + PLATE + i * H, z + 3, [...line].map((k) => (k === "Y" ? "yellow" : "black")), 1, below)));
        return top + PLATE + cup.length * H;
      },
    },
    // Where the certificates are: red walls, a gable and a slate roof.
    certificates: { w: 20, d: 10, build: (x, z) => roof(x, z, 20, 10, walls(x, z, 20, 10, 7, "red"), "dark", "red") },
    // The arcade, for the game I made: a flat roof with a die on its sign.
    arcade: {
      w: 20,
      d: 10,
      build(x, z) {
        const top = walls(x, z, 20, 10, 7, "green");
        for (let at = 0; at < 20; at += 2) add(x + at, top, z, 2, PLATE, 10, "dark");
        const die = ["WWWWWWWWWW", "WWRRWWWWWW", "WWWWRRWWWW", "WWWWWWRRWW", "WWWWWWWWWW"];
        let below = new Set<number>();
        const paint: Record<string, string> = { W: "white", R: "red" };
        [...die].reverse().forEach((line, i) => (below = row(x + 5, top + PLATE + i * H, z + 3, [...line].map((k) => paint[k]), 1, below)));
        return top + PLATE + die.length * H;
      },
    },
    // A changing booth, much smaller than the houses.
    wardrobe: { w: 10, d: 6, build: (x, z) => roof(x, z, 10, 6, walls(x, z, 10, 6, 7, "blue"), "red", "blue") },
  };

  const order = [...HOUSES];
  for (let i = order.length - 1; i > 0; i--) {
    const j = between(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  SPOTS.forEach((spot, i) => {
    const { w, d, build } = plans[order[i]];
    const [fw, fd] = spot.face === "+z" ? [w, d] : [d, w];
    const x = Math.round(spot.x - fw / 2) + between(-spot.dx, spot.dx);
    const z = Math.round(spot.z - fd / 2) + between(-spot.dz, spot.dz);
    house(order[i], x, z, w, d, spot.face, () => build(x, z));
  });

  // Paths, in squares of two studs: a square in the middle, and from every door the easiest
  // way there, which wanders a little and joins any path it meets.
  const laid = new Set<string>();
  const clear = (i: number, j: number) =>
    Math.abs(2 * i + 1) < SIZE.x - 3 && Math.abs(2 * j + 1) < SIZE.z - 3 && free(2 * i, 2 * i + 2, 2 * j, 2 * j + 2);
  const lay = (i: number, j: number) => clear(i, j) && laid.add(`${i},${j}`);
  for (let i = -4; i < 4; i++) for (let j = 5; j < 11; j++) lay(i, j);
  const rough = new Map<string, number>();
  const step = (i: number, j: number) => {
    const key = `${i},${j}`;
    if (laid.has(key)) return 0.4;
    if (!rough.has(key)) rough.set(key, 1 + roll() * 2.5);
    return rough.get(key)!;
  };
  for (const h of houses) {
    const [ox, oz] = h.face === "+z" ? [0, 1] : [h.face === "+x" ? 1 : -1, 0];
    // The first square in front of the door that nothing stands on.
    let px = h.x + h.w / 2 + (ox * h.w) / 2 + ox;
    let pz = h.z + h.d / 2 + (oz * h.d) / 2 + oz;
    while (!clear(Math.floor(px / 2), Math.floor(pz / 2))) (px += ox), (pz += oz);
    const start = `${Math.floor(px / 2)},${Math.floor(pz / 2)}`;
    const cost = new Map([[start, 0]]);
    const came = new Map<string, string>();
    const queue: [number, string][] = [[0, start]];
    let end = start;
    while (queue.length) {
      let best = 0;
      for (let n = 1; n < queue.length; n++) if (queue[n][0] < queue[best][0]) best = n;
      const [sofar, key] = queue.splice(best, 1)[0];
      const [i, j] = key.split(",").map(Number);
      if (i >= -4 && i < 4 && j >= 5 && j < 11) {
        end = key;
        break;
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = `${i + di},${j + dj}`;
        if (!clear(i + di, j + dj)) continue;
        const total = sofar + step(i + di, j + dj);
        if (total >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, total);
        came.set(next, key);
        queue.push([total, next]);
      }
    }
    const way = [end];
    while (came.has(way[0])) way.unshift(came.get(way[0])!);
    for (const key of way) {
      const [i, j] = key.split(",").map(Number);
      // Three squares wide, along and across, wherever there is room.
      for (const di of [-1, 0, 1]) for (const dj of [-1, 0, 1]) lay(i + di, j + dj);
    }
  }
  const squares = [...laid].map((key) => key.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (let n = 0; n < squares.length; n++) {
    const [i, j] = squares[n];
    const long = i % 2 === 0 && squares[n + 1]?.[0] === i + 1 && squares[n + 1][1] === j;
    add(2 * i, 0, 2 * j, long ? 4 : 2, PLATE, 2, (Math.floor(i / 2) + j) % 2 ? "grey" : "dark", { studs: false });
    if (long) n++;
  }
  for (const [i, j] of squares) used.push([2 * i, 2 * i + 2, 2 * j, 2 * j + 2]);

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
  const wall = bricks.length;
  lines.forEach((colours, n) => (below = row(-Math.floor(width / 2), n * H, NAME_Z, colours, 2, below)));
  // Too big to smash in one go: it comes apart a stretch at a time.
  for (const b of bricks.slice(wall)) b.of = `name${Math.floor((b.x + b.w / 2 + SIZE.x) / 12)}`;

  /** Tries random places until enough of them are free. */
  const scatter = (count: number, x: number, z0: number, z1: number, w: number, d: number, gap: number) => {
    const found: [number, number][] = [];
    for (let tries = 0; found.length < count && tries < 4000; tries++) {
      const at: [number, number] = [between(-x, x - w), between(z0, z1 - d)];
      if (!free(at[0] - gap, at[0] + w + gap, at[1] - gap, at[1] + d + gap)) continue;
      used.push([at[0], at[0] + w, at[1], at[1] + d]);
      found.push(at);
    }
    return found;
  };
  // A tree's crown is six studs square; x and z are one stud in from its corner.
  const trees = scatter(26, SIZE.x - 3, 3 - SIZE.z, SIZE.z - 3, 6, 6, 1).map(([x, z]) => [x + 1, z + 1] as [number, number]);
  for (const [t, [x, z]] of trees.entries()) {
    const from = bricks.length;
    for (let n = 0; n < 3; n++) add(x + 1, n * H, z + 1, 2, H, 2, "brown");
    for (let at = -1; at < 5; at += 2) add(x - 1, H * 3, z + at, 6, H, 2, "green");
    for (const at of [0, 2]) add(x + at, H * 4, z, 2, H, 4, "green");
    add(x + 1, H * 5, z + 1, 2, H, 2, "green");
    for (const b of bricks.slice(from)) b.of = `tree${t}`;
  }
  const loose: Lying[] = [];
  for (const [w, colour] of [[4, "red"], [2, "yellow"], [4, "blue"], [2, "green"], [4, "white"], [2, "red"], [4, "yellow"], [2, "blue"], [4, "green"], [2, "black"]] as const)
    for (const [x, z] of scatter(1, 26, -4, 44, w, 2, 1)) loose.push([x, z, w, 2, colour]);
  scatter(24, SIZE.x - 4, 4 - SIZE.z, SIZE.z - 4, 1, 1, 1).forEach(([x, z], i) => {
    add(x, 0, z, 1, PLATE, 1, "green", { of: `flower${i}` });
    add(x, PLATE, z, 1, PLATE, 1, ["red", "yellow", "white"][i % 3], { of: `flower${i}` });
  });

  return { ground, bricks, houses, trees, loose };
}

/** Where a brick has studs on top, as the back left corner of each. A sloped one keeps only the
 *  row on its high side. */
export function studCells(b: Brick): [number, number][] {
  if (!b.studs) return [];
  const cells: [number, number][] = [];
  for (let i = 0; i < b.w; i++)
    for (let j = 0; j < Math.ceil(b.d); j++) {
      if (b.slope === "+z" ? j : b.slope === "-z" ? !j : b.slope === "+x" ? i : b.slope === "-x" ? !i : false) continue;
      cells.push([b.x + i, b.z + j]);
    }
  return cells;
}

/** Bricks that nothing holds: not reachable from the ground through studs clicked together. */
export function unconnected(bricks: Brick[]) {
  const built = bricks.filter((b) => !b.fit);
  const clicks = (under: Brick, over: Brick) =>
    Math.abs(under.y + under.h - over.y) < 0.02 &&
    studCells(under).some(([x, z]) => x + 1 > over.x && x < over.x + over.w && z + 1 > over.z && z < over.z + over.d);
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
