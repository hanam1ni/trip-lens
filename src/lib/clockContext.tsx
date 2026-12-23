import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  appNow, fromDatetimeLocalValue, getDebugClock, setClockOverride, setDebugEnabled, subscribeClock, toggleDebug,
  type DebugClockState,
} from "./clock";

interface ClockCtx {
  now: Date;
  debug: DebugClockState;
  toggleDebug: () => void;
  setDebugEnabled: (enabled: boolean) => void;
  applyOverride: (datetimeLocal: string) => boolean;
  resetToLive: () => void;
}

const Ctx = createContext<ClockCtx | null>(null);

export function ClockProvider({ children }: { children: ReactNode }) {
  const [debug, setDebug] = useState<DebugClockState>(getDebugClock);
  const [now, setNow] = useState<Date>(appNow);

  useEffect(() => subscribeClock(() => {
    setDebug(getDebugClock());
    setNow(appNow());
  }), []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-debug", debug.enabled);
    return () => document.documentElement.removeAttribute("data-debug");
  }, [debug.enabled]);

  useEffect(() => {
    if (debug.enabled && debug.overrideIso) return;
    const id = window.setInterval(() => setNow(appNow()), 30_000);
    return () => window.clearInterval(id);
  }, [debug.enabled, debug.overrideIso]);

  const value = useMemo<ClockCtx>(() => ({
    now,
    debug,
    toggleDebug,
    setDebugEnabled,
    applyOverride: (datetimeLocal) => {
      const d = fromDatetimeLocalValue(datetimeLocal);
      if (!d) return false;
      setClockOverride(d.toISOString());
      return true;
    },
    resetToLive: () => setClockOverride(null),
  }), [now, debug]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useClock(): ClockCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useClock must be used inside <ClockProvider>");
  return c;
}

export const useAppNow = (): Date => useClock().now;
