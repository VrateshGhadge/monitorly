// frontend->src->lib->date.ts
import { formatDistanceToNowStrict } from "date-fns";

export function formatLastChecked(date: string, now = Date.now()) {
  if (!date) return "Never";

  const seconds = (now - new Date(date).getTime()) / 1000;

  if (seconds < 10) {
    return "Just now";
  }

  return `${formatDistanceToNowStrict(new Date(date), { addSuffix: true })}`;
}
