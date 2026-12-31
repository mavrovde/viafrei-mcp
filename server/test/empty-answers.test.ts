/**
 * What an empty answer may be taken for, for every tool that lists what stands around a place (tools/empty-answers.ts):
 * abroad it is the end of the coverage; with old or partly read data it is not known; a Land is no circle.
 */
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { connect, textOf } from "./harness.js";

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
    expect((await ask("check_transit_disruption", PARIS)).text.split("\n")[0]).toBe(ABROAD);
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
    nothing({ freshness: [{ ...f, stale: true, dataAsOf: "2026-01-05T09:30:00Z" }] });
    expect((await ask("find_charging_station", { place: "Musterstadt" })).text).toContain("the data is out of date, last known current at 2026-01-05 10:30");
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
