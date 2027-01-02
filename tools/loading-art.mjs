// Draws the pictures behind the loading screen: public/previews/loading.webp for wide screens
// and loading-tall.webp for tall ones. Start the dev server first (npm run dev).
// Usage: node tools/loading-art.mjs
import { writeFileSync } from "node:fs";
import { png, withPage } from "./chrome.mjs";

await withPage(async (evaluate, open) => {
  for (const [name, width, height] of [["loading", 1600, 900], ["loading-tall", 900, 1600]]) {
    await open(); // a fresh page each time, so that nothing of one picture is left in the next
    const picture = await evaluate(`import('/tools/loading-art-page.ts').then((art) => art.draw(${width}, ${height}))`);
    writeFileSync(`public/previews/${name}.webp`, png(picture));
    console.log(`Wrote public/previews/${name}.webp`);
  }
});
