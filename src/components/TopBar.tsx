import type { ReactNode } from "react";

/** Compact sticky per-tab title bar. The header stays transparent so iOS can draw the status bar through it; frost lives on an inner layer. */
export const TopBar = ({ children }: { children: ReactNode }) => (
  <header className="sticky top-0 z-[1050] bg-transparent pt-[env(safe-area-inset-top)]">
    <div aria-hidden="true" className="topbar-frost pointer-events-none absolute inset-0" />
    <div className="relative z-10 mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-2 px-4">{children}</div>
  </header>
);

export const TopTitle = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
  <h1 className={`truncate text-[28px] font-extrabold tracking-tight ${onClick ? "select-none" : ""}`} onClick={onClick}>{children}</h1>
);
