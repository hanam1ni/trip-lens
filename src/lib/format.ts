import { appNow } from "./clock";

/** YYYY-MM-DD of "now" in the given IANA timezone. */
export const todayIn = (tz: string, at = appNow()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** Whole days from a to b (YYYY-MM-DD), calendar-based. */
export const diffDays = (a: string, b: string): number =>
  Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);

export const addDays = (d: string, n: number): string =>
  new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

export const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(new Date(d + "T00:00:00Z"));

export const fmtDuration = (min: number | null): string | null => {
  if (min == null) return null;
  const h = Math.floor(min / 60), m = min % 60;
  return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
};

/** "UTC+8" for an IANA zone on a given local date (DST-aware). */
export const tzLabel = (tz: string, date = appNow().toISOString().slice(0, 10)): string =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" })
    .formatToParts(new Date(`${date}T12:00:00Z`)).find((p) => p.type === "timeZoneName")?.value.replace("GMT", "UTC") ?? tz;

export const fmtLocalDT = (ldt: string, tz: string): string => {
  const [d, t] = ldt.split("T");
  return `${fmtDate(d, { weekday: "short", day: "numeric", month: "short" })}, ${t} ${tzLabel(tz, d)}`;
};

// ---- schedule time text. The sheet's own words are stored ("About 11:00", "Full day"); these only tidy them for display.
const ABOUT = /^about\s+/i;
const BLANK = /^[-–—]$/;
export const stripAbout = (s: string): string => s.replace(ABOUT, "");
/** Sheet placeholders such as "-" mean the cell was empty. */
export const present = (s?: string): string | undefined => (s && !BLANK.test(s.trim()) ? s : undefined);
export const clockOf = (s?: string): string | null => s?.match(/\b(\d{1,2}:\d{2})\b/)?.[1]?.padStart(5, "0") ?? null;
/** Left-rail label: "~11:00" for approximate clock times, the raw words ("Full day") otherwise. */
export const railLabel = (arrive?: string, duration?: string): string => {
  const a = present(arrive), d = present(duration);
  const c = clockOf(a);
  if (c) return `${a && ABOUT.test(a) ? "~" : ""}${c}`;
  return a ? stripAbout(a) : d && !/\d/.test(d) ? stripAbout(d) : "";
};
export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

export const titleCase = (s: string): string => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
