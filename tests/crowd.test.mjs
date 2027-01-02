import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpsInto } from "../src/scripts/world/crowd.ts";

const other = [{ x: 0, y: 0.3, z: 0 }];

test("figures are solid, but can step apart or be jumped over", () => {
  assert.equal(bumpsInto({ x: 0, y: 0.3, z: 3 }, 0, 1.5, other), 0, "walking into someone");
  assert.equal(bumpsInto({ x: 0, y: 0.3, z: 1 }, 0, 1.2, other), -1, "stepping away");
  assert.equal(bumpsInto({ x: 0, y: 6, z: 3 }, 0, 1.5, other), -1, "jumping over");
});
