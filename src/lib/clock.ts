const STORAGE_KEY = "trip-lens:debug-clock:v1";

export interface DebugClockState {
  enabled: boolean;
  /** ISO instant used instead of the device clock, or null to follow live time. */
  overrideIso: string | null;
}

const OFF: DebugClockState = { enabled: false, overrideIso: null };

function read(): DebugClockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return OFF;
    const parsed = JSON.parse(raw) as Partial<DebugClockState>;
    return {
      enabled: !!parsed.enabled,
      overrideIso: typeof parsed.overrideIso === "string" ? parsed.overrideIso : null,
    };
  } catch {
    return OFF;
  }
}

let state: DebugClockState = typeof localStorage === "undefined" ? OFF : read();
const listeners = new Set<() => void>();

function persist() {
  try {
    if (!state.enabled) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore quota / private mode */ }
  listeners.forEach((fn) => fn());
}

/** Current app instant: debug override when active, otherwise the device clock. */
export function appNow(): Date {
  if (state.enabled && state.overrideIso) {
    const d = new Date(state.overrideIso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export const getDebugClock = (): DebugClockState => state;

export function subscribeClock(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function setDebugEnabled(enabled: boolean) {
  state = enabled ? { enabled: true, overrideIso: state.overrideIso } : OFF;
  persist();
}

export function toggleDebug() {
  setDebugEnabled(!state.enabled);
}

/** Keep debug mode on and freeze (or clear) the overridden instant. */
export function setClockOverride(iso: string | null) {
  state = { enabled: true, overrideIso: iso };
  persist();
}

/** `datetime-local` value in the device timezone. */
export function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDatetimeLocalValue(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
