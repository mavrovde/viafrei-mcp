/**
 * How far an answer about a place looked (tools/reach.ts). The two cases are production's of 2026-12-23: "Herne" and
 * "Stuttgart from 10 January" both said there were no roadworks, read in the API's default circle of 2 km, while
 * works lay 2.4 to 4.9 km from Herne's centre and 4.6 to 7.9 km from Stuttgart's. The API here keeps to the radius
 * it is asked, 2 km when it is asked none, as the real one does.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiConfigFromEnv } from "../src/api/client.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { lorryReachKm, noLorryRule, roadReachKm, searchedLand, searchedLine } from "../src/tools/reach.js";

const LANGS = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
type Lang = (typeof LANGS)[number];
type Q = Record<string, unknown>;

const PLACES: Record<string, { name: string; kind: string; districtCode: string | null; location: { lat: number; lon: number } }> = {
  Herne: { name: "Herne", kind: "municipality", districtCode: "05916000", location: { lat: 51.538, lon: 7.226 } },
  Stuttgart: { name: "Stuttgart", kind: "municipality", districtCode: "08111000", location: { lat: 48.776, lon: 9.183 } },
  Wesel: { name: "Wesel", kind: "municipality", districtCode: "05170048", location: { lat: 51.659, lon: 6.617 } },
  "Schlossplatz 1": { name: "Schlossplatz 1", kind: "address", districtCode: null, location: { lat: 48.778, lon: 9.18 } },
};
const work = (id: string, distanceM: number, from = "2026-12-01T00:00:00Z", kind = "roadworks") => ({
  id, kind, road: null, roadType: "urban", severity: "minor", headline: `Work ${id}`, subtitle: null, description: null, direction: "unknown", directionText: null, blocked: false,
  lanes: null, lengthM: null, delayMin: null, closureScope: null, location: { lat: 51.5, lon: 7.2 }, position: null, distanceM, sourceFamily: "city_works",
  textLanguage: "de", updatedAt: "2026-12-20T00:00:00Z", validity: { from, until: "2027-03-31T00:00:00Z" },
});
const WORKS: Record<string, ReturnType<typeof work>[]> = {
  "51.538,7.226": [work("h1", 2_400), work("h2", 4_900)],
  "48.776,9.183": [work("s1", 4_600, "2027-01-11T00:00:00Z"), work("s2", 6_100, "2027-01-12T00:00:00Z"), work("s3", 7_900, "2027-01-12T00:00:00Z")],
};

async function run(tool: string, args: Q, language: Lang = "en", config: Q = {}) {
  const asked: { op: string; q: Q }[] = [];
  const meta = { requestId: "r", generatedAt: "2026-12-23T12:13:00Z", language, asOf: "2026-12-23T12:00:00Z", freshness: [], attribution: [], notes: { condition: [], purpose: [] }, warnings: [] };
  const get = async (op: string, q: Q) => {
    asked.push({ op, q });
    if (op === "resolvePlace") { const p = PLACES[String(q["q"])]; return p === undefined ? { data: null, meta: { ...meta, unresolved: "not_found", suggestions: [] } } : { data: { ...p, label: p.name, alternatives: [] }, meta }; }
    if (op === "listRoadConditions") {
      const situations = (WORKS[String(q["at"])] ?? []).filter((s) => s.distanceM <= Number(q["radius_m"] ?? 2_000));
      return { data: { lamp: "amber", lampReason: null, situations }, meta: { ...meta, page: q["at"] === "50,8" ? { limit: 100, hasMore: true, nextCursor: `c${asked.length}` } : { limit: 20, hasMore: false } } };
    }
    if (op === "listStateRoadConditions") return { data: { lamp: "green", lampReason: null, situations: [] }, meta };
    if (op === "getPlacesCoverage") return { data: { kinds: [{ kind: "municipality" }], addresses: [{ land: "08" }] }, meta };
    if (op === "listStopBoards") return { data: { location: { lat: 0, lon: 0 }, window: { from: "", until: "" }, stops: [] }, meta };
    if (["listLorryRules", "listPois", "listPlaces", "listParkingOptions"].includes(op)) return { data: [], meta };
    if (op === "listCoachDepartures" || op === "listRoadContext" || op === "listCityTraffic") throw new ApiError("not_offered", "not offered", 404);
    throw new Error(op);
  };
  const r = await HANDLERS[tool]!({ ...args, language }, { tool, language, api: { get, config, within: () => ({ get }) } } as never);
  return { text: (r.content[0] as { text: string }).text, asked, r, radius: (op: string) => asked.filter((a) => a.op === op).map((a) => a.q["radius_m"]) };
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T12:13:00Z")); });
afterEach(() => vi.useRealTimers());

describe("the two false answers of 2026-12-23", () => {
  it("Herne: the works around it are found in one read, and the answer says how far it looked", async () => {
    const works = await run("find_roadworks_ahead", { place: "Herne" });
    expect(works.radius("listRoadConditions")).toEqual([8_000]);
    expect(works.text.split("\n").slice(0, 3).join("\n")).toContain("Searched within 8 km of Herne.\n2 roadworks sites for");
    const status = await run("check_road_status", { place: "Herne" });
    expect(status.radius("listRoadConditions")).toEqual([8_000]);
    expect(status.text.split("\n")[0]).toMatch(/^No jam .*\. Searched within 8 km of Herne\.$/u);
    expect(status.text).toContain("Work h2");
    expect(status.r.structuredContent).toMatchObject({ place: "Herne", radiusKm: 8, counts: { entries: 2 } });
  });

  it("Stuttgart from 10 January: the three works of the window at 4.6 to 7.9 km", async () => {
    const { text } = await run("find_roadworks_ahead", { place: "Stuttgart", from: "2027-01-10", to: "2027-01-17" }, "de");
    expect(text).toContain("Gesucht im Umkreis von 8 km um Stuttgart.\nIm Zeitraum 10.01.2027–17.01.2027 3 Baustellen:");
    expect(text.match(/^- /gmu)).toHaveLength(3);
  });
});

describe("'none' is never said without where it was looked for", () => {
  it.each(LANGS)("roadworks and road status around a place with nothing (%s)", async (language) => {
    const searched = searchedLine(5, "Wesel", language);
    expect(searched).toMatch(/5 (?:km|км).*Wesel|Wesel.*5 km/u);
    const works = (await run("find_roadworks_ahead", { place: "Wesel" }, language)).text.split("\n").filter((l) => l.includes(searched));
    expect(works).toHaveLength(1);
    // One line: what was not found, then where.
    expect(works[0]!.length).toBeGreaterThan(searched.length + 20);
    expect((await run("check_road_status", { place: "Wesel" }, language)).text.split("\n")[0]!.endsWith(` ${searched}`)).toBe(true);
    expect((await run("check_road_status", { place: "Wesel", road: "B58" }, language)).text.split("\n")[0]!.endsWith(` ${searched}`)).toBe(true);
  });

  it("a road whose pages were not all read: none among those read, and where", async () => {
    const { text } = await run("check_road_status", { lat: 50, lon: 8, road: "B58" });
    expect(text.split("\n")[0]).toMatch(/^B58 near 50\.000, 8\.000: .+ Searched within 5 km of 50\.000, 8\.000\.$/u);
  });

  it.each(LANGS)("a motorway question by place reads and says the 25 km its schema promises (%s)", async (language) => {
    const { text, radius, r } = await run("check_autobahn_traffic", { lat: 51.659, lon: 6.617 }, language);
    expect(radius("listRoadConditions")).toEqual([25_000]);
    expect(text.split("\n")[0]!.endsWith(searchedLine(25, "51.659, 6.617", language))).toBe(true);
    expect(r.structuredContent).toMatchObject({ radiusKm: 25 });
  });

  it.each(LANGS)("everyday places, stops, lorry rules, car parks and the place index (%s)", async (language) => {
    const poi = await run("find_poi", { name: "Rathaus", near: "Wesel" }, language);
    expect(poi.radius("listPois")).toEqual([10_000]);
    expect(poi.text).toContain(searchedLine(10, "Wesel", language));
    expect((await run("find_poi", { name: "Rathaus", lat: 51.659, lon: 6.617, radius_km: 3 }, language)).text).toContain(searchedLine(3, "51.65900, 6.61700", language));
    expect((await run("find_poi", { name: "Rathaus", in: "Wesel" }, language)).text).not.toContain("10 k");
    expect((await run("get_departures", { lat: 51.659, lon: 6.617 }, language)).text).toContain(searchedLine(5, "51.659, 6.617", language));
    for (const [vehicle, km] of [["lorry", 5], ["long_lorry", 25]] as const) {
      const lorry = await run("check_road_status", { place: "Wesel", vehicle }, language);
      expect(lorry.radius("listLorryRules")).toEqual([km * 1_000]);
      expect(lorry.text).toContain(noLorryRule(km, language));
      expect(noLorryRule(km, language)).toMatch(new RegExp(`${km} (?:km|км)`, "u"));
    }
    expect((await run("find_place", { query: "Xyz", near: "Wesel", radius_km: 30 }, language)).text).toContain(searchedLine(30, "Wesel", language));
    expect((await run("find_place", { query: "Xyz", near: "Wesel" }, language)).text).not.toContain(" 30 ");
  });

  it.each(LANGS)("a Land asked for its roadworks is read whole, not in a circle (%s)", async (language) => {
    const { text, asked } = await run("find_roadworks_ahead", { place: "Bayern" }, language);
    expect(asked.map((a) => [a.op, a.q["state"], a.q["kinds"]])).toEqual([["listStateRoadConditions", "09", ["roadworks"]], ["listStateRoadConditions", "09", ["closure"]]]);
    const land = { de: "Bayern", en: "Bavaria", ru: "Бавария", bg: "Бавария", uk: "Баварія", ro: "Bavaria", tr: "Bavyera" }[language];
    expect(text).toContain(` ${searchedLand(land, language)}`);
  });
});

describe("the reach fits the place", () => {
  it.each([
    ["municipality", "08111000", 8], ["municipality", "03241001", 8], ["municipality", "05334002", 8], ["municipality", "10041100", 8], ["municipality", "03159016", 8],
    ["municipality", "05170048", 5], ["municipality", "05170048".slice(0, 5), 5], ["municipality", null, 5], ["locality", "11001001", 5], ["district", "06631000".slice(0, 5), 25], ["district", null, 5],
    ["region", null, 25], ["island", null, 25], ["state", "09", 50], ["address", null, 2], ["poi", null, 2], ["station_area", "06631000".slice(0, 5), 2], ["stop", null, 2], ["junction", null, 2],
    [undefined, null, 5],
  ] as const)("%s %s: %i km", (kind, code, km) => {
    expect(roadReachKm({ code, ...(kind === undefined ? {} : { kind }) })).toBe(km);
  });

  it("an address is read closer than its town; the setting changes one part and keeps the others", async () => {
    expect((await run("find_roadworks_ahead", { place: "Schlossplatz 1" })).radius("listRoadConditions")).toEqual([2_000]);
    const config = { roadReachKm: { city: 12 } };
    expect((await run("find_roadworks_ahead", { place: "Stuttgart" }, "en", config)).text).toContain("Searched within 12 km of Stuttgart.");
    expect((await run("check_road_status", { place: "Stuttgart" }, "en", config)).radius("listRoadConditions")).toEqual([12_000]);
    expect((await run("find_roadworks_ahead", { place: "Wesel" }, "en", config)).radius("listRoadConditions")).toEqual([5_000]);
    expect([lorryReachKm("lorry"), lorryReachKm("long_lorry")]).toEqual([5, 25]);
  });

  it("VIAFREI_TOWN_REACH_M is a whole number of metres from 1000 to 50000, else refused at boot; unset, the default stands", () => {
    for (const m of [1_000, 50_000]) expect(apiConfigFromEnv({ VIAFREI_TOWN_REACH_M: ` ${m} ` }).townReachM).toBe(m);
    expect(apiConfigFromEnv({ VIAFREI_TOWN_REACH_M: " " })).not.toHaveProperty("townReachM");
    for (const bad of ["999", "50667", "15 km", "1500.5", "-15000", "0x3a98"]) expect(() => apiConfigFromEnv({ VIAFREI_TOWN_REACH_M: bad }), bad).toThrow(/VIAFREI_TOWN_REACH_M/u);
  });

  it("VIAFREI_ROAD_REACH_KM is refused at boot when it is not what it says", () => {
    expect(apiConfigFromEnv({ VIAFREI_ROAD_REACH_KM: "town=6, city=50,point=1" }).roadReachKm).toEqual({ town: 6, city: 50, point: 1 });
    expect(apiConfigFromEnv({ VIAFREI_ROAD_REACH_KM: " " })).not.toHaveProperty("roadReachKm");
    for (const bad of ["town=0", "town=51", "town=5,town=6", "village=3", "town", "5", "town=5,", "town=2.5"]) {
      expect(() => apiConfigFromEnv({ VIAFREI_ROAD_REACH_KM: bad }), bad).toThrow(/VIAFREI_ROAD_REACH_KM/u);
    }
  });
});

/**
 * The API as it cuts: the entries within the radius and of the kinds asked, by severity, then distance, `limit` a page
 * (20 when none is asked, 100 at most) and a cursor while more are left.
 */
const RANK: Record<string, number> = { severe: 0, moderate: 1, minor: 2 };
type Entry = Omit<ReturnType<typeof work>, "severity"> & { severity: string };
async function cut(tool: string, args: Q, all: Entry[], language: Lang = "en", failFrom = Infinity, config: Q = {}) {
  const pages: Q[] = [];
  const meta = (family: string) => ({ requestId: "r", generatedAt: "2026-12-23T12:13:00Z", language, asOf: "2026-12-23T12:00:00Z", freshness: [], attribution: [{ family, text: `Credit ${family}`, licence: "CC0-1.0", licenceUrl: null }], notes: { condition: [], purpose: [] }, warnings: [] });
  const get = async (op: string, q: Q) => {
    if (op === "resolvePlace") { const p = PLACES[String(q["q"])]!; return { data: { ...p, label: p.name, alternatives: [] }, meta: meta("places") }; }
    if (op === "getPlacesCoverage") return { data: { kinds: [{ kind: "municipality" }], addresses: [] }, meta: meta("places") };
    if (op === "listRoadContext" || op === "listCityTraffic") throw new ApiError("not_offered", "not offered", 404);
    if (op !== "listRoadConditions") throw new Error(op);
    pages.push(q);
    if (pages.length >= failFrom) throw new Error("a later page fails");
    const kinds = q["kinds"] as string[] | undefined;
    const found = all.filter((s) => s.distanceM <= Number(q["radius_m"] ?? 2_000) && (kinds === undefined || kinds.includes(s.kind)))
      .sort((a, b) => RANK[a.severity]! - RANK[b.severity]! || a.distanceM - b.distanceM);
    const from = Number(q["cursor"] ?? 0), size = Math.min(Number(q["limit"] ?? 20), 100);
    const hasMore = from + size < found.length;
    const situations = found.slice(from, from + size);
    return { data: { lamp: "amber", lampReason: null, situations }, meta: { ...meta(`page_${pages.length}`), page: { limit: size, hasMore, nextCursor: hasMore ? String(from + size) : null } } };
  };
  const r = await HANDLERS[tool]!({ ...args, language }, { tool, language, api: { get, config, within: () => ({ get }) } } as never);
  const text = (r.content[0] as { text: string }).text;
  return { text, lines: text.split("\n"), pages, s: r.structuredContent as Record<string, unknown> & { nearest: { id: string }[]; events: { id: string }[] } };
}
const severe = (n: number, fromM = 6_000): Entry[] => Array.from({ length: n }, (_, i) => ({ ...work(`far${i}`, fromM + i), severity: "severe" }));
const minor = (id: string, distanceM: number, kind = "roadworks"): Entry => work(id, distanceM, undefined, kind);
const listed = (lines: string[]) => lines.filter((l) => l.startsWith("- "));
const nameOf = (line: string) => /Work \w+/u.exec(line)?.[0];

describe("what is nearest is named, however slight it is", () => {
  // 30: on the API's first page of 100 but behind a list of 20. 150: on its second page.
  it.each([[30, 1], [150, 2]])("roadworks: one minor work at 300 m behind %i severe ones leads the list (%i reads)", async (far, reads) => {
    const { text, lines, pages } = await cut("find_roadworks_ahead", { place: "Stuttgart" }, [...severe(far), minor("near", 300)]);
    expect(pages.map((q) => [q["limit"], q["radius_m"]])).toEqual(Array(reads).fill([100, 8_000]));
    expect(listed(lines)).toHaveLength(20);
    expect(listed(lines).slice(0, 2).map(nameOf)).toEqual(["Work near", "Work far0"]);
    expect(text).toContain(`${far + 1} roadworks sites for`);
    expect(text).not.toContain("were read");
    for (let i = 1; i <= reads; i++) expect(text).toContain(`Credit page_${i}`);
  });

  it.each([[30, 1], [150, 2]])("road status: %i severe far reports lead, and the minor work at 300 m is named beside them (%i reads)", async (far, reads) => {
    const { text, lines, pages, s } = await cut("check_road_status", { place: "Stuttgart" }, [...severe(far), minor("near", 300)]);
    expect(pages).toHaveLength(reads);
    const head = lines.indexOf("Not listed above, but nearest:");
    expect(listed(lines.slice(0, head)).map(nameOf)).toEqual(Array.from({ length: 20 }, (_, i) => `Work far${i}`));
    expect(lines.slice(head + 1, head + 4).map(nameOf)).toEqual(["Work near", "Work far20", "Work far21"]);
    expect(lines[head + 4]).toBe(`… ${far + 1 - 23} more traffic messages within the radius, not listed here.`);
    expect(text).not.toContain("were read");
    expect(s).toMatchObject({ more: true, notListed: far + 1 - 20, counts: { entries: far + 1 } });
    expect([s.events.length, s.nearest.map((x) => x.id)]).toEqual([20, ["near", "far20", "far21"]]);
  });

  it("road status: every entry within 500 m is named, ten at the most", async () => {
    const at = async (n: number, distanceM: number) => (await cut("check_road_status", { place: "Stuttgart" }, [...severe(25), ...Array.from({ length: n }, (_, i) => minor(`near${i}`, distanceM, i % 2 === 0 ? "closure" : "roadworks"))])).s.nearest.length;
    expect([await at(6, 500), await at(12, 500), await at(6, 501)]).toEqual([6, 10, 3]);
  });

  it("road status: a list that holds everything says nothing of a rest", async () => {
    const { text, s } = await cut("check_road_status", { place: "Stuttgart" }, [...severe(19), minor("near", 300)]);
    expect(text).toContain("Work near");
    expect(text).not.toMatch(/nearest|not listed/u);
    expect(s).toMatchObject({ nearest: [], notListed: 0 });
  });

  it.each(LANGS)("more than five pages: five are read, and both answers say that not all was (%s)", async (language) => {
    const all = [...severe(520), minor("near", 300)];
    const works = await cut("find_roadworks_ahead", { place: "Stuttgart" }, all, language);
    const status = await cut("check_road_status", { place: "Stuttgart" }, all, language);
    expect([works.pages.length, status.pages.length]).toEqual([5, 5]);
    for (const { text } of [works, status]) expect(text).toMatch(/^[^-…].*\b500\b.*(?:nähere|nearer|близк|ближч|mai apropiate|daha yakın)/mu);
    expect(works.text).toMatch(/\b501\b/u);
    expect(status.s).toMatchObject({ more: true, notListed: null, counts: null });
  });

  it("a later page that fails, or comes after the deadline: what was read is answered, and said to be a part", async () => {
    const all = [...severe(150), minor("near", 300)];
    for (const tool of ["find_roadworks_ahead", "check_road_status"]) {
      const failed = await cut(tool, { place: "Stuttgart" }, all, "en", 2);
      expect(failed.text).toContain("Only the first 100 were read, the most severe first");
      const late = await cut(tool, { place: "Stuttgart" }, all, "en", Infinity, { pagedReadMs: 0 });
      expect([late.pages.length, late.text.includes("Only the first 100 were read")]).toEqual([1, true]);
    }
  });
});
