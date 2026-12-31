// What a figure is made of, for anyone who wants to build it from real bricks. Colour names and
// numbers are Rebrickable's (lego-colours.json). Printed parts carry LDraw's number, which
// shops don't always share, so only the numbers checked against the catalogue are marked.
import colours from "./lego-colours.json" with { type: "json" };
import type { Look } from "./figure-look";

export const CHECKED = new Set(["3626c", "3815", "3816", "3817", "3818", "3819", "3820", "79688", "87995", "3901", "62810", "6093", "62711", "92081"]);

export type Slot = "hair" | "head" | "face" | "torso" | "armRight" | "armLeft" | "hand" | "hips" | "legRight" | "legLeft" | "glasses";
export interface Row {
  slot: Slot;
  part: string;
  quantity: number;
  colour: string;
  colourId: number | null;
  hex: string;
  checked: boolean;
}

const known = colours as unknown as Record<string, [number, string]>;

export function partsList(look: Look): Row[] {
  const row = (slot: Slot, part: string, hex: string, quantity = 1): Row => {
    const found = known[hex.toLowerCase()];
    return { slot, part, quantity, hex, colour: found?.[1] ?? hex, colourId: found?.[0] ?? null, checked: CHECKED.has(part) };
  };
  return [
    ...(look.hair !== "none" ? [row("hair", look.hair, look.hairColour)] : []),
    row("head", "3626c", look.skin),
    row("face", look.face, look.skin),
    row("torso", look.print || "973", look.torso),
    row("armRight", "3818", look.torso),
    row("armLeft", "3819", look.torso),
    row("hand", "3820", look.skin, 2),
    row("hips", "3815", look.legs),
    row("legRight", "3816", look.legs),
    row("legLeft", "3817", look.legs),
    ...(look.glasses ? [row("glasses", "", "#05131d")] : []),
  ];
}

/** Rebrickable's import format. Only rows it can be sure to read. */
export const toCsv = (rows: Row[]) =>
  ["Part,Color,Quantity", ...rows.filter((r) => r.checked && r.colourId !== null).map((r) => `${r.part},${r.colourId},${r.quantity}`)].join("\n") + "\n";
