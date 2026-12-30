import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMonthGraphs,
  buildRecentGraphs,
  keepStatusChanges,
  summarizeTotals,
} from "../src/utils/monitorGraphs.ts";

const MINUTE = 60_000;
const START = Date.parse("2026-12-01T00:00:00Z"); // on a 2-hour boundary

// One check every 5 minutes. A null response time is a failed check.
function makeChecks(responseTimes, start = START) {
  return responseTimes.map((responseTime, i) => ({
    status: responseTime === null ? "DOWN" : "UP",
    responseTime,
    checkedAt: new Date(start + i * 5 * MINUTE),
  }));
}

function totals(status, checks, responses, sum, lastChecked) {
  return {
    status,
    _count: { _all: checks, responseTime: responses },
    _sum: { responseTime: sum },
    _max: { checkedAt: new Date(lastChecked) },
  };
}

test("summarizeTotals combines UP and DOWN totals", () => {
  const summary = summarizeTotals([
    totals("DOWN", 1, 0, null, START + 5 * MINUTE),
    totals("UP", 3, 3, 400, START),
  ]);

  assert.deepEqual(summary, {
    checksCount: 4,
    lastChecked: new Date(START + 5 * MINUTE),
    avgResponse: 133,
    uptimePct: 75,
  });
});

test("summarizeTotals handles a monitor without checks", () => {
  assert.deepEqual(summarizeTotals([]), {
    checksCount: 0,
    lastChecked: null,
    avgResponse: null,
    uptimePct: 100,
  });
});

test("buildRecentGraphs splits the last hour from the last day", () => {
  const now = Date.now();
  const checks = makeChecks([100, null, 120], now - 63 * MINUTE);
  const { response, uptime } = buildRecentGraphs(checks);

  assert.deepEqual(
    response.day.map((point) => point.value),
    [100, 120],
  );
  assert.equal(uptime.day.length, 3);
  assert.equal(uptime.hour.length, 2);
  assert.equal(response.hour.length, 1);
});

test("buildMonthGraphs averages each 2-hour step", () => {
  const checks = makeChecks([...Array(24).fill(100), ...Array(24).fill(200)]);
  const { response, uptime } = buildMonthGraphs(checks);

  assert.deepEqual(
    response.map((point) => point.value),
    [100, 200],
  );
  assert.deepEqual(
    uptime.map((point) => point.status),
    ["UP", "UP"],
  );
});

test("one failed check still shows as DOWN, with its exact downtime", () => {
  const times = Array(24).fill(100);
  times[9] = null; // 00:45

  const { uptime } = buildMonthGraphs(makeChecks(times));

  assert.deepEqual(uptime, [
    {
      timestamp: new Date(START + 45 * MINUTE),
      status: "DOWN",
      failedChecks: 1,
      downMinutes: 5,
    },
  ]);
});

test("an outage across two steps keeps its total downtime", () => {
  const times = Array(48).fill(100).fill(null, 20, 30);
  const { uptime } = buildMonthGraphs(makeChecks(times));

  assert.deepEqual(
    uptime.map((point) => point.failedChecks),
    [4, 6],
  );
  assert.equal(uptime[0].downMinutes + uptime[1].downMinutes, 50);
});

test("keepStatusChanges keeps the first check and every change", () => {
  const checks = makeChecks([1, 2, null, null, 3, 4]);

  assert.deepEqual(keepStatusChanges(checks), [
    checks[0],
    checks[2],
    checks[4],
  ]);
  assert.deepEqual(keepStatusChanges([]), []);
});
