import assert from "node:assert/strict";
import { test } from "node:test";
import { partsList, toCsv } from "../src/lib/parts-list.ts";

const look = { skin: "#aa7d55", face: "3626bp0d", hair: "3901", print: "", hairColour: "#05131d", torso: "#c91a09", legs: "#0055bf", glasses: true };

test("the parts list names every piece and only exports checked numbers", () => {
  const rows = partsList(look);
  assert.equal(rows.find((r) => r.slot === "hand").quantity, 2);
  assert.equal(rows.find((r) => r.slot === "torso").colour, "Red");
  assert.equal(rows.find((r) => r.slot === "glasses").part, "");
  const csv = toCsv(rows).trim().split("\n");
  assert.equal(csv[0], "Part,Color,Quantity");
  assert.ok(csv.includes("3815,1,1"), "hips in blue");
  assert.ok(!csv.some((line) => line.startsWith("973,") || line.startsWith("3626bp0d,")));
});

test("falling apart still plays the breaking sound", async () => {
  const walk = await (await import("node:fs/promises")).readFile(new URL("../src/scripts/world/walk.ts", import.meta.url), "utf8");
  assert.match(walk.slice(walk.indexOf("const breakApart")), /play\("break"\)/);
});
