import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The desks are LEGO's own pieces: every part the code asks for is packed from LDraw.
test("every piece on the desks has its official shape", () => {
  const code = readFileSync("src/scripts/world/pc.ts", "utf8");
  const packed = Object.keys(JSON.parse(readFileSync("public/lego/gear.json", "utf8"))).map((key) => key.split(":")[0]);
  const used = [...code.matchAll(/(?:on\(|put\(shapes, \w+, )"([0-9][0-9a-z]*)"/g)].map((match) => match[1]);
  assert.ok(used.length > 20);
  for (const id of used) assert.ok(packed.includes(id), id);
  assert.ok(!/BoxGeometry|TorusGeometry|TubeGeometry|CylinderGeometry/.test(code), "nothing home-made");
});
