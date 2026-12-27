import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-4xl">Pagina non trovata</h1>
      <p className="mt-3 mb-6 text-soft">Questa destinazione non è nel catalogo, oppure il link non è corretto.</p>
      <Link to="/esplora" className="inline-grid h-12 place-items-center rounded-full bg-sage px-6 font-semibold text-night">Esplora i Paesi</Link>
    </div>
  );
}
