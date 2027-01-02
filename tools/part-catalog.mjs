// Draws the pictures for the creator's part catalogue.
// Usage: node tools/part-catalog.mjs <folder holding list.json and the unpacked LDraw library in x/ldraw>
// list.json is [[number, name, "hair"|"face"|"top"], ...], sorted by category and name.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(`${process.env.NODE_PATH ?? "/usr/lib/node_modules"}/`)("playwright");

const [folder] = process.argv.slice(2);
const list = JSON.parse(readFileSync(`${folder}/list.json`, "utf8"));
const COLUMNS = 8;
const PER_SHEET = 48;
const script = execFileSync("npx", ["--yes", "esbuild", "tools/part-catalog-page.ts", "--bundle", "--format=iife"], { maxBuffer: 1e8, env: { ...process.env, NODE_PATH: `${process.cwd()}/node_modules` } }).toString();

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.route("https://raw.githubusercontent.com/**", (route) => {
  const path = `${folder}/x/ldraw/${new URL(route.request().url()).pathname.split("/complete/ldraw/")[1]}`;
  const found = !path.includes("..") && existsSync(path);
  return route.fulfill({ status: found ? 200 : 404, body: found ? readFileSync(path) : "", headers: { "access-control-allow-origin": "*" } });
});
page.on("pageerror", (error) => console.error(error.message));
await page.setContent("<!doctype html>");
await page.addScriptTag({ content: script });

const out = { perSheet: PER_SHEET, columns: COLUMNS, parts: {} };
for (const category of ["hair", "face", "top"]) {
  const parts = list.filter((part) => part[2] === category);
  out.parts[category] = parts.map(([number, name]) => [number, name]);
  for (let sheet = 0; sheet * PER_SHEET < parts.length; sheet++) {
    const numbers = parts.slice(sheet * PER_SHEET, (sheet + 1) * PER_SHEET).map((part) => part[0]);
    for (const back of [false, true]) {
      const url = await page.evaluate(([n, c, k, b]) => window.draw(n, c, k, b), [numbers, category, COLUMNS, back]);
      writeFileSync(`public/lego/catalog/${category}-${sheet}${back ? "-back" : ""}.webp`, Buffer.from(url.split(",")[1], "base64"));
    }
    console.log(category, sheet);
  }
}
writeFileSync("public/lego/catalog/index.json", JSON.stringify(out));
await browser.close();
