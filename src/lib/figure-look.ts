// A visitor's own figure: what can be chosen, and how the choice is remembered. Every colour on
// offer is one the part was really made in (src/lib/figure-colours.json, from Rebrickable's data).
// The printed faces are LEGO's prints, though not every print was made on every skin colour.
import colours from "./figure-colours.json";

export const HAIRS = ["79688", "87995", "3901", "62810", "6093", "62711", "92081", "none"] as const;
export const FACES = ["3626bpsf", "3626bp0d", "3626bp83", "3626cpnj"] as const;

export interface Look {
  skin: string;
  face: (typeof FACES)[number];
  hair: (typeof HAIRS)[number];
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
  glasses: false,
};

/** Keeps a choice to real parts and colours, whatever was stored or asked for. */
export function valid(look: Partial<Look>): Look {
  const made = { ...START, ...look };
  const colour = (list: Swatch[], value: string, fallback: string) => (list.some(([, c]) => c === value) ? value : fallback);
  if (!HAIRS.includes(made.hair)) made.hair = START.hair;
  if (!FACES.includes(made.face)) made.face = START.face;
  const hairs = swatches.hair[made.hair] ?? [];
  made.hairColour = colour(hairs, made.hairColour, hairs[0]?.[1] ?? START.hairColour);
  made.skin = colour(swatches.skin, made.skin, START.skin);
  made.torso = colour(swatches.torso, made.torso, START.torso);
  made.legs = colour(swatches.legs, made.legs, START.legs);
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
