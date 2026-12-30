// What a typed code stands for, and fetching the shapes a saved figure needs.
import type * as THREE from "three";
import { PRINT } from "./figure";
import { loadPart, palette } from "./ldraw";
import type { Look } from "../lib/figure-look";

type Shapes = Record<string, THREE.BufferGeometry>;
const names = new Map<string, string>();
export const partName = (number: string) => names.get(number) ?? number;

let elements: Promise<Record<string, [string, string]>> | undefined;
/** LEGO's element codes (a part in one colour) for minifigure parts. */
const table = (): Promise<Record<string, [string, string]>> => (elements ??= fetch("/lego/elements.json").then((r) => r.json()));

export async function coloursOf(part: string): Promise<string[]> {
  return [...new Set(Object.values(await table()).filter(([number]) => number === part).map(([, colour]) => colour))];
}

/** Puts a part's shapes among the others; false if the library doesn't have it. */
export async function ensure(shapes: Shapes, number: string) {
  if (shapes[number] && names.has(number)) return true;
  const part = await loadPart(number);
  const main = part?.colours.get("16");
  if (!part || !main) return false;
  Object.assign(PRINT, await palette());
  names.set(number, part.name);
  shapes[number] = main;
  for (const [colour, geometry] of part.colours) if (colour !== "16") shapes[`${number}:${colour}`] = geometry;
  return true;
}

export type Found = { change: Partial<Look>; slot: "hair" | "face" | "top" | "legs"; name: string } | { problem: "unknown" | "other" };

/** Reads an element code (6 or 7 digits) or a part number, and says where it goes. */
export async function find(shapes: Shapes, typed: string): Promise<Found> {
  const code = typed.trim().toLowerCase().replace(/\.dat$/, "");
  if (!/^[0-9]{2,7}[a-z0-9]{0,8}$/.test(code)) return { problem: "unknown" };
  const element = (await table())[code];
  const number = element?.[0] ?? code;
  const colour = element?.[1];
  // Plain body parts: the code only tells the colour.
  if (colour && number === "973") return { change: { torso: colour, print: "" }, slot: "top", name: "973" };
  if (colour && (number === "3815" || number === "970c00")) return { change: { legs: colour }, slot: "legs", name: number };
  if (colour && number === "3820") return { change: { skin: colour }, slot: "face", name: number };
  if (colour && (number === "3626b" || number === "3626c")) return { change: { skin: colour }, slot: "face", name: number };
  if (!(await ensure(shapes, number))) return { problem: "unknown" };
  const name = partName(number);
  if (/^Minifig Head\b/i.test(name)) return { change: { face: number, ...(colour && { skin: colour }) }, slot: "face", name };
  if (/^Minifig Torso/i.test(name)) return { change: { print: number, ...(colour && { torso: colour }) }, slot: "top", name };
  if (/^Minifig.*\b(Hair|Helmet|Headdress|Headwear|Headgear|Hat|Cap|Hood)\b/i.test(name)) return { change: { hair: number, ...(colour && { hairColour: colour }) }, slot: "hair", name };
  return { problem: "other" };
}

/** Fetches whatever a saved look uses beyond the built-in parts. */
export async function fetchFor(shapes: Shapes, look: Look | null) {
  if (!look) return look;
  const made = { ...look };
  const missing = async (number: string) => number && number !== "none" && !shapes[number] && !(await ensure(shapes, number).catch(() => false));
  if (await missing(made.hair)) made.hair = "none";
  if (await missing(made.face)) made.face = "3626bp0d";
  if (await missing(made.print ?? "")) made.print = "";
  return made;
}
