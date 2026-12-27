import { expect, test } from "vitest";
import { progress } from "./details";
import type { Summary } from "./types";

const item = (id: string, type: Summary["type"], parent: string | null) => ({ id, type, parent }) as Summary;
const all = [item("IT", "country", "EU"), item("Centro", "region", "IT"), item("Lazio", "region", "Centro"), item("Roma", "city", "Lazio"), item("Tivoli", "city", "Lazio"), item("EU", "continent", null)];

test("conta una volta sola Paese e regione di più città", () => {
  const p = progress(["Roma", "Tivoli", "Roma"], all);
  expect([p.cities.size, p.regions.size, p.countries.size]).toEqual([2, 1, 1]);
});
test("un ciclo nei livelli non blocca il conteggio", () => {
  expect(progress(["A"], [item("A", "region", "B"), item("B", "region", "A")]).countries.size).toBe(0);
});
