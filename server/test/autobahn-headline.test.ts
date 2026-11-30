/**
 * The motorway answer's head and order (mcp #289; prod re-read 2026-11-30 on 2.8.2): Q4 "Stau in Bayern" was red over
 * a list led by ramp closures and closures from next week, Q2 "A8" said "1 jam." with no place, Q3 "A3 bei Frankfurt"
 * listed the A3 from its far end with no local count. Each case is built on the round's rows.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import type * as T from "../src/api/types.js";
import { autobahnLine, autobahnOrder, closureWhere, elsewhereLine, jamHeadline, lampLine, lampNow, redClosure, roadClassOf } from "../src/tools/handlers.js";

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
  description: null, delayMin: null, lengthM: null, subtitle: "Beispielstadt -> Musterstadt", ...o,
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
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listStateRoadConditions");
    mockServer.use(handlerFor("listStateRoadConditions", () => HttpResponse.json({ ...ex, data: {
      lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "ramp_closed", lamp: "red", count: 1 }],
      situations: [ramp, planned, carriage, works], elsewhere: [{ road: "A3", situations: 7 }],
    } })));
    const l = body(await call("check_autobahn_traffic", { land: "bayern", language: "de" })).split("\n");
    expect(calls.find((c) => c.operationId === "listStateRoadConditions")?.url.pathname).toBe("/v1/states/09/road-conditions");
    expect(l[0]).toBe("Kein Stau gemeldet.");
    expect(l[1]).toMatch(/^Ampel Rot: Vollsperrung — A3 Erhaltungsabschnitt zwischen AS Beispiel-Nord/u);
    expect(l[2]).toBe("Außerhalb von Bayern auf denselben Straßen, gezählt, nicht gelistet: A3 7.");
    expect(l.slice(3).map((x) => x.split(":")[0])).toEqual(["• Sperrung", "• Sperrung der Anschlussstelle", "• Baustelle", "• Sperrung"]);
    expect(l[6]).toMatch(/geplant ab 01\.12\./u);
  });
});

describe("find_roadworks_ahead with a road and a place (#289 C7, #290 C6; round Q3, Q14)", () => {
  const site = (id: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation => sit({
    id, kind: "roadworks", severity: "narrowing", closureScope: null, headline: "constructionWorks", subtitle: id,
    validity: { from: "2026-11-01T05:00:00Z", until: "2027-03-01T05:00:00Z" }, ...o,
  });
  function world(road: T.RoadSituation[], near: T.RoadSituation[]) {
    for (const op of ["getMotorwayConditions", "listRoadConditions"] as const) {
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>(op);
      const rows = op === "getMotorwayConditions" ? road : near;
      mockServer.use(handlerFor(op, () => HttpResponse.json({ ...ex, data: { ...ex.data, lamp: "amber", lampReason: "narrowing", situations: rows }, meta: { ...ex.meta, page: { limit: 20, hasMore: false, nextCursor: null, total: road.length } } })));
    }
  }
  it("the road's sites near the place lead, nearest first with their distance; the road-wide and local counts both said", async () => {
    world([site("Altdorf - Nürnberg"), site("Offenbacher Kreuz"), site("Würzburg"), site("Frankfurter Kreuz")],
      [site("Frankfurter Kreuz", { distanceM: 9_000 }), site("Offenbacher Kreuz", { distanceM: 4_000 }), site("B43", { road: "B43", distanceM: 1_000 })]);
    const l = body(await call("find_roadworks_ahead", { road: "A3", place: "Frankfurt am Main", from: "2026-11-30", to: "2026-12-06", language: "en" })).split("\n");
    const near = calls.find((c) => c.operationId === "listRoadConditions")!.url.searchParams;
    expect(near.get("radius_m")).toBe("25000");
    expect(near.get("kinds")).toBe("roadworks");
    expect(l[1]).toBe("4 roadworks sites for 2026-11-30–2026-12-06:");
    expect(l[2]).toMatch(/^2 of them within 25 km of .+, listed first with their distance:$/u);
    expect(l.slice(3).map((x) => x.split(" · ")[1])).toEqual(["Offenbacher Kreuz", "Frankfurter Kreuz", "Altdorf - Nürnberg", "Würzburg"]);
    expect(l[3]).toMatch(/ · 4\.0 km$/u);
  });
  it("none near: said, the road's list as before", async () => {
    world([site("Würzburg")], []);
    const l = body(await call("find_roadworks_ahead", { road: "A3", place: "Frankfurt am Main", from: "2026-11-30", to: "2026-12-06", language: "de" })).split("\n");
    expect(l[2]).toMatch(/^Davon keine im Umkreis von 25 km um .+\.$/u);
    expect(l.slice(3)).toHaveLength(1);
  });
  it("the circle is read for the road's class only (API 2.1.1 road_class)", async () => {
    world([site("Würzburg")], []);
    await call("find_roadworks_ahead", { road: "A3", place: "Frankfurt am Main", from: "2026-11-30", to: "2026-12-06", language: "en" });
    expect(calls.find((c) => c.operationId === "listRoadConditions")!.url.searchParams.get("road_class")).toBe("motorway");
    expect([roadClassOf("B27"), roadClassOf("L1025"), roadClassOf("S296"), roadClassOf("K12")]).toEqual([["federal"], ["state"], ["state"], undefined]);
  });
  it("a circle read with more pages: its count is a floor (de, en)", async () => {
    const circle = (rows: T.RoadSituation[]) => handlerFor("listRoadConditions", () => {
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listRoadConditions");
      return HttpResponse.json({ ...ex, data: { ...ex.data, situations: rows }, meta: { ...ex.meta, page: { limit: 100, hasMore: true, nextCursor: "c2" } } });
    });
    const args = { road: "A3", place: "Frankfurt am Main", from: "2026-11-30", to: "2026-12-06" };
    world([site("Offenbacher Kreuz"), site("Würzburg")], []);
    mockServer.use(circle([site("Offenbacher Kreuz", { distanceM: 4_000 })]));
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^At least 1 of them within 25 km of .+, listed first with their distance:$/u);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "de" })).split("\n")[2]).toMatch(/^Davon mindestens 1 im Umkreis von 25 km um .+, zuerst gelistet, mit Entfernung:$/u);
    mockServer.use(circle([]));
    expect(body(await call("find_roadworks_ahead", { ...args, language: "en" })).split("\n")[2]).toMatch(/^None of them among the entries read within 25 km of .+; there are more there than one read holds\.$/u);
    expect(body(await call("find_roadworks_ahead", { ...args, language: "de" })).split("\n")[2]).toMatch(/^Davon keine unter den gelesenen Meldungen im Umkreis von 25 km um .+; dort gibt es mehr, als eine Lesung fasst\.$/u);
  });
  it("without a place, no read around one", async () => {
    world([site("Würzburg")], []);
    await call("find_roadworks_ahead", { road: "A3", language: "de" });
    expect(calls.map((c) => c.operationId)).not.toContain("listRoadConditions");
  });
});
