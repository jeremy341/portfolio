// A visitor's own figure: what can be chosen, and how the choice is remembered. Every colour on
// offer is one the part was really made in (src/lib/figure-colours.json, from Rebrickable's data).
// The printed faces are LEGO's prints, though not every print was made on every skin colour.
import colours from "./figure-colours.json";

export const HAIRS = ["79688", "87995", "3901", "62810", "6093", "62711", "92081", "none"] as const;
export const FACES = ["3626bpsf", "3626bp0d", "3626bp83", "3626cpnj"] as const;

export interface Look {
  skin: string;
  /** One of FACES or HAIRS, or a part number a visitor typed in. */
  face: string;
  hair: string;
  /** A printed torso typed in by number; empty for a plain one. */
  print: string;
  hairColour: string;
  torso: string;
  legs: string;
  glasses: boolean;
}

const KEY = "brick-me";
type Swatch = string[];
const hex = (list: Swatch[], name: string) => list.find(([n]) => n === name)![1];

export const swatches = colours as unknown as {
  skin: Swatch[];
  torso: Swatch[];
  legs: Swatch[];
  hair: Record<string, Swatch[]>;
};

export const START: Look = {
  skin: hex(swatches.skin, "Yellow"),
  face: "3626bp0d",
  hair: "3901",
  hairColour: hex(swatches.hair["3901"], "Black"),
  torso: hex(swatches.torso, "Red"),
  legs: hex(swatches.legs, "Blue"),
  print: "",
  glasses: false,
};

const NUMBER = /^[0-9]{2,7}[a-z0-9]{0,8}$/;
const HEX = /^#[0-9a-f]{6}$/;

/** Keeps a stored or asked-for choice to something that can be built. Colours come from the
 *  swatches or from LEGO's element codes, so any well-formed one is kept. */
export function valid(look: Partial<Look>): Look {
  const made = { ...START, ...look };
  const colour = (value: string, fallback: string) => (HEX.test(value) ? value : fallback);
  const builtIn = (HAIRS as readonly string[]).includes(made.hair);
  if (!builtIn && !NUMBER.test(made.hair)) made.hair = START.hair;
  if (!(FACES as readonly string[]).includes(made.face) && !NUMBER.test(made.face)) made.face = START.face;
  if (!NUMBER.test(made.print)) made.print = "";
  const hairs = swatches.hair[made.hair];
  // Each built-in hair only comes in the colours it was made in.
  if (hairs && !hairs.some(([, c]) => c === made.hairColour)) made.hairColour = hairs[0][1];
  made.hairColour = colour(made.hairColour, START.hairColour);
  made.skin = colour(made.skin, START.skin);
  made.torso = colour(made.torso, START.torso);
  made.legs = colour(made.legs, START.legs);
  made.glasses = Boolean(made.glasses);
  return made;
}

export function savedLook(): Look | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return stored ? valid(stored) : null;
  } catch {
    return null;
  }
}

export function saveLook(look: Look | null) {
  try {
    if (look) localStorage.setItem(KEY, JSON.stringify(look));
    else localStorage.removeItem(KEY);
  } catch {}
}
