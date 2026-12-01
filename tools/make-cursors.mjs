import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// The cursors of Jerry's World: LOADOUT's pixel arrow, index-finger hand and fist (Kenney's classic cursors, CC0),
// with a white fill. LOADOUT draws them on a 16 x 16 grid with a two-pixel outline; here the same shapes are shrunk
// to a 12 x 12 grid with a one-pixel outline, so they are smaller and lighter, and every pixel of the art is still a
// square of 2 x 2 screen pixels (24 px image) or 4 x 4 (48 px image for a sharp screen). Shrinking the shapes by program
// loses the pointing finger, the knuckles and the clean edges, so all three are drawn again by hand on the small grid
// (art12), following LOADOUT's art.
//   node tools/make-cursors.mjs
// W is the fill, # the outline, a dot is empty (LOADOUT's 16 x 16 art).

const art = {
  arrow: [
    ".####...........",
    "######..........",
    "##WW###.........",
    "##WWW###........",
    "##WWWW###.......",
    "##WWWWW###......",
    "##WWWWWW###.....",
    "##WWWWWWW###....",
    "##WWWWWWWW###...",
    "##WWWWWWWWW##...",
    "##WWWWWW#####...",
    "##WWWWWWW###....",
    "##WW##WWW##.....",
    "#######WW##.....",
    ".##########.....",
    "......####......",
  ],
  hand: [
    "................",
    ".....####.......",
    "....######......",
    "....##WW##......",
    "....##WW#####...",
    "....##WW######..",
    "..####WWWWWW###.",
    ".#####WWWWWWW##.",
    ".##WW#WWWWWWW##.",
    ".##WWWWWWWWWW##.",
    ".###WWWWWWWWW##.",
    "..####WWWWWW###.",
    "...####WWWW###..",
    ".....########...",
    "......######....",
    "................",
  ],
  grabbing: [
    "................",
    "................",
    "................",
    "....##########..",
    "...############.",
    "..###WW#WW#WW##.",
    ".####WWWWWWWW###",
    ".##WWWWWWWWWWW##",
    ".##WWWWWWWWWWW##",
    ".##WWWWWWWWWWW##",
    ".###WWWWWWWWWW##",
    "..###WWWWWWWW###",
    "...##WWWWWWWW##.",
    "...###WWWWWW###.",
    "....##########..",
    ".....########...",
  ],
};
// The arrow, the hand and the fist, drawn on the 12 x 12 grid itself: # outline, W fill.
const art12 = {
  arrow: [
    "#...........",
    "##..........",
    "#W#.........",
    "#WW#........",
    "#WWW#.......",
    "#WWWW#......",
    "#WWWWW#.....",
    "#WWWWWW#....",
    "#WWWWWWW#...",
    "#WWWWW####..",
    "#WW#WW#.....",
    "###.###.....",
  ],
  hand: [
    "....##......",
    "...#WW#.....",
    "...#WW#.....",
    "...#WW#.....",
    "...#WW###...",
    "...#WW#WW##.",
    ".###WWWWWW#.",
    "#WW#WWWWWW#.",
    "#WWWWWWWWW#.",
    ".#WWWWWWWW#.",
    "..#WWWWWW#..",
    "...######...",
  ],
  grabbing: [
    "............",
    "..#########.",
    ".#WW#WW#WW#.",
    "#WWWWWWWWWW#",
    "#WWWWWWWWWW#",
    "#WWWWWWWWWW#",
    "#WWWWWWWWWW#",
    ".#WWWWWWWW#.",
    ".#WWWWWWWW#.",
    "..#WWWWWW#..",
    "...######...",
    "............",
  ],
};
const GRID = 12;
const ink = [14, 18, 21, 255], white = [255, 255, 255, 255];
const out = fileURLToPath(new URL("../public/jerrys-world/cursor/", import.meta.url));
mkdirSync(out, { recursive: true });

for (const [name, rows] of Object.entries(art)) {
  // 1. the silhouette (outline and fill together) of LOADOUT's art
  const mask = Buffer.alloc(16 * 16);
  rows.forEach((row, y) => [...row].forEach((char, x) => { mask[y * 16 + x] = char === "." ? 0 : 255; }));
  // 2. shrunk to 12 x 12, each new pixel in or out
  const { data: small, info } = await sharp(mask, { raw: { width: 16, height: 16, channels: 1 } })
    .resize(GRID, GRID, { kernel: "lanczos3" }).threshold(128).raw().toBuffer({ resolveWithObject: true });
  const drawn = art12[name];
  const inside = drawn
    ? (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID && drawn[y][x] !== "."
    : (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID && small[(y * GRID + x) * info.channels] > 0;
  // 3. fill is what lies two pixels in from the edge... one pixel in: the outline is the outer ring, one pixel thick
  const px = Buffer.alloc(GRID * GRID * 4);
  let top = GRID, left = GRID, bottom = -1, right = -1, cx = 0, cy = 0, n = 0, tipX = 0;
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    if (!inside(x, y)) continue;
    const edge = drawn ? drawn[y][x] === "#" : !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    px.set(edge ? ink : white, (y * GRID + x) * 4);
    if (y < top) { top = y; tipX = x; }
    left = Math.min(left, x); right = Math.max(right, x); bottom = Math.max(bottom, y);
    cx += x; cy += y; n++;
  }
  console.log(name + "\n" + Array.from({ length: GRID }, (_, y) => Array.from({ length: GRID }, (_, x) => (inside(x, y) ? (px[(y * GRID + x) * 4] === 255 ? "W" : "#") : ".")).join("")).join("\n"));
  for (const [scale, suffix] of [[2, ""], [4, "@2x"]]) {
    await sharp(px, { raw: { width: GRID, height: GRID, channels: 4 } })
      .resize(GRID * scale, GRID * scale, { kernel: "nearest" })
      .png()
      .toFile(out + name + suffix + ".png");
  }
  // the hotspot, in screen pixels of the 2x image: the arrow's tip, the finger's tip, the middle of the fist
  const spot = name === "arrow" ? [tipX * 2 + 1, 1] : name === "hand" ? [tipX * 2 + 2, 1] : [Math.round((cx / n) * 2 + 1), Math.round((cy / n) * 2 + 1)];
  console.log("hotspot", name, spot.join(" "));
}
