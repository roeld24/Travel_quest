import "@fontsource-variable/figtree";
import "@fontsource/young-serif";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startPersonal } from "./lib/store";

// Il link di accesso arriva nell'indirizzo: va letto prima che lo usi la navigazione.
await startPersonal().catch((error) => console.error("Accesso non disponibile", error));
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
