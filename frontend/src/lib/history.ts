import type { History } from "@/client";

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

function formatDayHeading(timeString: string): string {
  const date = new Date(timeString);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  const diffDays = Math.round(
    (startOfDay(new Date()) - startOfDay(date)) / 86400000,
  );
  const shortDate = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  if (diffDays === 0) return `Today · ${shortDate}`;
  if (diffDays === 1) return `Yesterday · ${shortDate}`;
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatEventTime(timeString: string): string {
  const date = new Date(timeString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatFullTimestamp(timeString: string): string {
  const date = new Date(timeString);
  if (Number.isNaN(date.getTime())) return timeString;
  return date.toLocaleString();
}

export function groupEventsByDay(events: History[]) {
  const groups: { label: string; events: History[] }[] = [];
  for (const event of events) {
    const label = formatDayHeading(event.time);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.events.push(event);
    } else {
      groups.push({ label, events: [event] });
    }
  }
  return groups;
}
