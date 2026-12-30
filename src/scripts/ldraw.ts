// Loads any part by its number from a public copy of the LDraw Parts Library (CC BY 4.0), for
// visitors who type a code into the creator. Nothing is fetched unless they do.
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const LIBRARY = "https://raw.githubusercontent.com/gkjohnson/ldraw-parts-library/master/complete/ldraw/";

const files = new Map<string, Promise<string | null>>();
const get = (path: string) => {
  let file = files.get(path);
  if (!file) files.set(path, (file = fetch(LIBRARY + path).then((r) => (r.ok ? r.text() : null))));
  return file;
};
const sub = async (name: string) => (await get(`parts/${name}`)) ?? (await get(`p/${name}`));

export interface Part {
  /** The library's own name for it, such as "Minifig Cap". */
  name: string;
  /** Triangles by LDraw colour number; "16" is the part's main colour. */
  colours: Map<string, THREE.BufferGeometry>;
}

export async function loadPart(number: string): Promise<Part | null> {
  const first = await get(`parts/${number}.dat`);
  if (!first) return null;
  // A moved part only points at its new number.
  const moved = /^0 ~Moved to (\S+)/.exec(first);
  if (moved) return loadPart(moved[1]);
  const out = new Map<string, number[]>();
  const walk = async (text: string, matrix: THREE.Matrix4, inverted: boolean, colour: string, depth: number) => {
    if (depth > 12) return;
    let clockwise = false;
    let invertNext = false;
    for (const line of text.split("\n")) {
      const p = line.trim().split(/\s+/);
      if (p[0] === "0" && p[1] === "BFC") {
        if (p.includes("INVERTNEXT")) invertNext = true;
        else if (p.includes("CW")) clockwise = true;
        else if (p.includes("CCW")) clockwise = false;
      } else if (p[0] === "1") {
        const [x, y, z, a, b, c, d, e, f, g, h, i] = p.slice(2, 14).map(Number);
        const child = new THREE.Matrix4().set(a, b, c, x, d, e, f, y, g, h, i, z, 0, 0, 0, 1);
        const name = p.slice(14).join(" ").toLowerCase().replaceAll("\\", "/");
        const inside = await sub(name);
        if (inside) await walk(inside, matrix.clone().multiply(child), inverted !== invertNext, p[1] === "16" ? colour : p[1], depth + 1);
        invertNext = false;
      } else if (p[0] === "3" || p[0] === "4") {
        const corners = Array.from({ length: Number(p[0]) }, (_, k) =>
          new THREE.Vector3(Number(p[2 + k * 3]), Number(p[3 + k * 3]), Number(p[4 + k * 3])).applyMatrix4(matrix));
        const flip = (clockwise !== inverted) !== matrix.determinant() < 0;
        const key = p[1] === "16" ? colour : p[1];
        if (!out.has(key)) out.set(key, []);
        for (const triangle of [[0, 1, 2], [0, 2, 3]].slice(0, corners.length - 2)) {
          for (const k of flip ? [...triangle].reverse() : triangle) out.get(key)!.push(...corners[k].toArray());
        }
      }
    }
  };
  await walk(first, new THREE.Matrix4(), false, "16", 0);
  const colours = new Map<string, THREE.BufferGeometry>();
  for (const [key, points] of out) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    colours.set(key, toCreasedNormals(geometry, 0.6));
  }
  return { name: first.split("\n")[0].replace(/^0\s+/, "").trim(), colours };
}

/** The library's colour numbers, as hex. */
export async function palette() {
  const table: Record<string, string> = {};
  for (const [, code, value] of ((await get("LDConfig.ldr")) ?? "").matchAll(/!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+(#[0-9A-Fa-f]{6})/g)) {
    table[code] = value;
  }
  return table;
}
