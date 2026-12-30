import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getCheckStatus,
  getFailureReason,
  getNextStatus,
} from "../src/utils/monitorStatus.ts";

test("a timeout is reported as a timeout", () => {
  assert.equal(
    getFailureReason(new Error("The operation was aborted"), true),
    "Timed out after 10 seconds",
  );
});

test("other failures keep the original error message", () => {
  assert.equal(
    getFailureReason(new Error("Network connection lost."), false),
    "Request failed: Network connection lost.",
  );
  assert.equal(getFailureReason("oops", false), "Request failed: oops");
});

test("Cloudflare internal errors get a readable message", () => {
  assert.equal(
    getFailureReason(new Error("internal error; reference = abc123"), false),
    "Could not reach the site",
  );
});

test("very long error messages are shortened", () => {
  assert.equal(getFailureReason(new Error("x".repeat(500)), false).length, 200);
});

test("2xx, 3xx and 429 responses count as UP", () => {
  for (const code of [200, 204, 299, 301, 304, 399, 429]) {
    assert.equal(getCheckStatus(code), "UP", `${code} should be UP`);
  }
});

test("other 4xx and 5xx responses count as DOWN", () => {
  for (const code of [400, 401, 403, 404, 428, 430, 500, 502, 503, 504]) {
    assert.equal(getCheckStatus(code), "DOWN", `${code} should be DOWN`);
  }
});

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
