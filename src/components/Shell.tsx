import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { GlobalSearch } from "./GlobalSearch";

const ICONS = {
  home: "M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z",
  explore: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.8 5.2-2.3 5.3-5.3 2.3 2.3-5.3z",
  map: "m9 5 6 2 5-2v14l-5 2-6-2-5 2V7zm0 0v14m6-12v14",
  settings: "M5 7h14M5 12h14M5 17h14M9 5v4m6 1v4m-4 1v4",
};
const LINKS = [
  { to: "/", label: "Dashboard", icon: ICONS.home },
  { to: "/esplora", label: "Esplora", icon: ICONS.explore },
  { to: "/mappa", label: "Mappa", icon: ICONS.map },
  { to: "/impostazioni", label: "Impostazioni", icon: ICONS.settings },
];

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="lg:pl-60">
      <nav
        aria-label="Principale"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-deep pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-60 lg:flex-col lg:gap-1 lg:border-t-0 lg:p-4"
      >
        <p className="display hidden px-3 pt-2 pb-6 text-xl lg:block">My Travel Quest</p>
        {LINKS.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] transition-colors lg:min-h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${isActive ? "font-semibold text-sage lg:bg-raised" : "text-soft hover:text-ink"}`
            }
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icon} /></svg>
            {label}
          </NavLink>
        ))}
      </nav>
      <header className="sticky top-0 z-20 bg-night/95 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8">
        <GlobalSearch />
      </header>
      <main className="mx-auto min-h-[70vh] max-w-6xl px-4 pt-3 pb-28 sm:px-8 lg:pb-12">{children}</main>
    </div>
  );
}
