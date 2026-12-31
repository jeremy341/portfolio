// Things to do in town: a brick pile to smash and build back as something else, and a skateboard.
import * as THREE from "three";
import { play } from "../brick-sound";
import { motionAllowed } from "../motion";
import { MODELS, PLOT, type Piece } from "./builds";
import { brickMesh, plastic, H } from "./town";

interface Land {
  surface(x: number, z: number): number;
  studded(x: number, z: number): boolean;
  blocked(x: number, z: number): boolean;
}

/** A flat, empty, studded patch for the pile, as near the start as there is one. */
function plot(land: Land) {
  for (let reach = 0; reach < 30; reach++)
    for (let dx = -reach; dx <= reach; dx++)
      for (const dz of [-reach, reach]) {
        const x = 6 + dx;
        const z = 18 + dz;
        const y = land.surface(x + 0.5, z + 0.5);
        let free = true;
        for (let i = -1; free && i <= PLOT.w; i++)
          for (let j = -1; free && j <= PLOT.d; j++)
            free = land.studded(x + i + 0.5, z + j + 0.5) && !land.blocked(x + i + 0.5, z + j + 0.5) && Math.abs(land.surface(x + i + 0.5, z + j + 0.5) - y) < 0.01;
        if (free) return { x, y, z };
      }
  return null;
}

const FLY = 0.7; // seconds thrown apart
const WAIT = 0.6; // lying about
const GAP = 0.22; // between one brick going back and the next
const HOP = 0.35; // a brick's way back
const COLOURS = ["red", "blue", "yellow", "white", "red", "blue", "yellow", "white"];

export function pile(scene: THREE.Scene, land: Land) {
  const at = plot(land);
  const names = Object.keys(MODELS) as (keyof typeof MODELS)[];
  let model = 0;
  const long = (p: Piece) => Math.max(p[3], p[4]);
  // The same eight bricks serve every model, so they are handed out by size.
  const slots = (pieces: Piece[]) => {
    const byLevel = [...pieces].sort((a, b) => a[1] - b[1]);
    return [...byLevel.filter((p) => long(p) === 4), ...byLevel.filter((p) => long(p) === 2)];
  };
  const place = (p: Piece) => ({
    at: new THREE.Vector3(at!.x + p[0] + p[3] / 2, at!.y + p[1] * H, at!.z + p[2] + p[4] / 2),
    turn: p[3] > p[4] ? Math.PI / 2 : 0,
    level: p[1],
  });
  const bricks = at
    ? slots(MODELS[names[0]]).map((p, i) => {
        const group = brickMesh(scene, 2, long(p), COLOURS[i]);
        const to = place(p);
        group.position.copy(to.at);
        group.rotation.y = to.turn;
        return { group, from: to, out: to, to };
      })
    : [];
  let time = -1; // since the smash; negative while it stands
  let landed = 0;
  const lerp = (brick: (typeof bricks)[number], a: typeof brick.to, b: typeof brick.to, k: number, lift: number) => {
    brick.group.position.lerpVectors(a.at, b.at, k);
    brick.group.position.y += lift * Math.sin(Math.PI * k);
    brick.group.rotation.y = a.turn + (b.turn - a.turn) * k;
    brick.group.rotation.x = 0;
  };
  return {
    centre: at && new THREE.Vector3(at.x + PLOT.w / 2, at.y, at.z + PLOT.d / 2),
    get busy() {
      return time >= 0;
    },
    /** The top of what stands at a point, or 0. */
    top(x: number, z: number) {
      if (!at || time >= 0) return 0;
      let top = 0;
      for (const [px, level, pz, w, d] of MODELS[names[model]])
        if (x > at.x + px - 0.4 && x < at.x + px + w + 0.4 && z > at.z + pz - 0.4 && z < at.z + pz + d + 0.4)
          top = Math.max(top, at.y + (level + 1) * H);
      return top;
    },
    smash() {
      if (!at || time >= 0) return false;
      model = (model + 1) % names.length;
      const next = slots(MODELS[names[model]]).map(place);
      bricks.forEach((brick, i) => {
        const turn = (i / bricks.length) * Math.PI * 2 + Math.random();
        const far = 4 + Math.random() * 4;
        const x = at.x + PLOT.w / 2 + Math.sin(turn) * far;
        const z = at.z + PLOT.d / 2 + Math.cos(turn) * far;
        brick.from = brick.to;
        brick.out = { at: new THREE.Vector3(x, land.surface(x, z), z), turn: Math.random() * Math.PI, level: 0 };
        brick.to = next[i];
      });
      // Bottom bricks go back first, so nothing is ever built on air.
      time = 0;
      landed = 0;
      play("break");
      return true;
    },
    update(dt: number) {
      if (time < 0) return;
      time += motionAllowed() ? dt : 99;
      const held = Math.floor(time * 15) / 15; // held poses, as in a brick film
      const order = [...bricks].sort((a, b) => a.to.level - b.to.level);
      let done = 0;
      order.forEach((brick, i) => {
        const back = held - FLY - WAIT - i * GAP;
        if (back <= 0) lerp(brick, brick.from, brick.out, Math.min(1, held / FLY), 5);
        else {
          lerp(brick, brick.out, brick.to, Math.min(1, back / HOP), 3);
          if (back >= HOP) done++;
        }
      });
      if (done > landed) (landed = done), play("snap", 0.8, 0, 0.9 + done * 0.03);
      if (done === bricks.length) {
        for (const brick of bricks) lerp(brick, brick.to, brick.to, 1, 0);
        time = -1;
      }
    },
  };
}

/** A skateboard: a deck with two studs at each end and four wheels, sized for a figure's two feet. */
export function skateboard() {
  const board = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, colour: string, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, plastic(colour));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    board.add(mesh);
  };
  add(new THREE.BoxGeometry(2, 0.25, 4), "red", 0, 0.45, 0);
  for (const end of [-1, 1]) {
    add(new THREE.CylinderGeometry(1, 1, 0.25, 20, 1, false, end > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), "red", 0, 0.45, end * 2);
    add(new THREE.BoxGeometry(1.4, 0.15, 0.4), "grey", 0, 0.27, end * 1.7);
    for (const side of [-1, 1]) add(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 14).rotateZ(Math.PI / 2), "black", side * 0.75, 0.28, end * 1.7);
  }
  board.visible = false;
  return board;
}
/** How far the board lifts whoever stands on it. */
export const DECK = 0.57;
