// The small details of a real brick, with our own name on it: studs stamped JERRY where the
// maker's name would be, and the underside, with its thin walls and clutch tubes.
// Sizes are a real brick's, in stud pitches (1 = 8 mm).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const STUD = { radius: 0.3, height: 0.22 };
const WALL = 0.15; // 1.2 mm
const ROOF = 0.125; // 1 mm
const TUBE = { outer: 0.407, inner: 0.3 }; // 6.51 mm and 4.8 mm across
const PIN = 0.19; // 3 mm across, under bricks one stud wide

let stamp: { map: THREE.Texture; bump: THREE.Texture } | undefined;
function lettering() {
  const draw = (ground: string, ink: string, shade?: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const g = canvas.getContext("2d")!;
    g.fillStyle = ground;
    g.fillRect(0, 0, 128, 128);
    g.font = "900 34px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (shade) (g.fillStyle = shade), g.fillText("JERRY", 66, 68);
    g.fillStyle = ink;
    g.fillText("JERRY", 64, 65);
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    texture.center.set(0.5, 0.5);
    texture.rotation = -Math.PI / 2; // reads upright from the front
    return texture;
  };
  stamp ??= { map: draw("#ececec", "#ffffff", "#a9a9a9"), bump: draw("#000", "#fff") };
  stamp.map.colorSpace = THREE.SRGBColorSpace;
  return stamp;
}

const caps = new WeakMap<THREE.Material, THREE.Material>();
/** For a stud's cylinder: plain plastic round the side, the stamped name on top. */
export function studded(plastic: THREE.MeshStandardMaterial) {
  let cap = caps.get(plastic);
  if (!cap) {
    const made = plastic.clone() as THREE.MeshStandardMaterial;
    const { map, bump } = lettering();
    Object.assign(made, { map, bumpMap: bump, bumpScale: 1.4 });
    caps.set(plastic, (cap = made));
  }
  return [plastic, cap, plastic];
}

/** A stud that is round however close: its top is a square cut to a circle, its wall eight flat
 *  sides tucked under it. 18 triangles. Goes with `roundCap`. */
export function roundStud() {
  const wall = new THREE.CylinderGeometry(STUD.radius, STUD.radius, STUD.height, 8, 1, true);
  // The wall takes its colour from a plain spot of the stamp, inside the circle.
  const uv = wall.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.2, 0.2);
  const top = new THREE.PlaneGeometry(STUD.radius * 2, STUD.radius * 2).rotateX(-Math.PI / 2).translate(0, STUD.height / 2, 0);
  return mergeGeometries([wall, top]);
}

let disc: THREE.Texture | undefined;
const rounded = new WeakMap<THREE.Material, THREE.Material>();
export function roundCap(plastic: THREE.MeshStandardMaterial) {
  let made = rounded.get(plastic);
  if (!made) {
    if (!disc) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#000";
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(64, 64, 63.5, 0, Math.PI * 2);
      g.fill();
      disc = new THREE.CanvasTexture(canvas);
      disc.anisotropy = 8;
    }
    const cap = (studded(plastic)[1] as THREE.MeshStandardMaterial).clone();
    Object.assign(cap, { alphaMap: disc, alphaTest: 0.5, alphaToCoverage: true });
    rounded.set(plastic, (made = cap));
  }
  return made;
}

/** A hollow brick, centred on its middle: roof, four walls and the tubes that grip the studs
 *  of whatever is underneath. Studs are not included. */
export function hollow(w: number, h: number, d: number) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (x: number, y: number, z: number, at: [number, number, number]) => parts.push(new THREE.BoxGeometry(x, y, z).translate(...at));
  const [width, depth] = [w - 0.025, d - 0.025];
  box(width, ROOF, depth, [0, h / 2 - ROOF / 2, 0]);
  const tall = h - ROOF;
  const low = -ROOF / 2;
  for (const side of [-1, 1]) {
    box(width, tall, WALL, [0, low, side * (depth / 2 - WALL / 2)]);
    box(WALL, tall, depth - WALL * 2, [side * (width / 2 - WALL / 2), low, 0]);
  }
  if (w > 1 && d > 1) {
    const ring = [[TUBE.inner, 0], [TUBE.outer, 0], [TUBE.outer, tall], [TUBE.inner, tall], [TUBE.inner, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    for (let i = 1; i < w; i++)
      for (let j = 1; j < d; j++) parts.push(new THREE.LatheGeometry(ring, 10).translate(i - w / 2, -h / 2, j - d / 2));
  } else
    for (let i = 1; i < Math.max(w, d); i++) {
      const along = i - Math.max(w, d) / 2;
      parts.push(new THREE.CylinderGeometry(PIN, PIN, tall, 8).translate(w > 1 ? along : 0, low, w > 1 ? 0 : along));
    }
  // The lathe and the boxes shade differently, so each face keeps its own corners.
  return mergeGeometries(parts.map((part) => part.toNonIndexed()));
}
