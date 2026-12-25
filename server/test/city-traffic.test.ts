/**
 * The measured traffic of a city beside check_road_status for a place, and the publisher's forecast of a car park in
 * find_parking: what the API answers, said in the seven languages, dated and credited, and never as more than it is.
 */
import { jamHeadline } from "../src/tools/handlers.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetDiscovery } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { cityTrafficStructured, cityTrafficText, type CityTrafficRead } from "../src/tools/city-traffic.js";
import { cityTrafficWords } from "../src/tools/city-traffic-words.js";
import { forecastLine, forecastStretches } from "../src/tools/parking-words.js";
import { calls, exampleOf, handlerFor, mockServer, offering, problem } from "./api-mock.js";
import { connect } from "./harness.js";

const NOW = new Date("2026-03-30T08:20:00Z"); // 10:20 in Berlin
beforeAll(() => { mockServer.listen({ onUnhandledRequest: "error" }); });
afterAll(() => { mockServer.close(); });
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); calls.length = 0; });
afterEach(() => { mockServer.resetHandlers(); forgetDiscovery(); vi.useRealTimers(); });

type Envelope = { data: Record<string, unknown>; meta: Record<string, unknown> };
const at = { lat: 53.55, lon: 9.99 };
const textOf = (r: CallToolResult): string => r.content.map((c) => (c.type === "text" ? c.text : "")).join("\n");
const structured = (r: CallToolResult): Record<string, unknown> => r.structuredContent as Record<string, unknown>;
const queries = (op: string): Record<string, string>[] => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
async function ask(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try { return (await client.callTool({ name, arguments: args })) as CallToolResult; } finally { await close(); }
}

const section = (o: Partial<T.CityTrafficState["segments"][number]> = {}): T.CityTrafficState["segments"][number] =>
  ({ level: "standstill", word: "gestaut", speed: null, since: null, street: "Musterstraße", streetClass: null, streetClassCode: null, distanceM: 240, ...o });
const state = (o: Partial<T.CityTrafficState> = {}): T.CityTrafficState => ({
  sourceFamily: "city_a", measuredUtc: "2026-03-30T08:15:00Z", listsAll: false, notFlowing: 2,
  counts: [{ level: "heavy", word: "dicht", count: 12 }, { level: "standstill", word: "gestaut", count: 1 }], segments: [section()], ...o,
});
const site = (o: Partial<T.CityCount> = {}): T.CityCount => ({
  sourceFamilies: ["count_a"], name: "Zählstelle Nord", street: null, distanceM: 111, countedFrom: "2026-03-30T08:00:00Z", countedTo: "2026-03-30T08:15:00Z", vehicles: 64, heavyVehicles: 5,
  directions: [], usual: null, usualMissing: "too_little_history", percentOfUsual: null, ...o,
});
const usual = (o: Partial<NonNullable<T.CityCount["usual"]>> = {}): NonNullable<T.CityCount["usual"]> => ({ vehicles: 95, basis: "recorded_counts", dayKind: "workday", fromTime: "10:00", toTime: "10:15", days: 5, month: null, ...o });
const read = (o: Partial<T.CityTrafficData>, label: string | null = null): CityTrafficRead => ({ data: { radiusM: 2000, states: [], counts: [], countsTotal: 0, ...o }, meta: {} as never, at: label });
const say = (o: Partial<T.CityTrafficData>, l: Language = "en", label: string | null = null): string[] => cityTrafficText(read(o, label), l).split("\n");

describe("the measured state of a city's streets", () => {
  it("the sections per state, the nearest that do not flow, the time, and that what is left out is not free", () => {
    expect(say({ states: [state()] }, "en", "Hamburg")).toEqual([
      "Measured traffic state within 2 km (Hamburg), as of 10:15 — segments: 12 × dense traffic, 1 × jammed traffic:",
      "- Musterstraße — jammed traffic, 240 m",
      cityTrafficWords("en").noFree,
    ]);
    expect(say({ states: [state({ listsAll: true })] })).toHaveLength(2);
    expect(say({ states: [state({ listsAll: true })] })[0]).toMatch(/^Measured traffic state within 2 km, as of 10:15 — /u);
  });
  it("a section's speed and since when; a street without a name by its class, never by a name", () => {
    const row = (o: Parameters<typeof section>[0], l: Language = "en") => say({ states: [state({ segments: [section(o)] })] }, l)[1];
    expect(row({ speed: 12, since: "2026-03-30T07:56:00Z" })).toBe("- Musterstraße — jammed traffic, 12 km/h, since 09:56, 240 m");
    expect(row({ street: null, streetClass: "Hauptverkehrsstraße", streetClassCode: "main_road" })).toMatch(/^- main road — /u);
    expect(row({ street: null, streetClass: "Sammelstraße" })).toMatch(/^- section without a street name — /u);
    expect(row({ speed: 12 }, "uk")).toContain("12 км/год");
  });
  it("the publisher's word where it says more than the five states; its German for a state not known here", () => {
    const head = (level: string, word: string) => say({ states: [state({ counts: [{ level, word, count: 3 }] })] })[0];
    expect(head("free", "normales Verkehrsaufkommen")).toContain("3 × normal traffic volume");
    expect(head("unknown", "keine Daten")).toContain("3 × not measured");
    expect(head("new_state", "Neues Wort")).toContain("3 × Neues Wort");
  });
  it("a source that measures here and lists nothing now says so; one that lists only what does not flow never says free", () => {
    expect(say({ states: [state({ counts: [], segments: [], listsAll: true })] })).toEqual([`Measured traffic state within 2 km, as of 10:15: ${cityTrafficWords("en").noneListed}`]);
    expect(say({ states: [state({ counts: [], segments: [] })] })).toEqual(["Measured traffic state within 2 km, as of 10:15:", cityTrafficWords("en").noFree]);
  });
});

describe("the counting sites", () => {
  const row = (o: Partial<T.CityCount>, l: Language = "en") => say({ counts: [site(o)], countsTotal: 1 }, l)[1];
  it("the count with its interval beside the usual one, or why there is none", () => {
    expect(row({ usual: usual(), percentOfUsual: 67, usualMissing: null })).toBe("- Zählstelle Nord — 111 m: 64 vehicles in 15 minutes, 5 of them heavy (10:00–10:15); 67% of the usual (95)");
    expect(row({})).toContain("; too few comparable days for a usual count");
    expect(row({ usualMissing: "too_old" })).toContain("; the last usual count is too old to compare");
    expect(row({ usualMissing: "no_value_for_hour" })).toContain("; no value for this hour");
    expect(row({ usualMissing: null })).toMatch(/\(10:00–10:15\)$/u);
    expect(row({ usual: usual({ basis: "monthly_profile", month: "2026-02" }), percentOfUsual: 67 })).toContain("67% of the usual (95, 02/2026)");
  });
  it("nothing counted now: said, with the usual count and the hours and month it is of", () => {
    expect(row({ vehicles: null, countedFrom: null, countedTo: null, heavyVehicles: null, usual: usual({ month: "2026-02" }) })).toBe("- Zählstelle Nord — 111 m: no current count; usually 95 (working day, 10:00–10:15, 02/2026)");
  });
  it("by direction with each usual count; a missing direction leaves no total", () => {
    const directions = [{ direction: "Nord nach Süd", directionCode: "south", vehicles: 29, usualVehicles: 50 }, { direction: "Süd nach Nord", directionCode: "north", vehicles: null, usualVehicles: null }];
    expect(row({ directions })).toMatch(/; by direction: → south 29 \(usually 50\)$/u);
    expect(row({ directions }, "de")).toMatch(/; je Richtung: Nord nach Süd 29 \(üblicherweise 50\)$/u);
    expect(row({ directions: [{ direction: "zur Mitte", directionCode: null, vehicles: 3, usualVehicles: null }] })).not.toContain("by direction");
    expect(row({ vehicles: null, directions })).toContain("no total (not every direction counted) (10:00–10:15)");
  });
  it("the street beside a name that does not hold it; the sites left out; what usual and a count mean, once each where they apply", () => {
    expect(row({ street: "Hafenstraße" })).toMatch(/^- Zählstelle Nord, Hafenstraße — /u);
    expect(row({ name: "Hafenstraße 5", street: "Hafenstraße" })).toMatch(/^- Hafenstraße 5 — /u);
    const w = cityTrafficWords("en").counts;
    expect(say({ counts: [site({ usual: usual() }), site({ usual: usual() })], countsTotal: 5 }).slice(3)).toEqual(["more counting sites within reach: 3.", w.median, w.caveat]);
    expect(say({ counts: [site({ countedTo: "2026-03-30T09:00:00Z", usual: usual({ basis: "monthly_profile" }) })], countsTotal: 1 })).toHaveLength(2);
  });
});

describe("in every language", () => {
  const flat = (x: unknown, p = ""): [string, string][] => (typeof x === "string" ? [[p, x]] : Object.entries(x as object).flatMap(([k, v]) => flat(v, `${p}.${k}`)));
  const keys = (l: Language) => [...new Set(flat(cityTrafficWords(l)).map(([k]) => k.replace(/\.(?:one|two|few|many|other)$/u, "")))].sort();
  it.each(LANGUAGES)("%s: every phrase, no raw code, no placeholder left", (l) => {
    expect(keys(l)).toEqual(keys("de"));
    const text = say({ states: [state({ segments: [section({ since: "2026-03-30T07:56:00Z", speed: 9 })] })], counts: [site({ usual: usual(), percentOfUsual: 67 }), site({})], countsTotal: 3 }, l).join("\n");
    expect(text).not.toMatch(/\{\w+\}|undefined|null|standstill|heavy_|too_little/u);
    if (l !== "de") expect(text).not.toMatch(/gestaut|dicht/u);
  });
});

describe("check_road_status for a place", () => {
  const data = { location: at, radiusM: 2000, states: [state()], counts: [site()], countsTotal: 1 };
  const credits = ["city_a", "count_a", "count_b"].map((family) => ({ family, text: `Credit ${family}`, licence: "CC0-1.0", licenceUrl: null }));
  const serve = (d: unknown = data, offered = ["listCityTraffic"]) => {
    const ex = exampleOf<Envelope>("listCityTraffic");
    mockServer.use(offering(offered), handlerFor("listCityTraffic", () => HttpResponse.json({ ...ex, data: d, meta: { ...ex.meta, asOf: "2026-03-30T08:15:00Z", attribution: credits } })));
  };
  it("says the measured traffic, credits its sources alone, and gives it as data", async () => {
    serve();
    const r = await ask("check_road_status", { ...at, language: "ru" });
    expect(queries("listCityTraffic")).toEqual([{ at: "53.55,9.99", limit: "5", lang: "de" }]);
    expect(textOf(r)).toContain(`${cityTrafficText(read(data), "ru")}\n\n`);
    for (const f of ["city_a", "count_a"]) expect(textOf(r)).toContain(`Credit ${f}`);
    expect(textOf(r)).not.toContain("Credit count_b");
    expect(structured(r)["cityTraffic"]).toMatchObject({
      radiusM: 2000, countingSitesTotal: 1,
      states: [{ source: "city_a", measuredAt: "2026-03-30T08:15:00Z", listsFreeSections: false, notFlowing: 2, counts: [{ state: "heavy", publisherWord: "dicht", sections: 12 }, {}], sections: [{ street: "Musterstraße", state: "standstill", distanceM: 240 }] }],
      countingSites: [{ name: "Zählstelle Nord", vehicles: 64, usual: null, usualMissing: "too_little_history", sources: ["count_a"] }],
    });
    expect(structured(r)).not.toHaveProperty("roadContext");
  });
  it("a measured jam comes before the messages, whose first line may be that none is reported; anything less after them", async () => {
    const before = async (level: string) => {
      serve({ ...data, states: [state({ counts: [{ level, word: "x", count: 1 }] })] });
      const text = textOf(await ask("check_road_status", { ...at, language: "en" }));
      // With a jam measured, "no jam" is said of the messages alone.
      expect([text.includes("There is no jam in the traffic messages."), text.includes("No jam reported")], level).toEqual(level === "standstill" || level === "congested" ? [true, false] : [false, true]);
      return text.indexOf("Measured traffic") < text.search(/No jam reported|There is no jam/u);
    };
    for (const [level, first] of [["standstill", true], ["congested", true], ["heavy", false], ["free", false]] as const) expect(await before(level), level).toBe(first);
  });
  it("a jam the messages do report is counted as before, measured or not", () => {
    const reported = { lampReason: "jam", lampReasons: [{ reason: "jam", count: 2 }] } as Parameters<typeof jamHeadline>[0];
    expect(jamHeadline(reported, [], "en", true)).toBe(jamHeadline(reported, [], "en"));
    expect(jamHeadline(reported, [], "en", true)).toMatch(/\b2\b/u);
  });
  it("a town that is a Land says the same of its messages, in every language in its own words", async () => {
    const heads = new Set<string>();
    for (const language of LANGUAGES) {
      serve();
      const ex = exampleOf<Envelope>("resolvePlace");
      mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ ...ex, data: { ...ex.data, name: "Hamburg", label: "Hamburg", location: at } })));
      heads.add(textOf(await ask("check_road_status", { place: "Hamburg", language })).split("\n\n")[1]!.split("\n")[0]!);
    }
    expect(heads.size).toBe(LANGUAGES.length);
    expect(heads).toContain("In den Verkehrsmeldungen steht kein Stau.");
  });
  it("nothing measured there, not offered or failed: no block and no word of it", async () => {
    for (const arrange of [() => serve({ ...data, states: [], counts: [] }), () => serve(data, []), () => mockServer.use(offering(["listCityTraffic"]), handlerFor("listCityTraffic", () => problem(503, "unavailable")))]) {
      mockServer.resetHandlers();
      forgetDiscovery();
      arrange();
      const r = await ask("check_road_status", { ...at, language: "en" });
      expect(textOf(r)).not.toContain("Measured traffic");
      expect(structured(r)).not.toHaveProperty("cityTraffic");
    }
  });
  it("one road or a lorry asked: not read", async () => {
    serve();
    for (const args of [{ road: "B4" }, { vehicle: "lorry" }]) await ask("check_road_status", { ...at, language: "en", ...args });
    expect(queries("listCityTraffic")).toEqual([]);
  });
  it("a Land that is a town has it around its centre; another Land has none", async () => {
    serve();
    const place = (name: string) => handlerFor("resolvePlace", () => {
      const ex = exampleOf<Envelope>("resolvePlace");
      return HttpResponse.json({ ...ex, data: { ...ex.data, name, label: name, kind: "municipality", location: at }, meta: { ...ex.meta, attribution: [{ family: "places", text: "Credit places", licence: "CC0-1.0", licenceUrl: null }] } });
    });
    mockServer.use(place("Hamburg"));
    const town = await ask("check_road_status", { place: "Hamburg", language: "en" });
    expect(textOf(town)).toContain("Measured traffic state within 2 km (Hamburg)");
    expect(structured(town)["cityTraffic"]).toMatchObject({ around: "Hamburg" });
    expect(textOf(town)).toContain("Credit places");
    // Any other Land is no place to look up: neither asked, measured nor credited, whatever the search would answer.
    for (const name of ["Hessen", "Brandenburg"]) {
      calls.length = 0;
      mockServer.use(place(name));
      const land = await ask("check_road_status", { place: name, language: "en" });
      for (const x of ["Measured traffic", "Credit places"]) expect(textOf(land), name).not.toContain(x);
      expect([queries("resolvePlace"), queries("listCityTraffic")], name).toEqual([[], []]);
    }
    // A town nothing is measured in: its place was looked up, but is not said, so it is not credited.
    serve({ ...data, states: [], counts: [] });
    mockServer.use(place("Bremen"));
    const none = await ask("check_road_status", { place: "Bremen", language: "en" });
    expect(queries("resolvePlace")).toHaveLength(1);
    expect(textOf(none)).not.toContain("Credit places");
    mockServer.use(handlerFor("resolvePlace", () => problem(503, "unavailable")));
    const failed = await ask("check_road_status", { place: "Hamburg", language: "en" });
    expect([failed.isError ?? false, textOf(failed).includes("Measured traffic")]).toEqual([false, false]);
  });
  it("the data holds each direction and the usual count's basis", () => {
    const d = cityTrafficStructured(read({ counts: [site({ usual: usual(), directions: [{ direction: "Nord nach Süd", directionCode: "south", vehicles: 29, usualVehicles: 50 }] })] }, "X"));
    expect(d).toMatchObject({ around: "X", countingSites: [{ usual: { vehicles: 95, basis: "recorded_counts", dayKind: "workday", days: 5 }, directions: [{ direction: "Nord nach Süd", towards: "south", vehicles: 29, usualVehicles: 50 }] }] });
  });
});

describe("the publisher's forecast of a car park", () => {
  const band = (cls: string, fromTime: string, toTime: string) => ({ class: cls, fromTime, toTime });
  const forecast = (...bands: T.ParkingForecast["bands"]): T.ParkingForecast => ({ bands, validFrom: "2026-02-01", sourceFamily: "forecast_a" });
  const night = new Date("2026-03-30T21:10:00Z"); // 23:10 in Berlin
  it("the hours now and the next change, neighbours of one class as one, over midnight, with its edition", () => {
    const f = forecast(band("green", "20:00", "00:00"), band("green", "00:00", "06:00"), band("red", "06:00", "09:00"), band("yellow", "09:00", "20:00"));
    expect(forecastStretches(f, night)).toEqual([{ class: "green", from: "20:00", to: "06:00" }, { class: "red", from: "06:00", to: "09:00" }]);
    expect(forecastLine(f, "en", night)).toBe("Publisher’s forecast for 20:00–06:00: usually free; 06:00–09:00: usually full – not a measurement, edition of 01/02/2026");
    // After midnight the band that began yesterday still holds.
    expect(forecastStretches(forecast(band("green", "20:00", "06:00")), new Date("2026-03-30T23:30:00Z"))).toEqual([{ class: "green", from: "20:00", to: "06:00" }]);
    expect(forecastStretches(forecast(band("green", "20:00", "24:00"), band("green", "00:00", "06:00")), night)).toEqual([{ class: "green", from: "20:00", to: "06:00" }]);
  });
  it("starts at the band of this hour, ends at a gap, and is nothing where no band holds the hour or its class is not known", () => {
    const day = forecast(band("red", "09:00", "10:00"), band("green", "10:00", "11:00"), band("red", "12:00", "13:00"));
    expect(forecastStretches(day, NOW)).toEqual([{ class: "green", from: "10:00", to: "11:00" }]);
    expect(forecastStretches(forecast(band("green", "10:20", "11:00")), NOW)).toHaveLength(1);
    expect(forecastStretches(forecast(band("green", "09:00", "10:20")), NOW)).toEqual([]);
    expect(forecastStretches(forecast(band("green", "00:00", "00:00")), NOW)).toHaveLength(1);
    expect(forecastLine(forecast(band("green", "09:00", "10:00")), "en", NOW)).toBeNull();
    expect(forecastLine(forecast(band("blue", "10:00", "11:00")), "en", NOW)).toBeNull();
    expect(forecastLine(forecast(band("green", "10:00", "11:00"), band("blue", "11:00", "12:00")), "en", NOW)).toContain("10:00–11:00: usually free – ");
    expect([forecastLine(null, "en", NOW), forecastLine(undefined, "en", NOW)]).toEqual([null, null]);
  });
  it.each(LANGUAGES)("in %s, no placeholder left", (l) => {
    expect(forecastLine(forecast(band("yellow", "10:00", "11:00")), l, NOW)).toMatch(/10:00–11:00.*2026/u);
    expect(forecastLine(forecast(band("yellow", "10:00", "11:00")), l, NOW)).not.toMatch(/\{|yellow/u);
  });
  const serve = (offered: string[]) => {
    const ex = exampleOf<{ data: Record<string, unknown>[]; meta: Record<string, unknown> }>("listParkingOptions");
    mockServer.use(offering(offered), handlerFor("listParkingOptions", (url) => HttpResponse.json({
      ...ex, meta: { ...ex.meta, attribution: [...(ex.meta["attribution"] as object[]), ...(url.searchParams.get("include") === "forecast" ? [{ family: "forecast_a", text: "Credit forecast_a", licence: "CC0-1.0", licenceUrl: null }] : [])] },
      data: ex.data.map((p, i) => (i === 0 && url.searchParams.get("include") === "forecast" ? { ...p, forecast: forecast(band("green", "10:00", "11:00")) } : p)),
    })));
  };
  it("find_parking asks for it where the API takes the question, and says it under the site's own figures", async () => {
    serve(["listParkingOptions?include"]);
    const r = await ask("find_parking", { ...at, language: "en" });
    expect(queries("listParkingOptions")[0]).toMatchObject({ include: "forecast" });
    expect(textOf(r).split("\n")).toContain("   Publisher’s forecast for 10:00–11:00: usually free – not a measurement, edition of 01/02/2026");
    expect(textOf(r).split("\n\n").at(-1)).toContain("Credit forecast_a");
    const [first, ...rest] = structured(r)["facilities"] as Record<string, unknown>[];
    expect(first!["publisherForecast"]).toEqual({ hours: [{ class: "green", from: "10:00", to: "11:00" }], editionValidFrom: "2026-02-01", source: "forecast_a" });
    for (const x of rest) expect(x).not.toHaveProperty("publisherForecast");
  });
  it("an API that does not declare it, a document that cannot be read, lorry parks and a motorway are asked without it", async () => {
    serve([]);
    const plain = await ask("find_parking", { ...at, language: "en" });
    expect(textOf(plain)).not.toContain("forecast");
    forgetDiscovery();
    serve(["listParkingOptions?include"]);
    await ask("find_parking", { ...at, kind: "truck", language: "en" });
    await ask("find_parking", { road: "A7", language: "en" });
    forgetDiscovery();
    mockServer.use(offering([], () => problem(503, "unavailable")));
    expect((await ask("find_parking", { ...at, language: "en" })).isError ?? false).toBe(false);
    for (const op of ["listParkingOptions", "listMotorwayParking"]) for (const q of queries(op)) expect(q).not.toHaveProperty("include");
  });
});
