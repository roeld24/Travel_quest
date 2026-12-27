import { useState } from "react";
import { Link } from "react-router";
import { CATEGORIES } from "../lib/categories";
import { words } from "../lib/search";
import { save } from "../lib/store";
import type { Destination } from "../lib/types";

/** Aggiunta manuale: cerca prima nel catalogo per evitare doppioni. */
export function AddPlace({ destination }: { destination: Destination }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("monumenti");
  const [description, setDescription] = useState("");
  const query = words(name).join(" ");
  const similar = query.length < 4 ? [] : destination.places.filter((p) => {
    const other = words(p.name).join(" ");
    return other.includes(query) || (other.length > 5 && query.includes(other));
  }).slice(0, 4);
  const field = "mt-1 w-full rounded-xl border border-line bg-night px-3 py-2.5";

  if (!open) return <button onClick={() => setOpen(true)} className="mt-8 h-11 rounded-full border border-line px-5 hover:bg-raised">Manca qualcosa? Aggiungi un luogo</button>;
  return (
    <form
      className="mt-8 max-w-xl rounded-2xl bg-deep p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        save("custom_places", {
          place_id: `C${crypto.randomUUID()}`, destination_id: destination.id, destination_name: destination.name,
          name: name.trim().slice(0, 200), category, description: description.trim() || null, lat: null, lon: null, created_at: new Date().toISOString(),
        });
        setName(""); setDescription(""); setOpen(false);
      }}
    >
      <h2 className="text-xl font-semibold">Aggiungi un luogo a {destination.name}</h2>
      <label className="mt-4 block">Nome<input id="custom-name" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={field} /></label>
      {similar.length > 0 && <div className="mt-2 text-soft">Forse c'è già: {similar.map((p, i) => <span key={p.id}>{i > 0 && ", "}<Link to={`/d/${destination.id}/${p.id}`} className="text-ink underline">{p.name}</Link></span>)}</div>}
      <label className="mt-4 block">Categoria<select id="custom-category" value={category} onChange={(e) => setCategory(e.target.value)} className={field}>{Object.entries(CATEGORIES).map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}</select></label>
      <label className="mt-4 block">Descrizione<textarea id="custom-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={field} /></label>
      <div className="mt-4 flex gap-3"><button className="h-11 rounded-full bg-sage px-6 font-semibold text-night">Aggiungi</button><button type="button" onClick={() => setOpen(false)} className="h-11 rounded-full border border-line px-5">Annulla</button></div>
    </form>
  );
}
