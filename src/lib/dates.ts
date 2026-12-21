import type { ISODate } from "./types";

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function today(): ISODate {
  return toISO(new Date());
}
export function addDays(base: ISODate, n: number): ISODate {
  const d = parseISO(base);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);
}
export function isOverdue(due: ISODate | null | undefined, ref: ISODate = today()): boolean {
  return !!due && daysBetween(ref, due) < 0;
}
export function fmtDate(s: ISODate | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  if (!s) return "—";
  return parseISO(s).toLocaleDateString("en-GB", opts);
}
export function relative(due: ISODate | null | undefined, ref: ISODate = today()): string {
  if (!due) return "No date";
  const n = daysBetween(ref, due);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n < 0) return `${Math.abs(n)}d overdue`;
  if (n < 7) return `In ${n}d`;
  return fmtDate(due);
}
export function startOfWeek(ref: ISODate = today()): ISODate {
  const d = parseISO(ref);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return toISO(d);
}
/** Next occurrence of a weekday (0=Sun..6=Sat). If today is that day, returns today when allowToday. */
export function nextWeekday(target: number, ref: ISODate = today(), allowToday = false): ISODate {
  const d = parseISO(ref);
  let diff = (target - d.getDay() + 7) % 7;
  if (diff === 0 && !allowToday) diff = 7;
  d.setDate(d.getDate() + diff);
  return toISO(d);
}
export function timeAgo(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}
