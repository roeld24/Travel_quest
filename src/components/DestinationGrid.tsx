import { useState } from "react";
import { Link } from "react-router";
import type { DestinationCard } from "../lib/types";
import { Photo } from "./Photo";

export function DestinationGrid({ items, step = 12 }: { items: DestinationCard[]; step?: number }) {
  const [shown, setShown] = useState(step);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {items.slice(0, shown).map((d) => (
          <li key={d.id}>
            <Link to={`/d/${d.id}`} className="group relative block aspect-4/3 overflow-hidden rounded-xl bg-deep">
              <Photo file={d.img} name={d.name} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent p-3 pt-10 leading-tight font-semibold wrap-break-word">
                {d.name}
                {!!d.n && <span className="block text-sm font-normal text-white/80">{d.n} {d.n === 1 ? "voce" : "voci"}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button onClick={() => setShown((n) => n + 24)} className="mt-4 h-11 rounded-full border border-line px-5 hover:bg-raised">Mostra altre {Math.min(24, items.length - shown)}</button>
      )}
    </>
  );
}
