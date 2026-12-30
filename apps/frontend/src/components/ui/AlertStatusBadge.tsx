import type { AlertStatus } from "../../types/app";

const STYLES: Record<AlertStatus, { label: string; className: string }> = {
  sent: { label: "SENT", className: "border-[#5c3d1a] text-warning" },
  failed: { label: "FAILED", className: "border-[#5a2626] text-danger" },
  resolved: { label: "RESOLVED", className: "border-[#254d3a] text-brand" },
  muted: { label: "EMAIL OFF", className: "border-line text-muted" },
};

export default function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const { label, className } = STYLES[status];

  return (
    <span
      className={`rounded border px-[7px] py-[3px] font-code text-[9px] leading-[normal] whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}
