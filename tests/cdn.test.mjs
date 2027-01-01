import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const copies = JSON.parse(readFileSync(new URL("../src/lib/cdn.json", import.meta.url), "utf8"));

test("every picture on the CDN is still the one in public/", () => {
  for (const [path, { url, sha256 }] of Object.entries(copies)) {
    const data = readFileSync(new URL(`../public${path}`, import.meta.url));
    assert.equal(createHash("sha256").update(data).digest("hex"), sha256, `${path} changed: run node tools/cdn-upload.mjs`);
    assert.match(url, /^https:\/\/cdn\.hackclub\.com\//, path);
  }
});
