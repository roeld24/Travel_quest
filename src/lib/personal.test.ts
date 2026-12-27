import { expect, test } from "vitest";
import { applyChange, driveUrl, emptyPersonal, enqueue, parseBackup, placeRef, reconcile, statusOf, type Change } from "./personal";

const row = (table: Change["table"], key: string, row: object | null): Change => ({ table, key, row });
const place = (id: string, near?: string) => ({ id, name: "Duomo", cat: ["monumenti"], src: [], near });

test("un luogo visitato resta tale anche tolto dai preferiti", () => {
  let data = applyChange(emptyPersonal(), row("favorites", "Q1", { place_key: "Q1" }));
  expect(statusOf(data, "Q1")).toBe("todo");
  data = applyChange(data, row("visits", "Q1", { place_key: "Q1" }));
  data = applyChange(data, row("favorites", "Q1", null));
  expect(statusOf(data, "Q1")).toBe("visited");
  expect(statusOf(applyChange(data, row("visits", "Q1", null)), "Q1")).toBe("none");
});
test("in coda resta solo l'ultima modifica di ogni riga", () => {
  const queue = [row("visits", "Q1", {}), row("favorites", "Q1", {}), row("visits", "Q1", null)].reduce(enqueue, [] as Change[]);
  expect(queue).toEqual([row("favorites", "Q1", {}), row("visits", "Q1", null)]);
});
test("le modifiche in attesa vincono sui dati del server", () => {
  const server = applyChange(emptyPersonal(), row("favorites", "Q1", { place_key: "Q1" }));
  expect(reconcile(server, [row("favorites", "Q1", null)]).favorites).toEqual({});
});
test("due luoghi con lo stesso nome in città diverse non si confondono", () => {
  const milan = placeRef({ id: "Q490", name: "Milano" }, place("Pabc"));
  const como = placeRef({ id: "Q1308", name: "Como" }, place("Pabc"));
  expect(milan.place_key).not.toBe(como.place_key);
  expect(placeRef({ id: "Q947125", name: "Orikum" }, place("Pabc", "Q159610")).destination_id).toBe("Q159610");
});
test("in una località senza guida la visita resta lì, ma il luogo è lo stesso", () => {
  const town = placeRef({ id: "G1", name: "Orikum", town: true }, place("Pabc", "Q159610"));
  const guide = placeRef({ id: "Q159610", name: "Valona" }, place("Pabc"));
  expect([town.destination_id, town.place_key]).toEqual(["G1", guide.place_key]);
});
test("accetta solo link di Google Drive", () => {
  expect(driveUrl("drive.google.com/drive/folders/abc")).toBe("https://drive.google.com/drive/folders/abc");
  expect(driveUrl("https://drive.google.com.evil.com/x")).toBeNull();
  expect(driveUrl("javascript:alert(1)")).toBeNull();
});
test("dal backup entrano solo anni validi", () => {
  const trips = { Q220: { destination_id: "Q220", years: [2019, 2023] }, Q90: { destination_id: "Q90", years: ["x"] } };
  expect(parseBackup(JSON.stringify({ app: "my-travel-quest", data: { trips } })).map((c) => c.key)).toEqual(["Q220"]);
});
test("rifiuta un file che non è un backup", () => {
  expect(() => parseBackup("{}")).toThrow();
  expect(parseBackup(JSON.stringify({ app: "my-travel-quest", data: { visits: { Q1: { place_key: "Q1" } } } }))).toHaveLength(1);
});
