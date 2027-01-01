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
import { apiConfigFromEnv } from "../src/api/client.js";
import { besideRoad, countryIn, isRoadAlone, stationNamed } from "../src/tools/named-place.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { gazetteer, row } from "./gazetteer.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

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

const station = (name: string, lat: number, lon: number, eva: string | null = "8000001"): T.Station => ({ id: `1:${name}${lat}`, name, location: { lat, lon }, stopCode: `de:${name}`, eva, evaNumbers: eva === null ? [] : [eva], modes: [], distanceM: 100, districtCode: null });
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
function world(abroad: readonly string[] = [], places: readonly T.PlaceItem[] = PLACES, stations: readonly T.Station[] = STATIONS, asWritten = false): void {
  gazetteer(places, abroad);
  mockServer.use(handlerFor("listStations", (url) => {
    const q = url.searchParams.get("q"), at = url.searchParams.get("at")?.split(",").map(Number), km = Number(url.searchParams.get("radius_m")) / 1000;
    const far = (s: T.Station): number => (at === undefined ? 0 : Math.hypot((s.location.lat - at[0]!) * 111, (s.location.lon - at[1]!) * 71));
    // A search before API 2.42.0 finds no name whose words the text turns round.
    if (asWritten && at === undefined && q !== null && /[\s,]/u.test(q)) return HttpResponse.json({ ...exampleOf<object>("listStations"), data: [] });
    const word = q === null ? "" : fold(q.split(/[\s,]+/u).at(-1)!);
    const data = stations.filter((s) => fold(s.name!).includes(word) && (url.searchParams.get("railway") === null || s.eva !== null) && (at === undefined || far(s) <= km)).sort((a, b) => (at === undefined ? (a.name === b.name ? 0 : a.name! > b.name! ? 1 : -1) : far(a) - far(b)));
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

describe("the town of a Land named beside it is credited to the source of its row", () => {
  const credit = (family: string) => ({ family, text: `Places: ${family}`, licence: "CC BY 4.0" });
  /** What the answer of a tool credits for "Neustadt, Hessen", a town only the place search is asked for. */
  const credited = async (sourceFamily: string, families: readonly string[]): Promise<string[]> => {
    const town = row("Neustadt", "municipality", 50.85, 9.11, { districtCode: "06534019", sourceFamily, match: "exact" });
    world();
    mockServer.use(handlerFor("listPlaces", () => HttpResponse.json({ data: [town], meta: { ...exampleOf<{ meta: object }>("listPlaces").meta, attribution: families.map(credit) } })));
    const r = await call("find_charging_station", { place: "Neustadt, Hessen", language: "en" });
    expect(textOf(r)).toContain("Neustadt");
    const all = `${textOf(r)}\n${String(r._meta?.["attribution"])}`;
    return ["bkg", "geonames", "osm"].filter((f) => all.includes(`Places: ${f}`));
  };
  it("its own credit alone among several", async () => {
    expect(await credited("geonames", ["bkg", "geonames", "osm"])).toEqual(["geonames"]);
    expect(await credited("bkg", ["bkg"])).toEqual(["bkg"]);
  });
  it("every credit of the read where none names its source: none is dropped", async () => {
    expect(await credited("another", ["bkg", "geonames"])).toEqual(["bkg", "geonames"]);
  });
});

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
  describe("a stop said with its town, in either order, where the resolver reads the town alone", () => {
    const tram = station("Köln Neumarkt", 50.936, 6.948, null), other = station("Neumarkt", 49.28, 11.46);
    /** The resolver of production on 2026-12-31: the town, whatever stands beside it. */
    const townOnly = (name = "Köln, Stadt"): void => mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ data: { name, label: name, kind: "municipality", location: { lat: 50.938, lon: 6.957 }, districtCode: "05315000", state: null, kreis: null, alternatives: [] }, meta: exampleOf<{ meta: object }>("resolvePlace").meta })));
    const of = async (tool: string, args: Record<string, unknown>, stations: readonly T.Station[], asWritten = false): Promise<CallToolResult> => {
      world([], PLACES, stations, asWritten);
      townOnly();
      calls.length = 0;
      return call(tool, { ...args, language: "en" });
    };
    it.each(["Neumarkt Köln", "Neumarkt, Köln", "neumarkt koln"])("%s: the stop whose name is these words turned round", async (stop) => {
      await of("get_departures", { stop }, [...STATIONS, other, tram]);
      expect(board()).toContain(encodeURIComponent("1:Köln Neumarkt"));
      expect(calls.map((c) => c.operationId)).toContain("resolvePlace");
    });
    /** The resolver reading any text as this one place, or as none for this reason. */
    const reads = (place: { name: string; kind: string; lat: number; lon: number } | string): void => mockServer.use(handlerFor("resolvePlace", (url) => {
      const own = typeof place === "object" && (url.searchParams.get("q") ?? "").toLowerCase() !== place.name.split(", ")[1]?.toLowerCase() ? place : undefined;
      const named = typeof place === "string" ? null : own ?? { name: place.name.split(", ")[1]!, kind: "municipality", lat: place.lat, lon: place.lon };
      const data = named === null ? null : { name: named.name, label: named.name, kind: named.kind, location: { lat: named.lat, lon: named.lon }, districtCode: "05315000", state: null, kreis: null, poi: null };
      return HttpResponse.json({ data, meta: { generatedAt: "2026-12-31T12:00:00Z", language: "de", asOf: null, freshness: [], attribution: [], ...(data === null ? { unresolved: place } : {}) } });
    }));
    const ask = async (stop: string, stations: readonly T.Station[], place: Parameters<typeof reads>[0]): Promise<string> => {
      world([], PLACES, stations);
      reads(place);
      calls.length = 0;
      return textOf(await call("get_departures", { stop, language: "en" }));
    };
    const pool = station("Musterort, Bad", 50.9385, 6.957, null), coach = station("Bad Musterort ZOB", 50.94, 6.95, null);
    it.each([["municipality", "Bad Musterort"], ["locality", "Bad Musterort"], ["municipality", "Bad Musterort, Stadt"]])("a %s the whole text names (%s) goes before a stop of its words turned round: asked, not taken", async (kind, name) => {
      const said = await ask("Bad Musterort", [pool, coach], { name, kind, lat: 50.938, lon: 6.957 });
      expect(board()).toBeUndefined();
      expect(said).toContain('"Bad Musterort"');
    });
    it("nor where the resolver knows several of the whole name, one abroad, or a thing of it that stands elsewhere", async () => {
      for (const place of ["ambiguous", "outside_germany", { name: "Bad Musterort", kind: "street", lat: 51.5, lon: 7.5 }]) {
        await ask("Bad Musterort", [pool], place);
        expect(board(), JSON.stringify(place)).toBeUndefined();
      }
    });
    it("taken where the resolver knows nothing of the name, or names what stands at the stop, or the town behind the comma", async () => {
      for (const place of ["not_found", { name: "Neumarkt", kind: "stop", lat: 50.9361, lon: 6.9481 }, { name: "Neumarkt, Köln", kind: "municipality", lat: 50.936, lon: 6.948 }]) {
        await ask("Neumarkt, Köln", [tram], place);
        expect(board(), JSON.stringify(place)).toContain(encodeURIComponent("1:Köln Neumarkt"));
      }
    });
    it("turned round at one gap, wherever it is, and no other order of the words", async () => {
      const long = station("Bad Beispiel Alte Post", 50.9, 6.9, null);
      const town = { name: "Bad Beispiel", kind: "municipality", lat: 50.9, lon: 6.9 };
      await ask("Alte Post, Bad Beispiel", [long], town);
      expect(board()).toContain(encodeURIComponent("1:Bad Beispiel Alte Post"));
      await ask("Post Alte Bad Beispiel", [long], town);
      expect(board()).toBeUndefined();
    });
    it("the very name goes before one turned round; several turned round are asked about", async () => {
      districts();
      await of("get_departures", { stop: "Neumarkt Köln" }, [tram, station("Neumarkt Köln", 51.5, 7.5, null)]);
      expect(board()).toContain(encodeURIComponent("1:Neumarkt Köln"));
      const two = await of("get_departures", { stop: "Neumarkt Köln" }, [tram, station("Köln Neumarkt", 51.5, 7.5, null)]);
      expect(textOf(two)).toMatch(/1\. Köln Neumarkt[^\n]*\n2\. Köln Neumarkt/u);
      expect(board()).toBeUndefined();
    });
    it.each(["Neumarkt Köln", "Neumarkt, Köln", "neumarkt koln"])("%s, where the search does not turn a name round", async (stop) => {
      await of("get_departures", { stop }, [...STATIONS, other, tram], true);
      expect(board()).toContain(encodeURIComponent("1:Köln Neumarkt"));
      const near = calls.find((c) => c.operationId === "listStations" && c.url.searchParams.has("at"))!.url.searchParams;
      expect([near.get("q")?.toLowerCase(), near.get("at"), near.get("radius_m")]).toEqual(["neumarkt", "50.938,6.957", "15000"]);
    });
    it.each(["Neumarkt Köln", "Neumarkt, Köln"])("%s, which production reads as the square and its town", async (stop) => {
      // The resolver's answer of production, 2026-12-31: the square, named with its town.
      const square = (districtCode: string | null) => handlerFor("resolvePlace", (url) => {
        const town = url.searchParams.get("q") === "Köln";
        return HttpResponse.json({ data: { name: town ? "Köln" : "Neumarkt, Köln", label: "Neumarkt, Köln", kind: "municipality", location: town ? { lat: 50.938, lon: 6.957 } : { lat: 50.93601, lon: 6.94745 }, districtCode: town ? "05315000" : districtCode, state: null, kreis: null, alternatives: [] }, meta: exampleOf<{ meta: object }>("resolvePlace").meta });
      });
      for (const code of ["05315000", null]) for (const [tool, args, op] of [["get_departures", { stop }, "listStationDepartures"], ["check_station_facilities", { station: stop }, "listStationFacilities"]] as const) {
        world([], PLACES, [...STATIONS, other, tram]);
        mockServer.use(square(code));
        calls.length = 0;
        const r = await call(tool, { ...args, language: "en" });
        expect(r.isError ?? false, tool).toBe(false);
        expect(calls.find((c) => c.operationId === op)!.url.pathname).toContain(encodeURIComponent("1:Köln Neumarkt"));
      }
      // A stop of the bare name is the town's by the town's own code, not the square's.
      districts();
      world([], PLACES, [...STATIONS, station("Neumarkt", 50.936, 6.948, null)]);
      mockServer.use(square(null));
      calls.length = 0;
      await call("get_departures", { stop, language: "en" });
      expect(board()).toContain(encodeURIComponent("1:Neumarkt"));
    });
    describe("a place named with a comma: the town is the part that lies there, in whichever order the API writes them", () => {
      type Answer = { name: string; at: [number, number]; code?: string; kind?: string };
      const KOELN: Answer = { name: "Köln", at: [50.938, 6.957], code: "05315000" };
      const ask = async (stop: string, answers: Readonly<Record<string, Answer>>, stations: readonly T.Station[]): Promise<CallToolResult> => {
        world([], PLACES, stations);
        mockServer.use(handlerFor("resolvePlace", (url) => {
          const a = answers[url.searchParams.get("q")!], meta = exampleOf<{ meta: object }>("resolvePlace").meta;
          return HttpResponse.json(a === undefined ? { data: null, meta: { ...meta, unresolved: "not_found", suggestions: [] } }
            : { data: { name: a.name, label: a.name, kind: a.kind ?? "municipality", location: { lat: a.at[0], lon: a.at[1] }, districtCode: a.code ?? null, state: null, kreis: null, alternatives: [] }, meta });
        }));
        calls.length = 0;
        return call("get_departures", { stop, language: "en" });
      };
      const HBF = station("Köln Hbf", 50.943, 6.958);
      it.each([
        // Production, 2026-12-31: "Altstadt Köln" is "Altstadt Sud, Köln", "Mitte, Köln" is "Köln, Mitte".
        ["Altstadt Köln", { name: "Altstadt Sud, Köln", at: [50.93331, 6.95954] }, "Köln Altstadt"],
        ["Altstadt Köln", { name: "Köln, Altstadt", at: [50.938, 6.957], code: "05315000" }, "Köln Altstadt"],
        ["Mitte, Köln", { name: "Köln, Mitte", at: [50.938, 6.957], code: "05315000" }, "Mitte"],
        ["Neumarkt, Köln", { name: "Neumarkt, Köln", at: [50.93601, 6.94745] }, "Köln Neumarkt"],
        ["Ehrenfeld", { name: "Ehrenfeld, Köln", at: [50.95, 6.91] }, "Köln Ehrenfeld"],
      ] as [string, Answer, string][])("%s as %o", async (stop, answer, bears) => {
        districts();
        // What stands behind the comma elsewhere: a part of another town, a part of this one, a town far away.
        for (const other of [undefined, { name: "Mitte", at: [52.52, 13.4] }, { name: `${bears.split(" ").at(-1)!}, Köln`, at: [50.935, 6.95], code: "05315000" }] as (Answer | undefined)[]) {
          const part = answer.name.split(", ")[1]!;
          const r = await ask(stop, { "Köln Hbf": { name: "Köln Hbf", at: [50.943, 6.958], kind: "station_area" }, ...(part === "Köln" || other === undefined ? {} : { [part]: other }), Köln: KOELN, [stop]: answer }, [HBF, station(bears, 50.936, 6.95, null)]);
          expect(r.isError ?? false).toBe(false);
          expect(board()).toContain(encodeURIComponent(`1:${bears}50.936`));
        }
      });
      it("a Land behind the comma is no town, and no sentence of the answer is about it", async () => {
        const r = await ask("Neustadt, Hessen", { "Neustadt, Hessen": { name: "Neustadt, Hessen", at: [50.85, 9.116], code: "06534016" }, Hessen: { name: "Hessen", at: [50.6, 9.0], code: "06", kind: "state" } }, [station("Köln Hbf", 50.943, 6.958)]);
        expect(textOf(r)).not.toMatch(/whole Land|Hessen is/u);
        const near = calls.filter((c) => c.operationId === "listStations" && c.url.searchParams.has("at")).map((c) => c.url.searchParams.get("at"));
        expect(new Set(near)).toEqual(new Set(["50.85,9.116"]));
      });
    });
    it("a stop that bears the rest of the text alone, and a town said by another name than its own", async () => {
      districts();
      await of("get_departures", { stop: "Heumarkt Köln" }, [...STATIONS, station("Heumarkt", 50.935, 6.96, null)]);
      expect(board()).toContain(encodeURIComponent("1:Heumarkt"));
      for (const stop of ["Neumarkt Cologne", "Cologne Neumarkt"]) {
        await of("get_departures", { stop }, [...STATIONS, tram]);
        expect(board(), stop).toContain(encodeURIComponent("1:Köln Neumarkt"));
      }
    });
    it("a stop that is no railway station has its lifts read; train departures offer it and answer for no other", async () => {
      const lifts = await of("check_station_facilities", { station: "Neumarkt Köln" }, [...STATIONS, tram]);
      expect(lifts.isError ?? false).toBe(false);
      expect(calls.find((c) => c.operationId === "listStationFacilities")!.url.pathname).toContain(encodeURIComponent("1:Köln Neumarkt"));
      const trains = await of("get_train_departures", { station: "Neumarkt Köln" }, [...STATIONS, tram]);
      expect(textOf(trains)).toContain("1. Köln Neumarkt");
      expect(calls.map((c) => c.operationId)).not.toContain("getTrainBoard");
    });
    /** The Gemeinde each position lies in: Köln's inside about 8 km of its centre, another beyond. */
    const districts = (known = true): void => mockServer.use(handlerFor("describeLocation", (url) => {
      const [lat, lon] = url.searchParams.get("at")!.split(",").map(Number) as [number, number];
      const e = exampleOf<{ data: object }>("describeLocation"), near = Math.hypot((lat - 50.938) * 111, (lon - 6.957) * 71) < 8;
      return HttpResponse.json({ ...e, data: { ...e.data, gemeinde: known ? { code: near ? "05315000" : "05362020", name: near ? "Köln" : "Frechen" } : null } });
    }));
    const rathaus = station("Rathaus", 50.91, 6.79, null);
    it("a stop of the bare name in another town, or in one that is not known, is asked about, never answered", async () => {
      for (const [where, stop] of [[true, rathaus], [false, station("Rathaus", 50.94, 6.96, null)]] as const) {
        districts(where);
        world([], PLACES, [...STATIONS, stop]);
        townOnly();
        calls.length = 0;
        const r = await call("get_departures", { stop: "Rathaus Köln", language: "en" });
        expect(board()).toBeUndefined();
        expect(r.structuredContent).toMatchObject({ ambiguous: true });
        expect(textOf(r)).toContain("1. Rathaus");
      }
    });
    it.each(["Bahnhof Köln", "Köln Bahnhof", "Main station Cologne", "вокзал Köln", "gara Köln"])("%s: the town's main station, not a far stop of that word", async (stop) => {
      districts();
      const far = [station("Bahnhof", 50.85, 6.8, null), station("Main station", 50.85, 6.8, null), station("вокзал", 50.85, 6.8, null), station("gara", 50.85, 6.8, null)];
      world([], PLACES, [...far, station("Köln Hbf", 50.943, 6.958)]);
      mockServer.use(handlerFor("resolvePlace", (url) => {
        const q = url.searchParams.get("q")!, main = /Hbf$/u.test(q);
        return HttpResponse.json({ data: { name: main ? "Köln Hbf" : "Köln", label: q, kind: main ? "station_area" : "municipality", location: main ? { lat: 50.943, lon: 6.958 } : { lat: 50.938, lon: 6.957 }, districtCode: "05315000", state: null, kreis: null, alternatives: [] }, meta: exampleOf<{ meta: object }>("resolvePlace").meta });
      }));
      calls.length = 0;
      await call("get_departures", { stop, language: "en" });
      expect(board()).toContain(encodeURIComponent("1:Köln Hbf"));
    });
    it("Bahnhof Bad Neustadt: the station of the town whose name holds more words", async () => {
      districts();
      world([], PLACES, [station("Bahnhof", 50.4, 10.3, null), station("Bad Neustadt (Saale)", 50.32, 10.21)]);
      mockServer.use(handlerFor("resolvePlace", (url) => {
        const main = /Hbf$/u.test(url.searchParams.get("q")!), name = main ? "Bad Neustadt (Saale)" : "Bad Neustadt an der Saale";
        return HttpResponse.json({ data: { name, label: name, kind: main ? "station_area" : "municipality", location: { lat: 50.32, lon: 10.21 }, districtCode: "09673114", state: null, kreis: null, alternatives: [] }, meta: exampleOf<{ meta: object }>("resolvePlace").meta });
      }));
      calls.length = 0;
      await call("get_departures", { stop: "Bahnhof Bad Neustadt", language: "en" });
      expect(board()).toContain(encodeURIComponent("1:Bad Neustadt (Saale)"));
    });
    it("two of the name in the town are asked about; none of it leaves the question which station is meant", async () => {
      districts();
      const two = await of("get_departures", { stop: "Neumarkt Köln" }, [tram, station("Neumarkt", 50.99, 6.99, null)], true);
      expect(textOf(two)).toMatch(/1\. (?:Köln )?Neumarkt[^\n]*\n2\. (?:Köln )?Neumarkt/u);
      expect(board()).toBeUndefined();
      const none = await of("check_station_facilities", { station: "Neumarkt Köln" }, [station("Köln Süd", 50.927, 6.936), station("Köln Neumarktstraße", 50.93, 6.95)]);
      expect(textOf(none)).toContain('"Neumarkt Köln" names a place, not one station or stop');
    });
    it("the town alone asks for nothing beside it", async () => {
      await of("get_departures", { stop: "Köln" }, STATIONS);
      expect(calls.filter((c) => c.operationId === "listStations" && c.url.searchParams.get("radius_m") === "15000")).toEqual([]);
    });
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

describe("a town named as a station", () => {
  const BERLIN = row("Berlin", "municipality", 52.5186, 13.4081, { districtCode: "11000000" }), HBF = row("Berlin Hbf", "station_area", 52.5246, 13.3694);
  // The resolver's point is nearer the forecourt's stop than the station itself. Three railway stations and a tram stop stand nearer the centre than the main station (prod 2026-12-30).
  const THERE = [station("Alexanderplatz", 52.5215, 13.411), station("Hackescher Markt", 52.5226, 13.4022), station("Jannowitzbrücke", 52.5144, 13.418), station("Rotes Rathaus", 52.5188, 13.4085, null), station("Berlin Hbf (Washingtonplatz)", 52.5245, 13.3694, null), station("Berlin Hbf", 52.5251, 13.3694)];
  const reads = (): string[] => calls.filter((c) => c.operationId === "resolvePlace").map((c) => c.url.searchParams.get("q")!);
  const TOOLS = [["get_departures", "stop"], ["get_train_departures", "station"], ["describe_station", "station"], ["check_station_facilities", "station"], ["watch_situation", "key", { kind: "station" }]] as const;
  it("is answered at its main station, though three others are nearer, with what it names asked once each", async () => {
    for (const [tool, argument, rest = {}] of TOOLS) {
      world([], [BERLIN, HBF], THERE);
      calls.length = 0;
      const r = await call(tool, { ...rest, [argument]: "Berlin", language: "en" });
      expect(r.structuredContent?.["candidates"], tool).toBeUndefined();
      expect(answered().length, tool).toBeGreaterThan(0);
      if (tool !== "get_train_departures") expect(calls.some((c) => decodeURIComponent(c.url.href.replaceAll("+", " ")).includes("1:Berlin Hbf52.5251")), tool).toBe(true);
      expect(reads(), tool).toEqual(["Berlin", "Berlin Hbf"]);
    }
    world([], [BERLIN, HBF], THERE);
    expect(textOf(await call("get_train_departures", { station: "Berlin", language: "en" })).split("\n")[0]).toContain("Berlin Hbf");
  });
  it("whose main station is written otherwise is answered there too (Frankfurt am Main)", async () => {
    world([], [row("Frankfurt am Main", "municipality", 50.1109, 8.6821), row("Frankfurt (Main) Hbf", "station_area", 50.1071, 8.6638, { nameEn: "Frankfurt am Main Hbf" })], [station("Frankfurt (Main) Hbf", 50.1071, 8.6638), station("Frankfurt (Main) Süd", 50.0995, 8.6863)]);
    await call("get_departures", { stop: "Frankfurt am Main", language: "en" });
    expect(calls.find((c) => c.operationId === "listStationDepartures")?.url.pathname).toContain(encodeURIComponent("1:Frankfurt (Main) Hbf"));
  });
  it("whose main station is a namesake's, is no station, or is not held as one, is asked about", async () => {
    const far = row("Berlin Hbf", "station_area", 48, 9), poi = row("Berlin Hbf", "poi", 52.5251, 13.3694);
    for (const [places, stations] of [[[BERLIN, far], [...THERE, station("Berlin Hbf", 48, 9)]], [[BERLIN, poi], THERE], [[BERLIN, HBF], THERE.slice(0, 4)]] as const) {
      world([], places, stations);
      calls.length = 0;
      const r = await call("get_train_departures", { station: "Berlin", language: "en" });
      expect(answered()).toEqual([]);
      expect((r.structuredContent?.["candidates"] as { name: string }[]).map((c) => c.name)).toEqual(["Alexanderplatz", "Hackescher Markt", "Jannowitzbrücke"]);
    }
  });
  it("whose main station stands 14.9 km from its centre is answered there; at 15.1 km it is asked about", async () => {
    // A thousandth of a degree of latitude is 111.2 m.
    for (const [km, taken] of [[14.9, true], [15.1, false]] as const) {
      const lat = 52.5186 + km / 111.195;
      world([], [BERLIN, row("Berlin Hbf", "station_area", lat, 13.4081)], [...THERE.slice(0, 4), station("Berlin Hbf", lat, 13.4081)]);
      calls.length = 0;
      await call("get_departures", { stop: "Berlin", language: "en" });
      expect(calls.some((c) => c.operationId === "listStationDepartures"), `${km} km`).toBe(taken);
    }
  });
  it("the setting moves that limit", async () => {
    const from = apiConfigFromEnv({ VIAFREI_API_URL: "http://alpha.example", VIAFREI_API_KEY: "k", VIAFREI_TOWN_REACH_M: "1000" });
    const api = { config: from, get: async (op: string, q: Record<string, unknown>) => {
      if (op === "resolvePlace") return { data: { ...(q["q"] === "Berlin" ? BERLIN : HBF), label: q["q"] }, meta: {} };
      return { data: q["q"] === "Berlin" ? [] : THERE.slice(-1), meta: {} };
    } };
    const asked = await stationNamed("Berlin", { api, language: "en" } as never, true);
    expect(asked.station).toBeUndefined();
    expect((await stationNamed("Berlin", { api: { ...api, config: {} }, language: "en" } as never, true)).station).toBeDefined();
  });
  it("with no main station is asked about, its railway stations before the stops nearer by, and with one search", async () => {
    const few = [THERE[3]!, THERE[2]!, station("Nikolaiviertel", 52.5165, 13.4085, null)];
    for (const [tool, names] of [["get_departures", ["Jannowitzbrücke", "Rotes Rathaus", "Nikolaiviertel"]], ["describe_station", ["Jannowitzbrücke"]], ["check_station_facilities", ["Jannowitzbrücke"]]] as const) {
      world([], [BERLIN], few);
      calls.length = 0;
      const r = await call(tool, { [tool === "get_departures" ? "stop" : "station"]: "Berlin", language: "en" });
      expect((r.structuredContent?.["candidates"] as { name: string }[]).map((c) => c.name), tool).toEqual(names);
      expect(calls.filter((c) => c.operationId === "listStations" && c.url.searchParams.get("q") === "Berlin"), tool).toHaveLength(1);
      expect(reads(), tool).toEqual(["Berlin", "Berlin Hbf"]);
    }
  });
  it("a Kreis, a Land or a region is no town: asked about, no main station read", async () => {
    for (const kind of ["district", "state", "region"]) {
      world([], [row("Berlin", kind, 52.5186, 13.4081), HBF], THERE);
      calls.length = 0;
      const r = await call("get_departures", { stop: "Berlin", language: "en" });
      expect(r.structuredContent, kind).toMatchObject({ found: 0 });
      expect(reads(), kind).toEqual(["Berlin"]);
    }
  });
});

describe("a stop's name borne in several towns", () => {
  const HAMBURG = station("Rathaus", 53.5506, 9.9937, null), SIDE = station("Rathaus", 53.5511, 9.994, null), KOELN = station("Rathaus", 50.938, 6.959, null);
  const located = () => mockServer.use(handlerFor("describeLocation", (url) => {
    const north = url.searchParams.get("at")!.startsWith("53");
    const ex = exampleOf<{ data: object }>("describeLocation");
    return HttpResponse.json({ ...ex, data: { ...ex.data, district: { name: north ? "Hamburg" : "Köln", code: north ? "02000" : "05315", location: { lat: 1, lon: 1 }, distanceM: 0 } } });
  }));
  const TOOLS = [["get_departures", "stop"], ["describe_station", "station"], ["check_station_facilities", "station"], ["watch_situation", "key", { kind: "station" }]] as const;
  it("is asked about, each with its Kreis and the id it can be asked by; two stops side by side are one", async () => {
    for (const [tool, argument, rest = {}] of TOOLS) {
      for (const language of LANGUAGES) {
        world([], [], [HAMBURG, SIDE, KOELN]);
        located();
        calls.length = 0;
        const r = await call(tool, { ...rest, [argument]: "Rathaus", language });
        expect(answered().filter((op) => op !== "describeLocation"), tool).toEqual([]);
        const { candidates, ...head } = r.structuredContent as { candidates: object[] };
        expect(head, `${tool} ${language}`).toMatchObject({ ambiguous: true, query: "Rathaus" });
        expect(candidates.map((c) => (c as { kreis: string }).kreis).sort(), tool).toEqual(["Hamburg", "Köln"]);
        expect(candidates[0], tool).toMatchObject({ name: "Rathaus", stopId: expect.stringMatching(/^1:Rathaus/u) });
        for (const c of candidates) expect(textOf(r), tool).toContain(` — stop_id ${(c as { stopId: string }).stopId}`);
        expect(textOf(r), tool).toContain("Köln");
      }
    }
    world([], [], [HAMBURG, SIDE, KOELN]);
    located();
    expect(textOf(await call("get_departures", { stop: "Rathaus", language: "de" })).split("\n").slice(0, 3)).toEqual([
      "„Rathaus“ heißen mehrere Haltestellen, ich rate nicht. Welche ist gemeint? Bitte mit dem Ort davor erneut fragen („Ort, Rathaus“):",
      "1. Rathaus — Haltestelle, Hamburg, 53.55060, 9.99370 — stop_id 1:Rathaus53.5506", "2. Rathaus — Haltestelle, Nordrhein-Westfalen, Köln, 50.93800, 6.95900 — stop_id 1:Rathaus50.938",
    ]);
  });
  it("offers the railway's station before the stops the search lists first", async () => {
    const stops = [48, 49, 50].map((lat) => station("Rathaus", lat, 9, null)), rail = station("Rathaus", 51, 9);
    world([], [], [...stops, rail]);
    located();
    const r = await call("get_departures", { stop: "Rathaus", language: "en" });
    expect((r.structuredContent?.["candidates"] as { lat: number }[]).map((c) => c.lat)).toEqual([51, 48, 49]);
    expect(r.structuredContent?.["candidates"]).toMatchObject([{ evaNo: "8000001" }, {}, {}]);
  });
  it("borne in one place alone, or beside longer names, is taken directly", async () => {
    for (const [q, held] of [["Rathaus", [HAMBURG, SIDE]], ["Fulda", [station("Fulda", 50.555, 9.684), station("Fulda Aschenberg", 50.57, 9.66)]], ["Köln Hbf", STATIONS]] as const) {
      world([], PLACES, held);
      calls.length = 0;
      await call("get_departures", { stop: q, language: "en" });
      expect(calls.find((c) => c.operationId === "listStationDepartures")?.url.pathname, q).toContain(encodeURIComponent(`1:${q}`));
      expect(calls.filter((c) => c.operationId === "resolvePlace"), q).toEqual([]);
    }
  });
  it("by more than were read says that more exist, and one whose Kreis cannot be read is offered without it", async () => {
    world([], [], Array.from({ length: 25 }, (_, i) => station("Rathaus", 48 + i / 5, 9, null)));
    mockServer.use(handlerFor("describeLocation", () => problem(503, "unavailable")));
    const r = await call("get_departures", { stop: "Rathaus", language: "en" });
    expect(textOf(r).split("\n")[4]).toBe("… and more.");
    expect((r.structuredContent?.["candidates"] as { kreis: string | null }[]).map((c) => c.kreis)).toEqual([null, null, null]);
  });
});

describe("an API that cannot look a name up", () => {
  it("is an outage in every tool, never a place that is not known", async () => {
    const empty = () => HttpResponse.json({ data: null, meta: { ...exampleOf<{ meta: object }>("resolvePlace").meta, unresolved: "gazetteer_empty", suggestions: [] } });
    for (const [tool, argument, rest = {}] of ARGUMENTS) {
      for (const answer of [() => problem(404, "feature-disabled"), empty]) {
        world([], [], []);
        mockServer.use(handlerFor("resolvePlace", answer));
        const r = await call(tool, { ...rest, [argument]: "Köln", language: "en" });
        expect(r.isError, tool).toBe(true);
        expect(r._meta, tool).toMatchObject({ errorCode: "unavailable" });
        expect(textOf(r), tool).not.toContain("I do not know");
      }
    }
  });
  it("nor is a search by name that is switched off", async () => {
    for (const [op, tool, args] of [["listStations", "get_departures", { stop: "Köln Hbf" }], ["listPlaces", "find_place", { query: "Köln" }], ["listPlaces", "check_transit_disruption", { region: "Kreis Fulda" }]] as const) {
      world();
      mockServer.use(handlerFor(op, () => problem(404, "feature-disabled")));
      expect((await call(tool, { ...args, language: "en" }))._meta, tool).toMatchObject({ errorCode: "unavailable" });
    }
  });
});

describe("two reads that judge a name otherwise", () => {
  const BIG = row("Halle (Saale)", "municipality", 51.482, 11.97, { kreis: "kreisfreie Stadt Halle (Saale)" }), SMALL = row("Halle (Westf.)", "municipality", 52.06, 8.36, { kreis: "Kreis Gütersloh" });
  it("the resolver decides where a place is needed: it takes one of two bearers the search marks both, or asks", async () => {
    gazetteer([SMALL, BIG], [], { Halle: [BIG] });
    await call("check_weather_warnings", { place: "Halle", language: "de" });
    expect(calls.find((c) => c.operationId === "getWeatherRisk")?.url.searchParams.get("at")).toBe("51.482,11.97");
    calls.length = 0;
    gazetteer([BIG], [], { Halle: [BIG, SMALL] });
    const r = await call("check_weather_warnings", { place: "Halle", language: "de" });
    expect(answered()).toEqual([]);
    expect(r.structuredContent).toMatchObject({ ambiguous: true, candidates: [{ name: "Halle (Saale) (kreisfreie Stadt Halle (Saale))", kreis: null }, {}] });
  });
  it("find_place lists both", async () => {
    gazetteer([SMALL, BIG], [], { Halle: [BIG] });
    expect(textOf(await call("find_place", { query: "Halle", language: "de" }))).toMatch(/1\. Halle \(Westf\.\)[^]*2\. Halle \(Saale\)/u);
  });
  it("a similar place find_place offers carries its Kreis; it is null where none is known", async () => {
    gazetteer([row("Hallerndorf", "municipality", 49.76, 10.98, { kreis: "Kreis Forchheim" }), row("Hallenberg", "municipality", 51.11, 8.62)]);
    expect((await call("find_place", { query: "Hallex", language: "de" })).structuredContent).toMatchObject({ candidates: [{ kreis: "Kreis Forchheim" }, { kreis: null }] });
  });
});

describe("find_place near a place", () => {
  const FULDA = row("Fulda", "municipality", 50.55, 9.68), KOELN = row("Köln", "municipality", 50.938, 6.957), NEAR = row("Kölnische Straße", "station_area", 50.551, 9.69);
  const search = (rows: readonly T.PlaceItem[]) => mockServer.use(handlerFor("listPlaces", () => HttpResponse.json({ data: rows.map((r) => ({ ...r, match: "similar" })), meta: exampleOf<{ meta: object }>("listPlaces").meta })));
  it("a place the text names outside the radius is not found there, and none of a similar name is offered for it", async () => {
    for (const held of [[], [NEAR]]) {
      gazetteer([FULDA, KOELN]);
      search(held);
      const r = await call("find_place", { query: "Köln", near: "Fulda", radius_km: 5, language: "en" });
      expect(r.structuredContent).toMatchObject({ found: 0, query: "Köln" });
      expect(r.structuredContent).not.toHaveProperty("candidates");
      expect(textOf(r)).toContain("5 km");
      expect(textOf(r)).toContain("Fulda");
      expect(textOf(r)).not.toContain("50.93800");
    }
  });
  it("inside the radius, or with none, it is said with its distance", async () => {
    for (const radius of [{ radius_km: 200 }, {}]) {
      gazetteer([FULDA, KOELN]);
      search([]);
      expect(textOf(await call("find_place", { query: "Köln", near: "Fulda", ...radius, language: "en" }))).toContain("1. Köln — town, 196 km, 50.93800, 6.95700");
    }
  });
});

describe("a region that is known but has no official key", () => {
  it("is said so, never that it is not known, and no figures are read", async () => {
    for (const kind of ["region", "state", "station_area"]) {
      for (const language of LANGUAGES) {
        gazetteer([row("Bergland", kind, 50, 9)]);
        const ex = exampleOf<{ data: object }>("describeLocation");
        mockServer.use(handlerFor("describeLocation", () => HttpResponse.json({ ...ex, data: { ...ex.data, district: null, state: null } })));
        calls.length = 0;
        const r = await call("check_transit_disruption", { region: "Bergland", language });
        expect(calls.some((c) => c.operationId === "listTransitDisruptions"), kind).toBe(false);
        expect(r.isError, kind).toBe(true);
        if (language === "en") expect(textOf(r), kind).toContain('I know "Bergland", but I hold no official region key');
      }
    }
  });
});

describe("a watch on a DWD warn cell", () => {
  it("takes the cell's id as given and looks no place up", async () => {
    world();
    calls.length = 0;
    const r = await call("watch_situation", { kind: "weather", key: "801002000", language: "en" });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    expect(calls.map((c) => c.operationId)).not.toContain("resolvePlace");
    expect(calls.find((c) => c.operationId === "getWatch")!.url.searchParams.get("target")).toBe("801002000");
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
  it("lists after them the places whose longer name begins with the text, in every language", async () => {
    const wine = { ...row("Neustadt an der Weinstraße", "municipality", 49.35, 8.14), match: "similar" as const }, town = { ...row("Neustadt", "municipality", 47.91, 8.21), match: "exact" as const };
    const part = { ...row("Neustadtl", "municipality", 48.2, 14.9), match: "similar" as const }, inside = { ...row("Wiener Neustadt an der Leitha", "municipality", 47.8, 16.2), match: "similar" as const };
    search([town, wine, part, inside]);
    expect(textOf(await call("find_place", { query: "Neustadt", language: "en" })).split("\n").slice(0, 5)).toEqual(['"Neustadt" — one place of that very name:', "1. Neustadt — town, 47.91000, 8.21000", "With a longer name that begins so:", "- Neustadt an der Weinstraße — town, 49.35000, 8.14000", ""]);
    const said = async () => Promise.all(LANGUAGES.map(async (language) => textOf(await call("find_place", { query: "Neustadt", language })).split("\n")[2]!));
    const whole = await said();
    search([town, wine], true);
    const more = await said();
    expect(more[LANGUAGES.indexOf("en")]).toBe("With a longer name that begins so (more exist; narrow with near or kind):");
    expect(new Set([...whole, ...more]).size).toBe(2 * LANGUAGES.length);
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

describe("a town that is a Kreis too (\"Fulda, Rathaus\" was answered at Bad Salzschlirf's, 2026-12-30)", () => {
  const TOWN = row("Fulda", "municipality", 50.5558, 9.6808, { districtCode: "06631009" }), HALL = row("Fulda, Rathaus", "landmark", 50.54262, 9.70855);
  const away = station("Bad Salzschlirf Rathaus", 50.6243, 9.5076, null), inTown = station("Altes Rathaus", 50.551, 9.675, null), far = station("Ulm Rathaus", 48.4, 9.99, null);
  const placed = (code: string, kreis: string | null) => ({ gemeinde: { code, name: "G" }, municipality: null, district: kreis === null ? null : { code: code.slice(0, 5), name: kreis } });
  const WHERE: Record<string, object> = { "50.6243": placed("06631001", "Fulda"), "50.551": placed("06631009", "Fulda"), "48.4": placed("08421000", "Ulm") };
  const asked = async (stations: readonly T.Station[], language: Language = "en", where: Record<string, object | undefined> = WHERE, places = [TOWN, HALL]): Promise<CallToolResult> => {
    world([], places, stations);
    mockServer.use(handlerFor("describeLocation", (url) => {
      const there = where[url.searchParams.get("at")!.split(",")[0]!];
      return there === undefined ? problem(503, "unavailable") : HttpResponse.json({ ...exampleOf<object>("describeLocation"), data: { ...exampleOf<{ data: object }>("describeLocation").data, ...there } });
    }));
    calls.length = 0;
    return call("get_departures", { stop: "Fulda, Rathaus", language });
  };
  const boards = (): string[] => calls.map((c) => c.operationId).filter((op) => /departures|board/iu.test(op));
  const names = (r: CallToolResult): string[] => ((r.structuredContent?.["candidates"] ?? []) as { name: string }[]).map((c) => c.name);

  it("the town has no such stop: that is said, and the Kreis's one is offered, never answered, in the seven languages", async () => {
    const said: string[] = [];
    for (const language of LANGUAGES) {
      const r = await asked([away], language);
      expect(boards(), language).toEqual([]);
      expect(names(r), language).toEqual(["Bad Salzschlirf Rathaus"]);
      said.push(textOf(r).split("\n").slice(0, 2).join("\n"));
    }
    await pinned("next", said.join("\n"));
  });
  it("a stop of the town goes before those of its Kreis", async () => {
    const r = await asked([away, inTown]);
    expect(boards()).toEqual([]);
    expect(names(r)).toEqual(["Altes Rathaus"]);
    expect(textOf(r)).not.toContain("outside the town");
  });
  const kreisStops = (n: number, from = 0): T.Station[] => Array.from({ length: n }, (_, i) => station(`Hofdorf ${String.fromCharCode(65 + from + i)} Rathaus`, 50.7 + (from + i) / 100, 9.7, null));
  const kreisPlaces = (n: number): Record<string, object> => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(Number((50.7 + i / 100).toFixed(5))), placed("06631001", "Fulda")]));
  const CLAIM = "I find no stop";
  it("the town's own stop is found though the search lists six of its Kreis before it", async () => {
    const own = station("Zum Rathaus", 50.551, 9.675, null);
    const r = await asked([...kreisStops(6), own], "en", { ...WHERE, ...kreisPlaces(6) });
    expect(names(r)).toEqual(["Zum Rathaus"]);
    expect(textOf(r)).not.toContain(CLAIM);
  });
  it("that the town has none is said only where every stop found was located", async () => {
    const all = await asked(kreisStops(8), "en", { ...WHERE, ...kreisPlaces(8) });
    expect(textOf(all)).toContain(CLAIM);
    expect(textOf(all)).toContain("… and 5 more.");
    // One read fails: that stop may be the town's, so it is offered among them.
    const { "50.7": _, ...rest } = kreisPlaces(3);
    const failed = await asked(kreisStops(3), "en", { ...WHERE, ...rest });
    expect(textOf(failed)).not.toContain(CLAIM);
    expect(failed.structuredContent).toMatchObject({ ambiguous: true });
    expect(names(failed)).toHaveLength(3);
    const alone = await asked([away], "en", {});
    expect(textOf(alone)).not.toContain(CLAIM);
    expect(names(alone)).toEqual(["Bad Salzschlirf Rathaus"]);
    // More were found than one answer locates, and more than one search reads.
    for (const n of [9, 25]) {
      const many = await asked(kreisStops(n), "en", { ...WHERE, ...kreisPlaces(n) });
      expect(textOf(many), String(n)).not.toContain(CLAIM);
      expect(calls.filter((c) => c.operationId === "describeLocation"), String(n)).toHaveLength(8);
      expect(boards()).toEqual([]);
    }
  });
  it("the search is asked once more around the town's centre, with what the text says beside the town", async () => {
    await asked([away]);
    const searches = calls.filter((c) => c.operationId === "listStations").slice(-2).map(({ url: { searchParams: s } }) => [s.get("q"), s.get("at"), s.get("radius_m"), s.get("limit")]);
    // Then the stops nearest to the thing itself, by no name.
    expect(searches).toEqual([["Rathaus", "50.5558,9.6808", "15000", "20"], [null, "50.54262,9.70855", "1000", "3"]]);
  });
  it("the town has none of the name: the stops nearest to the thing are offered before another town's, in the seven languages", async () => {
    const beside = station("Stadtschloss", 50.5428, 9.7084, null);
    const said: string[] = [];
    for (const language of LANGUAGES) {
      const r = await asked([away, beside], language, { ...WHERE, "50.5428": placed("06631009", "Fulda") });
      expect(boards(), language).toEqual([]);
      expect(names(r), language).toEqual(["Stadtschloss"]);
      said.push(textOf(r).split("\n")[0]!);
    }
    expect(said[1]).toBe('I find no stop "Fulda, Rathaus". Nearest to Fulda, Rathaus are the following, and I do not guess. Which one is meant? Please ask again with its exact name:');
    await pinned("next", said.join("\n"));
  });
  it("a thing that stands outside the town's reach lends it no stops", async () => {
    const r = await asked([away, station("Weit", 51.5428, 9.7084, null)], "en", WHERE, [TOWN, row("Fulda, Rathaus", "landmark", 51.54262, 9.70855)]);
    expect(names(r)).toEqual(["Bad Salzschlirf Rathaus"]);
  });
  it("asked which is meant, in the seven languages", async () => {
    const said: string[] = [];
    for (const language of LANGUAGES) said.push(textOf(await asked([away, inTown], language)).split("\n")[0]!);
    await pinned("next", said.join("\n"));
  });
  it("one of neither is not offered", async () => {
    for (const r of [await asked([far]), await asked([away], "en", { "50.6243": placed("06631001", null) })]) {
      expect(names(r)).toEqual([]);
      expect(boards()).toEqual([]);
    }
    expect(names(await asked([far, away]))).toEqual(["Bad Salzschlirf Rathaus"]);
  });
  it("no town in the text: nothing is said of one", async () => {
    expect(names(await asked([away], "en", WHERE, [HALL]))).toEqual([]);
  });
});

describe("find_place names what stands outside Germany as such", () => {
  const abroad = async (p: T.PlaceItem, mayLieOutsideGermany: boolean | undefined, language: Language = "en"): Promise<string> => {
    world([], [p]);
    mockServer.use(handlerFor("describeLocation", () => mayLieOutsideGermany === undefined ? problem(503, "unavailable") : HttpResponse.json({ ...exampleOf<object>("describeLocation"), data: { ...exampleOf<{ data: object }>("describeLocation").data, mayLieOutsideGermany } })));
    calls.length = 0;
    return textOf(await call("find_place", { query: p.name, language })).split("\n").find((l) => l.startsWith("1. ")) ?? "";
  };
  const PARIS = row("Paris (Bercy Seine)", "station_area", 48.83532, 2.38052);
  it("in the seven languages", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(await abroad(PARIS, true, l));
    await pinned("next", said.join("\n"));
    expect(await abroad({ ...PARIS, kind: "stop" }, true)).toContain("probably not in Germany");
  });
  it("not where the API does not say it, and it is asked only of a stop held without a Land", async () => {
    const reads = () => calls.filter((c) => c.operationId === "describeLocation").length;
    for (const said of [false, undefined]) {
      expect(await abroad(PARIS, said)).toMatch(/^1\. Paris/u);
      expect(await abroad(PARIS, said)).not.toContain("not in Germany");
      expect(reads()).toBe(1);
    }
    for (const p of [{ ...PARIS, districtCode: "05315" }, { ...PARIS, kreis: "Köln" }, { ...PARIS, kind: "municipality" }]) {
      expect(await abroad(p, true)).not.toContain("not in Germany");
      expect(reads()).toBe(0);
    }
  });
});

describe("words for a station alone name none, in every tool that takes a stop", () => {
  // The register of production holds one stop called "Bahnhof" (near Dasing) and one called "Hauptbahnhof".
  it.each(["Bahnhof", "Hauptbahnhof", "вокзал", "İstasyon"])("%s", async (word) => {
    world([], PLACES, [station(word, 48.5, 11.1)]);
    for (const [tool, args, example] of [["get_departures", { stop: word }, "stop"], ["get_train_departures", { station: word }, "station"], ["check_station_facilities", { station: word }, "station"], ["describe_station", { station: word }, "station"], ["watch_situation", { kind: "station", key: word }, "key"]] as const) {
      calls.length = 0;
      const r = await call(tool, { ...args, language: "en" });
      expect(r.isError, tool).toBe(true);
      expect(textOf(r)).toContain(`"${word}" names no town`);
      expect(textOf(r)).toContain(`{"${example}": "Köln Hbf"}`);
      expect(answered(), tool).toEqual([]);
    }
  });
});

describe("a road beside a town, and a road alone", () => {
  it("a small word between them, in the seven languages: the town", () => {
    const said = {
      "A3 near Frankfurt": "Frankfurt", "A1 bei Köln": "Köln", "a 3 in der Nähe von Bad Homburg": "Bad Homburg", "BAB 3, nahe Köln": "Köln", "Autobahn 9 close to Halle (Saale)": "Halle (Saale)", "A8 at Ulm": "Ulm", "B 4 bei Mannheim": "Mannheim", "A 61 in Köln": "Köln", "L1025 bei Göttingen": "Göttingen", "L 15 bei Mannheim": "Mannheim", "K 102 in Köln": "Köln",
      "A3 около Франкфурта": "Франкфурта", "A3 недалеко от Кёльна": "Кёльна", "A3 близо до Кьолн": "Кьолн", "A3 до Кьолн": "Кьолн", "A3 біля Кельна": "Кельна", "A3 lângă Köln": "Köln", "A3 în apropiere de Köln": "Köln",
      "A3 Frankfurt yakınında": "Frankfurt", "A3 Frankfurt'un yakınında": "Frankfurt", "Frankfurt yakınlarında A3": "Frankfurt",
    };
    expect(Object.fromEntries(Object.keys(said).map((q) => [q, besideRoad(q)]))).toEqual(said);
    // Neither a road nor a small word: the text is a name, and the search reads it whole.
    for (const q of ["A3", "Köln", "B 4 Mannheim", "B 4, 12 Mannheim", "Waschpark B27, Tübingen", "A3 bei", "A3 bei 7", "Bei Köln", "B 4 in Mannheim", "a5, in Mannheim", "L 15 in Mannheim", "K 1 in Mannheim", "K 12, in Mannheim", "L15 в Мангейме", "A 10, Brandenburg", "A1234 bei Köln", "A3 Beimerstetten"]) expect(besideRoad(q), q).toBeUndefined();
  });
  it("the search is asked for the town alone", async () => {
    world();
    const r = await call("check_autobahn_traffic", { roads: ["A3"], place: "A3 near Köln", language: "en" });
    expect(r.isError ?? false).toBe(false);
    expect(calls.filter((c) => c.operationId === "resolvePlace").map((c) => c.url.searchParams.get("q"))).toEqual(["Köln"]);
    expect(calls.find((c) => c.operationId === "listRoadConditions")!.url.searchParams.get("at")).toBe("50.938,6.957");
  });
  it("a road alone is no place, said at once in every language", async () => {
    expect(["A7", "a 7", "B27", "BAB 7", "Autobahn 7", "L1025", "K 12", "S296", "St 204"].map(isRoadAlone)).toEqual(Array(9).fill(true));
    expect(["A7 Köln", "Ulm", "A1234", "7", "S1"].map(isRoadAlone)).toEqual(Array(5).fill(false));
    world();
    const said = new Set<string>();
    for (const language of LANGUAGES) {
      calls.length = 0;
      const r = await call("find_nearby", { place: "A7", categories: ["police"], language });
      expect(r).toMatchObject({ isError: true, _meta: { errorCode: "invalid_input" } });
      expect(calls).toEqual([]);
      said.add(textOf(r));
    }
    expect(said.size).toBe(LANGUAGES.length);
    expect([...said].every((x) => x.includes("A7"))).toBe(true);
  });
});
