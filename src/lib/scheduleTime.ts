import { appNow } from "./clock";
import { clockOf, present } from "./format";

/** Device-local calendar date, YYYY-MM-DD. */
export function deviceToday(now = appNow()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Device-local clock, HH:MM. */
export function deviceClock(now = appNow()): string {
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

/** Instant of a clock time on a calendar day, in the device timezone. */
export function deviceInstant(date: string, hhmm: string): number {
  return new Date(`${date}T${hhmm}:00`).getTime();
}

export function clockMinutes(text?: string): number | null {
  const clock = clockOf(present(text));
  if (!clock) return null;
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

export type SlotPhase = "past" | "current" | "upcoming";

export interface TimedSlot {
  start: number | null;
  end: number | null;
}

/** Fill missing starts/ends from neighbouring timed slots so untimed rows follow the same clock. */
export function resolveSlots(slots: TimedSlot[], dayStart: number, dayEnd: number): { start: number; end: number }[] {
  const starts = slots.map((s) => s.start);
  const ends = slots.map((s) => s.end);
  for (let i = 0; i < slots.length; i++) {
    if (starts[i] == null) {
      const prevEnd = [...ends.slice(0, i)].reverse().find((v) => v != null);
      starts[i] = prevEnd ?? dayStart;
    }
  }
  for (let i = 0; i < slots.length; i++) {
    if (ends[i] == null) {
      const nextStart = starts.slice(i + 1).find((_, j) => slots[i + 1 + j].start != null);
      ends[i] = nextStart ?? (starts[i]! + 60 * 60 * 1000);
      if (ends[i]! > dayEnd) ends[i] = dayEnd;
      if (ends[i]! <= starts[i]!) ends[i] = starts[i]! + 30 * 60 * 1000;
    }
  }
  return slots.map((_, i) => ({ start: starts[i]!, end: ends[i]! }));
}

export function phaseOf(start: number, end: number, now: number): SlotPhase {
  if (now >= end) return "past";
  if (now >= start) return "current";
  return "upcoming";
}
