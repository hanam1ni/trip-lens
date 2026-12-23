import type { ReactNode } from "react";

/** Compact sticky per-tab title bar, frosted so page content shows through as it scrolls under. */
export const TopBar = ({ children }: { children: ReactNode }) => (
  <header className="sticky top-0 z-[1050] border-b border-white/60 bg-white/40 pt-[env(safe-area-inset-top)] shadow-[0_10px_30px_-18px_rgb(19_92_245/0.45)] backdrop-blur-xl backdrop-saturate-150">
    <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-2 px-4">{children}</div>
  </header>
);

export const TopTitle = ({ children }: { children: ReactNode }) => <h1 className="truncate text-[28px] font-extrabold tracking-tight">{children}</h1>;
