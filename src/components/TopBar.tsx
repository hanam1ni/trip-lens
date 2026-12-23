import type { ReactNode } from "react";

/** Compact sticky per-tab title bar with a solid paper fill. */
export const TopBar = ({ children }: { children: ReactNode }) => (
  <header className="sticky top-0 z-[1050] bg-paper pt-[env(safe-area-inset-top)]">
    <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-2 px-4">{children}</div>
  </header>
);

export const TopTitle = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
  <h1 className={`truncate text-[28px] font-extrabold tracking-tight ${onClick ? "select-none" : ""}`} onClick={onClick}>{children}</h1>
);
