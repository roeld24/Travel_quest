export const CATEGORIES: Record<string, { label: string; color: string }> = {
  monumenti: { label: "Monumenti", color: "#f3c969" },
  storia: { label: "Storia", color: "#e0a070" },
  arte: { label: "Arte e musei", color: "#c7a6f2" },
  natura: { label: "Natura", color: "#7fd08a" },
  spiagge: { label: "Spiagge", color: "#69c9ec" },
  esperienze: { label: "Esperienze", color: "#ff8f6b" },
  piatti: { label: "Piatti tipici", color: "#ffd9a0" },
  ristoranti: { label: "Ristoranti", color: "#ff7f8f" },
  notte: { label: "Vita notturna", color: "#8fa3ff" },
  shopping: { label: "Shopping e mercati", color: "#f0a5cf" },
  sport: { label: "Sport e avventura", color: "#4fd6c0" },
  nascosti: { label: "Poco conosciuti", color: "#d8e36a" },
  eventi: { label: "Eventi", color: "#ffb347" },
  dintorni: { label: "Dintorni", color: "#a8b8b0" },
};
export const categoryLabel = (key: string) => CATEGORIES[key]?.label ?? key;
export const categoryColor = (key?: string) => (key && CATEGORIES[key]?.color) || "#a8b8b0";
