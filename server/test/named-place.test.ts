/**
 * A place is taken only when the text names it (API 2.37.0), in every tool that takes a place, a station, an address
 * or a region in words. Production, 2026-12-30: "Paris" was answered at a coach stop "Paris (Bercy Seine)", "Zürich"
 * at a street "Züricher Straße". The arguments are read from the catalogue, so a new one cannot be left out.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../src/api/types.js";
import { loadCatalogue } from "../src/catalogue.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { countryIn } from "../src/tools/named-place.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { gazetteer, row } from "./gazetteer.js";
import { connect, textOf } from "./harness.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

async function call(tool: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name: tool, arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}
/** The reads that only look a name up; any other one is an answer for a place. */
const answered = (): string[] => calls.map((c) => c.operationId).filter((op) => !["resolvePlace", "listPlaces", "listStations", "getPlacesCoverage"].includes(op));

const station = (name: string, lat: number, lon: number): T.Station => ({ id: `1:${name}`, name, location: { lat, lon }, stopCode: `de:${name}`, eva: "8000001", evaNumbers: ["8000001"], modes: [], distanceM: 100, districtCode: null });
const fold = (x: string): string => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The place world: names seen in production on 2026-12-30, and the towns the order names. */
const PLACES = [
  row("Paris (Bercy Seine) Busbahnhof", "station_area", 48.83532, 2.38052), row("Züricher Straße", "station_area", 48.81043, 9.19991), row("Wien Hbf", "station_area", 48.1851, 16.37711, { nameEn: "Wien Hauptbahnhof" }),
  row("Köln", "municipality", 50.938, 6.957, { districtCode: "05315000", nameEn: "Koeln" }), row("Ulm", "municipality", 48.4, 9.99, { districtCode: "08421000" }),
  row("Frankfurt am Main", "municipality", 50.11, 8.68, { districtCode: "06412000" }), row("Frankfurt (Oder)", "municipality", 52.34, 14.55, { districtCode: "12053000" }),
  row("Bad Homburg v.d. Höhe", "municipality", 50.23, 8.61, { districtCode: "06434001" }),
  row("Königstein im Taunus", "municipality", 50.18, 8.46, { districtCode: "06434005" }), row("Königstein", "municipality", 49.6, 11.63, { districtCode: "09371131" }),
  row("Berlin Alexanderplatz", "station_area", 52.5215, 13.411, { nameEn: "Berlin, Alexanderplatz" }),
];
const STATIONS = [station("Paris (Bercy Seine)", 48.83532, 2.38052), station("Züricher Straße", 48.81043, 9.19991), station("Köln Hbf", 50.943, 6.958), station("Köln Süd", 50.927, 6.936), station("Köln-Geldernstr./Parkgürtel", 50.97, 6.95), station("S+U Alexanderplatz Bhf (Berlin)", 52.5216, 13.4115)];

/** The API over that world: the station search lists what holds the text's first word, the alphabet first, or what stands near a point. */
function world(abroad: readonly string[] = [], places: readonly T.PlaceItem[] = PLACES, stations: readonly T.Station[] = STATIONS): void {
  gazetteer(places, abroad);
  mockServer.use(handlerFor("listStations", (url) => {
    const q = url.searchParams.get("q"), at = url.searchParams.get("at")?.split(",").map(Number), km = Number(url.searchParams.get("radius_m")) / 1000;
    const far = (s: T.Station): number => (at === undefined ? 0 : Math.hypot((s.location.lat - at[0]!) * 111, (s.location.lon - at[1]!) * 71));
    const word = q === null ? "" : fold(q.split(/[\s,]+/u).at(-1)!);
    const data = stations.filter((s) => fold(s.name).includes(word) && (at === undefined || far(s) <= km)).sort((a, b) => (at === undefined ? (a.name > b.name ? 1 : -1) : far(a) - far(b)));
    return HttpResponse.json({ ...exampleOf<object>("listStations"), data: data.slice(0, Number(url.searchParams.get("limit") ?? 20)) });
  }));
}

/** Every argument of the catalogue that takes a place in words, with what else its tool needs. */
const ARGUMENTS: readonly (readonly [tool: string, argument: string, rest?: Record<string, unknown>])[] = [
  ["check_autobahn_traffic", "place", { roads: ["A3"] }], ["find_cheapest_fuel", "place"], ["find_fuel_station", "place"], ["find_parking", "place"], ["check_road_status", "place"], ["find_roadworks_ahead", "place"],
  ["find_charging_station", "place"], ["find_hydrogen_station", "place"], ["find_speed_cameras", "place"], ["find_place", "query"], ["find_place", "near", { query: "Köln" }], ["find_poi", "near", { name: "Rathaus" }],
  ["find_nearby", "place", { needs: ["toilets"] }], ["find_sharing", "place"], ["get_driving_rules", "place", { topic: "lez" }], ["check_transit_disruption", "region"], ["check_weather_warnings", "place"],
  ["get_train_departures", "station"], ["get_departures", "stop"], ["get_departures", "place"], ["check_station_facilities", "station"], ["describe_station", "station"],
  ["watch_situation", "key", { kind: "weather" }], ["watch_situation", "key", { kind: "place" }], ["watch_situation", "key", { kind: "station" }], ["watch_situation", "key", { kind: "charger" }], ["watch_situation", "key", { kind: "region" }],
];
/** No similar name to take: a town the API matches by its very name (find_poi's `in`, find_address), the rules' own list of cities, and a watch of this session. */
const BY_NAME_ONLY = ["find_poi in", "find_address query", "get_driving_rules city", "stop_watch key"];

describe("a place is taken only when the text names it", () => {
  it("every argument of the catalogue that takes a place in words is held here", () => {
    const words = new Set(["place", "near", "region", "station", "stop", "query", "key", "in", "city"]);
    const all = loadCatalogue().tools.flatMap((t) => Object.keys((t.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}).filter((a) => words.has(a)).map((a) => `${t.name} ${a}`));
    expect([...new Set([...ARGUMENTS.map(([t, a]) => `${t} ${a}`), ...BY_NAME_ONLY])].sort()).toEqual(all.sort());
  });

  for (const [tool, argument, rest = {}] of ARGUMENTS) {
    const name = `${tool} ${argument}${"kind" in rest ? ` (${String(rest["kind"])})` : ""}`;
    it(`${name}: a merely similar name is offered, never answered for`, async () => {
      for (const language of LANGUAGES) {
        world();
        calls.length = 0;
        const r = await call(tool, { ...rest, [argument]: "Zürich", language });
        expect(answered(), language).toEqual([]);
        expect(r.structuredContent, language).toMatchObject({ found: 0, query: "Zürich", candidates: [{ name: "Züricher Straße" }] });
        expect(textOf(r), language).toContain("1. Züricher Straße — ");
      }
    });
    it(`${name}: a text that names another country is told so, with the country in the person's language`, async () => {
      const austria: Record<Language, string> = { de: "Österreich", en: "Austria", ru: "Австрия", bg: "Австрия", uk: "Австрія", ro: "Austria", tr: "Avusturya" };
      for (const language of LANGUAGES) {
        world(["Wien, Österreich"]);
        calls.length = 0;
        const r = await call(tool, { ...rest, [argument]: "Wien, Österreich", language });
        expect(answered(), language).toEqual([]);
        expect(r.isError, language).toBe(true);
        expect(r._meta, language).toMatchObject({ errorCode: "not_found" });
        expect(textOf(r), language).toContain("ViaFrei");
        expect(textOf(r), language).toContain(`(${austria[language]})`);
      }
    });
    it(`${name}: a name nothing is like is not known, and nothing is read for it`, async () => {
      world();
      const r = await call(tool, { ...rest, [argument]: "Xyzhausen", language: "de" });
      expect(answered()).toEqual([]);
      expect(textOf(r)).toContain("Xyzhausen");
      expect(r.structuredContent?.["candidates"]).toBeUndefined();
    });
  }
});

describe("the names of the order, asked of one tool of a place", () => {
  const ask = async (place: string): Promise<{ r: CallToolResult; at: string | null; names: string[] }> => {
    world();
    calls.length = 0;
    const r = await call("check_weather_warnings", { place, language: "de" });
    return { r, at: calls.find((c) => c.operationId === "getWeatherRisk")?.url.searchParams.get("at") ?? null, names: ((r.structuredContent?.["candidates"] ?? []) as { name: string }[]).map((c) => c.name) };
  };
  it("named by the text: answered there", async () => {
    for (const [q, at] of [["Koeln", "50.938,6.957"], ["Köln", "50.938,6.957"], ["Ulm", "48.4,9.99"], ["Bad Homburg", "50.23,8.61"], ["Berlin, Alexanderplatz", "52.5215,13.411"], ["Wien Hauptbahnhof", "48.1851,16.37711"]] as const) {
      expect((await ask(q)).at, q).toBe(at);
    }
  });
  it("borne by several: asked which", async () => {
    for (const [q, names] of [["Frankfurt", ["Frankfurt am Main", "Frankfurt (Oder)"]], ["Königstein", ["Königstein im Taunus", "Königstein"]]] as const) {
      const { r, at, names: offered } = await ask(q);
      expect(at, q).toBeNull();
      expect(r.structuredContent, q).toMatchObject({ ambiguous: true });
      expect(offered, q).toEqual(names);
    }
  });
  it("borne by none: Paris and Zürich are asked about, Xyzhausen is not known", async () => {
    for (const q of ["Paris", "Zürich", "Xyzhausen"]) expect((await ask(q)).at, q).toBeNull();
    expect((await ask("Paris")).names).toEqual(["Paris (Bercy Seine) Busbahnhof"]);
    expect((await ask("Xyzhausen")).r.isError).toBe(true);
  });
});

describe("a station in words", () => {
  const board = (): string | undefined => calls.find((c) => c.operationId === "listStationDepartures")?.url.pathname;
  const ask = async (stop: string, places = PLACES, stations = STATIONS): Promise<CallToolResult> => {
    world([], places, stations);
    calls.length = 0;
    return call("get_departures", { stop, language: "en" });
  };
  it("its very name, but for case, marks and how Hauptbahnhof is written, is taken with no further read", async () => {
    for (const q of ["Köln Hbf", "KOLN HBF"]) {
      await ask(q);
      expect(board(), q).toContain(encodeURIComponent("1:Köln Hbf"));
      expect(calls.filter((c) => c.operationId === "resolvePlace"), q).toEqual([]);
    }
    world();
    mockServer.use(handlerFor("listStations", () => HttpResponse.json({ ...exampleOf<object>("listStations"), data: [station("Köln Hbf", 50.943, 6.958)] })));
    calls.length = 0;
    await call("get_departures", { stop: "Köln, Hauptbahnhof", language: "en" });
    expect(board()).toContain(encodeURIComponent("1:Köln Hbf"));
    expect(calls.filter((c) => c.operationId === "resolvePlace")).toEqual([]);
  });
  it("a station named otherwise is the one that stands where the resolver says it stands", async () => {
    await ask("Berlin, Alexanderplatz");
    expect(board()).toContain(encodeURIComponent("1:S+U Alexanderplatz Bhf (Berlin)"));
  });
  it("a namesake elsewhere, which the search lists first, is not taken: the one beside the point is", async () => {
    const elsewhere = station("Alexanderplatz (Anderswo)", 48, 8), there = station("Berlin Alexanderplatz (Bus)", 52.5216, 13.4115);
    await ask("Berlin, Alexanderplatz", PLACES, [elsewhere, there]);
    expect(board()).toContain(encodeURIComponent("1:Berlin Alexanderplatz (Bus)"));
    const none = await ask("Berlin, Alexanderplatz", PLACES, [elsewhere]);
    expect(board()).toBeUndefined();
    expect(none.isError).toBe(true);
  });
  it("a town is no station: its nearest ones are offered, the first of the alphabet not answered (prod: Köln-Geldernstr./Parkgürtel)", async () => {
    for (const language of LANGUAGES) {
      world();
      calls.length = 0;
      const r = await call("get_train_departures", { station: "Köln", language });
      expect(answered(), language).toEqual([]);
      expect((r.structuredContent?.["candidates"] as { name: string }[]).map((c) => c.name), language).toEqual(["Köln Hbf", "Köln Süd", "Köln-Geldernstr./Parkgürtel"]);
    }
    const r = await ask("Ulm");
    expect(r.structuredContent).toBeUndefined();
    expect(r.isError).toBe(true);
  });
  it("what only the station search holds and only resembles the text is offered, not answered", async () => {
    const r = await ask("Nirgendwo Parkgürtel", []);
    expect(board()).toBeUndefined();
    expect(r.structuredContent).toMatchObject({ found: 0, candidates: [{ name: "Köln-Geldernstr./Parkgürtel" }] });
  });
});

describe("a Kreis in words, whose key only the place search holds", () => {
  const KREISE = [row("Gießen", "district", 50.58, 8.68, { districtCode: "06531" }), row("Stade", "district", 53.6, 9.5, { districtCode: "03359" }), row("Birkenfeld", "district", 49.65, 7.17, { districtCode: "07134" })];
  it("its own name, with or without the word Kreis, is taken", async () => {
    for (const [region, key] of [["Kreis Gießen", "06531"], ["Landkreis Stade", "03359"], ["Birkenfeld", "07134"]] as const) {
      world([], KREISE);
      calls.length = 0;
      await call("check_transit_disruption", { region, language: "de" });
      expect(calls.some((c) => [...c.url.searchParams.values()].includes(key) || c.url.pathname.includes(key)), region).toBe(true);
    }
  });
  it("one that only resembles the text is offered, not taken", async () => {
    world([], KREISE);
    const r = await call("check_transit_disruption", { region: "Birkenau", language: "de" });
    expect(answered()).toEqual([]);
    expect(r.structuredContent).toMatchObject({ found: 0, candidates: [{ name: "Birkenfeld" }] });
  });
});

describe("find_place", () => {
  const search = (rows: (T.PlaceItem & { match: "exact" | "similar" })[], hasMore = false) => mockServer.use(handlerFor("listPlaces", () => HttpResponse.json({ data: rows, meta: { ...exampleOf<{ meta: object }>("listPlaces").meta, page: { limit: 5, hasMore } } })));
  const exact = { ...row("Essen", "municipality", 51.45, 7.01), match: "exact" as const }, similar = { ...row("Essenheim", "municipality", 49.93, 8.16), match: "similar" as const };
  it("lists the places of the name alone, and says more follow only where the page holds no similar one", async () => {
    search([exact, similar], true);
    expect(textOf(await call("find_place", { query: "Essen", language: "en" })).split("\n").slice(0, 3)).toEqual(['"Essen" — one match:', "1. Essen — town, 51.45000, 7.01000", ""]);
    search([exact], true);
    expect(textOf(await call("find_place", { query: "Essen", language: "en" }))).toContain('"Essen" — the first match; more exist');
  });
  it("a landmark or an address the place search does not hold, the resolver does: said, never that nothing is known", async () => {
    search([similar]);
    mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ data: { name: "Kölner Dom", label: "Kölner Dom, Köln", kind: "poi", location: { lat: 50.94, lon: 6.95 }, districtCode: null, alternatives: [] }, meta: exampleOf<{ meta: object }>("resolvePlace").meta })));
    const r = await call("find_place", { query: "Kölner Dom", language: "en" });
    expect(textOf(r).split("\n").slice(0, 2)).toEqual(['"Kölner Dom" — one match:', "1. Kölner Dom, Köln — 50.94000, 6.95000"]);
    expect(r._meta?.["attribution"]).not.toBe("");
    // Asked for a kind the resolver's place is not said to be, the similar one of that kind is offered.
    expect((await call("find_place", { query: "Kölner Dom", kind: "city", language: "en" })).structuredContent).toMatchObject({ found: 0, candidates: [{ name: "Essenheim" }] });
  });
});

describe("an address or a landmark not found", () => {
  const nothing = () => mockServer.use(
    handlerFor("listAddresses", () => HttpResponse.json({ data: { addresses: [] }, meta: exampleOf<{ meta: object }>("listAddresses").meta })),
    handlerFor("listPois", () => HttpResponse.json({ data: [], meta: exampleOf<{ meta: object }>("listPois").meta })),
  );
  it("in a text that names another country is told so; else the answer stays, also where that read fails", async () => {
    for (const [tool, args] of [["find_address", { query: "Stephansplatz 1, Wien, Österreich" }], ["find_poi", { name: "Rathaus", in: "Wien, Österreich" }]] as const) {
      world(["Stephansplatz 1, Wien, Österreich", "Wien, Österreich"]);
      nothing();
      expect(textOf(await call(tool, { ...args, language: "en" })), tool).toContain("names another country (Austria)");
      world();
      nothing();
      const plain = textOf(await call(tool, { ...args, language: "en" }));
      expect(plain, tool).not.toContain("another country");
      mockServer.use(handlerFor("resolvePlace", () => problem(503, "unavailable")));
      expect(textOf(await call(tool, { ...args, language: "en" })), tool).toBe(plain);
    }
  });
});

describe("the country a text names", () => {
  it("in any of the languages, by its two-letter code, behind a comma, in brackets or at the end; said in the answer's language", () => {
    for (const q of ["Wien, Österreich", "Wien Oesterreich", "Vienna (Austria)", "Вена, Австрия", "Viyana, Avusturya", "Wien, AT", "Wien, A.T.", "Österreich"]) expect(countryIn(q, "en"), q).toBe("Austria");
    expect(countryIn("Amsterdam, the Netherlands", "de")).toBe("Niederlande");
    expect(countryIn("London, UK", "de")).toBe("Vereinigtes Königreich");
    expect(countryIn("New York, United States", "tr")).toBe("Amerika Birleşik Devletleri");
  });
  it("none for the home country, no country, or a code the register does not hold", () => {
    for (const q of ["Rom, Deutschland", "Berlin, DE", "Paris", "Boston, USA", "Köln, xx"]) expect(countryIn(q, "en"), q).toBeUndefined();
  });
  it("one it cannot name is still told apart, and a similar place in Germany is offered where the API gives one", async () => {
    mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ data: null, meta: { ...exampleOf<{ meta: object }>("resolvePlace").meta, unresolved: "outside_germany", suggestions: [{ name: "Boston (Beispiel)", kind: "municipality", location: { lat: 50, lon: 9 }, districtCode: null }] } })));
    const said = await Promise.all(LANGUAGES.map(async (language) => textOf(await call("find_parking", { place: "Boston, USA", language }))));
    expect(said[LANGUAGES.indexOf("en")]).toBe('ViaFrei covers Germany only. "Boston, USA" names another country, and I hold no data for it. Of a similar name in Germany: Boston (Beispiel). Is that the one meant?');
    expect(new Set(said).size).toBe(LANGUAGES.length);
    for (const s of said) expect(s).toContain("Boston (Beispiel)");
  });
});
