import type { MonitorStatus } from "@repo/db";

export const CHECK_TIMEOUT_MS = 10_000;

const TOO_MANY_REQUESTS = 429;

// 2xx and 3xx mean the site is up. So does 429: the site answered, it is only
// limiting how often we check it.
export function getCheckStatus(statusCode: number): MonitorStatus {
  const isUp =
    (statusCode >= 200 && statusCode < 400) ||
    statusCode === TOO_MANY_REQUESTS;

  return isUp ? "UP" : "DOWN";
}

// Explains why a check got no response at all.
export function getFailureReason(error: unknown, timedOut: boolean): string {
  if (timedOut) {
    return `Timed out after ${CHECK_TIMEOUT_MS / 1000} seconds`;
  }

  const message = error instanceof Error ? error.message : String(error);

  // Cloudflare reports some failures, such as a domain that doesn't exist, as
  // "internal error; reference = abc123", which means nothing to users.
  if (message.startsWith("internal error")) {
    return "Could not reach the site";
  }

  return `Request failed: ${message}`.slice(0, 200);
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
