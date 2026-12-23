import { useEffect, useId, useRef, useState } from "react";
import { Bug, X } from "lucide-react";
import { toDatetimeLocalValue } from "../lib/clock";
import { useClock } from "../lib/clockContext";
import { TAP } from "../lib/style";

const TAP_WINDOW_MS = 2000;
const TAP_COUNT = 5;

/** Hidden 5-tap target used on the Map title to toggle debug clock mode. */
export function useDebugTitleTap() {
  const { toggleDebug } = useClock();
  const taps = useRef<number[]>([]);
  return () => {
    const t = Date.now();
    taps.current = taps.current.filter((x) => t - x <= TAP_WINDOW_MS);
    taps.current.push(t);
    if (taps.current.length >= TAP_COUNT) {
      taps.current = [];
      toggleDebug();
    }
  };
}

const stamp = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Floating debug control sitting above the tab bar while debug mode is on. */
export function DebugClock() {
  const { now, debug, applyOverride, resetToLive, setDebugEnabled } = useClock();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => toDatetimeLocalValue(now));
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setDraft(toDatetimeLocalValue(now));
  }, [open, now]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (!debug.enabled) return null;

  const overridden = !!debug.overrideIso;
  const label = overridden ? stamp(now) : "Live";

  return (
    <div ref={rootRef} className="pointer-events-none fixed right-4 z-[1200] bottom-[calc(var(--tabbar-h)+0.75rem)]">
      {open && (
        <div id={panelId} role="dialog" aria-label="Debug clock" className="pointer-events-auto mb-2 w-[min(18.5rem,calc(100vw-2rem))] rounded-3xl bg-surface p-4 shadow-float ring-1 ring-line">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-extrabold tracking-tight">Debug clock</p>
            <button type="button" className={`flex size-9 items-center justify-center rounded-full bg-paper text-ink ${TAP}`} aria-label="Close debug clock" onClick={() => setOpen(false)}>
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <label className="block text-xs font-semibold text-muted" htmlFor={`${panelId}-when`}>Date and time</label>
          <input
            id={`${panelId}-when`}
            type="datetime-local"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-semibold text-ink"
          />
          <p className="mt-1.5 text-[11px] leading-snug text-muted">Uses the device timezone. The whole app follows this instant until you reset or exit.</p>
          <div className="mt-3 grid gap-2">
            <button type="button" className={`inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-white ${TAP}`}
              onClick={() => { if (applyOverride(draft)) setOpen(false); }}>
              Apply
            </button>
            <button type="button" className={`inline-flex min-h-11 items-center justify-center rounded-full bg-primary-soft px-4 text-sm font-semibold text-primary ${TAP}`}
              onClick={() => { resetToLive(); setOpen(false); }}>
              Reset to live time
            </button>
            <button type="button" className={`inline-flex min-h-11 items-center justify-center rounded-full bg-paper px-4 text-sm font-semibold text-ink ring-1 ring-line ${TAP}`}
              onClick={() => { setDebugEnabled(false); setOpen(false); }}>
              Exit debug mode
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`pointer-events-auto ml-auto flex min-h-12 items-center gap-2 rounded-full bg-ink px-3.5 text-white shadow-float ${TAP}`}
      >
        <Bug aria-hidden className="size-4 shrink-0" />
        <span className="text-xs font-bold tracking-wide">Debug</span>
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums">{label}</span>
      </button>
    </div>
  );
}
