// The brick town: an island with a house for each section, shared by the walkable world and the diorama.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { letters } from "../brick-builds";

export const H = 1.2;
const C: Record<string, string> = {
  black: "#27333a", grey: "#a6abae", dark: "#646e72", white: "#f6f5f0", red: "#cf2a1b", blue: "#0a62c9",
  yellow: "#f7ce33", green: "#26894a", grass: "#54a85a", sky: "#8fd0f5", tan: "#d9bb7b", brown: "#6b4a32", road: "#80878a", glass: "#7fb4d8",
};

const WALL = ["red", "yellow", "white", "blue", "black"];

type B = { x: number; y: number; z: number; w: number; h: number; d: number; c: string; studs: boolean };

export class Bricks {
  list: B[] = [];
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: string, studs = true) {
    this.list.push({ x, y, z, w, h, d, c, studs });
    return this;
  }
  /**
   * One course of a wall along x or z, as a bricklayer would: long bricks, with every other
   * course shifted by half a brick so no joint sits above another. It skips the openings.
   */
  course(x: number, y: number, z: number, length: number, axis: "x" | "z", n: number, open: [number, number][] = [], paint?: string) {
    const shift = n % 2 ? 2 : 0;
    for (let at = 0; at < length; ) {
      const hole = open.find(([from, to]) => at >= from && at < to);
      if (hole) {
        at = hole[1];
        continue;
      }
      const joint = at + 4 - ((at + shift) % 4);
      const end = Math.min(joint, length, ...open.map(([from]) => from).filter((from) => from > at));
      const colour = paint ?? WALL[(n * 2 + Math.floor((at + shift) / 4) * 3 + Math.abs(x + z)) % WALL.length];
      this.add(axis === "x" ? x + at : x, y, axis === "z" ? z + at : z, axis === "x" ? end - at : 1, H, axis === "z" ? end - at : 1, colour);
      at = end;
    }
    return this;
  }
  /** Draws each colour and size once, and leaves out studs that something sits on. */
  build(parent: THREE.Object3D) {
    const group = new THREE.Group();
    parent.add(group);
    const taken = new Set<string>();
    for (const b of this.list)
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) taken.add(`${b.x + i},${b.y.toFixed(1)},${b.z + j}`);
    const kinds = new Map<string, B[]>();
    const studs = new Map<string, THREE.Vector3[]>();
    for (const b of this.list) {
      const key = `${b.w},${b.h},${b.d},${b.c}`;
      (kinds.get(key) ?? kinds.set(key, []).get(key)!).push(b);
      if (!b.studs) continue;
      for (let i = 0; i < b.w; i++)
        for (let j = 0; j < b.d; j++) {
          if (taken.has(`${b.x + i},${(b.y + b.h).toFixed(1)},${b.z + j}`)) continue;
          const at = new THREE.Vector3(b.x + i + 0.5, b.y + b.h + 0.1, b.z + j + 0.5);
          (studs.get(b.c) ?? studs.set(b.c, []).get(b.c)!).push(at);
        }
    }
    const matrix = new THREE.Matrix4();
    const instanced = (geometry: THREE.BufferGeometry, c: string, at: THREE.Vector3[]) => {
      const m = new THREE.InstancedMesh(geometry, plastic(c), at.length);
      at.forEach((p, i) => m.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    };
    for (const [key, list] of kinds) {
      const { w, h, d, c } = list[0];
      instanced(new RoundedBoxGeometry(w - 0.07, h - 0.04, d - 0.07, 2, 0.08), c, list.map((b) => new THREE.Vector3(b.x + w / 2, b.y + h / 2, b.z + d / 2)));
    }
    const stud = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14);
    for (const [c, at] of studs) instanced(stud, c, at);
    return group;
  }
}

const materials = new Map<string, THREE.Material>();
export function plastic(c: string) {
  let m = materials.get(c);
  if (!m) materials.set(c, (m = new THREE.MeshStandardMaterial({ color: C[c] ?? c, roughness: 0.42 })));
  return m;
}

function sign(text: string, w: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w * 80;
  canvas.height = 2 * 80;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#1b2a34";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#fff";
  g.font = "800 100px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, canvas.width / 2, 85);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map });
  const side = plastic("black");
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2, 0.4), [side, side, side, side, face, side]);
  m.castShadow = true;
  return m;
}

/** Four walls with a doorway and two windows in the front (towards +z). */
function house(b: Bricks, x: number, z: number, w: number, d: number, courses: number) {
  b.add(x - 1, 0, z - 1, w + 2, 0.4, d + 2, "tan");
  const door = Math.floor(w / 2) - 2;
  const windows = [1, w - 4];
  for (let n = 0; n < courses; n++) {
    const y = 0.4 + n * H;
    const open: [number, number][] = [];
    if (n < 5) open.push([door, door + 4]);
    if (n >= 1 && n < 4) for (const at of windows) open.push([at, at + 3]);
    // At the corners the walls take turns, which locks them together.
    const long = n % 2;
    b.course(x + long, y, z + d - 1, w - 2 * long, "x", n, open.map(([from, to]) => [from - long, to - long] as [number, number]));
    b.course(x + long, y, z, w - 2 * long, "x", n);
    b.course(x, y, z + 1 - long, d - 2 + 2 * long, "z", n);
    b.course(x + w - 1, y, z + 1 - long, d - 2 + 2 * long, "z", n);
  }
  // Windows: a white frame with a bar across, and glass set back into the wall.
  for (const at of windows) {
    const [left, bottom, high, front] = [x + at, 0.4 + H, H * 3, z + d];
    b.add(left, bottom, front - 0.75, 3, high, 0.1, "glass", false);
    for (const [fx, fy, fw, fh] of [[0, 0, 3, 0.3], [0, high - 0.3, 3, 0.3], [0, 0, 0.3, high], [2.7, 0, 0.3, high], [1.4, 0, 0.2, high], [0, high / 2, 3, 0.2]])
      b.add(left + fx, bottom + fy, front - 0.65, fw, fh, 0.5, "white", false);
  }
  // The door: a frame, the leaf set back, a small pane and a knob.
  const [left, front] = [x + door, z + d];
  for (const [fx, fw, fy, fh] of [[0, 0.35, 0, H * 5], [3.65, 0.35, 0, H * 5], [0, 4, H * 5 - 0.35, 0.35]])
    b.add(left + fx, 0.4 + fy, front - 0.8, fw, fh, 0.7, "white", false);
  b.add(left + 0.35, 0.4, front - 0.7, 3.3, H * 5 - 0.35, 0.3, "brown", false);
  b.add(left + 1, 0.4 + H * 3, front - 0.42, 2, H, 0.08, "glass", false);
  b.add(left + 2.9, 0.4 + H * 2.3, front - 0.45, 0.35, 0.35, 0.35, "yellow", false);
  return 0.4 + courses * H;
}

/** A stepped roof, laid in courses of long bricks that overlap. */
function gable(b: Bricks, x: number, z: number, w: number, d: number, y: number, c: string) {
  for (let n = 0; n * 2 < d + 2; n++) {
    const deep = d + 2 - n * 2;
    for (let row = 0; row < deep; row += 2) {
      for (let at = 0; at < w + 2; ) {
        const long = Math.min(at === 0 && (n + row / 2) % 2 ? 2 : 4, w + 2 - at);
        b.add(x - 1 + at, y + n * H, z - 1 + n + row, long, H, Math.min(2, deep - row), c);
        at += long;
      }
    }
  }
}

function tree(b: Bricks, x: number, z: number) {
  b.add(x + 1, 0, z + 1, 2, H * 3, 2, "brown");
  b.add(x - 1, H * 3, z - 1, 6, H, 6, "green").add(x, H * 4, z, 4, H, 4, "green").add(x + 1, H * 5, z + 1, 2, H, 2, "green");
}

export type Place = { id: string; box: THREE.Box3; group: THREE.Group; door: THREE.Vector3 };
export type Title = (id: string) => string;
export const TREES = [[-33, -26], [28, -27], [-34, 14], [29, 16], [-13, -27], [10, -27], [-22, 19], [17, 20]] as const;

export const SIZE = { x: 36, z: 30 };

/** The island and everything on it, centred on the origin. */
export function island(scene: THREE.Scene, titles: Title) {
  const ground = new Bricks();
  for (let x = -SIZE.x; x < SIZE.x; x += 8)
    for (let z = -SIZE.z; z < SIZE.z; z += 6) ground.add(x, -H, z, 8, H, 6, "grass");
  ground.add(-SIZE.x, -H * 4, -SIZE.z, SIZE.x * 2, H * 3, SIZE.z * 2, "brown", false);
  ground.build(scene);
  // The paths, as smooth tiles just above the studs.
  const paths = new Bricks();
  paths.add(-25, 0, 5, 50, 0.3, 6, "road", false).add(-3, 0, 11, 6, 0.3, 16, "road", false).add(-3, 0, -6, 6, 0.3, 11, "road", false);
  paths.add(-21, 0, -1, 6, 0.3, 6, "road", false).add(15, 0, -1, 6, 0.3, 6, "road", false);
  paths.build(scene);

  const scenery = new Bricks();
  for (const [x, z] of TREES) tree(scenery, x, z);
  for (const [x, z, c] of [[-10, 14, "red"], [-8, 17, "yellow"], [9, 14, "white"], [12, 17, "red"], [-30, 3, "yellow"], [30, 2, "white"], [7, -3, "yellow"], [-9, -2, "white"]] as const)
    scenery.add(x, 0, z, 1, 0.5, 1, "green").add(x, 0.5, z, 1, 0.5, 1, c);
  // The name, standing up at the back in one row.
  const sculpture = new Bricks();
  const text = "JEREMY DARKO";
  let cursor = 0;
  [...text].forEach((l, n) => {
    if (l === " ") return void (cursor += 3);
    const rows = letters[l];
    rows.forEach((row, r) => [...row].forEach((ch, i) => ch === "#" && sculpture.add(cursor + i, (rows.length - 1 - r) * H, 0, 1, H, 2, n < 6 ? "black" : "red")));
    cursor += rows[0].length + 1;
  });
  const standing = sculpture.build(scene);
  standing.scale.setScalar(0.85);
  standing.position.set((-(cursor - 1) / 2) * 0.85, H * 5 + 0.2, -23);
  // A low wall under the letters, so the roofs don't hide them.
  const half = Math.ceil(((cursor - 1) / 2) * 0.85);
  for (let n = 0; n < 5; n++) scenery.course(-half, n * H, -23, half * 2, "x", n, [], "tan");
  scenery.build(scene);

  const places: Place[] = [];
  const place = (id: string, x: number, z: number, w: number, d: number, make: (b: Bricks) => number, extra?: (g: THREE.Group, top: number) => void) => {
    const b = new Bricks();
    const top = make(b);
    const group = new THREE.Group();
    scene.add(group);
    b.build(group);
    const board = sign(titles(id).toUpperCase(), 11);
    board.position.set(x + w / 2, H * 5 + 1.4, z + d + 1.5);
    group.add(board);
    extra?.(group, top);
    places.push({ id, group, door: new THREE.Vector3(x + w / 2, 0, z + d + 2.5), box: new THREE.Box3(new THREE.Vector3(x - 0.5, 0, z - 0.5), new THREE.Vector3(x + w + 0.5, top, z + d + 0.5)) });
  };

  // Work: a workshop with a big screen on the roof.
  place("work", -25, -10, 14, 9, (b) => {
    const top = house(b, -25, -10, 14, 9, 6);
    b.add(-26, top, -11, 16, 0.5, 11, "dark");
    for (let n = 0; n < 6; n++) {
      b.add(-23, top + 0.5 + n * H, -8, 4, H, 1, "black").add(-19, top + 0.5 + n * H, -8, 4, H, 1, "black").add(-15, top + 0.5 + n * H, -8, 2, H, 1, "black");
    }
    [[1, 4, 3, "green"], [5, 4, 2, "yellow"], [2, 3, 4, "sky"], [2, 2, 3, "yellow"], [6, 2, 2, "red"], [1, 1, 5, "green"]].forEach(([i, n, w, c]) =>
      b.add(-23 + +i, top + 0.5 + +n * H, -7, +w, H, 1, String(c)));
    return top + 0.5 + H * 6;
  });

  // Blog: a little newsroom with a giant pencil beside it.
  place("blog", 11, -10, 14, 9, (b) => {
    const top = house(b, 11, -10, 14, 9, 6);
    gable(b, 11, -10, 14, 9, top, "dark");
    b.add(28, 0, -6, 2, H, 2, "black").add(28, H, -6, 2, H, 2, "tan");
    b.add(28, H * 2, -6, 2, H * 9, 2, "yellow").add(28, H * 11, -6, 2, H, 2, "grey").add(28, H * 12, -6, 2, H, 2, "red");
    return top + H * 6;
  });

  // About: my house.
  place("about", -7, -13, 14, 9, (b) => {
    const top = house(b, -7, -13, 14, 9, 6);
    gable(b, -7, -13, 14, 9, top, "red");
    b.add(2, top + H * 2, -10, 2, H * 5, 2, "dark");
    return top + H * 6;
  });
  return places;
}

export function stage(scene: THREE.Scene, holder: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  holder.prepend(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  scene.background = new THREE.Color("#bfe3f5");
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d897c, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(30, 60, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, far: 200 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.8);
  fill.position.set(-10, 12, 60);
  scene.add(fill);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 800);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = holder;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(holder);
  resize();
  return { renderer, camera, resize };
}

