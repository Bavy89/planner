import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { nb } from "date-fns/locale";

export const WEEK_OPTS = { weekStartsOn: 1 as const, locale: nb };
export const WEEKDAYS_SHORT = ["MA", "TI", "ON", "TO", "FR", "LØ", "SØ"];

export function fmt(d: Date, pattern: string): string {
  return format(d, pattern, { locale: nb });
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Alle dager som vises i en månedsoversikt (hele uker). */
export function monthGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), WEEK_OPTS);
  const end = endOfWeek(endOfMonth(month), WEEK_OPTS);
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

export function weekDays(date: Date): Date[] {
  const start = startOfWeek(date, WEEK_OPTS);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function timeRange(start: Date, end: Date): string {
  return `${fmt(start, "HH:mm")}–${fmt(end, "HH:mm")}`;
}

export function dayLabel(d: Date): string {
  const today = new Date();
  if (isSameDay(d, today)) return "I dag";
  if (isSameDay(d, addDays(today, 1))) return "I morgen";
  return cap(fmt(d, "EEEE d. MMMM"));
}

/** "2026-12-18" for <input type="date"> */
export function toDateInput(d: Date): string {
  return fmt(d, "yyyy-MM-dd");
}
export function toTimeInput(d: Date): string {
  return fmt(d, "HH:mm");
}
export function fromInputs(date: string, time: string): Date {
  const [y, m, day] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return new Date(y, m - 1, day, h, min, 0, 0);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/**
 * Initial(er) per dag for minikalenderen: tar første avtale per dag og bruker
 * initialene til ansvarlig (eller kunde). Nøkkel er "yyyy-MM-dd".
 */
export function dayInitials(
  items: { start: Date; assignedName?: string; customerName?: string }[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const a of items) {
    const key = fmt(a.start, "yyyy-MM-dd");
    if (map.has(key)) continue;
    const name = a.assignedName || a.customerName || "";
    map.set(key, name ? initials(name) : "•");
  }
  return map;
}
