import type { MonitorStatus } from "@repo/db";

const TOO_MANY_REQUESTS = 429;

// 2xx and 3xx mean the site is up. So does 429: the site answered, it is only
// limiting how often we check it.
export function getCheckStatus(statusCode: number): MonitorStatus {
  const isUp =
    (statusCode >= 200 && statusCode < 400) ||
    statusCode === TOO_MANY_REQUESTS;

  return isUp ? "UP" : "DOWN";
}

// A single failed check is often just a slow response, so an UP monitor only
// goes DOWN after two failed checks in a row. One good check brings it back UP.
export function getNextStatus(
  currentStatus: string,
  previousCheckStatus: string | undefined,
  newCheckStatus: MonitorStatus,
): MonitorStatus {
  const isFirstFailure =
    currentStatus === "UP" &&
    newCheckStatus === "DOWN" &&
    previousCheckStatus !== "DOWN";

  return isFirstFailure ? "UP" : newCheckStatus;
}
