/**
 * The driving-rules word tables built in functions (so they are no module-level static mutants): each of the
 * seven languages has its own non-empty text, German and English are verbatim, and the further languages differ
 * from both. The parity scan in languages.test.ts reads module-level tables only, so this pins the moved ones.
 */
import { describe, expect, it } from "vitest";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { lezListCaveat, overviewHead, unverifiedNote } from "../src/tools/driving-rules.js";
import { lezGreenPlaque, plaqueExempt } from "../src/tools/location.js";

const TABLES: ReadonlyArray<[string, (l: Language) => string]> = [
  ["overviewHead", overviewHead],
  ["unverifiedNote", (l) => unverifiedNote("DOUBT", l)],
  ["lezGreenPlaque", lezGreenPlaque],
  ["plaqueExempt", plaqueExempt],
  ["lezListCaveat", lezListCaveat],
];

describe("driving-rules word tables", () => {
  it.each(TABLES)("%s has its own non-empty text in each of the seven languages", (_, f) => {
    const texts = LANGUAGES.map((l) => f(l));
    for (const t of texts) expect(t.trim().length).toBeGreaterThan(10);
    expect(new Set(texts).size).toBe(LANGUAGES.length);
  });

  it("the doubt is named in every language", () => {
    for (const l of LANGUAGES) expect(unverifiedNote("DOUBT", l)).toContain("DOUBT");
  });

  it("German and English stay verbatim", () => {
    expect(overviewHead("de")).toBe("Autofahren in Deutschland — das Wichtigste in neun Themen (topic=… für Details):");
    expect(overviewHead("en")).toBe("Driving in Germany — the essentials in nine topics (topic=… for detail):");
    expect(unverifiedNote("X", "de")).toBe("nicht bestätigt: X — bitte an der Quelle nachlesen");
    expect(unverifiedNote("X", "en")).toBe("not confirmed: X — check the source");
    expect(lezGreenPlaque("de")).toMatch(/^Erforderlich: die grüne Plakette \(Schadstoffgruppe 4\); ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette\. /);
    expect(lezGreenPlaque("en")).toMatch(/^Required: the green plaque \(emission group 4\); exempt are, among others, vehicles with an E plate or E sticker\. /);
    expect(lezListCaveat("de")).toMatch(/^Diese Liste ist unsere Abschrift der Liste des Umweltbundesamts/);
    expect(lezListCaveat("en")).toMatch(/^This list is our copy of the Umweltbundesamt's list/);
  });
});
