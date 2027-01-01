// Link previews are shown a few hundred pixels wide, so their pictures are stored at that size.
// Put a new screenshot in public/previews/ (or terms/), run `node tools/shrink-previews.mjs`, and
// point glossary.ts or link-previews.ts at the .webp it leaves behind.
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import sharp from "sharp";

const WIDTH = 720; // twice the widest card
let before = 0;
let after = 0;
for (const folder of ["public/previews", "public/previews/terms"]) {
  for (const name of readdirSync(folder)) {
    const type = extname(name).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(type) || name.startsWith("loading")) continue; // loading*: full-screen art
    const source = join(folder, name);
    const data = readFileSync(source);
    if (type === ".webp" && (await sharp(data).metadata()).width <= WIDTH) continue;
    const target = source.slice(0, -type.length) + ".webp";
    before += data.length;
    const small = await sharp(data).resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    after += small.length;
    if (target !== source) unlinkSync(source);
    writeFileSync(target, small);
    console.log(target);
  }
}
console.log(`${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`);
