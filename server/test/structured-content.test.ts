/**
 * The structured half of the answers viafrei.de's example cards read (ARCHITECTURE.md: "structuredContent carries
 * the figures"). Before 2.8.3 these tools sent text and _meta only, and check_autobahn_traffic's "+N more in the
 * structured result" pointed at nothing. Each case pins the fields a consumer reads, taken from the same reads the
 * text is built from; and `_meta.registerSources`, the register's ids beside the API's families.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect } from "./harness.js";
import { toolResult } from "../src/presentation.js";
import { registerIdOf } from "../src/sources.js";
import type * as T from "../src/api/types.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

type Body = { data: Record<string, unknown>; meta: Record<string, unknown> };
const at = { lat: 52.52, lon: 13.405 };

function serve(op: string, data: (d: Body["data"]) => unknown = (d) => d, meta: Record<string, unknown> = {}): void {
  mockServer.use(handlerFor(op, () => {
    const ex = exampleOf<Body>(op);
    return HttpResponse.json({ data: data(ex.data), meta: { ...ex.meta, ...meta } });
  }));
}

async function call(tool: string, args: Record<string, unknown>, o: Parameters<typeof connect>[0] = {}): Promise<CallToolResult> {
  const { client, close } = await connect(o);
  try {
    return (await client.callTool({ name: tool, arguments: { language: "de", ...args } })) as CallToolResult;
  } finally {
    await close();
  }
}
const sc = (r: CallToolResult): Record<string, unknown> => {
  expect(r.isError).toBeUndefined();
  expect(r.structuredContent, "structuredContent").toBeDefined();
  return r.structuredContent!;
};
const situation = (o: Partial<T.RoadSituation>): T.RoadSituation => ({
  id: "s", kind: "roadworks", severity: "info", road: "A8", direction: null, directionText: null, validity: { from: null, until: null },
  headline: "h", description: null, delayMin: null, lengthM: null, ...o,
});

describe("check_weather_warnings", () => {
  it("the warnings the text says, highest level first, the look-ahead and the place; never degraded while the feed is current", async () => {
    const s = sc(await call("check_weather_warnings", at));
    expect(s).toMatchObject({ place: "52.520, 13.405", available: true, degraded: false, lookaheadHours: 24, minLevel: 0, hiddenBelowLevel: 0, highestLevel: 2 });
    expect(s["warnings"]).toEqual([expect.objectContaining({ event: "UV-INDEX", level: 2, hazard: "uv", inForce: true })]);
  });

  it("degraded when the API marks the DWD warnings' feed stale; the hidden ones counted; no warning shown is an empty list", async () => {
    serve("getWeatherRisk", undefined, { freshness: [{ family: "dwd_warnings", dataAsOf: null, stale: true }] });
    const s = sc(await call("check_weather_warnings", { ...at, min_level: 4 }));
    expect(s).toMatchObject({ degraded: true, minLevel: 4, hiddenBelowLevel: 1, highestLevel: null, warnings: [] });
  });

  it("a warning without its event word is named by its headline", async () => {
    serve("getWeatherRisk", (d) => ({ ...d, warnings: (d["warnings"] as T.WeatherWarning[]).map((w) => ({ ...w, event: null })) }));
    expect((sc(await call("check_weather_warnings", at))["warnings"] as { event: string }[])[0]?.event).toBe("Warnung vor uv (Stufe 2)");
  });
});

describe("check_transit_disruption", () => {
  it("no trip observed: thin, no share, no window counted (null, never the asked one), the region by its name", async () => {
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({
      region: { code: "05", name: "Nordrhein-Westfalen" }, windowMinutes: null, tripsObserved: 0, tripsLate: 0, lateShare: null, thin: true, coverage: null, alertsChecked: true, alertsListed: 1,
    });
  });

  it("trips observed: the late share, as the text's percentage is taken", async () => {
    serve("listTransitDisruptions", (d) => ({ ...d, punctuality: { ...(d["punctuality"] as object), observed: 479, late: 36, lateOverMin: 5, windowMin: 30, stopsReporting: 321, previous: null } }));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ tripsObserved: 479, tripsLate: 36, lateShare: 36 / 479, thin: false, windowMinutes: 30, stopsReporting: 321 });
  });

  it("the late threshold, the window before and the trend the text says (#270); none of them without a window", async () => {
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ lateThresholdMinutes: null, previous: null, trend: null });
    const punctuality = (previous: unknown) => (d: Record<string, unknown>) => ({ ...d, punctuality: { code: "05", name: "Nordrhein-Westfalen", level: "state", windowMin: 60, observed: 479, late: 36, lateOverMin: 5, tripsSkippingStops: 0, untimed: 0, medianWorstDelaySeconds: null, stopsReporting: 321, observedAt: null, sourceFamily: "delfi_rt_tu", previous } });
    serve("listTransitDisruptions", punctuality({ observed: 400, late: 80 }));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ lateThresholdMinutes: 5, previous: { tripsObserved: 400, tripsLate: 80, lateShare: 0.2 }, trend: "better" });
    serve("listTransitDisruptions", punctuality({ observed: 0, late: 0 }));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ previous: { tripsObserved: 0, tripsLate: 0, lateShare: null }, trend: null });
    serve("listTransitDisruptions", punctuality(null));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ lateThresholdMinutes: 5, previous: null, trend: null });
  });

  it("a share that is not the region's: thin with its reason and coverage, no share, the trend unknown, as the text says (old headlineSentence)", async () => {
    const punctuality = (observed: number, untimed: number) => (d: Record<string, unknown>) => ({ ...d, punctuality: { code: "05", name: "Nordrhein-Westfalen", level: "state", windowMin: 60, observed, late: 4, lateOverMin: 5, tripsSkippingStops: 0, untimed, medianWorstDelaySeconds: null, stopsReporting: 3, observedAt: null, sourceFamily: "delfi_rt_tu", previous: { observed: 400, late: 80 } } });
    serve("listTransitDisruptions", punctuality(20, 0));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ tripsObserved: 20, tripsLate: 4, lateShare: null, thin: true, thinReason: "few_trips", coverage: 1, trend: "unknown" });
    serve("listTransitDisruptions", punctuality(342, 2_380));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ tripsObserved: 342, lateShare: null, thin: true, thinReason: "low_coverage", coverage: 342 / 2_722, trend: "unknown" });
    serve("listTransitDisruptions", punctuality(30, 30));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ lateShare: 4 / 30, thin: false, thinReason: null, coverage: 0.5, trend: "better" });
  });
});

describe("find_hydrogen_station", () => {
  it("the stations the text lists, nearest first, with their distance and the radius", async () => {
    const s = sc(await call("find_hydrogen_station", { ...at, vehicle: "truck" }));
    expect(s).toMatchObject({ place: "52.520, 13.405", vehicle: "truck", radiusKm: 50, nearestBeyond: null });
    expect((s["stations"] as { name: string; distanceM: number }[]).map((x) => [x.name, x.distanceM])).toEqual([["H2 Schömpingbach", 62433], ["H2 Kansilkamp", 80869]]);
  });

  it("none in the radius: an empty list and the nearest one beyond it", async () => {
    serve("listHydrogenOptions", (d) => ({ stations: [], nearest: (d["stations"] as unknown[])[0] }));
    const s = sc(await call("find_hydrogen_station", at));
    expect(s).toMatchObject({ vehicle: null, stations: [], nearestBeyond: { name: "H2 Schömpingbach", distanceM: 62433 } });
  });
});

describe("find_poi", () => {
  it("how many matched, the whole count, and each result with its street and house number", async () => {
    const s = sc(await call("find_poi", { name: "Apotheke", category: "healthcare", ...at, radius_km: 5, limit: 3 }));
    expect(s).toMatchObject({ name: "Apotheke", category: "healthcare", found: 1, total: 1 });
    expect(s["results"]).toEqual([expect.objectContaining({ name: "Pharmacy Pößfül", street: "Marktweg", houseNumber: "1", distanceM: 208 })]);
  });

  it("more pages and no total: the page is a floor; nothing matched: found 0", async () => {
    serve("listPois", undefined, { page: { limit: 1, hasMore: true, nextCursor: "c2" } });
    expect(sc(await call("find_poi", { name: "Apotheke", ...at }))).toMatchObject({ found: 1, totalAtLeast: 1 });
    serve("listPois", () => []);
    expect(sc(await call("find_poi", { name: "Apotheke", in: "Fulda" }))).toEqual(expect.objectContaining({ in: "Fulda", found: 0, total: 0, results: [] }));
  });
});

describe("check_road_status", () => {
  it("around a point: the counts as the text counts them and the radius the API read", async () => {
    const s = sc(await call("check_road_status", at));
    expect(s).toMatchObject({ place: "52.520, 13.405", road: null, radiusKm: 25, counts: { jams: 0, closed: 0, restricted: 1, entries: 1 }, more: false });
  });

  it("jams, closures and the rest each counted once; a jam the lamp counts but the page does not list still counts", async () => {
    serve("listRoadConditions", (d) => ({ ...d, lampReasons: [{ reason: "long_jam", lamp: "red", count: 3 }], situations: [situation({ id: "a", kind: "jam" }), situation({ id: "b", kind: "closure" }), situation({ id: "c", severity: "road_closed" }), situation({ id: "d" })] }));
    expect(sc(await call("check_road_status", at))["counts"]).toEqual({ jams: 3, closed: 2, restricted: 1, entries: 4 });
  });

  it("more: true when the limit leaves entries out, though the counts are whole", async () => {
    serve("listRoadConditions", (d) => ({ ...d, situations: ["a", "b", "c"].map((id) => situation({ id })) }));
    expect(sc(await call("check_road_status", { ...at, limit: 2 }))).toMatchObject({ more: true, counts: { entries: 3 } });
    expect(sc(await call("check_road_status", { ...at, limit: 3 }))).toMatchObject({ more: false, counts: { entries: 3 } });
    for (const hidden of [4, 0]) {
      serve("getMotorwayConditions", (d) => ({ ...d, roadStatus: { windowEnd: "2026-03-31T00:00:00Z", counts: { closed: 0, restricted: 5, planned: 0, programme: 0, current: 0, total: 5, currentFamilies: [] }, items: [], hidden, hiddenClosures: 0, canRaise: false, sourcesAnswered: [], guidance: [], plannedWorksHaveNoCoordinates: false } }));
      expect(sc(await call("check_road_status", { road: "A8" }))["more"]).toBe(hidden > 0);
    }
  });

  it("a Land and a motorway carry no radius", async () => {
    expect(sc(await call("check_road_status", { place: "Bayern" }))).toMatchObject({ place: "Bayern", road: null, radiusKm: null });
    expect(sc(await call("check_road_status", { road: "A8" }))).toMatchObject({ place: null, road: "A8", radiusKm: null });
    expect(sc(await call("check_road_status", { road: "B27" }))).toMatchObject({ place: null, road: "B27" });
  });
});

describe("find_roadworks_ahead", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => situation({ id: `s${i}`, kind: "roadworks", validity: { from: null, until: null }, location: { lat: 52.52, lon: 13.4 } }));
  const list = (op: string, n: number, page: object, counts: object[] = []) => serve(op, (d) => ({ ...d, counts, situations: rows(n) }), { page });
  const whole = { limit: 20, hasMore: false, nextCursor: null };
  const cut = { limit: 20, hasMore: true, nextCursor: "x" };
  it("names the asked road or place and the days, and counts what the list leaves out", async () => {
    list("getMotorwayConditions", 3, whole);
    const all = sc(await call("find_roadworks_ahead", { road: "a 7" }));
    expect(all).toMatchObject({ road: "A7", place: null, counts: { entries: 3 }, more: false });
    expect([typeof all["from"], typeof all["to"]]).toEqual(["string", "string"]);
    const two = sc(await call("find_roadworks_ahead", { road: "A7", limit: 2 }));
    expect(two).toMatchObject({ counts: { entries: 3 }, more: true });
    expect(two["events"]).toHaveLength(2);
    list("listStateRoadConditions", 1, whole);
    expect(sc(await call("find_roadworks_ahead", { place: "Hessen" }))).toMatchObject({ road: null, place: "Hessen", counts: { entries: 1 }, more: false });
    list("listRoadConditions", 2, whole);
    const around = sc(await call("find_roadworks_ahead", { place: "Köln", limit: 1 }));
    expect(around).toMatchObject({ road: null, counts: { entries: 2 }, more: true });
    expect(around["place"]).toEqual(expect.any(String));
  });
  it("a read that was cut: the API's own count, no number for a ceiling or an unknown one, and always more", async () => {
    list("getMotorwayConditions", 2, cut, [{ sourceFamily: "autobahn", situations: 30 }]);
    expect(sc(await call("find_roadworks_ahead", { road: "A7" }))).toMatchObject({ counts: { entries: 30 }, more: true });
    list("getMotorwayConditions", 2, cut);
    expect(sc(await call("find_roadworks_ahead", { road: "A7" }))).toMatchObject({ counts: null, more: true });
    list("getMotorwayConditions", 2, { ...cut, total: 30 });
    expect(sc(await call("find_roadworks_ahead", { road: "A7" }))).toMatchObject({ counts: null, more: true });
  });
});

describe("check_autobahn_traffic", () => {
  it("a road: its lamp, its entries; no road-wide figures and a partial page count nothing", async () => {
    const s = sc(await call("check_autobahn_traffic", { roads: ["A8"] }));
    expect(s["byRoad"]).toEqual([expect.objectContaining({ road: "A8", known: true, lamp: "amber", counts: null, countsFrom: null, more: true })]);
    expect((s["events"] as unknown[]).length).toBe(2);
  });

  it("the road-wide figures where the API gives them, and every planned-now site the text's '+N more' points to", async () => {
    const plannedNow = Array.from({ length: 6 }, (_, i) => ({ where: `AS ${i}`, window: { from: null, to: null } }));
    serve("getMotorwayConditions", (d) => ({
      ...d, plannedNow, situations: [situation({ kind: "jam", delayMin: 23 })],
      roadWide: { asOf: "2026-03-30T09:06:00Z", jams: 6, warnings: 7, closures: 12, roadworks: 101, police: { jams: 0, closures: 0, restrictions: 18, roadworks: 3, reports: 2 }, announced: { from: null, closures: 28, roadworks: 132, reports: 0 }, measured: null },
    }));
    const r = await call("check_autobahn_traffic", { roads: ["A7"] });
    const road = (sc(r)["byRoad"] as Record<string, unknown>[])[0]!;
    expect(road).toMatchObject({ road: "A7", counts: { jams: 6, warnings: 7, closures: 12, roadworks: 101 }, countsFrom: "roadWide", police: { restrictions: 18 } });
    expect(road["plannedNow"]).toEqual(plannedNow);
    expect((r.content[0] as { text: string }).text).toContain("weitere im strukturierten Ergebnis");
    expect(sc(r)["events"]).toEqual([expect.objectContaining({ kind: "jam", delayMinutes: 23 })]);
  });

  it("a whole read with no road-wide figures: its entries counted; an unknown road beside a known one is named so", async () => {
    mockServer.use(handlerFor("getMotorwayConditions", (url) => (url.pathname.endsWith("/A999/conditions")
      ? HttpResponse.json({ type: "https://api.viafrei.de/problems/not-found", status: 404, title: "Not Found" }, { status: 404, headers: { "content-type": "application/problem+json" } })
      : HttpResponse.json({ data: { ...exampleOf<Body>("getMotorwayConditions").data, lampReasons: [], situations: [situation({ kind: "jam" }), situation({ kind: "closure" }), situation({}), situation({ kind: "hazard" })] }, meta: { ...exampleOf<Body>("getMotorwayConditions").meta, page: { hasMore: false } } }))));
    const s = sc(await call("check_autobahn_traffic", { roads: ["A8", "A999"] }));
    expect(s["byRoad"]).toEqual([expect.objectContaining({ road: "A8", counts: { jams: 1, closures: 1, closuresPlanned: 0, roadworks: 1 }, countsFrom: "entries" }), { road: "A999", known: false }]);
  });

  it("the events come in the text's order (what holds traffic now first), not the API's", async () => {
    const rows = [situation({ id: "w" }), situation({ id: "j", kind: "jam", delayMin: 12 }), situation({ id: "c", kind: "closure", severity: "road_closed", closureScope: "carriageway" })];
    const read = (d: Body["data"]): Body["data"] => ({ ...d, lampReasons: [], situations: rows });
    serve("getMotorwayConditions", read);
    serve("listStateRoadConditions", read);
    serve("listRoadConditions", read);
    for (const args of [{ roads: ["A8"] }, { land: "bayern" }, at]) {
      const r = await call("check_autobahn_traffic", args);
      expect((sc(r)["events"] as { id: string }[]).map((e) => e.id), JSON.stringify(args)).toEqual(["j", "c", "w"]);
      const lines = (r.content[0] as { text: string }).text.split("\n").filter((l) => l.startsWith("•"));
      expect(lines.map((l) => /^• (Stau|Vollsperrung|Sperrung|Baustelle)/u.exec(l)?.[1]), JSON.stringify(args)).toEqual(["Stau", "Sperrung", "Baustelle"]);
    }
  });

  it("a Land and a point carry their figures too", async () => {
    expect(sc(await call("check_autobahn_traffic", { land: "bayern" }))).toMatchObject({ land: "bayern", lamp: expect.any(String) });
    expect(sc(await call("check_autobahn_traffic", at))).toMatchObject({ place: "52.520, 13.405", events: expect.any(Array) });
  });
});

describe("find_parking", () => {
  it("a road's lorry parks: the sites with their figures, the scope counted where the read is whole", async () => {
    const s = sc(await call("find_parking", { road: "A3", kind: "truck", limit: 1 }));
    expect(s).toMatchObject({ road: "A3", place: null, kind: "truck", facilitiesInScope: 1, withoutOccupancy: 0, occupancyWithheld: false });
    expect(s["facilities"]).toEqual([expect.objectContaining({ name: "Stunsaltal Parken", spacesFree: 32, spacesTotal: 229, occupancyStale: true })]);
  });

  it("a partial page counts no scope of its own; a site with no reading is without occupancy, never stale", async () => {
    serve("listMotorwayParking", (d) => [...(d as unknown as T.ParkingSite[]).slice(0, 1).map((p) => ({ ...p, occupancy: null }))], { page: { hasMore: true }, scope: undefined });
    const s = sc(await call("find_parking", { road: "A3", kind: "truck", limit: 1 }));
    expect(s).toMatchObject({ facilitiesInScope: null, withoutOccupancy: null });
    expect(s["facilities"]).toEqual([expect.objectContaining({ spacesFree: null, occupancyStale: false, distanceKm: null })]);
    serve("listMotorwayParking", undefined, { page: { hasMore: true, total: 40 }, scope: undefined });
    expect(sc(await call("find_parking", { road: "A3", kind: "truck" }))).toMatchObject({ facilitiesInScope: 40, withoutOccupancy: null });
  });

  it("a road's scope is the API's meta.scope over every page, whatever the limit; a scope that does not add up is none", async () => {
    const one = (d: Body["data"]): unknown => (d as unknown as T.ParkingSite[]).slice(0, 1);
    serve("listMotorwayParking", one, { page: { limit: 1, hasMore: true }, scope: { sites: 131, withoutOccupancy: 120 } });
    expect(sc(await call("find_parking", { road: "A3", kind: "truck", limit: 1 }))).toMatchObject({ facilitiesInScope: 131, withoutOccupancy: 120 });
    // The edges pass exactly: none without occupancy, and every site without one (a partial page counts nothing of its own).
    for (const scope of [{ sites: 3, withoutOccupancy: 0 }, { sites: 5, withoutOccupancy: 5 }]) {
      serve("listMotorwayParking", one, { page: { limit: 1, hasMore: true }, scope });
      expect(sc(await call("find_parking", { road: "A3", kind: "truck", limit: 1 })), JSON.stringify(scope)).toMatchObject({ facilitiesInScope: scope.sites, withoutOccupancy: scope.withoutOccupancy });
    }
    for (const scope of [{ sites: 3, withoutOccupancy: 4 }, { sites: -1, withoutOccupancy: 0 }, { sites: 2.5, withoutOccupancy: 1 }, { sites: "9", withoutOccupancy: 1 }, null]) {
      serve("listMotorwayParking", one, { page: { limit: 1, hasMore: true }, scope });
      expect(sc(await call("find_parking", { road: "A3", kind: "truck", limit: 1 })), JSON.stringify(scope)).toMatchObject({ facilitiesInScope: null, withoutOccupancy: null });
    }
  });

  it("around a place: its name, the radius and each site's distance in km", async () => {
    const s = sc(await call("find_parking", { ...at, kind: "car_park", only_with_free_spaces: true }));
    expect(s).toMatchObject({ place: "52.520, 13.405", radiusKm: 10, onlyWithFreeSpaces: true });
    expect(s["facilities"]).toEqual([expect.objectContaining({ distanceM: 39008, distanceKm: 39 })]);
  });

  it("the SID's occupancy given after consent names the register's toll_collect_sid; withheld, a SID site still does, a publisher's alone does not", async () => {
    const terms = [{ parameter: "accept_terms", accept: "sid-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] }];
    serve("listMotorwayParking", (d) => (d as unknown as Record<string, unknown>[]).map((p) => ({ ...p, termsRequired: true, occupancy: null })), { terms });
    const accepted = await call("find_parking", { road: "A7", lorry_occupancy: true, accept_terms: "sid-1" });
    expect((accepted._meta as { registerSources: string[] }).registerSources).toContain("toll_collect_sid");
    expect(sc(accepted)["occupancyWithheld"]).toBe(false);
    serve("listMotorwayParking", undefined, { terms });
    const declined = await call("find_parking", { road: "A7" });
    expect((declined._meta as { registerSources: string[] }).registerSources).not.toContain("toll_collect_sid");
    expect(sc(declined)["occupancyWithheld"]).toBe(true);
    // A SID site in the read, its occupancy withheld: the site is the SID's all the same.
    serve("listMotorwayParking", (d) => (d as unknown as Record<string, unknown>[]).map((p) => ({ ...p, termsRequired: true, occupancy: null })), { terms });
    const sid = await call("find_parking", { road: "A7" });
    expect((sid._meta as { registerSources: string[] }).registerSources).toContain("toll_collect_sid");
  });

  it("a SID site whose occupancy was withheld is no site without occupancy; a publisher's site without one is", async () => {
    const terms = [{ parameter: "accept_terms", accept: "sid-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] }];
    serve("listMotorwayParking", (d) => {
      const [p] = d as unknown as Record<string, unknown>[];
      return [{ ...p, id: "sid", termsRequired: true, occupancy: null }, { ...p, id: "pub", termsRequired: false, occupancy: null }];
    }, { terms, page: { limit: 20, hasMore: false, nextCursor: null }, scope: undefined });
    const s = sc(await call("find_parking", { road: "A7" }));
    expect(s).toMatchObject({ occupancyWithheld: true, facilitiesInScope: 2, withoutOccupancy: 1 });
  });

  it("terms not accepted, with the API's scope: its counts are taken as they are, a withheld SID site among those without occupancy", async () => {
    const terms = [{ parameter: "accept_terms", accept: "sid-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] }];
    serve("listMotorwayParking", (d) => {
      const [p] = d as unknown as Record<string, unknown>[];
      return [{ ...p, id: "sid", termsRequired: true, occupancy: null }, { ...p, id: "pub", termsRequired: false, occupancy: null }];
    }, { terms, page: { limit: 20, hasMore: false, nextCursor: null }, scope: { sites: 2, withoutOccupancy: 2 } });
    const s = sc(await call("find_parking", { road: "A7" }));
    expect(s).toMatchObject({ occupancyWithheld: true, facilitiesInScope: 2, withoutOccupancy: 2 });
  });
});

describe("the review round's structured figures", () => {
  it("check_road_status, a Land and a road: the jams of that road only, never another road's lamp reasons", async () => {
    serve("listStateRoadConditions", (d) => ({ ...d, lampReasons: [{ reason: "long_jam", lamp: "red", count: 5 }], situations: [situation({ id: "a", road: "A8", kind: "jam" }), situation({ id: "b", road: "A9", kind: "jam" })] }), { page: { limit: 20, hasMore: false, nextCursor: null } });
    const s = sc(await call("check_road_status", { place: "Bayern", road: "A8" }));
    expect(s["counts"]).toEqual({ jams: 1, closed: 0, restricted: 0, entries: 1 });
    expect((s["events"] as { id: string }[]).map((e) => e.id)).toEqual(["a"]);
  });

  it("check_road_status, a motorway: the events the text lists, one per event, closures first, up to its limit; no count of a partial read", async () => {
    const twin = situation({ id: "w2", headline: "same" });
    serve("getMotorwayConditions", (d) => ({ ...d, roadStatus: null, situations: [situation({ id: "w1", headline: "same" }), twin, situation({ id: "c", kind: "closure", severity: "road_closed" }), situation({ id: "x", headline: "other" })] }), { page: { limit: 20, hasMore: false, nextCursor: null } });
    const s = sc(await call("check_road_status", { road: "A8", limit: 2 }));
    expect((s["events"] as { id: string }[]).map((e) => e.id)).toEqual(["c", "w1"]);
    expect(s["counts"]).toEqual({ jams: 0, closed: 1, restricted: 2, entries: 3 });
    serve("getMotorwayConditions", (d) => ({ ...d, roadStatus: null }), { page: { limit: 20, hasMore: true, nextCursor: "c2" } });
    expect(sc(await call("check_road_status", { road: "A8" }))).toMatchObject({ counts: null, more: true });
  });

  it("check_transit_disruption: the alerts listed, and a total never below them, as the text says it", async () => {
    serve("listTransitDisruptions", (d) => ({ ...d, alertsTotal: 0 }));
    expect(sc(await call("check_transit_disruption", { region: "Nordrhein-Westfalen" }))).toMatchObject({ alertsListed: 1, alertsTotal: 1 });
  });

  it("check_autobahn_traffic counts only a whole, unfiltered read; a closure not yet begun apart", async () => {
    const rows = [situation({ id: "c", kind: "closure", severity: "road_closed" }), situation({ id: "p", kind: "closure", severity: "road_closed", validity: { from: "2099-01-01T00:00:00Z", until: null } })];
    const read = (page: Record<string, unknown>) => serve("getMotorwayConditions", (d) => ({ ...d, roadWide: null, lampReasons: [], situations: rows }), { page });
    const counts = async (args: Record<string, unknown>) => (sc(await call("check_autobahn_traffic", { roads: ["A8"], ...args }))["byRoad"] as Record<string, unknown>[])[0]!["counts"];
    read({ limit: 20, hasMore: false, nextCursor: null });
    expect(await counts({})).toEqual({ jams: 0, closures: 1, closuresPlanned: 1, roadworks: 0 });
    expect(await counts({ kinds: ["closure"] })).toBeNull();
    expect(await counts({ cursor: "c1" })).toBeNull();
    read({ limit: 20 });
    expect(await counts({})).toBeNull();
  });

  it("find_poi past the last page: found 0 and no total", async () => {
    serve("listPois", () => []);
    const s = sc(await call("find_poi", { name: "Apotheke", in: "Fulda", cursor: "c9" }));
    expect(s).toMatchObject({ found: 0, results: [] });
    expect(s).not.toHaveProperty("total");
  });
});

describe("_meta.registerSources: the register's ids beside the API's families", () => {
  it("maps the families the register names otherwise, and keeps every other family's id", () => {
    expect(["dwd_warnings", "dwd_warnings_en", "dwd_road_catalogue", "dwd_road_forecast", "tankerkoenig", "tankerkoenig_gamma", "tankerkoenig_hist", "toll_collect_sid_dyn", "bkg_gvisys", "osm", "dwd_eta"].map((family) => registerIdOf({ family })))
      .toEqual(["dwd", "dwd", "dwd_road", "dwd_road", "tankerkoenig", "tankerkoenig", "tankerkoenig_hist", "toll_collect_sid", "bkg_gvisys", "osm", "dwd_eta"]);
    // What the API states of itself wins.
    expect(registerIdOf({ family: "dwd_warnings", registerId: "dwd_warnungen_gemeinden" })).toBe("dwd_warnungen_gemeinden");
  });

  it("one id per register source, in credit order, with what the handler adds", () => {
    const a = (family: string) => ({ family, domain: "d", publisher: "p", text: family, licence: "CC BY 4.0", licenceUrl: "https://licences.example/x", shareAlike: false });
    const meta = { requestId: "r", generatedAt: "2026-03-30T00:00:00Z", language: "de", attribution: [a("dwd_warnings"), a("dwd_warnings_en"), a("bkg_gvisys")] };
    expect(toolResult("B", [meta as never], "de")._meta).toMatchObject({ sources: ["dwd_warnings", "dwd_warnings_en", "bkg_gvisys"], registerSources: ["dwd", "bkg_gvisys"] });
    expect(toolResult("B", [meta as never], "de", { registerSources: ["toll_collect_sid", "dwd"] })._meta?.["registerSources"]).toEqual(["dwd", "bkg_gvisys", "toll_collect_sid"]);
  });
});
