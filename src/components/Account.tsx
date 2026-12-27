import { useState } from "react";
import { client, sendLink, signOut, sync, usePersonal } from "../lib/store";

const SYNC = { local: "", syncing: "Salvataggio in corso…", synced: "Tutto salvato online.", offline: "Alcune modifiche sono salvate solo su questo dispositivo. Partiranno appena il servizio torna raggiungibile." };

export function Account() {
  const { email, sync: state, queue } = usePersonal();
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState<"" | "sending" | "sent" | "failed" | "pending">("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("sending");
    try {
      await sendLink(address.trim());
      setStatus("sent");
    } catch (error) {
      console.error("Invio del link non riuscito", error);
      setStatus("failed");
    }
  }
  return (
    <section className="mt-8 max-w-xl">
      <h2 className="text-2xl font-semibold">Il tuo account</h2>
      {!client && <p className="mt-2 text-soft">Per ora preferiti e visite si salvano solo su questo dispositivo. Il salvataggio online non è ancora attivo.</p>}
      {client && email && (
        <>
          <p className="mt-2">Hai effettuato l'accesso come <strong className="wrap-anywhere">{email}</strong>.</p>
          <p role="status" className="mt-1 text-soft">{SYNC[state]}{state === "offline" && ` In attesa: ${queue.length}.`}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {state === "offline" && <button onClick={() => void sync(true)} className="h-11 rounded-full bg-sage px-6 font-semibold text-night">Riprova</button>}
            <button onClick={async () => setStatus((await signOut()) ? "" : "pending")} className="h-11 rounded-full border border-line px-5 hover:bg-raised">Esci</button>
          </div>
          {status === "pending" && <p role="alert" className="mt-3 text-coral">Non sei uscito: ci sono modifiche non ancora salvate online. Riprova quando hai connessione.</p>}
        </>
      )}
      {client && !email && (
        <form onSubmit={submit} className="mt-2">
          <p className="mb-4 text-soft">Accedi per ritrovare preferiti e visite su ogni dispositivo. Ricevi un link via email, senza password. Ripeti l'accesso su ogni dispositivo che usi.</p>
          <label htmlFor="login-email">Email</label>
          <div className="mt-1 flex flex-wrap gap-3">
            <input id="login-email" type="email" required autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} className="h-11 min-w-0 flex-1 basis-60 rounded-xl border border-line bg-deep px-3" />
            <button disabled={status === "sending"} className="h-11 rounded-full bg-sage px-6 font-semibold text-night disabled:opacity-60">Invia il link</button>
          </div>
          <p role="status" className="mt-3">
            {status === "sent" && "Controlla la posta e apri il link su questo dispositivo, in questo stesso browser: l'accesso vale solo dove lo apri."}
            {status === "failed" && "Il link non è partito. Aspetta un minuto e riprova."}
          </p>
        </form>
      )}
    </section>
  );
}
