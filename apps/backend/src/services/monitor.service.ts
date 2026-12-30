import {
  createPrisma,
  MonitorStatus,
  AlertType,
  type AlertStatus,
  type Monitor,
} from "@repo/db";
import {
  sendMonitorDownEmail,
  sendMonitorRecoveryEmail,
} from "./notification.service";
import type { CloudflareBindings } from "../types/cloudflare";
import { forEachWithLimit } from "../utils/concurrency";
import {
  CHECK_TIMEOUT_MS,
  getCheckStatus,
  getFailureReason,
  getNextStatus,
} from "../utils/monitorStatus";
import { isSafeMonitorUrl } from "../utils/url";

// A check recorded within this window makes a second run a duplicate (e.g. the
// on-create check racing a scheduled run), so it is skipped.
const CHECK_DEDUPE_WINDOW_MS = 60_000;

// Cloudflare lets a Worker wait on 6 requests at once. A 7th would sit in a
// queue while its 10-second timeout is already running, so stay below that.
const CONCURRENT_CHECKS = 5;

export async function checkAllMonitors(env: CloudflareBindings) {
  const prisma = createPrisma(env.DB);

  const monitors = await prisma.monitor.findMany({
    where: {
      active: true,
    },
    select: {
      id: true,
    },
  });

  await forEachWithLimit(monitors, CONCURRENT_CHECKS, async (monitor) => {
    try {
      await runMonitorCheck(env, monitor.id);
    } catch (error) {
      console.error(`Failed to check monitor ${monitor.id}:`, error);
    }
  });
}

export async function runMonitorCheck(
  env: CloudflareBindings,
  monitorId: string,
) {
  const prisma = createPrisma(env.DB);

  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    select: {
      id: true,
      name: true,
      url: true,
      method: true,
      currentStatus: true,
      active: true,
      emailAlerts: true,
      userId: true,
      user: { select: { email: true, emailVerifiedAt: true } },
    },
  });

  if (!monitor || !monitor.active) {
    return;
  }

  const latestCheck = await prisma.monitorCheck.findFirst({
    where: { monitorId: monitor.id },
    orderBy: { checkedAt: "desc" },
    select: { checkedAt: true, status: true },
  });

  if (
    latestCheck &&
    Date.now() - latestCheck.checkedAt.getTime() < CHECK_DEDUPE_WINDOW_MS
  ) {
    return;
  }

  const result = await checkMonitor(monitor);

  // Alerts are always recorded, but only emailed to a confirmed address.
  const sendEmails =
    monitor.emailAlerts && monitor.user.emailVerifiedAt !== null;

  const oldStatus = monitor.currentStatus;
  const newStatus = getNextStatus(
    oldStatus,
    latestCheck?.status,
    result.status,
  );

  if (result.status !== newStatus) {
    console.log(
      `${monitor.name} failed one check, waiting for the next to confirm`,
    );
  }

  // Get the Durable Object stub for this user (once per monitor)
  const id = env.MONITOR_EVENTS.idFromName(monitor.userId);
  const stub = env.MONITOR_EVENTS.get(id);

  // Handle status change
  if (oldStatus !== newStatus) {
    // Update monitor status in DB
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: { currentStatus: newStatus },
    });

    try {
      let alertType: AlertType;
      let message: string;
      let alertStatus: AlertStatus;

      if (oldStatus === MonitorStatus.UP && newStatus === MonitorStatus.DOWN) {
        alertType = AlertType.DOWN;
        message = `${monitor.name} is down`;
        alertStatus = sendEmails ? "SENT" : "MUTED";

        try {
          if (sendEmails) {
            await sendMonitorDownEmail(
              env,
              monitor.user.email,
              monitor.name,
              monitor.url,
            );
          }
        } catch (err) {
          console.error("Failed to send monitor down email:", err);
          alertStatus = "FAILED";
        }
      } else if (
        oldStatus === MonitorStatus.DOWN &&
        newStatus === MonitorStatus.UP
      ) {
        alertType = AlertType.RECOVERY;
        message = `${monitor.name} recovered`;
        alertStatus = sendEmails ? "RESOLVED" : "MUTED";

        try {
          if (sendEmails) {
            await sendMonitorRecoveryEmail(
              env,
              monitor.user.email,
              monitor.name,
              monitor.url,
            );
          }
        } catch (err) {
          console.error("Failed to send monitor recovery email:", err);
          alertStatus = "FAILED";
        }
      } else {
        // Should never happen, but just in case
        return;
      }

      // Persist alert in DB
      const alert = await prisma.alert.create({
        data: {
          userId: monitor.userId,
          monitorId: monitor.id,
          type: alertType,
          message,
          status: alertStatus,
        },
      });

      // Broadcast alert via SSE
      await stub.broadcastAlertUpdate({
        id: alert.id,
        monitor: monitor.name,
        type: alertType,
        message,
        status: alertStatus,
        email: monitor.user.email,
        createdAt: alert.createdAt.toISOString(),
      });
    } catch (err) {
      console.error("Failed to process alert:", err);
    }
  }

  // Always save the monitor check
  await prisma.monitorCheck.create({
    data: {
      monitorId: monitor.id,
      status: result.status,
      responseTime: result.responseTime,
      statusCode: result.statusCode,
      errorMessage: result.errorMessage,
    },
  });

  // Broadcast monitor update
  await stub.broadcastMonitorUpdate({
    monitorId: monitor.id,
    status: newStatus,
    checkStatus: result.status,
    responseTime: result.responseTime,
    statusCode: result.statusCode,
    checkedAt: new Date().toISOString(),
  });
}

type MonitorToCheck = Pick<Monitor, "name" | "url" | "method">;

export async function checkMonitor(monitor: MonitorToCheck) {
  if (!isSafeMonitorUrl(monitor.url)) {
    return {
      status: MonitorStatus.DOWN,
      responseTime: null,
      statusCode: null,
      errorMessage: "This URL is not allowed",
    };
  }
  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(monitor.url, {
      method: monitor.method,
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    const redirectStatuses = new Set([301, 302, 303, 307, 308]);

    if (redirectStatuses.has(response.status)) {
      const location = response.headers.get("Location");

      if (!location) {
        return {
          status: MonitorStatus.DOWN,
          responseTime: Date.now() - start,
          statusCode: response.status,
          errorMessage: "Redirect has no destination",
        };
      }

      try {
        const redirectUrl = new URL(location, monitor.url);

        if (!isSafeMonitorUrl(redirectUrl.toString())) {
          console.warn(
            `Blocked unsafe redirect for ${monitor.name}: ${redirectUrl.hostname}`,
          );

          return {
            status: MonitorStatus.DOWN,
            responseTime: Date.now() - start,
            statusCode: response.status,
            errorMessage: "Redirects to a URL that is not allowed",
          };
        }
      } catch {
        return {
          status: MonitorStatus.DOWN,
          responseTime: Date.now() - start,
          statusCode: response.status,
          errorMessage: "Redirects to an invalid URL",
        };
      }
    }

    const status = getCheckStatus(response.status);
    const responseTime = Date.now() - start;

    return {
      status,
      responseTime,
      statusCode: response.status,
      errorMessage: null, // the status code already explains a failure here
    };
  } catch (error) {
    const errorMessage = getFailureReason(error, controller.signal.aborted);
    console.error(`Check failed for ${monitor.name}: ${errorMessage}`, error);

    return {
      status: MonitorStatus.DOWN,
      responseTime: null,
      statusCode: null,
      errorMessage,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
