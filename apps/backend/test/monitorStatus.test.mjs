import assert from "node:assert/strict";
import { test } from "node:test";

import { getNextStatus } from "../src/utils/monitorStatus.ts";

// Runs a list of check results in order and returns the monitor's status after
// each one, the same way runMonitorCheck() does.
function replay(checks, currentStatus = "UP") {
  let previousCheck;

  return checks.map((check) => {
    currentStatus = getNextStatus(currentStatus, previousCheck, check);
    previousCheck = check;
    return currentStatus;
  });
}

test("one failed check does not mark the monitor DOWN", () => {
  assert.deepEqual(replay(["UP", "DOWN", "UP"]), ["UP", "UP", "UP"]);
});

test("two failed checks in a row mark the monitor DOWN", () => {
  assert.deepEqual(replay(["UP", "DOWN", "DOWN"]), ["UP", "UP", "DOWN"]);
});

test("failed checks with a good check in between do not add up", () => {
  assert.deepEqual(replay(["DOWN", "UP", "DOWN", "UP"]), [
    "UP",
    "UP",
    "UP",
    "UP",
  ]);
});

test("a DOWN monitor stays DOWN while checks keep failing", () => {
  assert.deepEqual(replay(["DOWN", "DOWN", "DOWN", "DOWN"]), [
    "UP",
    "DOWN",
    "DOWN",
    "DOWN",
  ]);
});

test("one good check brings a DOWN monitor back UP", () => {
  assert.deepEqual(replay(["DOWN", "DOWN", "UP"]), ["UP", "DOWN", "UP"]);
});

test("a monitor that is already DOWN is not reset by another failure", () => {
  assert.deepEqual(replay(["DOWN"], "DOWN"), ["DOWN"]);
});
