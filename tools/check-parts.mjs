// Checks every part and colour of the home page's town against Rebrickable's catalogue of real
// LEGO, and writes the confirmed list that the tests compare the town with.
//   node tools/check-parts.mjs <folder with colors, elements and inventory_parts .csv.gz>
// The files are at https://rebrickable.com/downloads/.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { H, layout, partOf } from "../src/scripts/world/layout.ts";

// What the town calls a colour, and what LEGO calls it.
const COLOURS = {
  black: "Black", grey: "Light Bluish Gray", dark: "Dark Bluish Gray", white: "White", red: "Red", blue: "Blue",
  yellow: "Yellow", green: "Green", grass: "Bright Green", sky: "Bright Light Blue", tan: "Tan", brown: "Reddish Brown",
  glass: "Trans-Light Blue",
};

const folder = process.argv[2];
const rows = (name) => gunzipSync(readFileSync(join(folder, `${name}.csv.gz`))).toString().trim().split(/\r?\n/).slice(1);
const colourName = new Map(rows("colors").map((line) => line.split(",")).map(([id, name]) => [id, name]));
const made = new Set();
for (const line of rows("elements")) {
  const [, part, colour] = line.split(",");
  made.add(`${part} ${colourName.get(colour)}`);
}
for (const line of rows("inventory_parts")) {
  const [, part, colour] = line.split(",");
  made.add(`${part} ${colourName.get(colour)}`);
}

const { ground, bricks, loose: lying } = layout();
const loose = lying.map(([x, z, w, d, c]) => ({ x, y: 0, z, w, h: H, d, c, studs: true }));
const all = [...ground, ...bricks.filter((b) => !b.fit || b.part), ...loose];
const found = {};
const missing = new Set();
for (const b of all) {
  const part = partOf(b);
  const colour = COLOURS[b.c];
  if (part && made.has(`${part} ${colour}`)) (found[part] ??= new Set()).add(b.c);
  else missing.add(`${b.w}x${b.d}x${b.h} ${part ?? "no part"} ${colour ?? b.c}`);
}
if (missing.size) {
  console.error("Not real LEGO:\n" + [...missing].join("\n"));
  process.exit(1);
}
const list = Object.fromEntries(Object.keys(found).sort().map((part) => [part, [...found[part]].sort()]));
writeFileSync(new URL("../tests/real-parts.json", import.meta.url), JSON.stringify(list) + "\n");
console.log(`${Object.keys(list).length} parts, ${Object.values(list).flat().length} part and colour pairs, all real`);
