import { expect, test } from "vitest";
import { bucket, matches, words } from "./search";

test("toglie accenti e punteggiatura", () => {
  expect(words("Île-de-France, Vlorë")).toEqual(["ile", "de", "france", "vlore"]);
});
test("il nome del file usa le prime tre lettere", () => {
  expect(bucket("colosseo")).toBe("63-6f-6c");
});
test("ogni parola deve iniziare una parola del nome", () => {
  expect(matches(["fon", "tre"], "Fontana di Trevi")).toBe(true);
  expect(matches(["evi"], "Fontana di Trevi")).toBe(false);
});
