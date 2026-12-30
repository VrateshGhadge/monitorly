//components-> dashboard-> UptimeHistoryGraph
import { useMemo, useState } from "react";
import { initialHistory } from "../../data/incidentHistory";
import { downtimeMinutes, buildMonitorHistory } from "../../utils/incidents";
import type { HistoryStatus } from "../../types/dashboard";

import { cn } from "../../lib/utils";
export interface UptimeHistoryMonitor {
  id: string;
  name: string;
  status?: "up" | "down" | string;
  /** Optional pre-computed history; when omitted one is generated (see buildMonitorHistory). */
  history?: HistoryStatus[];
}

interface UptimeHistoryGraphProps {
  /** When false (default for the real product), renders a flat 100% history with no fabricated incidents. */
  live?: boolean;
  /**
   * Optional list of monitors to break the history out by row. With 0 or 1
   * monitors this renders exactly like the single combined graph. With 2+,
   * monitors needing attention are shown first, capped at `maxRows` (default
   * 4) so the panel never grows into an unbounded list — the rest are one
   * click away via `onViewAll`.
   */
  monitors?: UptimeHistoryMonitor[];
  maxRows?: number;
  onViewAll?: () => void;
}

/** Single 30-day incident bar row, shared by both the combined and per-monitor views. */
function IncidentBars({
  history,
  live,
  hoverDay,
  onHoverDay,
  height = 90,
  baseline,
}: {
  history: HistoryStatus[];
  live: boolean;
  hoverDay: number | null;
  onHoverDay: (day: number | null) => void;
  height?: number;
  baseline: number;
}) {
  const slot = 600 / history.length;
  const maxBar = live ? baseline - 8 : 6;

  return (
    <svg
      viewBox={`0 0 600 ${height}`}
      preserveAspectRatio="none"
      onMouseLeave={() => onHoverDay(null)}
    >
      <line
        x1="0"
        y1={baseline}
        x2="600"
        y2={baseline}
        stroke="#20262e"
        strokeWidth="1"
      />
      {history.map((h, i) => {
        const barWidth = slot - 4;
        const x = i * slot + 2;
        const barHeight = live
          ? h === "ok"
            ? 6
            : h === "warn"
              ? maxBar * 0.5
              : maxBar
          : 6;
        const y = baseline - barHeight;
        const active = live && hoverDay === i;
        const fill =
          h === "ok"
            ? "#2a4636"
            : h === "warn"
              ? "var(--yellow)"
              : "var(--red)";
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={barWidth}
            height={barHeight}
            rx="2"
            fill={fill}
            opacity={active ? 1 : h === "ok" ? 0.9 : 0.75}
            onMouseEnter={() => live && onHoverDay(i)}
          />
        );
      })}
    </svg>
  );
}

/**
 * Top-level component: this only branches on props and holds no hooks of its
 * own, so it's safe for `monitors` to grow from 0/1 to several across
 * re-renders (e.g. while monitors are still loading) without violating the
 * rules of hooks — each branch below is its own component with its own
 * hook state.
 */
export default function UptimeHistoryGraph({
  live = false,
  monitors,
  maxRows = 2,
  onViewAll,
}: UptimeHistoryGraphProps) {
  if (monitors && monitors.length > 1) {
    return (
      <MultiRowUptimeHistory
        live={live}
        monitors={monitors}
        maxRows={maxRows}
        onViewAll={onViewAll}
      />
    );
  }
  return <SingleRowUptimeHistory live={live} />;
}

function SingleRowUptimeHistory({ live }: { live: boolean }) {
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const history = useMemo(
    () => (live ? initialHistory : initialHistory.map(() => "ok" as const)),
    [live],
  );

  const flaggedDays = history.filter((h) => h !== "ok").length;
  const totalDowntime = useMemo(
    () => history.reduce((sum, h, i) => sum + downtimeMinutes(h, i), 0),
    [history],
  );

  return (
    <div className="rounded-[7px] border border-line bg-[#11151a] p-[15px]">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="m-0 text-[11px] font-semibold">Uptime history</h4>
        <small>30 DAYS</small>
      </div>
      <div className="mb-1.5 flex justify-between font-code text-[10px] leading-[normal] text-[#8b929d] [&>span:last-child]:text-warning">
        <span>
          {live
            ? `${flaggedDays} alert${flaggedDays === 1 ? "" : "s"} triggered`
            : "100% uptime"}
        </span>
        <span>{live ? `${totalDowntime} min downtime` : "0 min downtime"}</span>
      </div>
      <div className="relative h-[90px] [&_rect]:transition-opacity [&_rect]:duration-100 [&>svg]:block [&>svg]:size-full">
        <IncidentBars
          history={history}
          live={live}
          hoverDay={hoverDay}
          onHoverDay={setHoverDay}
          height={90}
          baseline={82}
        />
        {live &&
          hoverDay !== null &&
          (() => {
            const slot = 600 / history.length;
            const x = hoverDay * slot + slot / 2;
            const h = history[hoverDay];
            const mins = downtimeMinutes(h, hoverDay);
            const label =
              h === "ok"
                ? "No alerts"
                : h === "warn"
                  ? "Degraded performance"
                  : "Downtime alert";
            return (
              <div
                className="pointer-events-none absolute z-[5] mt-[-10px] -translate-x-1/2 -translate-y-full rounded-md border border-line bg-[#1a1f26] px-[9px] py-1.5 font-code text-[10px] leading-[normal] whitespace-nowrap text-[#e7eaee] [box-shadow:0_8px_20px_rgba(0,0,0,0.4)] [&>b]:text-brand"
                style={{ left: `${(x / 600) * 100}%`, top: "6%" }}
              >
                Day {hoverDay + 1} · <b>{label}</b>
                {mins > 0 && (
                  <span style={{ color: "#9aa2ac" }}> · {mins} min</span>
                )}
              </div>
            );
          })()}
        {!live && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center [&>span]:rounded-[20px] [&>span]:border [&>span]:border-line [&>span]:bg-[rgba(11,13,16,0.72)] [&>span]:px-[11px] [&>span]:py-[5px] [&>span]:font-code [&>span]:text-[11px] [&>span]:leading-[normal] [&>span]:text-[#616974] items-start pt-2">
            <span>Metrics will appear once monitoring begins.</span>
          </div>
        )}
      </div>
      <div className="mt-[7px] flex justify-between font-code text-[9px] leading-[normal] text-[#68717d]">
        <span>30d ago</span>
        <span>20d ago</span>
        <span>10d ago</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function MultiRowUptimeHistory({
  live,
  monitors,
  maxRows,
  onViewAll,
}: {
  live: boolean;
  monitors: UptimeHistoryMonitor[];
  maxRows: number;
  onViewAll?: () => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoverDay, setHoverDay] = useState<{ id: string; day: number } | null>(
    null,
  );

  const allRows = useMemo(
    () =>
      monitors.map((m, i) => ({
        ...m,
        history: m.history ?? buildMonitorHistory(i, m.status, live),
      })),
    [monitors, live],
  );

  // Monitors needing attention float to the top; everything else keeps its original order.
  const sortedRows = useMemo(
    () =>
      [...allRows].sort((a, b) => {
        const aDown = a.status === "down" ? 0 : 1;
        const bDown = b.status === "down" ? 0 : 1;
        if (aDown !== bDown) return aDown - bDown;
        const aFlagged = a.history.filter((h) => h !== "ok").length;
        const bFlagged = b.history.filter((h) => h !== "ok").length;
        return bFlagged - aFlagged;
      }),
    [allRows],
  );

  const rows = sortedRows.slice(0, maxRows);
  const hiddenCount = sortedRows.length - rows.length;
  const anyDown = allRows.some((r) => r.status === "down");

  return (
    <div className="rounded-[7px] border border-line bg-[#11151a] p-[15px]">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="m-0 text-[11px] font-semibold">Uptime history</h4>
        <small>30 DAYS · {allRows.length} MONITORS</small>
      </div>
      <div className="mb-1.5 flex justify-between font-code text-[10px] leading-[normal] text-[#8b929d] [&>span:last-child]:text-warning">
        <span>{anyDown ? "Attention needed" : "All monitors healthy"}</span>
        <span>Hover a monitor to focus it</span>
      </div>

      <div
        className="mt-0.5 flex flex-col gap-4"
        onMouseLeave={() => setActiveId(null)}
      >
        {rows.map((row) => {
          const isActive = activeId === row.id;
          const dayHover =
            hoverDay && hoverDay.id === row.id ? hoverDay.day : null;
          const flaggedDays = row.history.filter((h) => h !== "ok").length;

          return (
            <div
              key={row.id}
              className={cn(
                "mx-[-8px] rounded-md px-2 pt-2 pb-1.5 [transition:opacity_0.22s_ease,filter_0.22s_ease,background_0.15s_ease] hover:bg-[#161b21]",
                activeId && !isActive && "opacity-[0.32] blur-[1.5px]",
                isActive && "opacity-100 blur-none",
              )}
              onMouseEnter={() => setActiveId(row.id)}
            >
              <div className="mb-1.5 flex items-center justify-between font-code text-[10px] leading-[normal] text-[#8b929d] [&>b]:text-[11px] [&>b]:font-semibold">
                <span>
                  <i
                    className="mr-1 inline-block size-1.5 rounded-full bg-brand"
                    style={{
                      background:
                        row.status === "down" ? "var(--red)" : "var(--green)",
                      marginRight: 6,
                    }}
                  />
                  <b>{row.name}</b>
                </span>
                <span>
                  {live
                    ? `${flaggedDays} alert${flaggedDays === 1 ? "" : "s"}`
                    : row.status === "down"
                      ? "Down now"
                      : "100% uptime"}
                </span>
              </div>
              <div className="relative h-[90px] [&_rect]:transition-opacity [&_rect]:duration-100 [&>svg]:block [&>svg]:size-full h-10!">
                <IncidentBars
                  history={row.history}
                  live={live}
                  hoverDay={dayHover}
                  onHoverDay={(day) =>
                    setHoverDay(day === null ? null : { id: row.id, day })
                  }
                  height={40}
                  baseline={34}
                />
                {live &&
                  dayHover !== null &&
                  (() => {
                    const slot = 600 / row.history.length;
                    const x = dayHover * slot + slot / 2;
                    const h = row.history[dayHover];
                    const mins = downtimeMinutes(h, dayHover);
                    const label =
                      h === "ok"
                        ? "No alerts"
                        : h === "warn"
                          ? "Degraded performance"
                          : "Downtime alert";
                    return (
                      <div
                        className="pointer-events-none absolute z-[5] mt-[-10px] -translate-x-1/2 -translate-y-full rounded-md border border-line bg-[#1a1f26] px-[9px] py-1.5 font-code text-[10px] leading-[normal] whitespace-nowrap text-[#e7eaee] [box-shadow:0_8px_20px_rgba(0,0,0,0.4)] [&>b]:text-brand"
                        style={{ left: `${(x / 600) * 100}%`, top: "0%" }}
                      >
                        Day {dayHover + 1} · <b>{label}</b>
                        {mins > 0 && (
                          <span style={{ color: "#9aa2ac" }}>
                            {" "}
                            · {mins} min
                          </span>
                        )}
                      </div>
                    );
                  })()}
              </div>
            </div>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <div className="mt-3.5 block cursor-pointer rounded-md border border-dashed border-[#262c34] p-2 text-center font-code text-[10px] leading-[normal] text-[#8b929d] [transition:color_0.15s_ease,border-color_0.15s_ease] hover:border-[#3a4048] hover:text-[#e7eaee]" onClick={onViewAll}>
          View all {allRows.length} monitors →
        </div>
      )}

      <div className="mt-[7px] flex justify-between font-code text-[9px] leading-[normal] text-[#68717d]">
        <span>30d ago</span>
        <span>20d ago</span>
        <span>10d ago</span>
        <span>Today</span>
      </div>
    </div>
  );
}
