/**
 * What a lift or an escalator is called, and a train on a board: the API's `place` and `label` of a unit, never our id of
 * it and never the kind twice ("Lift Lift 01"); a long-distance train by its kind and number ("ICE 377").
 */
import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { boardLine, shownDestination, trainName } from "../src/tools/departure-words.js";
import { facilitiesData, facilitiesText, facilityLine, unitNumber } from "../src/tools/facilities.js";
import { pageFromApi, stationPageSectionsText } from "../src/tools/station-sections.js";

type Unit = T.StationFacilitiesData["facilities"][number];
const unit = (o: Partial<Unit> = {}): Unit => ({ id: "city:hidden-77", kind: "elevator", position: "Aufzug 01", place: null, state: "active", ...o });
const translation = (language: string, text: string, machine = false): T.MessageTranslation => ({ state: "done", language, text, machine });
const called = (u: Unit, language: Language): string => facilityLine(language, u, false).split(": ")[0]!;

describe("a lift and an escalator", () => {
  it("that is only its kind and number: both once, in the seven languages", () => {
    expect(LANGUAGES.map((l) => called(unit(), l))).toEqual(["Aufzug 01", "Lift 01", "Лифт 01", "Асансьор 01", "Ліфт 01", "Lift 01", "Asansör 01"]);
    expect(called(unit({ position: "Aufzug" }), "de")).toBe("Aufzug");
    expect(called(unit({ position: null }), "en")).toBe("Lift");
  });
  it("with a place: the place, without the kind and the number its description repeats, translated where the API has it", () => {
    const u = unit({ position: "Aufzug 12 zu Gleis 3", place: "zu Gleis 3" });
    expect(called(u, "de")).toBe("Aufzug zu Gleis 3");
    expect(called(u, "en")).toBe("Lift to platform 3");
    expect(called({ ...u, placeTranslation: translation("ru", "к пути 3") }, "ru")).toContain("к пути 3");
  });
  it("whose source asks that its description is not shown: its number, in the text and as data", () => {
    const u = unit({ position: "interner Text", descriptionShown: false, label: "7" });
    expect(called(u, "de")).toBe("Aufzug 7");
    expect(called({ ...u, label: null }, "en")).toBe("Lift");
    const data: T.StationFacilitiesData = { station: { name: "K" }, counts: { active: 2, inactive: 0, unknown: 0 }, facilities: [u, { ...u, id: "city:hidden-78" }] } as T.StationFacilitiesData;
    const text = facilitiesText("en", data, undefined, 10, []);
    expect(text).not.toMatch(/interner|hidden/u);
    const units = facilitiesData("en", data, 10)["units"] as Record<string, unknown>[];
    expect(units[0]).toMatchObject({ position: null, label: "7" });
  });
  it("is told from its namesake by its operator's number, never by our id", () => {
    expect(unitNumber({ id: "fasta:101" })).toBe("101");
    expect(unitNumber({ id: "city:hidden-77", equipmentNo: "4711" })).toBe("4711");
    expect(unitNumber({ id: "city:hidden-77", equipmentNo: null })).toBeUndefined();
    expect(facilityLine("en", unit(), true)).not.toContain("hidden");
  });
  it("on a station's page the same names, the machine's translation marked", () => {
    const lifts = [{ id: "x:1", kind: "elevator", position: "Aufzug 01", place: null, state: "active", equipmentNo: null }, { id: "x:2", kind: "elevator", position: "Aufzug zu Gleis 3", place: "zu Gleis 3", placeTranslation: translation("ru", "к пути 3", true), state: "active", equipmentNo: null }];
    const page = { sections: [{ id: "lifts", asOf: null, sources: [], lifts }] } as unknown as NonNullable<T.ApiStationPage>;
    const say = (language: Language): string => stationPageSectionsText(pageFromApi(page, "K"), language, new Date("2026-12-01T12:00:00Z"));
    expect(say("en")).toContain("- Lift 01: ");
    expect(say("en")).toContain("- Lift to platform 3: ");
    expect(say("ru")).toContain("к пути 3");
    expect(say("ru").split("\n").length).toBe(say("en").split("\n").length + 1);
  });
});

describe("a train on a board", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const row = (o: Partial<T.Departure>): T.Departure => ({ line: "377", category: "ICE", destination: "Basel SBB", plannedAt: "2026-12-01T13:00:00Z", expectedAt: null, delayMin: null, platform: null, plannedPlatform: null, platformChanged: false, cancelled: false, mode: "rail", routeType: 101, trainNumber: "377", ...o });
  const said = (o: Partial<T.Departure>): string => boardLine(row(o), false, now, "de");
  it("by its kind and number where the API gives the kind, whatever long-distance kind it is", () => {
    expect(said({})).toBe("14:00 ICE 377 → Basel SBB");
    expect(said({ category: "EST", trainNumber: "009412" })).toBe("14:00 EST 9412 → Basel SBB");
    expect(said({ category: null })).toBe("14:00 Fernzug 377 → Basel SBB");
  });
  it("a number alone takes the kind of its row; a line with its own letters, and a bus, stay", () => {
    expect(trainName({ line: "1", category: "S" })).toBe("S 1");
    for (const other of [{ line: "RE 5", category: "RE" }, { line: "27", category: null }, { line: null, category: "ICE" }, { line: "27", category: "Bus", mode: "bus", routeType: 3 }]) expect(trainName(other)).toBeUndefined();
  });
  it("without a destination says so in the seven languages", () => {
    const words = LANGUAGES.map((l) => shownDestination(" ", l));
    expect(new Set(words).size).toBe(LANGUAGES.length);
    for (const w of words) expect(w).not.toContain("?");
    expect(said({ destination: null })).toBe("14:00 ICE 377 → Ziel nicht angegeben");
  });
});
