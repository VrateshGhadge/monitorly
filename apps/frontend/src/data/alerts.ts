import type { AlertEvent } from "../types/dashboard";

export const initialAlerts: AlertEvent[] = [
  {
    id: "a1",
    monitor: "payments.acme.dev",
    detail: "HTTPS check failed · email sent to team@acme.dev",
    time: "2 min ago",
    status: "sent",
  },
];
