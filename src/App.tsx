import { useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router";
import { Shell } from "./components/Shell";
import { BucketPage } from "./pages/BucketPage";
import { DestinationPage } from "./pages/DestinationPage";
import { ExplorePage } from "./pages/ExplorePage";
import { HomePage } from "./pages/HomePage";
import { MapPage } from "./pages/MapPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlacePage } from "./pages/PlacePage";
import { SettingsPage } from "./pages/SettingsPage";
import { MemoriesPage, VisitedPage } from "./pages/VisitedPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  // Le graffe servono: nei browser recenti scrollTo restituisce una Promise.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Shell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/esplora" element={<ExplorePage />} />
          <Route path="/mappa" element={<MapPage />} />
          <Route path="/d/:id" element={<DestinationPage />} />
          <Route path="/d/:id/:place" element={<PlacePage />} />
          <Route path="/bucket-list" element={<BucketPage />} />
          <Route path="/visitati" element={<VisitedPage />} />
          <Route path="/ricordi" element={<MemoriesPage />} />
          <Route path="/impostazioni" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Shell>
    </HashRouter>
  );
}
