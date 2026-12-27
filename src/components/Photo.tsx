import { useState } from "react";
import { photo } from "../lib/links";

/** Fotografia da Wikimedia Commons, o un fondo colorato quando manca. */
export function Photo({ file, name, width = 480, className = "", tint = "#7fa58c" }: { file?: string | null; name: string; width?: number; className?: string; tint?: string }) {
  const [broken, setBroken] = useState(false);
  if (!file || broken) {
    return (
      <div className={`grid place-items-center ${className}`} style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${tint} 38%, #162624), #162624)` }} aria-hidden="true">
        <span className="display text-4xl opacity-60">{name.match(/\p{L}/u)?.[0].toUpperCase()}</span>
      </div>
    );
  }
  return <img src={photo(file, width)} alt="" loading="lazy" onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}
