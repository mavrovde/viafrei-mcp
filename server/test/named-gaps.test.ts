/**
 * An answer names what no source covers. Found on production, 2026-12-22: find_parking for Mainz listed the live
 * car parks of Wiesbaden and never said that Mainz publishes none; lorry parks whose occupancy waits for the terms
 * were "no occupancy published"; a station's lift count named no level; a region without a source of service alerts
 * was answered as if one had been silent.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Attribution } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { parkingGapTowns } from "../src/content/parking-gap-towns.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { facilitiesText } from "../src/tools/facilities.js";
import { levelsLine, levelsNamed, operatorsLine, otherOperators } from "../src/tools/facility-cover.js";
import { figureSources, parkingGapLine, parkingGapOf } from "../src/tools/parking-gaps.js";
import { notFullNote, NOT_FULL_NOTE, parkingLine } from "../src/tools/parking-words.js";
import { noAlertBlock } from "../src/tools/transit-words.js";
// @ts-expect-error a plain script, no types
import { extractOf, keysOf, parkingTownsOf, sourcesOf } from "../scripts/gen-road-gaps.mjs";
import { exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect } from "./harness.js";
import { sourceText } from "./source-text.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-22T21:00:00Z")); });
afterEach(() => { mockServer.resetHandlers(); vi.useRealTimers(); });
afterAll(() => mockServer.close());

type Body = { data: unknown; meta: Record<string, unknown> };
const serve = (op: string, data: unknown, meta: Record<string, unknown> = {}): void =>
  mockServer.use(handlerFor(op, () => HttpResponse.json({ data, meta: { ...exampleOf<Body>(op).meta, ...meta } })));
async function call(tool: string, args: Record<string, unknown>, o: Parameters<typeof connect>[0] = {}): Promise<{ text: string; lines: string[]; structured: Record<string, unknown> }> {
  const { client, close } = await connect(o);
  try {
    const r = (await client.callTool({ name: tool, arguments: { language: "de", ...args } })) as CallToolResult;
    const text = (r.content[0] as { text: string }).text;
    return { text, lines: text.split("\n"), structured: (r.structuredContent ?? {}) as Record<string, unknown> };
  } finally {
    await close();
  }
}
/** Said in seven languages, each in words of its own, each holding `part`. */
const inEveryLanguage = (say: (l: Language) => string, part: string): void => {
  const said = LANGUAGES.map(say);
  expect(new Set(said).size).toBe(LANGUAGES.length);
  for (const s of said) expect(s).toContain(part);
};

const credit = (family: string, text: string, publisher?: string): Attribution => ({ family, text, licence: "dl-de/by-2-0", ...(publisher === undefined ? {} : { publisher }) });
const WI = credit("wi", "Parkhäuser Wiesbaden: Landeshauptstadt Wiesbaden, Tiefbauamt via Mobilithek, Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert");
const site = (o: Partial<T.ParkingSite> = {}): T.ParkingSite =>
  ({ id: "p1", name: "Luisenforum", operator: null, kind: "garage", location: { lat: 50.08, lon: 8.24 }, distanceM: 8_400, occupancy: { free: 120, total: 800, state: "free", observedAt: "2026-12-22T20:55:00Z" }, termsRequired: false, sourceFamily: "wi", ...o });
const place = (name: string, districtCode: string) => [{ name, kind: "municipality", state: null, country: "DE", location: { lat: 50, lon: 8.27 }, districtCode, sourceFamily: "bkg_gvisys" }];

describe("the towns are the register's", () => {
  const register = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures/gap-register.json"), "utf8")) as { gaps: Record<string, string>[]; keys: { code: string; name: string }[] };
  it("both generated files are what the generator writes from the register's rows", () => {
    const written = sourcesOf(register.gaps, register.keys) as Record<string, string>;
    expect(Object.keys(written)).toEqual(["road-gap-towns.ts", "parking-gap-towns.ts"]);
    for (const [name, text] of Object.entries(written)) expect(sourceText(`src/content/${name}`), name).toBe(text);
    expect(extractOf(register.gaps)).toEqual(register.gaps);
  });
  it("every listed town is found by its key, and answers", () => {
    const listed = register.gaps.filter((g) => g["class"] === "parking_occupancy");
    expect(listed.length).toBeGreaterThan(40);
    expect(Object.values(parkingGapTowns()).map((t) => t.name).sort()).toEqual(listed.map((g) => g["place"]).sort());
    for (const [code, t] of Object.entries(parkingGapTowns())) expect(parkingGapOf({ code }, undefined, [])).toEqual(t);
  });
  it("a row with a status or a day the generator does not know refuses the run", () => {
    const keys = keysOf("07315000|Mainz");
    const row = (o: object) => [{ class: "parking_occupancy", kind: "city", land: "RP", place: "Mainz", status: "none published", checked: "2026-12-22", ...o }];
    expect(parkingTownsOf(row({}), keys)).toEqual({ "07315000": { name: "Mainz", offered: false, checked: "2026-12-22" } });
    expect(parkingTownsOf(row({ status: "offered, not held" }), keys)["07315000"].offered).toBe(true);
    expect(() => parkingTownsOf(row({ status: "held" }), keys)).toThrow("Mainz: unknown status held");
    expect(() => parkingTownsOf(row({ checked: undefined }), keys)).toThrow("Mainz: no day it was checked");
  });
});

describe("find_parking in a town without a usable source of live occupancy", () => {
  const MAINZ = "Für die Parkhäuser in Mainz ist keine frei nutzbare aktuelle Belegung veröffentlicht (zuletzt geprüft: 22.12.2026).";
  it("Mainz: it says so first, and whose the listed car parks are", async () => {
    serve("listPlaces", place("Mainz", "07315000"));
    serve("listParkingOptions", [site(), site({ id: "p2", name: "Coulinstraße" }), site({ id: "p3", name: "P3", occupancy: null })], { attribution: [WI], around: null });
    const r = await call("find_parking", { place: "Mainz" });
    expect(r.lines[0]).toBe(`${MAINZ} Die Belegung in dieser Liste gehört zu Anlagen anderer Quellen: Parkhäuser Wiesbaden: Landeshauptstadt Wiesbaden, Tiefbauamt via Mobilithek (2).`);
    expect(r.lines[1]).toBe("Parken um Mainz (Umkreis 10 km), nächste zuerst:");
    expect(r.structured["noLiveOccupancySource"]).toBe("Mainz");
  });
  it("with OpenStreetMap's car parks alone, and with free spaces asked where nothing is held", async () => {
    serve("listPlaces", place("Mainz", "07315000"));
    const osm = [{ id: "o1", name: "Theater", operator: null, street: null, houseNo: null, zip: null, town: null, location: { lat: 50, lon: 8.27 }, distanceM: 200 }];
    serve("listParkingOptions", [], { around: { osmCarParks: osm, osmDataAsOf: "2026-12-01", roadContext: null } });
    const alone = await call("find_parking", { place: "Mainz" });
    expect(alone.lines[0]).toBe(MAINZ);
    expect(alone.lines[1]).toContain("OpenStreetMap");
    expect(alone.structured["noLiveOccupancySource"]).toBe("Mainz");
    serve("listParkingOptions", [], { around: null });
    const free = await call("find_parking", { place: "Mainz", only_with_free_spaces: true });
    expect(free.lines[0]).toBe(MAINZ);
    expect(free.lines[1]).toContain("ob gerade Plätze frei sind, kann ich nicht sagen");
    // Nothing held at all, with and without a filter on facilities; and sites held, none of them with free spaces.
    const nothing = await call("find_parking", { place: "Mainz" });
    expect(nothing.lines.slice(0, 2)).toEqual([MAINZ, expect.stringMatching(/^Ich kenne um Mainz/u)]);
    expect(nothing.structured).toMatchObject({ facilitiesInScope: 0, noLiveOccupancySource: "Mainz" });
    expect((await call("find_parking", { place: "Mainz", facilities: ["shower"] })).lines.slice(0, 2)).toEqual([MAINZ, expect.stringMatching(/^Ich kenne um Mainz/u)]);
    mockServer.use(handlerFor("listParkingOptions", (u) => HttpResponse.json({ data: u.searchParams.has("free_min") ? [] : [site()], meta: { ...exampleOf<Body>("listParkingOptions").meta, around: null } })));
    const full = await call("find_parking", { place: "Mainz", only_with_free_spaces: true });
    expect(full.lines.slice(0, 2)).toEqual([MAINZ, "Keine Parkplätze gefunden. Gesucht im Umkreis von 10 km um Mainz."]);
    expect(full.structured).toEqual({ noLiveOccupancySource: "Mainz" });
  });
  it("nothing of it for another town, a point, a road, or another kind of parking", async () => {
    serve("listPlaces", place("Wiesbaden", "06414000"));
    serve("listParkingOptions", [site()], { attribution: [WI], around: null });
    const other = await call("find_parking", { place: "Wiesbaden" });
    expect(other.lines[0]).toBe("Parken um Wiesbaden (Umkreis 10 km), nächste zuerst:");
    expect("noLiveOccupancySource" in other.structured).toBe(false);
    expect((await call("find_parking", { lat: 50, lon: 8.27 })).lines[0]).toMatch(/^Parken um /u);
    for (const kind of ["truck", "rest_area", "park_and_ride"]) expect(parkingGapOf({ code: "07315000" }, kind, [])).toBeUndefined();
    expect(parkingGapOf({ code: "07315000" }, "car_park", [])?.name).toBe("Mainz");
    expect(parkingGapOf({}, undefined, [])).toBeUndefined();
    expect(parkingGapOf({ code: "07315000".slice(0, 5), name: "Mainz" }, undefined, [])?.name).toBe("Mainz");
    expect(parkingGapOf({ code: "07999000", name: "Mainz" }, undefined, [])).toBeUndefined();
  });
  it("a source that names the town itself has overtaken the register: no gap is said", () => {
    const of = (name: string, code = "07315000") => parkingGapOf({ code }, undefined, [{ name, sites: 1 }]);
    expect(of("Parkdaten: Stadt Mainz")).toBeUndefined();
    expect(of("Parkhäuser Mainz: Betreiber")).toBeUndefined();
    expect(of("Mainzer Betriebe")?.name).toBe("Mainz");
    expect(of("Kurmainz")).toEqual(parkingGapTowns()["07315000"]);
    const hamm = Object.entries(parkingGapTowns()).find(([, t]) => t.name === "Hamm")![0];
    expect(of("Hammer Parkhaus", hamm)?.name).toBe("Hamm");
    expect(of("Hammer Parkhaus: Stadt Hamm", hamm)).toBeUndefined();
    // Mainz-Kastel is Wiesbaden's.
    expect(of("Parkhaus Mainz-Kastel")?.name).toBe("Mainz");
    // The short name a city calls itself by.
    const key = (name: string): string => Object.entries(parkingGapTowns()).find(([, t]) => t.name === name)![0];
    for (const [name, own] of [["Frankfurt am Main", "Stadt Frankfurt"], ["Halle (Saale)", "Stadt Halle"], ["Ludwigshafen am Rhein", "Stadt Ludwigshafen"], ["Mülheim an der Ruhr", "Stadt Mülheim"]] as const) {
      expect(of(own, key(name)), own).toBeUndefined();
      expect(of("Stadt Wiesbaden", key(name))?.name).toBe(name);
    }
  });
  it("a Land's bundle is not whose the car park is: its operator, else that the bundle names none", () => {
    const NRW = credit("nrw", "Parkhäuser NRW: NRW.Mobidrom via Mobilithek, Datenlizenz Deutschland – Namensnennung – Version 2.0, Daten verändert");
    const sites = [site({ sourceFamily: "nrw", operator: "Parkbetriebe A" }), site({ sourceFamily: "nrw", operator: " " }), site({ sourceFamily: "nrw" }), site({ operator: "Q-Park" })];
    expect(figureSources(sites, [NRW, WI], "de")).toEqual([
      { name: "Parkbetriebe A", sites: 1 }, { name: "Parkhäuser NRW: NRW.Mobidrom via Mobilithek — Sammeldaten des Landes, Stadt und Betreiber nicht genannt", sites: 2 },
      { name: "Parkhäuser Wiesbaden: Landeshauptstadt Wiesbaden, Tiefbauamt via Mobilithek", sites: 1 }]);
    const one = (text: string, l: Language = "de") => figureSources([site()], [credit("wi", text)], l)[0]!.name;
    inEveryLanguage((l) => one("Parkhäuser NRW: X", l), "Parkhäuser NRW: X — ");
    expect(one("Parkdaten Hessen: X")).toContain("Sammeldaten");
    for (const own of ["Parkhäuser Hamburg: X", "Parkdaten Bremen: X", "P+R Berlin: X", "Parkdaten: Stadt A via NRW.Mobidrom"]) expect(one(own)).toBe(own);
  });
  it("the sources counted: car parks with a figure or a word, by the credit up to its licence", () => {
    const occ = (o: object) => ({ free: null, total: null, state: "unknown", observedAt: null, ...o });
    const BW = credit("bw", "Parkdaten: Stadt Mannheim via MobiData BW, CC BY 4.0, bearbeitet");
    const sites = [site(), site({ occupancy: occ({}) }), site({ occupancy: null }), site({ kind: "truck_parking" }), site({ kind: "truck" }), site({ kind: "rest_area" }), site({ sourceFamily: "unnamed" }),
      ...["free", "filling", "full", "closed"].map((state) => site({ sourceFamily: "bw", occupancy: occ({ state }) }))];
    expect(figureSources(sites, [WI, BW], "de")).toEqual([
      { name: "Parkhäuser Wiesbaden: Landeshauptstadt Wiesbaden, Tiefbauamt via Mobilithek", sites: 1 }, { name: "Parkdaten: Stadt Mannheim via MobiData BW", sites: 4 }]);
    const bare = (text: string) => figureSources([site()], [credit("wi", text)], "de")[0]!.name;
    for (const l of ["CC0 1.0", "dl-de/zero-2-0", "ODbL 1.0", "CC-BY 4.0"]) expect(bare(`Stadt X, ${l}, a`)).toBe("Stadt X");
    expect(bare("Stadt X, CCB Amt")).toBe("Stadt X, CCB Amt");
  });
  it("in every language, a source that is only offered in other words than none", () => {
    const gap = { name: "Potsdam", offered: false, checked: "2026-12-22" };
    const two = [{ name: "Stadt A", sites: 2 }, { name: "Stadt B", sites: 1 }];
    inEveryLanguage((l) => parkingGapLine(gap, two, l), "Stadt A (2); Stadt B (1)");
    inEveryLanguage((l) => parkingGapLine({ ...gap, offered: true }, [], l), "Potsdam");
    for (const l of LANGUAGES) {
      expect(parkingGapLine(gap, [], l)).toMatch(/2026/u);
      expect(parkingGapLine({ ...gap, offered: true }, [], l)).toMatch(/2026/u);
      expect(parkingGapLine({ ...gap, offered: true }, [], l)).not.toBe(parkingGapLine(gap, [], l));
    }
    expect(parkingGapLine(parkingGapOf({ code: "12054000" }, undefined, [])!, [], "de")).toBe("Aktuelle Belegung für die Parkhäuser in Potsdam: Eine Quelle wird angeboten, ich lese sie aber noch nicht (Stand 22.12.2026).");
  });
});

describe("an occupancy held back for the terms is not one nobody publishes", () => {
  const lorry = site({ name: "Rasthof", kind: "truck_parking", occupancy: null, termsRequired: true });
  it("the line and the closing sentence, in every language", () => {
    expect(parkingLine(lorry, 0, "de")).toBe("1. Rasthof — Lkw-Parkplatz, 8,4 km, Belegung nur nach Zustimmung zu den Nutzungsbedingungen");
    inEveryLanguage((l) => parkingLine(lorry, 0, l), "Rasthof");
    for (const l of LANGUAGES) {
      expect(parkingLine(lorry, 0, l)).not.toBe(parkingLine({ ...lorry, termsRequired: false }, 0, l));
      expect(notFullNote(l, [site(), lorry])).not.toBe(NOT_FULL_NOTE[l]);
      expect(notFullNote(l, [site({ occupancy: null }), site({ termsRequired: true })])).toBe(NOT_FULL_NOTE[l]);
    }
    inEveryLanguage((l) => notFullNote(l, [lorry]), "");
    // Given after the terms were accepted: the figure, not the terms.
    expect(parkingLine({ ...lorry, occupancy: site().occupancy }, 0, "de")).toContain("120 frei");
  });
  it("find_parking says it where the terms were not accepted", async () => {
    const terms = exampleOf<{ meta: Record<string, unknown> }>("listParkingOptions").meta["terms"];
    serve("listMotorwayParking", [lorry], { terms });
    const r = await call("find_parking", { road: "A7", language: "en" });
    expect(r.text).toContain("occupancy only after the terms of use are accepted");
    expect(r.text).not.toContain("no occupancy published");
    expect(r.text).toContain("or I give it only after the terms of use are accepted — it does not mean the site is full.");
  });
});

describe("a station's lift answer names its operators and levels (Leipzig Hbf)", () => {
  type Unit = T.StationFacilitiesData["facilities"][number];
  const unit = (position: string | null, o: Partial<Unit> = {}): Unit => ({ id: `db:${position ?? "x"}`, kind: "elevator", position, state: "active", sourceFamily: "openstation_siri_fm", ...o });
  const leipzig = [unit("von EG zu UG"), unit("von UG zu Gleis 1/2"), unit("zu Gleis 1/2"), unit("Osthalle")];
  const data = (facilities: Unit[], active = facilities.length) => ({ station: { name: "Leipzig Hbf" }, counts: { active, inactive: 0, unknown: 0 }, facilities, platforms: null });
  it("the levels the recorded names state, the tunnel among them, and never that they name none", async () => {
    // DB's own names, recorded: Leipzig Hbf's City-Tunnel units, and the lift at Köln Neumarkt.
    const recorded = ["City-Tunnel, Bahnsteig Gleis 1/2", "City-Tunnel, Verteilerebene zu Gleis 1/2", "City-Tunnel, Gleis 1/2 aufwärts Richtung Querbahnsteig", "City-Tunnel, Verteilerebene abwärts", "City-Tunnel, Westhalle zur Verteilerebene", "Querbahnsteig zu Gleis 10/11"];
    expect(levelsNamed(recorded.map((x) => unit(x)))).toEqual({ levels: [], words: ["City-Tunnel", "Verteilerebene", "Querbahnsteig"], platforms: ["1/2", "10/11"] });
    expect(levelsNamed([unit("Aufzug Neumarkt Zwischenebene")]).words).toEqual(["Zwischenebene"]);
    expect(levelsNamed([unit("City-Tunnel, Verteilerebene abwärts")]).words).toEqual(["City-Tunnel", "Verteilerebene"]);
    serve("listStationFacilities", data(recorded.map((x, i) => unit(x, { id: `r${i}` }))), { attribution: [credit("openstation_siri_fm", "Aufzüge und Fahrtreppen (Status): Deutsche Bahn AG / DB InfraGO AG (OpenStation) via Mobilithek, CC0 1.0")] });
    const r = await call("check_station_facilities", { station: "Leipzig Hbf" });
    expect(r.lines[0]).toContain("Aufzüge an Haltestellen städtischer Verkehrsbetriebe (Straßenbahn, Stadtbahn, U-Bahn) sind darin nicht enthalten");
    expect(r.lines[0]).toMatch(/Ebenen und Gleise laut diesen Einträgen: City-Tunnel, Verteilerebene, Querbahnsteig, Gleis 1\/2, 10\/11\. Ob eine Ebene, die diese Einträge nicht nennen, Anlagen hat, geht daraus nicht hervor\.$/u);
    expect(r.text).not.toContain("S-Bahn-Tunnel");
  });
  it("DB's abbreviations and other words, each once, platforms by number", () => {
    expect(levelsNamed([unit("1. UG zu 2.UG"), unit("zum OG"), unit("zu Gl. 10"), unit("Gleise 3 und 4a"), unit("Bahnsteig Gleis 1-3"), unit("Gleis 1-3"), unit(null)]))
      .toEqual({ levels: ["1. UG", "2. UG", "OG"], words: [], platforms: ["1-3", "3 und 4a", "10"] });
    expect(levelsNamed([unit("Bahnsteig 6 zu Ebene -1"), unit("Zwischengeschoss"), unit("1. Untergeschoss"), unit("Fußgängertunnel"), unit("Bahnsteig Nord")]).words)
      .toEqual(["Bahnsteig 6", "Ebene -1", "Zwischengeschoss", "1. Untergeschoss", "Fußgängertunnel", "Bahnsteig"]);
    expect(levelsNamed([unit("EGON-Platz"), unit("SUG"), unit("Zugleis 5"), unit("Gleis"), unit("ebenerdig"), unit("Tunnelstraße")])).toEqual({ levels: [], words: [], platforms: [] });
  });
  it("in every language; a cut list speaks for its entries only; names nobody recognises claim nothing", () => {
    inEveryLanguage((l) => levelsLine(l, [unit("1. OG"), unit("EG"), unit("UG")], true), "S-Bahn");
    inEveryLanguage((l) => levelsLine(l, [unit("1. OG"), unit("EG"), unit("UG zu Gleis 7")], false), "(1. OG)");
    inEveryLanguage((l) => levelsLine(l, [unit("City-Tunnel")], true), "City-Tunnel");
    for (const l of LANGUAGES) {
      expect(levelsLine(l, leipzig, false)).not.toContain("S-Bahn");
      expect(levelsLine(l, [unit("City-Tunnel")], true)).not.toMatch(/S-Bahn|,,| ,/u);
      expect(levelsLine(l, leipzig, true)).not.toMatch(/,,| ,/u);
      expect(levelsLine(l, [unit("Osthalle")], false)).toBe("");
      expect(levelsLine(l, leipzig, true).endsWith(levelsLine(l, [unit("Osthalle")], true))).toBe(true);
      expect(new Set(["1. OG", "1. UG", "EG"].map((x) => levelsLine(l, [unit(x)], false).replace(x, ""))).size).toBe(3);
    }
    expect(levelsLine("de", [unit("Osthalle")], true)).toBe("Ob eine Ebene, die diese Einträge nicht nennen, etwa ein S-Bahn-Tunnel, Anlagen hat, geht daraus nicht hervor.");
    expect(levelsLine("en", [unit("1. UG"), unit("Gleis 7")], false)).toBe("Levels and platforms these entries name: basement (1. UG), platform 7.");
    expect(levelsLine("de", [unit("EG")], false)).toBe("Ebenen und Gleise laut diesen Einträgen: Erdgeschoss (EG).");
    expect(facilitiesText("de", data(leipzig), undefined, 20)).toContain("S-Bahn-Tunnel");
    expect(facilitiesText("de", data(leipzig, 9), undefined, 4)).not.toContain("S-Bahn-Tunnel");
  });
  it("another operator's units are counted as that operator's, and nothing is said to be left out", async () => {
    const credits = [credit("city_lifts", "Aufzugsdaten: Verkehrsbetriebe A", "Verkehrsbetriebe A"), credit("bare", " Betrieb B "), credit("openstation_siri_fm", "Aufzüge: Deutsche Bahn AG / DB InfraGO AG"), credit("db_fasta", "Aufzüge: Deutsche Bahn AG")];
    const city = unit("Gleis 1", { id: "c1", sourceFamily: "city_lifts" });
    expect(otherOperators([city, city, unit("a", { sourceFamily: "bare" }), unit("b"), unit("c", { sourceFamily: "db_fasta" }), unit("d", { sourceFamily: "fasta" }), unit("e", { sourceFamily: "unnamed" })], credits)).toEqual(["Verkehrsbetriebe A", "Betrieb B"]);
    const { sourceFamily: _, ...plain } = unit("f");
    expect(otherOperators([plain], credits)).toEqual([]);
    inEveryLanguage((l) => operatorsLine(l, [unit("x"), city], ["Verkehrsbetriebe A"], credits), "DB, Verkehrsbetriebe A");
    expect(operatorsLine("de", [city], ["Verkehrsbetriebe A"], credits)).toBe("Gezählt sind die Anlagen, die diese Betreiber für diesen Bahnhof melden: Verkehrsbetriebe A.");
    serve("listStationFacilities", data([unit("EG"), city]), { attribution: credits });
    const r = await call("check_station_facilities", { station: "Köln Hbf" });
    expect(r.lines[0]).toContain("melden: DB, Verkehrsbetriebe A.");
    expect(r.lines[0]).not.toContain("nicht enthalten");
  });
});

describe("a region no alert was ever seen for says that no source read has reported one (Köln, Aachen)", () => {
  const data = (newestAlertSeenAt: string | null, o: Partial<T.DisruptionData> = {}): T.DisruptionData =>
    ({ alerts: [], alertsTotal: 0, alertsChecked: true, windowMin: 60, punctuality: null, line: null, alertsCoverage: { covered: false, lookbackDays: 14, lands: [{ land: "05", alertsSeen: 0, newestAlertSeenAt }] }, ...o });
  it("in the answer, never as no disruption, and never that no source is connected: two read nationwide", async () => {
    serve("listTransitDisruptions", data(null));
    const r = await call("check_transit_disruption", { region: "Nordrhein-Westfalen" });
    expect(r.text).toContain("Störungsmeldungen für Nordrhein-Westfalen: Keine der Meldungsquellen, die ich lese, hat je eine Störung für dieses Gebiet gemeldet. Dass keine in Kraft ist, heißt hier also nichts");
    expect(r.text).not.toContain("derzeit keine in Kraft");
    expect(r.structured["alertsCovered"]).toBe(false);
    serve("listTransitDisruptions", data(null, { alertsCoverage: null }));
    expect((await call("check_transit_disruption", { region: "Nordrhein-Westfalen" })).structured["alertsCovered"]).toBeNull();
  });
  it("in every language; a source silent for the lookback is dated, not said never to have reported", () => {
    inEveryLanguage((l) => noAlertBlock(l, "Köln", data(null))!, "Köln");
    inEveryLanguage((l) => noAlertBlock(l, "Köln", data("2026-11-02T10:00:00Z"))!, "14");
    for (const l of LANGUAGES) {
      expect(noAlertBlock(l, "Köln", data(null))).not.toMatch(/14|connected|angeschlossen|подключ|свързан|підключ|conectat|bağlı/u);
      expect(noAlertBlock(l, "Köln", data("2026-11-02T10:00:00Z"))).toMatch(/2026/u);
    }
  });
});
