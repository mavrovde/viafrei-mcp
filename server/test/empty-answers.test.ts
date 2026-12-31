/**
 * What an empty answer may be taken for, for every tool that lists what stands around a place (tools/empty-answers.ts):
 * abroad it is the end of the coverage; with old or partly read data it is not known; a Land is no circle.
 */
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { LOOKUPS, rowsIn } from "../src/tools/empty-answers.js";
import type { OperationId } from "../src/api/operations.js";
import { calls, exampleOf, handlerFor, mockServer, OPS, problem } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

type Row = Record<string, unknown>;
const PARIS = { lat: 48.8566, lon: 2.3522 };
/** The answer with every list in it empty. */
const emptied = (v: unknown): unknown => (Array.isArray(v) ? [] : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, emptied(x)])) : v);
const serve = (op: string, data: unknown, meta: Row = {}): void => mockServer.use(handlerFor(op, () => { const e = exampleOf<{ meta: Row }>(op); return HttpResponse.json({ ...e, data, meta: { ...e.meta, ...meta } }); }));
const dataOf = (op: string): unknown => exampleOf<{ data: unknown }>(op).data;
/** The reads that list what stands around a point, answered with nothing. */
const LISTS = ["listRoadConditions", "listFuelOptions", "listChargingOptions", "listParkingOptions", "listParkingBays", "listHydrogenOptions", "listSharingOptions", "listSpeedCameras", "listPois", "listNearby", "listStopBoards", "listStations", "listLorryRules"];
const nothing = (meta: Row = {}): void => { for (const op of LISTS) serve(op, op === "listHydrogenOptions" ? { stations: [], nearest: null } : emptied(dataOf(op)), { page: { limit: 20, hasMore: false, nextCursor: null }, ...meta }); };
const where = (mayLieOutsideGermany: boolean, meta: Row = {}): void => serve("describeLocation", { ...(dataOf("describeLocation") as Row), mayLieOutsideGermany }, meta);
const place = (name: string, kind: string, districtCode: string | null): void => mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ data: { name, label: name, kind, location: { lat: 48.95, lon: 11.4 }, districtCode, state: null, kreis: null, alternatives: [] }, meta: exampleOf<{ meta: Row }>("resolvePlace").meta })));
const ask = async (tool: string, args: Row) => {
  const { client, close } = await connect({ refreshWait: { totalMs: 0, pollMs: 1 } });
  try {
    calls.length = 0;
    const r = await client.callTool({ name: tool, arguments: { language: "en", ...args } });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    return { text: textOf(r), s: (r.structuredContent ?? {}) as Row, credit: (r._meta as { attribution: string }).attribution, ops: calls.map((c) => c.operationId) };
  } finally { await close(); }
};

/** Every tool that looks around a point, with what else it needs. */
const FINDERS: readonly (readonly [string, Row])[] = [
  ["check_autobahn_traffic", {}], ["check_road_status", {}], ["find_speed_cameras", {}], ["find_parking", {}], ["find_cheapest_fuel", { fuel: "e10" }], ["find_fuel_station", {}], ["find_charging_station", {}],
  ["find_hydrogen_station", {}], ["find_poi", { name: "Rathaus" }], ["find_nearby", {}], ["find_sharing", {}], ["get_departures", {}],
];
const ABROAD = "48.857, 2.352 may lie outside Germany. My data covers Germany only; what I find or do not find there says nothing about the place.";

describe("a point that may lie abroad", () => {
  it.each(FINDERS)("%s: nothing found is the end of the coverage, not \"none\"", async (tool, args) => {
    nothing();
    where(true);
    const { text, s, credit } = await ask(tool, { ...PARIS, ...args });
    expect(text.split("\n")[0]).toBe(ABROAD);
    expect(s).toMatchObject({ mayLieOutsideGermany: true });
    expect(credit).not.toBe("");
  });
  it.each(FINDERS)("%s: nothing found in Germany is answered as before", async (tool, args) => {
    nothing();
    where(false);
    const { text, s } = await ask(tool, { ...PARIS, ...args });
    expect(text).not.toMatch(/outside Germany|I cannot say/u);
    expect(s).not.toHaveProperty("mayLieOutsideGermany");
  });
  it("the region and the rules answered for a point are Germany's", async () => {
    where(true);
    // The answer stays: a pier or a ferry may lie outside too.
    const transit = await ask("check_transit_disruption", PARIS);
    expect(transit.text.startsWith(`${ABROAD}\n`)).toBe(true);
    expect(transit.text.length).toBeGreaterThan(ABROAD.length + 300);
    const rules = await ask("get_driving_rules", { topic: "lez", ...PARIS });
    expect(rules.text.startsWith(`${ABROAD}\n`)).toBe(true);
    expect(rules.text.length).toBeGreaterThan(ABROAD.length + 300);
    where(false);
    expect((await ask("check_transit_disruption", PARIS)).text).not.toContain("outside Germany");
    expect((await ask("get_driving_rules", { topic: "lez", ...PARIS })).text).not.toContain("outside Germany");
    expect((await ask("get_driving_rules", { topic: "speed" })).ops).not.toContain("describeLocation");
  });
  it("in every language, a different sentence; not judged is said to be so", async () => {
    nothing();
    where(true);
    const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("find_charging_station", { ...PARIS, language })).text.split("\n")[0]!));
    expect(new Set(said).size).toBe(LANGUAGES.length);
    where(false, { warnings: [{ code: "withheld", detail: "d" }] });
    const { text, s } = await ask("find_charging_station", PARIS);
    expect(text).toMatch(/^I cannot say whether there is really nothing: whether the point lies in Germany could not be checked just now\.\n\n/u);
    expect(s).toMatchObject({ degraded: true });
    // The check itself fails: the answer stands.
    mockServer.use(handlerFor("describeLocation", () => problem(503, "unavailable")));
    expect((await ask("find_charging_station", PARIS)).text).toMatch(/^I cannot say whether there is really nothing: whether the point lies in Germany could not be checked just now\.\n\n\S/u);
  });
  it("costs one read, and only where nothing is found at a place without an official key", async () => {
    where(true);
    expect((await ask("find_charging_station", PARIS)).ops).not.toContain("describeLocation");
    nothing();
    expect((await ask("find_charging_station", PARIS)).ops.filter((op) => op === "describeLocation")).toHaveLength(1);
    place("Musterstadt", "municipality", "02000");
    expect((await ask("find_charging_station", { place: "Musterstadt" })).ops).not.toContain("describeLocation");
  });
  it("a road asked beside the point is still answered", async () => {
    nothing();
    where(true);
    const { text } = await ask("check_autobahn_traffic", { roads: ["A1"], ...PARIS });
    expect(text.startsWith(`${ABROAD}\n`)).toBe(true);
    expect(text).toContain("A1 — ");
  });
});

describe("find_roadworks_ahead at a place", () => {
  const road = (): void => serve("getMotorwayConditions", dataOf("getMotorwayConditions"));
  it("abroad: said, beside a road too, whose works are still listed", async () => {
    nothing();
    where(true);
    place("Paris (Bercy Seine)", "station_area", null);
    const said = "Paris (Bercy Seine) may lie outside Germany. My data covers Germany only; what I find or do not find there says nothing about the place.";
    expect((await ask("find_roadworks_ahead", { place: "Paris (Bercy Seine)" })).text.split("\n")[0]).toBe(said);
    road();
    const both = (await ask("find_roadworks_ahead", { road: "A1", place: "Paris (Bercy Seine)" })).text;
    expect(both.split("\n")[0]).toBe(said);
    expect(both).toMatch(/\n8 roadworks sites[^\n]*\n[^\n]*\n- A101: /u);
    where(false);
    expect((await ask("find_roadworks_ahead", { road: "A1", place: "Paris (Bercy Seine)" })).text).not.toContain("outside Germany");
    // A road alone has no place to be asked for.
    expect((await ask("find_roadworks_ahead", { road: "A1" })).ops).not.toContain("describeLocation");
  });
  it("read in part: not known; in Germany and whole: as before", async () => {
    where(false);
    place("Musterstadt", "municipality", "02000");
    nothing({ warnings: [{ code: "partial", detail: "d" }] });
    expect((await ask("find_roadworks_ahead", { place: "Musterstadt" })).text).toMatch(/^I cannot say whether there is really nothing: a part/u);
    nothing();
    expect((await ask("find_roadworks_ahead", { place: "Musterstadt" })).text).not.toMatch(/I cannot say|outside Germany/u);
  });
  it("a Land: its middle point and the radius, or the whole Land read as one", async () => {
    place("Bayern", "state", "09");
    const { text, ops } = await ask("find_roadworks_ahead", { place: "Bayern" });
    expect(/whole Land: I searched only/u.test(text)).toBe(ops.includes("listRoadConditions"));
  });
});

describe("what is listed is not nothing", () => {
  const PART = { warnings: [{ code: "partial", detail: "d" }] };
  it("a list beside the data, and a read that is not the tool's first", async () => {
    where(true);
    nothing(PART);
    mockServer.use(handlerFor("listFuelOptions", () => { const e = exampleOf<{ meta: Row }>("listFuelOptions"); return HttpResponse.json({ ...e, data: [], meta: { ...e.meta, ...PART }, osmWithoutPrice: [{ id: "node/1", name: "Freie Tankstelle", brand: null, location: PARIS, distanceM: 300, sourceFamily: "f" }] }); }));
    expect((await ask("find_cheapest_fuel", { ...PARIS, fuel: "e10" })).text).not.toMatch(/I cannot say|outside Germany/u);
    nothing(PART);
    serve("listLorryRules", dataOf("listLorryRules"));
    expect((await ask("check_road_status", { ...PARIS, vehicle: "lorry" })).text).not.toMatch(/I cannot say|outside Germany/u);
  });
});

describe("old data and data read in part", () => {
  const PART = { warnings: [{ code: "partial", detail: "d" }] };
  it.each(FINDERS)("%s: whether nothing is there is not known", async (tool, args) => {
    nothing(PART);
    where(false);
    const { text, s } = await ask(tool, { ...PARIS, ...args });
    expect(text).toMatch(/^I cannot say whether there is really nothing: a part of the data could not be read\.\n\n/u);
    expect(s).toMatchObject({ degraded: true });
  });
  it("in every language; since when; rows found say nothing of it", async () => {
    place("Musterstadt", "municipality", "02000");
    nothing(PART);
    const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("find_poi", { name: "Rathaus", near: "Musterstadt", language })).text.split("\n")[0]!));
    expect(new Set(said).size).toBe(LANGUAGES.length);
    const f = exampleOf<{ meta: { freshness: Row[] } }>("listChargingOptions").meta.freshness[0]!;
    const old = { ...f, stale: true, dataAsOf: "2026-01-05T09:30:00Z" }, older = { ...f, family: "b", stale: true, dataAsOf: "2026-01-01T09:30:00Z" }, never = { ...f, family: "c", stale: true, dataAsOf: null };
    const empty = async (...freshness: Row[]): Promise<string> => { nothing({ freshness }); return (await ask("find_charging_station", { place: "Musterstadt" })).text; };
    // Every source that was asked is behind: out of date, since the last of them was current.
    expect(await empty(old, older, never)).toContain("the data is out of date, last known current at 2026-01-05 10:30");
    expect(await empty(never)).toContain("out of date, since when is not known");
    // One of several is always behind somewhere: nothing is said of it.
    expect(await empty(older, { ...f, stale: false })).not.toContain("I cannot say");
    // The weather's and the places' sources stand beside the rows.
    nothing({ freshness: [old, { ...f, family: "w", stale: false }], attribution: [{ family: "w", domain: "weather", text: "W", licence: "L" }] });
    expect((await ask("find_charging_station", { place: "Musterstadt" })).text).toContain("out of date");
    nothing({ freshness: [{ ...f, stale: false }, { ...f, family: "w", stale: true }], attribution: [{ family: "w", domain: "weather", text: "W", licence: "L" }] });
    expect((await ask("find_charging_station", { place: "Musterstadt" })).text).not.toContain("I cannot say");
    serve("listChargingOptions", dataOf("listChargingOptions"), PART);
    expect((await ask("find_charging_station", { place: "Musterstadt" })).text).not.toContain("I cannot say");
  });
  it("a source left out by its terms every day is no doubt here", async () => {
    nothing({ warnings: [{ code: "withheld", detail: "d" }] });
    where(false);
    expect((await ask("find_charging_station", PARIS)).text).not.toContain("I cannot say");
  });
  it("a later page without rows is the end of a list", async () => {
    nothing(PART);
    where(true);
    expect((await ask("find_parking", { ...PARIS, cursor: "10" })).text).not.toMatch(/I cannot say|outside Germany/u);
  });
});

describe("departure boards: the departures are the rows, not the stops", () => {
  const PART = { warnings: [{ code: "partial", detail: "d" }] };
  const SAID = /^I cannot say whether there is really nothing: a part of the data could not be read\.\n\n/u;
  const STOP = { id: "1:de:1", name: "Musterplatz", stopId: "de:1", distanceM: 90 };
  const LEAVES = { line: "2", category: null, destination: "Musterdorf", plannedAt: "2030-01-05T10:00:00Z", expectedAt: null, delayMin: null, platform: null, plannedPlatform: null, platformChanged: false, cancelled: false, mode: "bus" };
  const stops = (departures: unknown[], meta: Row): void => serve("listStopBoards", { ...(dataOf("listStopBoards") as Row), stops: [{ ...STOP, departures }] }, meta);
  const WINDOW = { from: "2030-01-05T09:30:00Z", until: "2030-01-05T10:30:00Z", matched: 0 };
  const board = (departures: unknown[], window: Row = {}, meta: Row = {}): void => serve("listStationDepartures", { ...(dataOf("listStationDepartures") as Row), window: { ...WINDOW, ...window }, departures }, meta);
  it("one stop near without a departure, read in part: not known, as the stop's own board says it", async () => {
    where(true);
    stops([], PART);
    const near = await ask("get_departures", PARIS);
    expect(near.text).toMatch(SAID);
    // A stop stands there: the point is covered, and is not looked up.
    expect(near.ops).not.toContain("describeLocation");
    board([], {}, PART);
    expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(SAID);
    expect((await ask("get_departures", { stop: "Schömpingbach" })).text).toMatch(SAID);
  });
  it("a departure, or a whole read: nothing is said", async () => {
    where(true);
    stops([LEAVES], PART);
    expect((await ask("get_departures", PARIS)).text).not.toMatch(/I cannot say|outside Germany/u);
    stops([], {});
    expect((await ask("get_departures", PARIS)).text).not.toMatch(/I cannot say|outside Germany/u);
    board([LEAVES], {}, PART);
    expect((await ask("get_departures", { stop: "Schömpingbach" })).text).not.toContain("I cannot say");
  });
  it("no stop near is an empty answer of the station search itself", async () => {
    where(false);
    mockServer.use(handlerFor("listStopBoards", () => problem(404, "not_found")));
    serve("listStations", [], PART);
    expect((await ask("get_departures", PARIS)).text).toMatch(SAID);
  });
  it("a train board that says how far it was read says it once", async () => {
    const b = dataOf("getTrainBoard") as Row;
    serve("getTrainBoard", { ...b, departures: [], degraded: true }, PART);
    serve("getRefresh", { ...(dataOf("getRefresh") as Row) });
    expect((await ask("get_train_departures", { eva_no: "8001001" })).text).not.toMatch(/^I cannot say/u);
  });

  describe("beyond the loaded timetable", () => {
    const REACH = "2030-01-04T23:00:00Z";
    it("nothing found there is no \"nothing leaves\", in every language", async () => {
      board([], { timetableUntil: REACH });
      const { text } = await ask("get_departures", { stop_id: "1:de:1" });
      expect(text).toMatch(/^No timetable data for [^\n]*10:30 to [^\n]*11:30: the loaded timetable ends at 2030-01-05 00:00\. Whether anything leaves Pienköckheim Nord then is not known\./u);
      expect(text).not.toContain("Nothing is scheduled");
      const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("get_departures", { stop_id: "1:de:1", language })).text.split("\n")[0]!));
      expect(new Set(said).size).toBe(LANGUAGES.length);
      // Departures held all the same (realtime) are listed: what else leaves is not known.
      board([LEAVES], { timetableUntil: REACH });
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(/^No timetable data for [^\n]* Whether anything else leaves Pienköckheim Nord then is not known\.\nDepartures from/u);
      // One sentence, not two, where the board was read in part as well.
      board([], { timetableUntil: REACH }, PART);
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(/^No timetable data/u);
      // Its last instant is excluded: a window that starts with the end lies beyond it, one that ends there does not.
      board([], { timetableUntil: WINDOW.from });
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(/^No timetable data/u);
      board([], { timetableUntil: WINDOW.until });
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(/^Nothing is scheduled/u);
    });
    it("no timetable loaded: not known either, in every language", async () => {
      board([], { timetableUntil: null });
      const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("get_departures", { stop_id: "1:de:1", language })).text.split("\n")[0]!));
      expect(said[LANGUAGES.indexOf("en")]).toBe("No timetable is loaded. Whether anything leaves Pienköckheim Nord then is not known.");
      expect(new Set(said).size).toBe(LANGUAGES.length);
      board([LEAVES], { timetableUntil: null });
      const other = await Promise.all(LANGUAGES.map(async (language) => (await ask("get_departures", { stop_id: "1:de:1", language })).text.split("\n")[0]!));
      expect(other[LANGUAGES.indexOf("en")]).toBe("No timetable is loaded. Whether anything else leaves Pienköckheim Nord then is not known.");
      expect(new Set([...said, ...other]).size).toBe(2 * LANGUAGES.length);
    });
    it("coaches listed after an empty board are known: what else leaves is not", async () => {
      const coaches = dataOf("listCoachDepartures") as { departures: Row[] };
      serve("listCoachDepartures", { ...coaches, departures: coaches.departures.map((c) => ({ ...c, vehicle: "coach" })) });
      board([], { timetableUntil: REACH });
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toMatch(/Whether anything else leaves [^\n]* then is not known\.\n\S/u);
      board([], { timetableUntil: "2030-01-05T10:15:00Z" });
      expect((await ask("get_departures", { stop_id: "1:de:1" })).text).toContain("what leaves after that is not fully known.");
    });
    it("a realtime departure after the timetable's end: what leaves then is not fully known, in every language", async () => {
      const late = { ...LEAVES, plannedAt: "2030-01-05T10:15:00Z" };
      const first = async (rows: Row[]): Promise<string[]> => { board(rows, { timetableUntil: "2030-01-05T10:15:00Z" }); return Promise.all(LANGUAGES.map(async (language) => (await ask("get_departures", { stop_id: "1:de:1", language })).text.split("\n")[0]!)); };
      const [none, some] = [await first([LEAVES]), await first([late])];
      expect(some[LANGUAGES.indexOf("en")]).toBe("The loaded timetable ends at 2030-01-05 11:15, before the end of the time asked: what leaves after that is not fully known.");
      expect(new Set([...none, ...some]).size).toBe(2 * LANGUAGES.length);
    });
    it("a window that passes its end: said first, with and without departures", async () => {
      const ends = "The loaded timetable ends at 2030-01-05 11:15, before the end of the time asked: what leaves after that is not known.";
      for (const departures of [[], [LEAVES]]) {
        board(departures, { timetableUntil: "2030-01-05T10:15:00Z" });
        const lines = (await ask("get_departures", { stop_id: "1:de:1" })).text.split("\n");
        expect(lines[0]).toBe(ends);
        expect(lines[1]).toMatch(departures.length === 0 ? /^Nothing is scheduled/u : /^Departures from/u);
      }
      const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("get_departures", { stop_id: "1:de:1", language })).text.split("\n")[0]!));
      expect(new Set(said).size).toBe(LANGUAGES.length);
    });
    it("a railway station without a number of its own answers from the same timetable", async () => {
      const s = (dataOf("listStations") as Row[])[0]!;
      serve("listStations", [{ ...s, eva: null, evaNumbers: [] }]);
      const trains = async (): Promise<string> => (await ask("get_train_departures", { station: String(s["name"]) })).text;
      board([], { timetableUntil: REACH });
      expect(await trains()).toMatch(/^No timetable data/u);
      board([LEAVES], { timetableUntil: "2030-01-05T10:15:00Z" });
      expect((await trains()).split("\n").slice(0, 2)).toEqual([expect.stringMatching(/^The loaded timetable ends/u), "Pienköckheim Nord:"]);
      board([], { timetableUntil: "2030-01-06T23:00:00Z" });
      expect(await trains()).toMatch(/^Pienköckheim Nord: no departures in the window\./u);
      board([], { timetableUntil: null });
      expect(await trains()).toMatch(/^No timetable is loaded\. Whether anything leaves Pienköckheim Nord then is not known\./u);
    });
  });
});

describe("every read of a tool", () => {
  /** The examples that hold no row: what stands in them when there is one. */
  const FILLED: Record<string, Row> = {
    listStationDepartures: { departures: [{}] }, listStopBoards: { stops: [{ distanceM: 1, departures: [{}] }] }, listSharingOptions: { stations: [{ distanceM: 1 }] },
  };
  itReadsSources("is a look-up, or its rows can be counted in the API's example", () => {
    const words = new Set(sourceFiles().filter((f) => f.startsWith("src/tools/")).flatMap((f) => [...sourceText(f).matchAll(/"([a-z]+[A-Za-z]+)"/gu)].map((m) => m[1]!)));
    const read = OPS.map((op) => op.operationId).filter((op) => words.has(op) && !LOOKUPS.has(op as OperationId));
    expect(read.length).toBeGreaterThan(20);
    expect(read.filter((op) => {
      const { data, ...beside } = exampleOf<{ data: unknown; meta?: unknown }>(op);
      delete beside.meta;
      return rowsIn(FILLED[op] === undefined ? data : { ...(data as Row), ...FILLED[op] }) + rowsIn(beside) === 0;
    }), "neither a look-up nor countable").toEqual([]);
  });
  it("a row that names several sources is a row", () => expect(rowsIn({ alerts: [{ sourceFamilies: ["a", "b"] }, { count: 3 }] })).toBe(1));
});

describe("a Land asked where one point is searched around", () => {
  it.each([["find_charging_station", {}], ["find_parking", {}], ["find_speed_cameras", {}], ["find_sharing", {}], ["find_cheapest_fuel", { fuel: "e10" }]] as const)("%s: the point and the radius are said, whatever is found", async (tool, args) => {
    place("Bayern", "state", "09");
    expect((await ask(tool, { place: "Bayern", ...args })).text).toMatch(/^Bayern is a whole Land: I searched only within [\d.]+ km of its middle point \(48\.950, 11\.400\)\. Name a town for another part of it\.\n\n/u);
    nothing();
    expect((await ask(tool, { place: "Bayern", ...args })).text).toMatch(/^Bayern is a whole Land/u);
    place("Musterstadt", "municipality", "02000");
    expect((await ask(tool, { place: "Musterstadt", ...args })).text).not.toContain("whole Land");
  });
  it("in every language; a tool that reads the whole Land says nothing of a point", async () => {
    place("Bayern", "state", "09");
    const said = await Promise.all(LANGUAGES.map(async (language) => (await ask("find_charging_station", { place: "Bayern", language })).text.split("\n")[0]!));
    expect(new Set(said).size).toBe(LANGUAGES.length);
    expect((await ask("check_road_status", { place: "Bayern" })).text).not.toContain("middle point");
    place("Berlin", "state", "11");
    expect((await ask("find_charging_station", { place: "Berlin" })).text).not.toContain("middle point");
  });
});
