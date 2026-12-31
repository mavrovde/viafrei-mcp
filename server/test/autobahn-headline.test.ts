/**
 * The motorway answer's head and order (mcp #289; prod re-read 2026-11-30 on 2.8.2): Q4 "Stau in Bayern" was red over
 * a list led by ramp closures and closures from next week, Q2 "A8" said "1 jam." with no place, Q3 "A3 bei Frankfurt"
 * listed the A3 from its far end with no local count. Each case is built on the round's rows.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { atMoment } from "./moment.js";
import type * as T from "../src/api/types.js";
import { autobahnLine, autobahnOrder, closureScopeOf, closureWhere, elsewhereLine, fittedText, jamHeadline, landCountsLine, lampLine, lampNow, nearbySitesLine, redClosure, ROAD_NEAR_PAGES, ROAD_READ } from "../src/tools/handlers.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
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
const body = (r: CallToolResult): string => textOf(r).slice(0, textOf(r).lastIndexOf("\n\n"));

const NOW = new Date("2026-11-30T00:25:00Z");
const sit = (o: Partial<T.RoadSituation> & { id: string }): T.RoadSituation => ({
  kind: "closure", severity: "road_closed", road: "A3", direction: null, directionText: null,
  validity: { from: "2026-11-17T17:00:00Z", until: "2026-12-18T23:00:00Z" }, headline: "A3 Erhaltungsabschnitt zwischen AS Beispiel-Nord und AS Beispiel-Süd",
  description: null, delayMin: null, lengthM: null, subtitle: "Beispielstadt -> Musterstadt", sourceFamily: "autobahn", ...o,
});
// Q4's rows: a carriageway closure in force, a ramp closure in force, a closure from 01.12, a roadworks site.
const carriage = sit({ id: "c", closureScope: "carriageway" });
const ramp = sit({ id: "r", closureScope: "ramp", headline: "A7 Erneuerung der Decke", subtitle: "AS Beispiel-Ost (aus Richtung Beispiel-West)", road: "A7" });
const planned = sit({ id: "p", closureScope: "carriageway", validity: { from: "2026-12-01T19:00:00Z", until: "2026-12-02T04:00:00Z" }, headline: "A3 von Beispiel-Nord (AS) nach Beispiel-Süd (AS) Fahrbahninstandsetzung", subtitle: null });
const works = sit({ id: "w", kind: "roadworks", severity: "narrowing", closureScope: null, headline: "A3 | Beispielstadt - Musterstadt", subtitle: null });
const jam = sit({ id: "j", kind: "jam", severity: "jam", closureScope: null, headline: "Stau", subtitle: "Metten", delayMin: 12 });

describe("the lamp's red is a closure in force of the carriageway, said by name (#289 A1-A3)", () => {
  it("names the closure in force that closes the carriageway, never a ramp or a planned one", () => {
    expect(redClosure([ramp, planned, carriage], NOW)?.id).toBe("c");
    expect(redClosure([ramp, planned], NOW)).toBeUndefined();
    // No scope from the publisher: its severity decides.
    expect(redClosure([sit({ id: "x", closureScope: null })], NOW)?.id).toBe("x");
    expect(redClosure([sit({ id: "y", closureScope: null, severity: "major" })], NOW)).toBeUndefined();
  });
  it("the red line says where and since when (de, en)", () => {
    const d = { lamp: "red", lampReason: "road_closed", situations: [ramp, carriage], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] };
    expect(lampLine(d, "de", NOW)).toBe("Ampel Rot: Vollsperrung — A3 Erhaltungsabschnitt zwischen AS Beispiel-Nord und AS Beispiel-Süd · Beispielstadt -> Musterstadt, seit 17.11. 18:00.");
    expect(lampLine(d, "en", NOW)).toMatch(/^traffic light red: full closure — A3 Erhaltungsabschnitt zwischen AS Beispiel-Nord und AS Beispiel-Süd · Beispielstadt -> Musterstadt, since .*18:00\.$/u);
  });
  it("a red with no such closure among the rows read says so", () => {
    expect(lampLine({ lamp: "red", lampReason: "road_closed", situations: [ramp] }, "en", NOW)).toBe("traffic light red: full closure (the closure is not among the listed entries).");
  });
  it("a closure scoped to a ramp never keeps the red, whatever its severity; the planned one's start is said", () => {
    const d = { lamp: "red", lampReason: "road_closed", situations: [ramp, planned], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "ramp_closed", lamp: "red", count: 1 }] };
    expect(lampNow(d, NOW)).toMatchObject({ lamp: "amber", lampReason: "ramp_closed", plannedFrom: "2026-12-01T19:00:00Z" });
    expect(lampLine(d, "en", NOW)).toMatch(/^traffic light yellow: a junction ramp closed; full closure planned from .*20:00, not in force now\.$/u);
  });
  it("where a closure is: a bare kind word names none; the road is said once", () => {
    expect(closureWhere(sit({ id: "v", headline: "Vollsperrung", subtitle: null }), "de")).toBe("A3, Ort nicht angegeben");
    expect(closureWhere(sit({ id: "v", headline: "Sperrung", subtitle: "AS Hösbach" }), "en")).toBe("A3 AS Hösbach");
    expect(closureWhere(sit({ id: "v", road: null, headline: "constructionWorks", subtitle: null }), "en")).toBe("place not given");
  });
});

describe("the list: jams, closures in force, ramps, the rest, planned last (#289 A2, B5)", () => {
  it("orders by what holds traffic now, the API's order inside a rank", () => {
    const second = sit({ id: "c2", closureScope: "carriageway" });
    expect(autobahnOrder([planned, works, ramp, carriage, jam, second], NOW).map((s) => s.id)).toEqual(["j", "c", "c2", "r", "w", "p"]);
  });
  it("a ramp closure is named as one, a later start as planned (de, en)", () => {
    expect(autobahnLine(ramp, "en", NOW)).toMatch(/^• Ramp closure \(Sperrung der Anschlussstelle\): A7, since /u);
    expect(autobahnLine(ramp, "de", NOW)).toMatch(/^• Sperrung der Anschlussstelle: /u);
    expect(autobahnLine(planned, "en", NOW)).toMatch(/^• Closure \(Sperrung\): A3, planned from .*20:00/u);
    expect(autobahnLine(planned, "de", NOW)).toMatch(/, geplant ab 01\.12\. 20:00/u);
  });
});

describe("a jam the API counted but the rows do not hold (#289 B6, round Q2)", () => {
  it("says place not given, never a bare count", () => {
    const d = { lampReason: "jam", lampReasons: [{ reason: "jam", lamp: "amber", count: 1 }] };
    expect(jamHeadline(d, [works], "en")).toBe("1 jam: place not given (not among the listed entries).");
    expect(jamHeadline(d, [works], "de")).toBe("1 Stau: Ort nicht angegeben (nicht unter den gelisteten Meldungen).");
    expect(jamHeadline(d, [jam], "en")).toBe("1 jam: A3 Metten +12 min.");
  });
});

describe("a Land question (#289 C8)", () => {
  it("counts the roads' entries outside the Land, lists none of them", () => {
    expect(elsewhereLine([{ road: "A3", situations: 7 }, { road: "A9", situations: 2 }], "Bavaria", "en")).toBe("Outside Bavaria on the same roads, counted, not listed: A3 7, A9 2.");
    expect(elsewhereLine([], "Bayern", "de")).toBeNull();
    expect(elsewhereLine(undefined, "Bayern", "de")).toBeNull();
  });
  it("check_autobahn_traffic land=bayern: the jam line, the lamp naming its closure, the count beyond, the closure in force first", async () => {
    // The rows' dates are fixed, so the server's clock is too: on the planned closure's own day it reads "heute", not "ab 01.12.".
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    onTestFinished(() => { vi.useRealTimers(); });
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listStateRoadConditions");
    mockServer.use(handlerFor("listStateRoadConditions", () => HttpResponse.json({ ...ex, meta: { ...ex.meta, generatedAt: NOW.toISOString(), freshness: [] }, data: {
      lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "ramp_closed", lamp: "red", count: 1 }],
      situations: [ramp, planned, carriage, works], elsewhere: [{ road: "A3", situations: 7 }],
    } })));
    const l = body(await call("check_autobahn_traffic", { land: "bayern", language: "de" })).split("\n");
    expect(calls.find((c) => c.operationId === "listStateRoadConditions")?.url.pathname).toBe("/v1/states/09/road-conditions");
    expect(l[0]).toBe("Kein Stau gemeldet.");
    expect(l[1]).toBe("Gezählt, in Kraft und geplant: 1 Vollsperrung, 1 gesperrte Anschlussstelle.");
    expect(l[2]).toMatch(/^Ampel Rot: Vollsperrung — A3 Erhaltungsabschnitt zwischen AS Beispiel-Nord/u);
    expect(l[3]).toBe("Außerhalb von Bayern auf denselben Straßen, gezählt, nicht gelistet: A3 7.");
    expect(l.slice(4).map((x) => x.split(":")[0])).toEqual(["• Sperrung", "• Sperrung der Anschlussstelle", "• Baustelle", "• Sperrung"]);
    expect(l[7]).toMatch(/geplant ab 01\.12\./u);
  });
});

describe("find_roadworks_ahead with a road and a place (#289 C7, #290 C6; round Q3, Q14)", () => {
  // The place every test resolves to (listPlaces' example) and points a known distance north of it.
  const PLACE = { lat: 48.24375, lon: 7.01625 };
  // Due north on haversineM's sphere (R 6 371 008.8 m), so a site's rounded distance is the km given.
  const north = (km: number) => ({ lat: PLACE.lat + (km * 1000 / 6_371_008.8) * (180 / Math.PI), lon: PLACE.lon });
  const site = (id: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation => sit({
    id, kind: "roadworks", severity: "narrowing", closureScope: null, headline: "constructionWorks", subtitle: id,
    validity: { from: "2026-11-01T05:00:00Z", until: "2027-03-01T05:00:00Z" }, location: north(200), ...o,
  });
  // The road's pages, in order: each read after the first carries the cursor the one before gave.
  function world(...pages: T.RoadSituation[][]) {
    mockServer.use(handlerFor("getMotorwayConditions", (url) => {
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
      const cursor = url.searchParams.get("cursor");
      const i = cursor === null ? 0 : Number(cursor.slice(1));
      const more = i + 1 < pages.length;
      return HttpResponse.json({ ...ex, data: { ...ex.data, lamp: "amber", lampReason: "narrowing", situations: pages[i] ?? [] }, meta: { ...ex.meta, page: { limit: 100, hasMore: more, nextCursor: more ? `p${i + 1}` : null } } });
    }));
  }
  const args = { road: "A3", place: "Frankfurt am Main", from: "2026-11-30", to: "2026-12-06" };
  it("the road's sites near the place lead, nearest first with their distance; the road-wide and local counts both said", async () => {
    atMoment("2026-11-24T21:13:00Z");
    world([site("Altdorf - Nürnberg"), site("Frankfurter Kreuz", { location: north(9) }), site("Würzburg", { location: north(26) }), site("Offenbacher Kreuz", { location: north(4) }), site("no point", { location: null })]);
    const l = body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n");
    // The road-wide figure is the API's own count of the road (the example's counts: 8), beside the 5 rows listed.
    expect(l[1]).toBe("8 roadworks sites for 2026-11-30–2026-12-06; the first 5:");
    expect(l[2]).toMatch(/^2 of them within 25 km of .+, listed first with their distance:$/u);
    expect(l.slice(3).map((x) => x.split(" · ")[1]?.split(", at ")[0])).toEqual(["Offenbacher Kreuz", "Frankfurter Kreuz", "Altdorf - Nürnberg", "Würzburg", "no point"]);
    expect(l[3]).toMatch(/ · 4\.0 km$/u);
    expect(l[4]).toMatch(/ · 9\.0 km$/u);
  });
  it("the near sites are the road's own, read over the asked window, never the circle (its window reads no motorway's planned works)", async () => {
    world([site("Offenbacher Kreuz", { location: north(4) })]);
    await call("find_roadworks_ahead", { ...args, language: "en" });
    expect(calls.map((c) => c.operationId)).not.toContain("listRoadConditions");
    const reads = calls.filter((c) => c.operationId === "getMotorwayConditions").map((c) => c.url.searchParams);
    expect(reads.map((q) => [q.get("kinds"), q.get("from"), q.get("to")])).toEqual(["roadworks", "closure", "roadworks,closure"].map((k) => [k, "2026-11-30", "2026-12-06"]));
    expect(reads.map((q) => q.get("limit"))).toContain(String(ROAD_READ));
  });
  it("none near: said, the road's list as before", async () => {
    world([site("Würzburg", { location: north(25.5) })]);
    const l = body(await call("find_roadworks_ahead", { ...args, language: "de" })).split("\n");
    expect(l[2]).toMatch(/^Davon keine im Umkreis von 25 km um .+\.$/u);
    expect(l.slice(3)).toHaveLength(1);
  });
  it("a site exactly 25 km away is near, one 25.001 km away is not", async () => {
    world([site("Rand", { location: north(25) }), site("Draußen", { location: north(25.001) })]);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^1 of them within 25 km/u);
  });
  it("a road read whose meta carries no page is whole", async () => {
    mockServer.use(handlerFor("getMotorwayConditions", () => {
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
      const { page: _page, ...meta } = ex.meta;
      return HttpResponse.json({ ...ex, data: { ...ex.data, situations: [site("Offenbacher Kreuz", { location: north(4) })] }, meta });
    }));
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^1 of them within 25 km/u);
  });
  it("the road's later pages are read with the cursor, and a near site on one counts", async () => {
    world([site("Würzburg")], [site("Offenbacher Kreuz", { location: north(4) })]);
    const l = body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n");
    expect(l[2]).toMatch(/^1 of them within 25 km of .+, listed first with their distance:$/u);
    expect(calls.filter((c) => c.operationId === "getMotorwayConditions").map((c) => c.url.searchParams.get("cursor"))).toContain("p1");
  });
  it("a road longer than the pages read: its count is a floor (de, en)", async () => {
    const full = Array.from({ length: ROAD_NEAR_PAGES + 1 }, (_, i) => [site(`far ${i}`)]);
    full[0] = [site("Offenbacher Kreuz", { location: north(4) })];
    world(...full);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^At least 1 of them within 25 km of .+, listed first with their distance:$/u);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "de" })).split("\n")[2]).toMatch(/^Davon mindestens 1 im Umkreis von 25 km um .+, zuerst gelistet, mit Entfernung:$/u);
    world(...Array.from({ length: ROAD_NEAR_PAGES + 1 }, (_, i) => [site(`far ${i}`)]));
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^None of them within 25 km of .+ among the first 5 of the road's sites read; the road has more than were read\.$/u);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "de" })).split("\n")[2]).toMatch(/^Davon keine im Umkreis von 25 km um .+ unter den ersten 5 gelesenen Baustellen der Straße; die Straße hat mehr, als gelesen wurden\.$/u);
  });
  it("a road read in exactly the pages it has is whole, its count no floor", async () => {
    world(...Array.from({ length: ROAD_NEAR_PAGES }, (_, i) => [site(`far ${i}`, i === 0 ? { location: north(4) } : {})]));
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^1 of them within 25 km/u);
  });
  it("without a place, no read around one", async () => {
    world([site("Würzburg")], []);
    await call("find_roadworks_ahead", { road: "A3", language: "de" });
    expect(calls.map((c) => c.operationId)).not.toContain("listRoadConditions");
  });
});

/**
 * Round Q2 "A8, A99" on prod 2026-11-30: the Autobahn GmbH's closed ramp "Auffahrt auf die A8" at a junction
 * in Saarland came as a road_closed closure the API counted as the road's, and the A8's head said "Ampel Rot: Vollsperrung".
 */
const neunkirchen = (scope: "ramp" | "carriageway" | null): T.RoadSituation => sit({
  id: `nk-${scope ?? "none"}`, road: "A8", closureScope: scope, validity: { from: "2026-06-08T03:00:00Z", until: null },
  headline: "A8 Brückenarbeiten", subtitle: "AS Beispiel-Nord (aus Richtung Beispiel-West)",
  description: "Zeitraum dieser Bauphase: Beginn: 01.06.26 um 05:00 Uhr Ende: 01.12.26 um 14:00 Uhr (Ende der Gesamtmaßnahme: 01.01.30) Auffahrt auf die A8: AS Beispiel-Nord gesperrt",
});

describe("a closed ramp the publisher's text names is no full closure of the road (#289 AC3/AC11, round Q2)", () => {
  it("the publisher's ramp words make the scope a ramp, whatever the API derived; a section between two points stays the carriageway", () => {
    for (const scope of [null, "carriageway", "ramp"] as const) expect(closureScopeOf(neunkirchen(scope))).toBe("ramp");
    // Each ramp word alone, in the description, the headline or the subtitle's junction form.
    const bare = { subtitle: null, description: null, headline: "A8 Brückenarbeiten" };
    for (const words of ["Auffahrt auf die A8 gesperrt", "Abfahrt von der A1 zur B51", "Ausfahrt nach Ulm", "Zufahrt zur A8", "Anschlussstelle Nord gesperrt", "Anschlussstelle gesperrt", "entry ramp closed"]) {
      expect(closureScopeOf(sit({ id: words, ...bare, closureScope: null, description: words }))).toBe("ramp");
    }
    expect(closureScopeOf(sit({ id: "s", ...bare, closureScope: null, subtitle: "AS Beispiel-West (aus Richtung Beispiel-Berg)" }))).toBe("ramp");
    // A junction named as a place, a section between two junctions, a direction's carriageway: not a ramp.
    expect(closureScopeOf(sit({ id: "p1", ...bare, closureScope: null, subtitle: "AS Beispiel" }))).toBeNull();
    expect(closureScopeOf(sit({ id: "p2", closureScope: "carriageway", description: "Auffahrt auf die A3 ebenfalls gesperrt" }))).toBe("carriageway");
    expect(closureScopeOf(sit({ id: "p3", ...bare, closureScope: null, headline: "A8 Richtungsfahrbahn Musterstadt", description: "Auffahrt auf die A8 gesperrt" }))).toBeNull();
    expect(closureScopeOf(sit({ id: "p4", ...bare, closureScope: "carriageway", subtitle: "Vollsperrung der Fahrbahn", description: "Abfahrt von der A8" }))).toBe("carriageway");
    expect(closureScopeOf(sit({ id: "p5", ...bare, closureScope: "carriageway", headline: "A8 closed, carriageway and ramp" }))).toBe("carriageway");
    // Prod 2026-12-01, an A8 junction: the B10's ramps named with a bracketed direction and no colon, which the API scoped as
    // the carriageway; a carriageway statement in the same bracket form stays the carriageway.
    const phase = "Zeitraum dieser Bauphase: Beginn: 01.01.26 um 05:00 Uhr Ende: 01.07.27 um 00:00 Uhr (Ende der Gesamtmaßnahme: 01.01.28) ";
    for (const where of ["Auffahrt auf die B10[BeispielstadtB1-Musterstadt]", "Von B10[BeispielstadtB1-Musterstadt] nach Abfahrt von der B10[BeispielstadtB1-Musterstadt]"]) {
      const d = `${phase}${where} Länge: konnte nicht ermittelt werden A8 Neubau Talbrücke bei Beispiel-Ost`;
      expect(closureScopeOf(sit({ id: where, ...bare, closureScope: "carriageway", headline: "A8 Neubau Talbrücke bei Beispiel-Ost", description: d }))).toBe("ramp");
    }
    expect(closureScopeOf(sit({ id: "p6", ...bare, closureScope: "carriageway", description: `${phase}Von A8[Beispielstadt-Musterstadt] nach Abfahrt von der A8[Beispielstadt-Musterstadt]` }))).toBe("carriageway");
    // Only a closure is scoped: roadworks keep the API's null.
    expect(closureScopeOf({ ...works, description: "Auffahrt auf die A3 eingeengt" })).toBeNull();
  });
  it("the lamp is yellow for the ramp, never red; the closure is no red closure; it is listed as a ramp closure", () => {
    for (const scope of [null, "carriageway"] as const) {
      const nk = neunkirchen(scope);
      const d = { lamp: "red", lampReason: "road_closed", situations: [nk, works], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "narrowing", lamp: "green", count: 1 }] };
      expect(redClosure([nk], NOW)).toBeUndefined();
      expect(lampNow(d, NOW)).toMatchObject({ lamp: "amber", lampReason: "ramp_closed" });
      expect(lampLine(d, "de", NOW)).toBe("Ampel Gelb: Anschlussstelle gesperrt.");
      expect(autobahnLine(nk, "de", NOW)).toMatch(/^• Sperrung der Anschlussstelle: A8 Brückenarbeiten/u);
      expect(autobahnOrder([nk, carriage], NOW).map((x) => x.id)).toEqual(["c", nk.id]);
    }
  });
  it("a red reason beside the ramp keeps its red; a carriageway closure in force keeps the full closure; a planned ramp is no planned full closure", () => {
    const nk = neunkirchen(null);
    expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "long_jam", lamp: "red", count: 1 }] }, NOW)).toMatchObject({ lamp: "red", lampReason: "long_jam" });
    expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "jam", lamp: "amber", count: 1 }] }, NOW)).toMatchObject({ lamp: "amber", lampReason: "jam" });
    expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk, carriage], lampReasons: [{ reason: "road_closed", lamp: "red", count: 2 }] }, NOW)).toMatchObject({ lamp: "red", lampReason: "road_closed" });
    // Two closures in force counted, one ramp read: the other may close the road.
    expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk, sit({ id: "u", closureScope: null, severity: "major", headline: "A8 Sperrung", subtitle: null })], lampReasons: [{ reason: "road_closed", lamp: "red", count: 2 }] }, NOW)).toMatchObject({ lamp: "red" });
    const later = { ...neunkirchen(null), id: "nk-later", validity: { from: "2026-12-01T10:00:00Z", until: null } };
    const p = lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk, later, planned], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] }, NOW);
    expect(p).toMatchObject({ lamp: "amber", lampReason: "ramp_closed", plannedFrom: "2026-12-01T19:00:00Z" });
    expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [nk, later], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] }, NOW)).not.toHaveProperty("plannedFrom");
  });
  /**
   * The Autobahn GmbH's carriageway closure on the A9 at AD Bayreuth/Kulmbach (the platform's fixture A9_closure.json):
   * its location statement "Von A9: …" names the exit at the section's end ("nach Abfahrt von der A9: …").
   */
  const bayreuth = (scope: "carriageway" | null): T.RoadSituation => sit({
    id: `a9-${scope ?? "none"}`, road: "A9", closureScope: scope, headline: "A9 von Beispiel (AD) Erneuerung des Oberbaus", subtitle: "Beispielstadt -> Musterstadt",
    description: ["Zeitraum dieser Bauphase:", "Beginn: 13.09.26 um 00:00 Uhr", "Ende: 09.11.26 um 00:00 Uhr", "(Ende der Gesamtmaßnahme: 09.11.26)",
      "Von A9: Beispielstadt -> Musterstadt, zwischen 3.1 km hinter AS Beispiel-Nord und AD Beispiel nach Abfahrt von der A9: AD Beispiel (aus Richtung Beispiel-Nord)",
      "Länge: unbekannt", "A9 von Beispiel (AD) Erneuerung des Oberbaus"].join(" "),
  });
  const detour = (scope: "carriageway" | null): T.RoadSituation => sit({
    id: `dt-${scope ?? "none"}`, closureScope: scope, headline: "A3 Fahrbahnerneuerung", subtitle: "Beispielstadt -> Musterstadt",
    description: "A3: Beispielstadt -> Musterstadt, Vollsperrung. Umleitung über die Ausfahrt auf die B1: AS Beispiel-Ost (aus Richtung Beispiel-West).",
  });
  it("the first location statement decides: a carriageway section naming its end's exit, or a detour via an exit, stays the carriageway and red", () => {
    for (const c of [bayreuth("carriageway"), detour("carriageway")]) {
      expect(closureScopeOf(c)).toBe("carriageway");
      expect(redClosure([c], NOW)?.id).toBe(c.id);
      expect(lampNow({ lamp: "red", lampReason: "road_closed", situations: [c], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] }, NOW)).toMatchObject({ lamp: "red", lampReason: "road_closed" });
      expect(lampLine({ lamp: "red", lampReason: "road_closed", situations: [c], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] }, "de", NOW)).toMatch(/^Ampel Rot: Vollsperrung — /u);
      expect(autobahnLine(c, "de", NOW)).toMatch(/^• Sperrung: /u);
    }
    // Unscoped by the API: the carriageway's location statement still keeps it off the ramps; its severity keeps the red.
    for (const c of [bayreuth(null), detour(null)]) {
      expect(closureScopeOf(c)).toBeNull();
      expect(redClosure([c], NOW)?.id).toBe(c.id);
    }
    // A detour's sentence with no location statement never makes an unscoped closure a ramp.
    expect(closureScopeOf(sit({ id: "d0", closureScope: null, headline: "A3 Sperrung", subtitle: null, description: "Vollsperrung. Umleitung über die Ausfahrt nach Beispielstadt." }))).toBeNull();
    // A ramp's location statement first decides even over the carriageway's that follows, and over "zwischen … und".
    expect(closureScopeOf(sit({ id: "r1", closureScope: "carriageway", subtitle: null, headline: "A8 Brückenarbeiten", description: "Von Auffahrt auf die A8: AS Beispiel nach A8: Beispielstadt -> Musterstadt, zwischen AS X und AS Y" }))).toBe("ramp");
    expect(closureScopeOf(sit({ id: "r2", closureScope: "carriageway", subtitle: null, headline: "A8", description: "Abfahrt von der A92: AK Beispiel (aus Richtung Beispiel-Nord)" }))).toBe("ramp");
    expect(closureScopeOf(sit({ id: "r3", closureScope: "carriageway", subtitle: null, headline: "A8", description: "Anschlussstelle gesperrt: AS Beispiel-West" }))).toBe("ramp");
    // A road number inside a word or a ramp phrase with no road statement is no location statement.
    expect(closureScopeOf(sit({ id: "r4", closureScope: "carriageway", subtitle: null, headline: "A8", description: "BA8: Baulos; Auffahrt auf die A8: AS Beispiel" }))).toBe("ramp");
  });
  it("check_autobahn_traffic roads A8: the head is no red full closure, the ramp is listed", async () => {
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    mockServer.use(handlerFor("getMotorwayConditions", () => HttpResponse.json({ ...ex, data: {
      ...ex.data, lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }], lampReasonsTotal: 1,
      situations: [neunkirchen(null)],
    } })));
    const text = body(await call("check_autobahn_traffic", { roads: ["A8"], language: "de" }));
    expect(text).not.toMatch(/Ampel Rot/u);
    expect(text).toContain("Ampel Gelb: Anschlussstelle gesperrt.");
    expect(text).toMatch(/• Sperrung der Anschlussstelle: A8 Brückenarbeiten/u);
  });
});

describe("landCountsLine (#289 AC 5)", () => {
  const reasons: T.LampReason[] = [
    { reason: "road_closed", lamp: "red", count: 3 }, { reason: "ramp_closed", lamp: "amber", count: 8 }, { reason: "jam", lamp: "amber", count: 1 },
    { reason: "weather_warning", lamp: "amber", count: 31 }, { reason: "narrowing", lamp: "amber", count: 127 }, { reason: "road_closed", lamp: "red", count: 2 },
  ];
  const of = (r: T.LampReason[] | undefined, situations: T.RoadSituation[] = []) => (r === undefined ? { situations } : { lampReasons: r, situations });
  it("says the Land's closures, ramp closures and narrowings as counted, planned ones with them, in that order, jams and weather left out", () => {
    expect(landCountsLine(of(reasons), "de")).toBe("Gezählt, in Kraft und geplant: 5 Vollsperrungen, 8 gesperrte Anschlussstellen, 127 Baustellen oder Einschränkungen.");
    expect(landCountsLine(of(reasons), "en")).toBe("Counted, in force and planned: 5 full closures, 8 ramp closures, 127 roadworks sites or restrictions.");
  });
  it("a closure the API counted as the road's whose text names a ramp is counted as a ramp, as the lamp and the list read it (round Q2)", () => {
    const two: T.LampReason[] = [{ reason: "road_closed", lamp: "red", count: 2 }];
    expect(landCountsLine(of(two, [neunkirchen("carriageway"), carriage, works]), "de")).toBe("Gezählt, in Kraft und geplant: 1 Vollsperrung, 1 gesperrte Anschlussstelle.");
    // A closure the API scoped as a ramp is in its ramp count already; the move never goes below no full closure.
    expect(landCountsLine(of(two, [neunkirchen("ramp")]), "en")).toBe("Counted, in force and planned: 2 full closures.");
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }], [neunkirchen(null), neunkirchen("carriageway")]), "en")).toBe("Counted, in force and planned: 1 ramp closure.");
  });
  it("moves to the ramps only what the listed carriageway closures leave of the road_closed count (Bayern 2026-12-01)", () => {
    const by: T.LampReason[] = [{ reason: "road_closed", lamp: "red", count: 2 }, { reason: "ramp_closed", lamp: "amber", count: 7 }];
    // Two carriageway closures listed, a ramp named in two more texts: the two counted are the carriageway's.
    expect(landCountsLine(of(by, [carriage, { ...carriage, id: "c2" }, neunkirchen("carriageway"), neunkirchen(null)]), "de")).toBe("Gezählt, in Kraft und geplant: 2 Vollsperrungen, 7 gesperrte Anschlussstellen.");
    // One carriageway closure listed: one of the two counted may be the ramp a text names, never both.
    expect(landCountsLine(of(by, [carriage, neunkirchen("carriageway"), neunkirchen(null)]), "en")).toBe("Counted, in force and planned: 1 full closure, 8 ramp closures.");
    // A closure with no scope named and the road_closed severity is the carriageway's, as the lamp reads it: it is the one counted.
    const unnamed = sit({ id: "u", headline: "A1 Sperrung", subtitle: null });
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }], [unnamed, neunkirchen(null)]), "en")).toBe("Counted, in force and planned: 1 full closure.");
    // With no scope and a lesser severity it is neither; the count is left for the ramp a text names. A roadworks entry is no closure.
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }], [{ ...unnamed, severity: "narrowing" }, neunkirchen(null)]), "en")).toBe("Counted, in force and planned: 1 ramp closure.");
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }], [neunkirchen(null), { ...works, closureScope: "carriageway" }]), "en")).toBe("Counted, in force and planned: 1 ramp closure.");
    expect(landCountsLine(of(by, [{ ...unnamed, severity: "narrowing" }, neunkirchen(null)]), "en")).toBe("Counted, in force and planned: 1 full closure, 8 ramp closures.");
    // More carriageway closures listed than counted: none is moved, and none goes below zero.
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }], [carriage, { ...carriage, id: "c2" }, neunkirchen(null)]), "en")).toBe("Counted, in force and planned: 1 full closure.");
  });
  it("leaves out a reason with no count, and is null when none is counted or no reasons came", () => {
    expect(landCountsLine(of([{ reason: "ramp_closed", lamp: "amber", count: 2 }, { reason: "road_closed", lamp: "red", count: 0 }]), "en")).toBe("Counted, in force and planned: 2 ramp closures.");
    expect(landCountsLine(of([{ reason: "narrowing", lamp: "amber", count: 1 }]), "en")).toBe("Counted, in force and planned: 1 roadworks site or restriction.");
    expect(landCountsLine(of([{ reason: "road_closed", lamp: "red", count: 1 }]), "ru")).toBe("Посчитано, действующие и запланированные: полные перекрытия: 1.");
    expect(landCountsLine(of([{ reason: "jam", lamp: "amber", count: 4 }]), "de")).toBeNull();
    expect(landCountsLine(of([]), "de")).toBeNull();
    expect(landCountsLine(of(undefined), "de")).toBeNull();
  });
  it("has its own text in each of the seven languages", () => {
    const texts = (["de", "en", "ru", "bg", "uk", "ro", "tr"] as const).map((l) => landCountsLine(of(reasons), l));
    for (const t of texts) expect(t).toMatch(/5\D.*8\D.*127\D/u);
    expect(new Set(texts).size).toBe(7);
  });
  it("check_autobahn_traffic land=saarland: the count line, the lamp and the list agree on a ramp the API counted as the road's", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    onTestFinished(() => { vi.useRealTimers(); });
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listStateRoadConditions");
    mockServer.use(handlerFor("listStateRoadConditions", () => HttpResponse.json({ ...ex, data: {
      lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }], situations: [neunkirchen("carriageway")], elsewhere: [],
    } })));
    const l = body(await call("check_autobahn_traffic", { land: "saarland", language: "de" })).split("\n");
    expect(l[1]).toBe("Gezählt, in Kraft und geplant: 1 gesperrte Anschlussstelle.");
    expect(l[2]).toMatch(/^Ampel Gelb/u);
    expect(l[3]).toMatch(/^• Sperrung der Anschlussstelle:/u);
  });
});

describe("nearbySitesLine when the road holds more than the reads (#289, review of 885575e)", () => {
  it("each of the seven languages says its own floor and its own none-among-the-first-500, naming the place", () => {
    const local = { label: "Frankfurt am Main", radiusKm: 25, items: [], partial: true };
    const langs = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
    const none = langs.map((l) => nearbySitesLine(0, local, l));
    const some = langs.map((l) => nearbySitesLine(2, local, l));
    for (const t of none) expect(t).toMatch(/Frankfurt am Main.*500|500.*Frankfurt am Main/u);
    for (const t of some) expect(t).toMatch(/2 .*Frankfurt am Main|Frankfurt am Main.*2/u);
    expect(new Set(none).size).toBe(langs.length);
    expect(new Set(some).size).toBe(langs.length);
    expect(none.filter((t, i) => t === some[i])).toEqual([]);
  });
  it("a whole read and an unnamed place: each language its own words", () => {
    const langs = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
    const whole = { label: "Frankfurt am Main", radiusKm: 25, items: [] };
    const unnamed = { label: null, radiusKm: 25, items: [] };
    for (const [n, local] of [[0, whole], [3, whole], [0, unnamed], [3, unnamed]] as const) {
      const texts = langs.map((l) => nearbySitesLine(n, local, l));
      for (const t of texts) expect(t).toContain("25");
      for (const t of texts) if (local.label === null) expect(t).not.toContain("null"); else expect(t).toContain("Frankfurt am Main");
      if (n === 3) for (const t of texts) expect(t).toContain("3");
      expect(new Set(texts).size).toBe(langs.length);
    }
  });
});

describe("the text of several roads", () => {
  const lists = [["one", "two two", "three"], [], ["äöü", "x".repeat(40)], ["never"]];
  const frame = (i: number, given: number) => (i === 3 ? undefined : { head: `A${i}:`, foot: given < lists[i]!.length ? `${lists[i]!.length - given} more` : undefined });
  it("is as long as counted, at every limit, and never longer than it", () => {
    const order = [0, 2, 0, 2, 0];
    const bare = fittedText("lead", lists, frame, [], 0);
    expect(bare).toEqual({ text: "lead\n\nA0:\n3 more\n\nA1:\n\nA2:\n2 more", length: bare.text.length });
    for (let max = bare.length; max < 130; max++) {
      const { text, length } = fittedText("lead", lists, frame, order, max);
      expect(length, String(max)).toBe(text.length);
      expect(length).toBeLessThanOrEqual(max);
    }
    expect(fittedText("lead", lists, frame, order, 130).text).toBe(`lead\n\nA0:\none\ntwo two\nthree\n\nA1:\n\nA2:\näöü\n${"x".repeat(40)}`);
  });
});
