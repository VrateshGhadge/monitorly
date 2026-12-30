import type { MonitorStatus } from "@repo/db";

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
