import { expect, test } from "vitest";
import { byCountry, locate } from "./locations";

const rome = locate({ id: "Q220", type: "city", name: "Roma", trail: [["Q38", "Italia"], ["Q1127320", "Italia centrale"], ["Q1282", "Lazio"]] });
const paris = locate({ id: "Q90", type: "city", name: "Parigi", trail: [["Q142", "Francia"], ["Q13917", "Île-de-France"]] });

test("la regione compare solo per l'Italia", () => {
  expect(rome).toEqual({ city: "Roma", country: "Italia", region: "Lazio" });
  expect(paris.region).toBeNull();
});
test("raccoglie per Paese, regione e città", () => {
  const groups = byCountry([{ id: "Q220", ...rome, items: [1, 2] }, { id: "Q90", ...paris, items: [] }]);
  expect(groups.map((g) => [g.country, g.count, g.regions[0]!.region, g.regions[0]!.cities[0]!.city])).toEqual([["Francia", 0, null, "Parigi"], ["Italia", 2, "Lazio", "Roma"]]);
});
