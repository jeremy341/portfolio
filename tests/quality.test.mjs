import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, governor } from "../src/scripts/world/quality.ts";

const run = (watch, fps, seconds) => {
  const steps = [];
  for (let i = 0; i < fps * seconds; i++) {
    const level = watch(1 / fps);
    if (level !== null) steps.push(level);
  }
  return steps;
};

test("a smooth machine keeps full quality, a slow one steps down to the lowest and stays", () => {
  assert.deepEqual(run(governor(), 60, 30), []);
  assert.deepEqual(run(governor(), 20, 60), LEVELS.map((_, i) => i).slice(1));
});
