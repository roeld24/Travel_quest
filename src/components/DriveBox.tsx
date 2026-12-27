import { useState } from "react";
import { driveUrl } from "../lib/personal";
import { remove, save, usePersonal } from "../lib/store";

/** Un solo link per destinazione: tutte le visite usano la stessa cartella. */
export function DriveBox({ id, name }: { id: string; name: string }) {
  const link = usePersonal().data.drive_links[id];
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const button = "h-11 rounded-full border border-line px-5 hover:bg-raised";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const url = driveUrl(text);
    setError(!url);
    if (!url) return;
    save("drive_links", { destination_id: id, destination_name: name, url });
    setEditing(false);
  }
  return (
    <section className="mt-8 rounded-2xl bg-deep p-5" aria-label="Fotografie">
      <h2 className="text-xl font-semibold">Le tue fotografie</h2>
      {link && !editing ? (
        <div className="mt-3 flex flex-wrap gap-3">
          <a href={driveUrl(link.url) ?? undefined} target="_blank" rel="noreferrer" className="grid h-11 place-items-center rounded-full bg-sage px-6 font-semibold text-night">Apri fotografie</a>
          <button className={button} onClick={() => { setText(link.url); setEditing(true); }}>Modifica</button>
          <button className={button} onClick={() => confirm("Vuoi togliere il collegamento? La cartella su Google Drive non viene toccata.") && remove("drive_links", id)}>Rimuovi</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-2">
          {!link && <p className="mb-3 text-soft">La cartella fotografica di {name} non è ancora collegata.</p>}
          <label htmlFor="drive-url">Link della cartella Google Drive</label>
          <div className="mt-1 flex flex-wrap gap-3">
            <input id="drive-url" inputMode="url" value={text} onChange={(e) => { setText(e.target.value); setError(false); }} placeholder="https://drive.google.com/…" aria-invalid={error} className="h-11 min-w-0 flex-1 basis-60 rounded-xl border border-line bg-night px-3 placeholder:text-soft" />
            <button className="h-11 rounded-full bg-sage px-6 font-semibold text-night">Salva</button>
            {editing && <button type="button" className={button} onClick={() => { setEditing(false); setError(false); }}>Annulla</button>}
          </div>
          {error && <p role="alert" className="mt-2 text-coral">Questo non è un link di Google Drive. Deve iniziare con https://drive.google.com/</p>}
        </form>
      )}
    </section>
  );
}
