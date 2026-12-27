import { useEffect, useState } from "react";

interface State<T> { data?: T; error?: Error }

/** Carica dati quando cambia la chiave e ignora le risposte superate. */
export function useAsync<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<State<T> & { key: string }>({ key });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ key });
    load().then(
      (data) => active && setState({ key, data }),
      (error: Error) => active && setState({ key, error }),
    );
    return () => void (active = false);
    // La chiave rappresenta tutto ciò da cui dipende `load`.
  }, [key, attempt]);
  const current: State<T> = state.key === key ? state : {};
  return { data: current.data, error: current.error, retry: () => setAttempt((n) => n + 1) };
}
