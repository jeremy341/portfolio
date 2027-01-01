// Draws the pieces of my GitHub profile in 3D and hands them to tools/profile-art.py. Start the
// dev server first (npm run dev).
// Usage: node tools/profile-art.mjs <folder of the profile repository>
// Needs Chrome and Python with Pillow, fontTools and brotli.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { png, withPage } from "./chrome.mjs";

if (!process.argv[2]) throw new Error("Which folder is the profile repository in?");
const profile = resolve(process.argv[2]);
const pieces = mkdtempSync(join(tmpdir(), "profile-art-"));
const save = (name, url) => writeFileSync(join(pieces, name), png(url));
// a small drawing for the Workshops brick
const CODE = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"><path d="M80 72 28 128l52 56M176 72l52 56-52 56M146 52l-36 152"/></svg>';

// each link's picture, and the colour of the brick it is printed on
const LINKS = {
  portfolio: ["public/favicon.svg", "#d01012"],
  loadout: ["../readme-refresh/loadout/apps/landing/app/icon.svg", "#f4f4f0"],
  poorup: ["../readme-refresh/Poorup/public/favicon.svg", "#c88f2e"],
  mira: ["../readme-refresh/MIRA-AI/website/static/mira.svg", "#4565b6"],
  hackclub: ["tools/hackclub.svg", "#ec3750"],
  workshops: [null, "#338eda"],
};

await withPage(async (evaluate) => {
  const call = (what) => evaluate(`import('/tools/profile-art-page.ts').then((art) => ${what})`);
  save("header.png", await call("art.header()"));
  for (let f = 0, turns = await call("art.TURNS"); f < turns; f++) save(`spin-${String(f).padStart(3, "0")}.png`, await call(`art.spin(${f})`));
  const { images, ...grid } = await call("art.board()");
  for (const [name, url] of Object.entries(images)) save(`${name}.png`, url);
  writeFileSync(join(pieces, "grid.json"), JSON.stringify(grid));
  for (let n = 0; n < 3; n++) save(`cloud-${n + 1}.png`, await call(`art.cloud(${n})`));
  for (const [key, [path, colour]] of Object.entries(LINKS)) {
    const logo = `data:image/svg+xml;base64,${(path ? readFileSync(path) : Buffer.from(CODE)).toString("base64")}`;
    save(`link-${key}.png`, await call(`art.link(${JSON.stringify(logo)}, ${JSON.stringify(colour)})`));
  }
});

execFileSync("python", ["tools/profile-art.py", pieces, profile], { stdio: "inherit" });
rmSync(pieces, { recursive: true, force: true });
