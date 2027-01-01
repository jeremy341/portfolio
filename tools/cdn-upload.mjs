// Puts my own screenshots on Hack Club's CDN and notes their addresses in src/lib/cdn.json.
//   HACKCLUB_CDN_KEY=sk_cdn_... node tools/cdn-upload.mjs        (or --key-file <path>)
//   node tools/cdn-upload.mjs --list                             what would be uploaded
// A key comes from https://cdn.hackclub.com/api_keys. An upload can't be changed afterwards, so a
// picture that has changed is uploaded again under a new address and its old copy stays up.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

// Only my own projects. The CDN's rules ask for the right to every upload, so pictures of other
// people's websites stay with the site.
const OWN = [
  "/previews/abivault-dashboard-1920.webp",
  "/previews/fluidicstudio.webp",
  "/previews/loadout.webp",
  "/previews/mira-dashboard.webp",
  "/previews/mira-site.webp",
  "/previews/poorup-demo.webp",
  "/previews/terms/mira-hf.webp",
  ...["abivault", "esp32", "microdroplets", "mira", "mobilenet", "poorup", "torchvk"].map((name) => `/previews/terms/repo-${name}.webp`),
];

const manifest = new URL("../src/lib/cdn.json", import.meta.url);
const copies = JSON.parse(readFileSync(manifest, "utf8"));
const pending = OWN.map((path) => {
  const data = readFileSync(new URL(`../public${path}`, import.meta.url));
  return { path, data, sha256: createHash("sha256").update(data).digest("hex") };
}).filter(({ path, sha256 }) => copies[path]?.sha256 !== sha256);

if (process.argv.includes("--list")) {
  for (const { path, data } of pending) console.log(`${path}  ${Math.round(data.length / 1024)} KB`);
  console.log(`${pending.length} to upload`);
  process.exit(0);
}

const keyFile = process.argv.indexOf("--key-file");
const key = (keyFile > -1 ? readFileSync(process.argv[keyFile + 1], "utf8") : process.env.HACKCLUB_CDN_KEY ?? "").trim();
if (!key) throw new Error("Set HACKCLUB_CDN_KEY or pass --key-file <path>");

for (const { path, data, sha256 } of pending) {
  const form = new FormData();
  form.set("file", new Blob([data], { type: "image/webp" }), basename(path));
  const response = await fetch("https://cdn.hackclub.com/api/v4/upload", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  const { url } = await response.json();
  copies[path] = { url, sha256 };
  // written after every file, so that a failure part way keeps what is already up
  writeFileSync(manifest, `${JSON.stringify(copies, Object.keys(copies).sort().concat("url", "sha256"), 2)}\n`);
  console.log(`${path} -> ${url}`);
}
console.log(`${pending.length} uploaded`);
