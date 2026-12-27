import { type ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { arrival, client, usePersonal } from "../lib/store";
import { GlobalSearch } from "./GlobalSearch";

const ICONS = {
  home: "M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z",
  explore: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.8 5.2-2.3 5.3-5.3 2.3 2.3-5.3z",
  map: "m9 5 6 2 5-2v14l-5 2-6-2-5 2V7zm0 0v14m6-12v14",
  bucket: "M12 20.5S3.5 15.6 3.5 9.4A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.8c0 6.2-8.5 11.1-8.5 11.1z",
  visited: "m5 12.5 4.6 4.6L19.5 7",
  memories: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zm0 13a3 3 0 0 1 3-3h11M9 8h6",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  settings: "M5 7h14M5 12h14M5 17h14M9 5v4m6 1v4m-4 1v4",
};
const LINKS = [
  { to: "/", label: "Dashboard", icon: ICONS.home },
  { to: "/esplora", label: "Esplora", icon: ICONS.explore },
  { to: "/mappa", label: "Mappa", icon: ICONS.map },
  { to: "/bucket-list", label: "Bucket List", icon: ICONS.bucket },
  { to: "/visitati", label: "Visitati", icon: ICONS.visited, more: true },
  { to: "/ricordi", label: "Ricordi", icon: ICONS.memories, more: true },
  { to: "/impostazioni", label: "Impostazioni", icon: ICONS.settings, more: true },
];

function Icon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={path} /></svg>;
}

function AccountLink() {
  const { email, sync } = usePersonal();
  if (!client) return null;
  if (!email) return <Link to="/impostazioni" className="grid h-12 shrink-0 place-items-center rounded-xl border border-line px-4 hover:bg-raised">Accedi</Link>;
  const offline = sync === "offline";
  const label = `Accesso effettuato come ${email}${offline ? ", modifiche in attesa" : ""}`;
  return (
    <Link to="/impostazioni" aria-label={label} title={label} className="relative grid size-12 shrink-0 place-items-center rounded-full bg-sage text-lg font-semibold text-night">
      {email[0]!.toUpperCase()}
      <span className={`absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-night ${offline ? "bg-coral" : "bg-ink"}`} />
    </Link>
  );
}

function Arrival() {
  const { email } = usePersonal();
  const [open, setOpen] = useState(arrival !== null);
  if (!open || (arrival === "in" && !email)) return null;
  return (
    <div role="status" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-raised py-2 pr-2 pl-4">
      <p className="wrap-anywhere">
        {arrival === "in"
          ? <>Accesso effettuato come <strong>{email}</strong>. Preferiti e visite ora si salvano online.</>
          : <>Il link è scaduto o è già stato usato. <Link to="/impostazioni" className="underline">Chiedine un altro</Link></>}
      </p>
      <button onClick={() => setOpen(false)} className="h-11 shrink-0 rounded-full px-4 hover:bg-deep">Chiudi</button>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMore(false), [pathname]);
  const inMore = LINKS.some((l) => l.more && pathname.startsWith(l.to));
  return (
    <div className="lg:pl-60">
      <nav
        aria-label="Principale"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-deep pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-60 lg:flex-col lg:gap-1 lg:border-t-0 lg:p-4"
      >
        <p className="display hidden px-3 pt-2 pb-6 text-xl lg:block">My Travel Quest</p>
        {LINKS.map(({ to, label, icon, more: hidden }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `${hidden ? "hidden lg:flex" : "flex"} min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] transition-colors lg:min-h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${isActive ? "font-semibold text-sage lg:bg-raised" : "text-soft hover:text-ink"}`
            }
          >
            <Icon path={icon} />
            {label}
          </NavLink>
        ))}
        <button aria-expanded={more} onClick={() => setMore(!more)} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] lg:hidden ${more || inMore ? "font-semibold text-sage" : "text-soft"}`}>
          <Icon path={ICONS.more} />
          Altro
        </button>
        {more && (
          <div className="absolute right-2 bottom-full mb-2 w-56 rounded-xl border border-line bg-deep p-2 shadow-2xl shadow-black/50 lg:hidden">
            {LINKS.filter((l) => l.more).map(({ to, label, icon }) => <NavLink key={to} to={to} className="flex min-h-12 items-center gap-3 rounded-lg px-3 hover:bg-raised"><Icon path={icon} />{label}</NavLink>)}
          </div>
        )}
      </nav>
      <header className="sticky top-0 z-20 bg-night/95 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><GlobalSearch /></div>
          <AccountLink />
        </div>
      </header>
      <main className="mx-auto min-h-[70vh] max-w-6xl px-4 pt-3 pb-28 sm:px-8 lg:pb-12"><Arrival />{children}</main>
    </div>
  );
}
