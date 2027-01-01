// Draws the home page's share picture from og-art-page.ts. The other pages' cards are made at build
// time by share-cards.mjs. Start the dev server first (npm run dev).
// Usage: node tools/og-card.mjs [sky|town]
// Needs Chrome and Python with Pillow.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { png, withPage } from "./chrome.mjs";

const scene = process.argv[2] === "town" ? "town" : "sky";

await withPage(async (evaluate, open) => {
  for (const [file, lang] of [["public/og-card.png", "en"], ["public/og-card-de.png", "de"]]) {
    await open();
    const picture = await evaluate(`import('/tools/og-art-page.ts').then((art) => art.draw('${scene}', '${lang}', 2400, 1260))`);
    writeFileSync(file, png(picture));
    // drawn at twice the size for smooth edges; kept in full colour, as fewer shades band the sky and clouds
    execFileSync("python", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').resize((1200, 630), Image.LANCZOS).save(sys.argv[1], 'PNG', optimize=True)", file]);
    console.log(`drew ${file}`);
  }
});
