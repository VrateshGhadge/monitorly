import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

import { forEachWithLimit } from "../src/utils/concurrency.ts";

test("runs every item once and never more than the limit at a time", async () => {
  const items = Array.from({ length: 23 }, (_, i) => i);
  const done = [];
  let running = 0;
  let mostRunning = 0;

  await forEachWithLimit(items, 5, async (item) => {
    running++;
    mostRunning = Math.max(mostRunning, running);
    await sleep(1);
    running--;
    done.push(item);
  });

  assert.equal(mostRunning, 5);
  assert.deepEqual(done.sort((a, b) => a - b), items);
});

test("one slow item does not hold up the others", async () => {
  const done = [];

  await forEachWithLimit(["slow", "a", "b", "c", "d"], 2, async (item) => {
    await sleep(item === "slow" ? 100 : 1);
    done.push(item);
  });

  assert.deepEqual(done, ["a", "b", "c", "d", "slow"]);
});

test("handles an empty list and fewer items than the limit", async () => {
  const done = [];
  const task = async (item) => void done.push(item);

  await forEachWithLimit([], 5, task);
  await forEachWithLimit(["only"], 5, task);

  assert.deepEqual(done, ["only"]);
});
