import { useState } from "react";
import { categoryLabel } from "../lib/categories";
import { loadDestination } from "../lib/catalog";
import { parseBackup, statusOf } from "../lib/personal";
import { importChanges, personalData } from "../lib/store";
import { today } from "./PlaceActions";

function download(name: string, type: string, content: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Le celle che iniziano con un simbolo di formula verrebbero eseguite dai fogli di calcolo. */
const cell = (value: unknown) => `"${String(value ?? "").replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;

async function csv() {
  const data = personalData();
  const rows = Object.values({ ...data.favorites, ...data.visits });
  const lines = await Promise.all(rows.map(async (row) => {
    const place = (await loadDestination(row.destination_id).catch(() => null))?.places.find((p) => p.id === row.place_id);
    const visit = data.visits[row.place_key];
    return [row.place_name, row.destination_name, categoryLabel(place?.cat[0] ?? data.custom_places[row.place_id]?.category ?? ""), statusOf(data, row.place_key) === "visited" ? "Visitato" : "Da vedere", data.trips[row.destination_id]?.years.join(" "), visit?.rating, visit?.comment, visit?.notes].map(cell).join(",");
  }));
  // Il primo carattere fa riconoscere gli accenti a Excel.
  return `\uFEFF${["Luogo,Destinazione,Categoria,Stato,Anni,Voto,Commento,Note", ...lines].join("\r\n")}`;
}

export function Backup() {
  const [message, setMessage] = useState("");
  const button = "inline-flex h-11 items-center rounded-full border border-line px-5 hover:bg-raised";
  async function restore(file?: File) {
    if (!file) return;
    try {
      const changes = parseBackup(await file.text());
      importChanges(changes);
      setMessage(`Backup importato: ${changes.length} elementi.`);
    } catch {
      setMessage("Questo file non è un backup di My Travel Quest, oppure è danneggiato.");
    }
  }
  return (
    <section className="mt-10 max-w-xl">
      <h2 className="text-2xl font-semibold">Copia dei tuoi dati</h2>
      <p className="mt-2 text-soft">Il file JSON serve per il backup, il CSV si apre con Excel o Fogli Google. L'importazione aggiunge i dati a quelli presenti.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className={button} onClick={() => download(`travel-quest-${today()}.json`, "application/json", JSON.stringify({ app: "my-travel-quest", version: 1, exported: new Date().toISOString(), data: personalData() }, null, 2))}>Esporta JSON</button>
        <button className={button} onClick={async () => download(`travel-quest-${today()}.csv`, "text/csv", await csv())}>Esporta CSV</button>
        <label className={`${button} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-coral`}>Importa backup<input id="backup-file" type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>
      <p role="status" className="mt-3">{message}</p>
    </section>
  );
}
