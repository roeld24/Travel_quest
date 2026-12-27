import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "../config";
import { applyChange, type Change, emptyPersonal, enqueue, KEYS, type Personal, reconcile, type Row, type Table, TABLES } from "./personal";

/**
 * Dati personali: ogni modifica si salva subito sul dispositivo e poi su Supabase.
 * Senza rete, o se Supabase è in pausa, resta in coda e parte al tentativo successivo.
 */
export type SyncState = "local" | "syncing" | "synced" | "offline";
interface Saved { data: Personal; queue: Change[]; owner: string | null }
interface State extends Saved { email: string | null; sync: SyncState }

const STORAGE = "personal-data";
const PAGE = 1000;
export const client: SupabaseClient | null = SUPABASE_URL && SUPABASE_KEY
  // Il link nell'email può aprirsi in un altro browser, quindi serve il flusso implicito.
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "implicit" } })
  : null;

function restore(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null") as Saved | null;
    if (saved) return { data: { ...emptyPersonal(), ...saved.data }, queue: saved.queue ?? [], owner: saved.owner ?? null };
  } catch {
    // Dati locali illeggibili: si riparte da quelli su Supabase.
  }
  return { data: emptyPersonal(), queue: [], owner: null };
}

let state: State = { ...restore(), email: null, sync: "local" };
let session: Session | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(STORAGE, JSON.stringify({ data: state.data, queue: state.queue, owner: state.owner }));
  } catch {
    // Spazio esaurito: i dati restano in memoria e su Supabase.
  }
  listeners.forEach((listener) => listener());
}

export function usePersonal(): State {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => void listeners.delete(listener); }, () => state);
}
export const personalData = () => state.data;

function commit(changes: Change[]) {
  set({ data: changes.reduce(applyChange, state.data), queue: changes.reduce(enqueue, state.queue) });
  void sync();
}
export function save<T extends Table>(table: T, row: Row<T>) {
  commit([{ table, key: String(row[KEYS[table] as keyof Row<T>]), row }]);
}
export const remove = (table: Table, key: string) => commit([{ table, key, row: null }]);
export const importChanges = commit;

async function push(change: Change) {
  const table = client!.from(change.table);
  const { error } = change.row
    ? await table.upsert({ ...change.row, user_id: session!.user.id })
    : await table.delete().eq(KEYS[change.table], change.key);
  if (error) throw error;
}

async function pull(): Promise<Personal> {
  const result = emptyPersonal();
  await Promise.all(TABLES.map(async (table) => {
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client!.from(table).select("*").order(KEYS[table]).range(from, from + PAGE - 1);
      if (error) throw error;
      for (const { user_id: _, ...row } of data) (result[table] as Record<string, unknown>)[row[KEYS[table]]] = row;
      if (data.length < PAGE) return;
    }
  }));
  return result;
}

let running: Promise<void> | null = null;
export function sync(full = false): Promise<void> {
  if (!client || !session) return Promise.resolve();
  if (running) return running.then(() => (state.queue.length || full) && state.sync !== "offline" ? sync(full) : undefined);
  const user = session.user.id;
  running = (async () => {
    set({ sync: "syncing" });
    try {
      while (state.queue.length) {
        const change = state.queue[0]!;
        await push(change);
        // Se nel frattempo la riga è cambiata, la nuova modifica resta in coda.
        set({ queue: state.queue.filter((c) => c !== change) });
      }
      if (full) {
        const server = await pull();
        if (session?.user.id === user) set({ data: reconcile(server, state.queue) });
      }
      set({ sync: session ? "synced" : "local" });
    } catch (error) {
      console.error("Sincronizzazione non riuscita", error);
      set({ sync: "offline" });
    }
  })().finally(() => { running = null; });
  return running;
}

function enter(next: Session | null) {
  const previous = session?.user.id;
  session = next;
  if (!next) return set({ email: null, sync: "local" });
  if (previous === next.user.id) return;
  // I dati di un'altra persona non devono finire in questo account.
  const foreign = state.owner !== null && state.owner !== next.user.id;
  set({ email: next.user.email ?? null, owner: next.user.id, ...(foreign && { data: emptyPersonal(), queue: [] }) });
  void sync(true);
}

/** Dice se l'app è stata aperta dal link nell'email, e com'è andata. */
export let arrival: "in" | "failed" | null = null;

/** Va chiamata prima di mostrare l'app: legge anche l'accesso dal link nell'email. */
export async function startPersonal() {
  if (!client) return;
  client.auth.onAuthStateChange((_, next) => setTimeout(() => enter(next)));
  addEventListener("online", () => void sync(true));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void sync(true); });
  const hash = new URLSearchParams(location.hash.slice(1));
  await client.auth.getSession();
  if (hash.has("access_token")) arrival = "in";
  // Un link scaduto o già usato lascia l'errore nell'indirizzo, che la navigazione scambierebbe per una pagina.
  if (hash.has("error_code")) {
    arrival = "failed";
    history.replaceState(null, "", location.pathname);
  }
}

export async function sendLink(email: string) {
  const { error } = await client!.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error;
}

export async function signIn(email: string, password: string) {
  const { error } = await client!.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Crea l'account; restituisce falso se Supabase aspetta la conferma via email. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await client!.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error;
  return data.session !== null;
}

export async function setPassword(password: string) {
  const { error } = await client!.auth.updateUser({ password });
  if (error) throw error;
}

/** Esce e toglie i dati dal dispositivo, ma solo se sono già al sicuro su Supabase. */
export async function signOut(): Promise<boolean> {
  await sync();
  if (state.queue.length) return false;
  const { error } = await client!.auth.signOut({ scope: "local" });
  if (error) return false;
  set({ data: emptyPersonal(), queue: [], owner: null, email: null, sync: "local" });
  return true;
}
