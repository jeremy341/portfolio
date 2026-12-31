import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the showcase searches by part of a name or by number", () => {
  // The function is pulled out of the module, which otherwise needs a browser to load.
  const source = readFileSync(new URL("../src/scripts/world/hall.ts", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("export function matches"), source.indexOf("/** Draws figures"));
  const matches = new Function(`return ${body.replace("export ", "").replace(/: \{ name: string; number\?: number \}, typed: string/, ", typed")}`)();
  const ada = { name: "Ada", number: 12 };
  for (const typed of ["", "ad", "ADA ", "12", "#12"]) assert.ok(matches(ada, typed), typed);
  for (const typed of ["bo", "1", "#2"]) assert.ok(!matches(ada, typed), typed);
});
