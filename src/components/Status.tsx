import { NotFoundError } from "../lib/catalog";
import { NotFoundPage } from "../pages/NotFoundPage";

export function Loading() {
  return (
    <div role="status" aria-label="Caricamento" className="animate-pulse space-y-5 pt-2">
      <div className="h-56 rounded-2xl bg-deep" />
      <div className="h-6 w-1/2 rounded bg-deep" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((n) => <div key={n} className="h-48 rounded-xl bg-deep" />)}</div>
    </div>
  );
}

export function Failure({ error, retry }: { error: Error; retry: () => void }) {
  if (error instanceof NotFoundError) return <NotFoundPage />;
  return (
    <div className="py-20 text-center">
      <p className="mb-4 text-lg">Non riesco a caricare questi dati. Controlla la connessione.</p>
      <button onClick={retry} className="h-11 rounded-full bg-sage px-6 font-semibold text-night">Riprova</button>
    </div>
  );
}
