// src/pages/dashboard/MonitorDetailsPage.tsx
import { useMemo, useState, useEffect } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import type { AppData } from "../../hooks/useAppData";

import Badge from "../../components/ui/Badge";
import StatCard from "../../components/ui/StatCard";
import EmptyState from "../../components/ui/EmptyState";

import ResponseTimeGraph from "./ResponseTimeGraph";
import UptimeHistoryGraph from "./UptimeHistoryGraph";
import CheckHistoryPanel from "../../components/dashboard/CheckHistoryPanel";
import type { ResponseRange } from "../../utils/monitorGraphs";
import { formatLastChecked } from "../../lib/date";

import { getMonitor, type MonitorDetail } from "../../api/monitor";

// ---------- Types ----------
interface Incident {
  id: string;
  title: string;
  detail: string;
  ongoing: boolean;
}

// ---------- Helper: format duration ----------
function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);

  if (totalMinutes < 1) {
    return "less than a minute";
  }

  if (totalMinutes < 60) {
    return `${totalMinutes} minute${totalMinutes === 1 ? "" : "s"}`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (minutes === 0) {
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }

  return `${hours}h ${minutes}m`;
}

// ---------- Sub‑component: only this updates every 10s ----------
function LastCheckedCard({ date }: { date: string | null }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  return (
    <StatCard
      label="Last checked"
      value={date ? formatLastChecked(date, now) : "Never"}
    />
  );
}

// ---------- Main Component ----------
export default function MonitorDetailsPage() {
  const { slug } = useParams();
  const { monitors } = useOutletContext<AppData>();

  const monitor = monitors.find((m) => m.slug === slug);

  const [range, setRange] = useState<ResponseRange>("day");
  const [history, setHistory] = useState<
    Array<{
      status: "UP" | "DOWN";
      statusCode: number | null;
      responseTime: number | null;
      errorMessage?: string | null;
      checkedAt: string;
    }>
  >([]);

  const [month, setMonth] = useState<{
    monitorId: string;
    loadedAt: number;
    graphs: MonitorDetail["monthGraphs"];
  } | null>(null);

  // ----- Fetch 30-day graphs and status changes (for incidents) -----
  useEffect(() => {
    if (!monitor?.id) return;

    let cancelled = false;

    const loadHistory = async () => {
      try {
        const data = await getMonitor(monitor.id);
        if (!cancelled) {
          setHistory(data.checks);
          setMonth({
            monitorId: monitor.id,
            loadedAt: Date.now(),
            graphs: data.monthGraphs,
          });
        }
      } catch (error) {
        console.error("Failed to load monitor history", error);
        if (!cancelled) {
          setHistory([]);
        }
      }
    };

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [monitor?.id]);

  // ----- Memoize monitor array for graphs -----
  const hasMonth = !!month && month.monitorId === monitor?.id;

  const monitorList = useMemo(() => {
    if (!monitor) return [];
    if (!month || month.monitorId !== monitor.id) return [monitor];

    // Checks that arrived live after the 30-day graphs were loaded.
    const isNew = (point: { timestamp: string }) =>
      new Date(point.timestamp).getTime() > month.loadedAt;

    const { response, uptime } = monitor.graphs;

    return [
      {
        ...monitor,
        graphs: {
          response: {
            ...response,
            month: [...month.graphs.response, ...response.day.filter(isNew)],
          },
          uptime: {
            ...uptime,
            month: [...month.graphs.uptime, ...uptime.day.filter(isNew)],
          },
        },
      },
    ];
  }, [monitor, month]);

  // ----- Build real incidents from history -----
  const incidents = useMemo<Incident[]>(() => {
    if (!history.length || !monitor) return [];

    const checks = [...history].sort(
      (a, b) =>
        new Date(a.checkedAt).getTime() - new Date(b.checkedAt).getTime(),
    );

    const result: Incident[] = [];
    let downSince: string | null = null;

    for (const check of checks) {
      if (check.status === "DOWN" && !downSince) {
        downSince = check.checkedAt;
        continue;
      }

      if (check.status === "UP" && downSince) {
        const start = new Date(downSince).getTime();
        const end = new Date(check.checkedAt).getTime();
        const durationMs = Math.max(0, end - start);

        result.push({
          id: `${downSince}-${check.checkedAt}`,
          title: `${monitor.name} was unreachable`,
          detail: `Recovered after ${formatDuration(durationMs)}`,
          ongoing: false,
        });

        downSince = null;
      }
    }

    // Still down
    if (downSince) {
      result.push({
        id: downSince,
        title: `${monitor.name} is unreachable`,
        detail: `Health checks have been failing · started ${formatLastChecked(
          downSince,
        )}`,
        ongoing: true,
      });
    }

    return result.reverse().slice(0, 10); // most recent first
  }, [history, monitor]);

  // ----- Not found state -----
  if (!monitor) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="m-0 text-[26px] tracking-[-0.9px]">
          Monitor not found
        </h1>
        <p className="mt-2 text-[13.5px]" style={{ color: "var(--muted)" }}>
          This monitor may have been deleted, or the link is incorrect.
        </p>
        <Link
          to="/dashboard/monitors"
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[7px] border-0 px-4 py-2.5 text-[13px] font-bold whitespace-nowrap [transition:0.15s] disabled:cursor-not-allowed disabled:opacity-50 border border-line bg-panel-2 text-[#dce0e5] hover:border-[#3a4048] hover:text-white light:bg-[#f1f2f5] light:text-[#14161a] mt-6 inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand focus-visible:rounded-md"
        >
          ← Back to Monitors
        </Link>
      </div>
    );
  }

  // ----- Render -----
  return (
    <>
      <Link
        to="/dashboard/monitors"
        className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--muted)] transition-colors hover:text-[var(--text)]"
      >
        ← Back to Monitors
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 text-[26px] tracking-[-0.9px]">
            {monitor.name}
          </h1>
          <Badge tone={monitor.status === "up" ? "green" : "red"}>
            {monitor.status === "up" ? "Up" : "Down"}
          </Badge>
        </div>
        <p className="min-w-0 overflow-hidden font-code text-[12px] leading-[normal] text-ellipsis whitespace-nowrap text-[#9aa2ac] mt-2">{monitor.url}</p>
      </div>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Response time"
          value={monitor.latency ?? "—"}
          unit={monitor.latency ? "ms" : undefined}
        />
        <StatCard label="Uptime" value={monitor.uptimePct} unit="%" />
        <LastCheckedCard date={monitor.lastChecked} />
      </div>

      {/* Response Time Graph */}
      <div className="rounded-[7px] border border-line bg-[#11151a] p-[15px] mb-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="m-0 text-[11px] font-semibold">Response times</h4>
          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[#0d1014] p-1">
            {(["hour", "day", "month"] as ResponseRange[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  range === r
                    ? "bg-[var(--surface2)] text-[var(--text)] shadow-sm"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {r === "hour" ? "Hour" : r === "day" ? "Day" : "Month"}
              </button>
            ))}
          </div>
        </div>

        <ResponseTimeGraph monitors={monitorList} range={range} />
      </div>

      {/* Uptime History */}
      <div className="mb-5">
        <UptimeHistoryGraph
          monitors={hasMonth ? monitorList : []}
          range="month"
        />
      </div>

      {/* Check History */}
      <div className="mb-5">
        <CheckHistoryPanel monitorId={monitor.id} />
      </div>

      {/* Recent Incidents */}
      <div className="rounded-[7px] border border-line bg-[#11151a] p-[15px]">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="m-0 text-[11px] font-semibold">Recent incidents</h4>
          <small className="font-code text-[10px] leading-[normal] text-[#737c87]">LAST 30 DAYS</small>
        </div>

        {incidents.length === 0 ? (
          <EmptyState
            title="No incidents in the last 30 days."
            description="This monitor has been stable — we'll list any downtime here the moment it happens."
          />
        ) : (
          <div className="flex flex-col">
            {incidents.map((incident) => (
              <div className="flex items-center justify-between border-t border-[#222830] px-1 py-[11px] text-[12px] first:border-t-0" key={incident.id}>
                <div>
                  <b className="font-semibold">{incident.title}</b>
                  <div className="mt-0.5 text-[10px] text-[#818994]">{incident.detail}</div>
                </div>
                <Badge tone={incident.ongoing ? "red" : "green"}>
                  {incident.ongoing ? "Ongoing" : "Resolved"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
