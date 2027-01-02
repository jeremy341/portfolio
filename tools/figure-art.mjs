// Draws my 88x31 button (public/buttons/jerry.gif): my figure waving in the sky of my GitHub
// profile, beside my name in bricks. Start the dev server first (npm run dev).
// Usage: node tools/figure-art.mjs
// Needs Chrome and Python with Pillow.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { png, withPage } from "./chrome.mjs";

const pieces = mkdtempSync(join(tmpdir(), "figure-art-"));
const save = (name, url) => writeFileSync(join(pieces, name), png(url));

await withPage(async (evaluate) => {
  const call = (module, what) => evaluate(`import('/tools/${module}.ts').then((art) => ${what})`);
  save("name.png", await call("profile-art-page", "art.name()"));
  for (let n = 0; n < 3; n++) save(`cloud-${n + 1}.png`, await call("profile-art-page", `art.cloud(${n})`));
  for (let f = 0, frames = await call("figure-art-page", "art.FRAMES"); f < frames; f++)
    save(`me-${String(f).padStart(2, "0")}.png`, await call("figure-art-page", `art.button(${f})`));
});

execFileSync("python", ["tools/figure-art.py", pieces], { stdio: "inherit" });
rmSync(pieces, { recursive: true, force: true });
