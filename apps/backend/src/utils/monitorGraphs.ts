type Check = {
  status: string;
  responseTime: number | null;
  checkedAt: Date;
};

/** Totals for one monitor and one status, as grouped by the database. */
type StatusTotals = {
  status: string;
  _count: { _all: number; responseTime: number };
  _sum: { responseTime: number | null };
  _max: { checkedAt: Date | null };
};

const HOUR_MS = 60 * 60 * 1000;
const CHECK_INTERVAL_MINUTES = 5;

// 30 days of 5-minute checks is 8,640 points, far more than a graph can show.
// In 2-hour steps it is 360.
const MONTH_STEP_MS = 2 * HOUR_MS;

/** Combines a monitor's UP and DOWN totals into its 30-day numbers. */
export function summarizeTotals(totals: StatusTotals[]) {
  let checksCount = 0;
  let upCount = 0;
  let responseCount = 0;
  let responseSum = 0;
  let lastChecked: Date | null = null;

  for (const { status, _count, _sum, _max } of totals) {
    checksCount += _count._all;
    responseCount += _count.responseTime;
    responseSum += _sum.responseTime ?? 0;

    if (status === "UP") {
      upCount += _count._all;
    }

    if (_max.checkedAt && (!lastChecked || _max.checkedAt > lastChecked)) {
      lastChecked = _max.checkedAt;
    }
  }

  return {
    checksCount,
    lastChecked,
    avgResponse:
      responseCount > 0 ? Math.round(responseSum / responseCount) : null,
    uptimePct:
      checksCount > 0
        ? Number(((upCount / checksCount) * 100).toFixed(2))
        : 100,
  };
}

/** Last hour and last 24 hours, one point per check (oldest first). */
export function buildRecentGraphs(checks: Check[]) {
  const oneHourAgo = Date.now() - HOUR_MS;

  const responseDay = checks
    .filter((check) => check.responseTime !== null)
    .map((check) => ({
      timestamp: check.checkedAt,
      value: check.responseTime,
    }));

  const uptimeDay = checks.map((check) => ({
    timestamp: check.checkedAt,
    status: check.status,
  }));

  const inLastHour = (point: { timestamp: Date }) =>
    point.timestamp.getTime() >= oneHourAgo;

  // `month` stays empty here: only a monitor's own page shows it, and it gets
  // it from buildMonthGraphs().
  return {
    response: {
      hour: responseDay.filter(inLastHour),
      day: responseDay,
      month: [],
    },
    uptime: {
      hour: uptimeDay.filter(inLastHour),
      day: uptimeDay,
      month: [],
    },
  };
}

/** Last 30 days in 2-hour steps (checks must be oldest first). */
export function buildMonthGraphs(checks: Check[]) {
  const steps = new Map<number, { check: Check; downMinutes: number }[]>();

  checks.forEach((check, i) => {
    const time = check.checkedAt.getTime();
    const next = checks[i + 1];
    let downMinutes = 0;

    // A failed check counts as downtime until the next check.
    if (check.status === "DOWN") {
      downMinutes = next
        ? (next.checkedAt.getTime() - time) / 60_000
        : CHECK_INTERVAL_MINUTES;
    }

    const step = Math.floor(time / MONTH_STEP_MS);
    const entries = steps.get(step) ?? [];
    entries.push({ check, downMinutes });
    steps.set(step, entries);
  });

  const response: { timestamp: Date; value: number }[] = [];
  const uptime: {
    timestamp: Date;
    status: string;
    failedChecks?: number;
    downMinutes?: number;
  }[] = [];

  for (const entries of steps.values()) {
    const timestamp = entries[0]!.check.checkedAt;
    const times = entries.flatMap(({ check }) => check.responseTime ?? []);
    const failed = entries.filter(({ check }) => check.status === "DOWN");

    if (times.length > 0) {
      const sum = times.reduce((total, time) => total + time, 0);
      response.push({ timestamp, value: Math.round(sum / times.length) });
    }

    // One failed check makes the whole step DOWN, so it can't be averaged away.
    uptime.push(
      failed.length > 0
        ? {
            timestamp: failed[0]!.check.checkedAt,
            status: "DOWN",
            failedChecks: failed.length,
            downMinutes: failed.reduce((sum, f) => sum + f.downMinutes, 0),
          }
        : { timestamp, status: "UP" },
    );
  }

  return { response, uptime };
}

/** Keeps the first check and every check where the status changed. */
export function keepStatusChanges<T extends { status: string }>(
  checks: T[],
): T[] {
  return checks.filter(
    (check, i) => i === 0 || check.status !== checks[i - 1]!.status,
  );
}
