import { NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { CalendarDays, Luggage, Map as MapIcon } from "lucide-react";
import { setNavDir } from "../lib/motion";
import { DebugClock } from "./DebugClock";

const TABS = [
  { to: "/today", icon: CalendarDays, label: "Today" },
  { to: "/trip", icon: Luggage, label: "Trip" },
  { to: "/map", icon: MapIcon, label: "Map" },
];

// Only the Trip list restores by path (so the back link to /trip lands where you left); others by history entry.
const scrollKey = (l: { pathname: string; key: string }) => (l.pathname === "/trip" ? l.pathname : l.key);

export function Layout() {
  const { pathname } = useLocation();
  const idx = pathname.startsWith("/trip") ? 1 : pathname.startsWith("/map") ? 2 : 0;
  return (
    <div onClickCapture={() => setNavDir()}>
      {/* Solid top-edge strip: iOS 26/27 samples a real fixed opaque element, not a pseudo or sticky frost. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1051] h-[max(6px,env(safe-area-inset-top))] bg-paper" />
      <Outlet />
      <nav aria-label="Tabs" className="tabbar pointer-events-none fixed inset-x-0 bottom-0 z-[1100] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="tabbar-capsule pointer-events-auto relative mx-auto grid h-16 max-w-[22.5rem] grid-cols-3">
          <span aria-hidden className="tab-pill pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/3)]" style={{ transform: `translateX(${idx * 100}%)` }}>
            <span className="tab-pill-fill mx-0.5 block h-full rounded-full" />
          </span>
          {TABS.map((t, i) => (
            <NavLink key={t.to} to={t.to} viewTransition
              className={`relative z-10 flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-none ${i === idx ? "font-bold text-primary" : "font-semibold text-muted"}`}>
              <t.icon aria-hidden className={`tab-icon size-[22px] ${i === idx ? "tab-icon-active" : ""}`} strokeWidth={i === idx ? 2.35 : 1.85} />
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <DebugClock />
      <ScrollRestoration getKey={scrollKey} />
    </div>
  );
}
