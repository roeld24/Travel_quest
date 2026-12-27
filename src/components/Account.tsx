import { useState } from "react";
import { authMessage } from "../lib/authErrors";
import { client, sendLink, setPassword, signIn, signOut, signUp, sync, usePersonal } from "../lib/store";

const SYNC = { local: "", syncing: "Salvataggio in corso…", synced: "Tutto salvato online.", offline: "Alcune modifiche sono salvate solo su questo dispositivo. Partiranno appena il servizio torna raggiungibile." };
const MIN_PASSWORD = 8;
const field = "mt-1 h-11 w-full rounded-xl border border-line bg-deep px-3";
const primary = "h-11 rounded-full bg-sage px-6 font-semibold text-night disabled:opacity-60";
const secondary = "h-11 rounded-full border border-line px-5 hover:bg-raised disabled:opacity-60";

/** Esegue una richiesta alla volta e ne mostra l'esito. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ text: await action(), failed: false });
    } catch (error) {
      console.error("Richiesta di accesso non riuscita", error);
      setMessage({ text: authMessage(error), failed: true });
    }
    setBusy(false);
  }
  const status = <p role="status" className={`mt-3 ${message?.failed ? "text-coral" : ""}`}>{message?.text}</p>;
  return { busy, run, status };
}

function SignIn() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPasswordText] = useState("");
  const { busy, run, status } = useRequest();
  const enter = async () => {
    if (!creating) {
      await signIn(email.trim(), password);
      return "";
    }
    return (await signUp(email.trim(), password)) ? "" : "Account creato. Per entrare apri il link di conferma che ti è arrivato via email.";
  };
  const link = async () => {
    await sendLink(email.trim());
    return "Controlla la posta e apri il link su questo dispositivo, in questo stesso browser: l'accesso vale solo dove lo apri.";
  };
  return (
    <form
      className="mt-2"
      onSubmit={(event) => {
        event.preventDefault();
        // Il pulsante del link usa solo l'email, quindi la password può restare vuota.
        const byLink = (event.nativeEvent as SubmitEvent).submitter?.id === "send-link";
        void run(byLink ? link : enter);
      }}
    >
      <p className="mb-4 text-soft">Accedi per ritrovare preferiti e viaggi su ogni dispositivo. Ognuno vede solo i propri dati.</p>
      <div className="mb-4 flex gap-2" role="group" aria-label="Accesso o nuovo account">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={creating === value} onClick={() => setCreating(value)} className={`h-11 rounded-full border px-5 ${creating === value ? "border-sage font-semibold text-sage" : "border-line text-soft hover:bg-raised"}`}>{value ? "Nuovo account" : "Ho già un account"}</button>
        ))}
      </div>
      <label className="block" htmlFor="login-email">Email</label>
      <input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      <label className="mt-4 block" htmlFor="login-password">Password</label>
      <input id="login-password" type="password" required minLength={creating ? MIN_PASSWORD : undefined} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(e) => setPasswordText(e.target.value)} className={field} />
      {creating && <p className="mt-2 text-sm text-soft">Almeno {MIN_PASSWORD} caratteri. Conservala bene: se la perdi, l'app potrebbe non riuscire a inviarti un'email per recuperarla.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button disabled={busy} className={primary}>{creating ? "Crea account" : "Entra"}</button>
        {!creating && <button id="send-link" formNoValidate={email.includes("@")} disabled={busy} className={secondary}>Ricevi un link via email</button>}
      </div>
      {status}
    </form>
  );
}

function PasswordForm() {
  const [open, setOpen] = useState(false);
  const [password, setPasswordText] = useState("");
  const { busy, run, status } = useRequest();
  if (!open) return <button onClick={() => setOpen(true)} className={secondary}>Imposta una password</button>;
  return (
    <form
      className="basis-full"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await setPassword(password);
          setPasswordText("");
          return "Password salvata. Ora puoi entrare anche con email e password.";
        });
      }}
    >
      <label className="block" htmlFor="new-password">Nuova password (almeno {MIN_PASSWORD} caratteri)</label>
      <div className="flex flex-wrap items-end gap-3">
        <input id="new-password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" value={password} onChange={(e) => setPasswordText(e.target.value)} className={`${field} min-w-0 flex-1 basis-60`} />
        <button disabled={busy} className={primary}>Salva</button>
      </div>
      {status}
    </form>
  );
}

export function Account() {
  const { email, sync: state, queue } = usePersonal();
  const [pending, setPending] = useState(false);
  return (
    <section className="mt-8 max-w-xl">
      <h2 className="text-2xl font-semibold">Il tuo account</h2>
      {!client && <p className="mt-2 text-soft">Per ora preferiti e visite si salvano solo su questo dispositivo. Il salvataggio online non è ancora attivo.</p>}
      {client && email && (
        <>
          <p className="mt-2">Hai effettuato l'accesso come <strong className="wrap-anywhere">{email}</strong>.</p>
          <p role="status" className="mt-1 text-soft">{SYNC[state]}{state === "offline" && ` In attesa: ${queue.length}.`}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {state === "offline" && <button onClick={() => void sync(true)} className={primary}>Riprova</button>}
            <button onClick={async () => setPending(!(await signOut()))} className={secondary}>Esci</button>
            <PasswordForm />
          </div>
          {pending && <p role="alert" className="mt-3 text-coral">Non sei uscito: ci sono modifiche non ancora salvate online. Riprova quando hai connessione.</p>}
        </>
      )}
      {client && !email && <SignIn />}
    </section>
  );
}
