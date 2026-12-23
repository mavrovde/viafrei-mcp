/**
 * Golden prompts for the facts the site shows and the answers now say too: each is a question as a person asks it, the
 * call an assistant makes of it, and the answer in every language (test/__snapshots__/facts).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer, offering, problem } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import type * as T from "../src/api/types.js";
import { coachBlock, coachLine } from "../src/tools/coach-words.js";
import { noPointLine } from "../src/tools/speed-cameras.js";

beforeAll(() => {
  // The answers name the clock ("until 03:00"): the golden ones are given at one moment.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-30T00:00:00Z") });
  mockServer.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => {
  mockServer.close();
  vi.useRealTimers();
});

type Body = { data: unknown; meta: Record<string, unknown> };
const serve = (op: string, data: unknown, meta: Record<string, unknown> = {}): void =>
  mockServer.use(handlerFor(op, () => HttpResponse.json({ data, meta: { ...exampleOf<Body>(op).meta, ...meta } })));
const query = (op: string) => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
/** The answer's own words, without the notes and the credits after them. */
const said = (text: string) => text.split("\n\n").slice(0, -1).join("\n\n");
async function ask(tool: string, args: Record<string, unknown>) {
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: tool, arguments: args });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    return { text: textOf(r), said: said(textOf(r)), structured: r.structuredContent as Record<string, unknown> };
  } finally {
    await close();
  }
}
/** One golden prompt in every language: every answer its own words, none in another's. */
function golden(prompt: string, tool: string, args: Record<string, unknown>, arrange: () => void, check: (a: Awaited<ReturnType<typeof ask>>, language: Language) => void): void {
  const seen = new Map<string, Language>();
  for (const language of LANGUAGES) {
    it(`„${prompt}“ (${language})`, async () => {
      arrange();
      const a = await ask(tool, { ...args, language });
      check(a, language);
      expect(seen.get(a.said), `the ${language} answer is another language's`).toBeUndefined();
      seen.set(a.said, language);
      await pinned("facts", a.said);
    });
  }
}
const at = { lat: 52.52, lon: 13.405 };

describe("speed checks by street: a town's list without points", () => {
  const cam = (o: Record<string, unknown>) => ({ ...exampleOf<{ data: { osm: Record<string, unknown>[] } }>("listSpeedCameras").data.osm[0], ...o });
  const row = exampleOf<{ data: Record<string, unknown>[] }>("listPlaces").data[0]!;
  const arrange = () => {
    serve("listPlaces", [{ ...row, name: "Musterstadt", kind: "municipality", ags: "05315000", districtCode: "05315" }]);
    serve("listSpeedCameras", {
      official: [cam({ id: "a", street: "Ringstraße", municipality: "Musterstadt" }), cam({ id: "b", kind: "mobile_announced", street: "Allee", municipality: "Musterstadt", location: null }), cam({ id: "c", kind: "mobile_announced", street: "Uferweg", municipality: "Musterstadt", location: null })],
      officialTotal: 3, osm: [], osmTotal: 0,
    });
  };
  golden("Wo wird heute in Musterstadt geblitzt?", "find_speed_cameras", { place: "Musterstadt" }, arrange, (a, language) => {
    expect(query("listSpeedCameras")[0]).toMatchObject({ ags: "05315000" });
    expect(a.said).toContain("- Allee, Musterstadt");
    expect(a.said).toContain("- Uferweg, Musterstadt");
    expect(a.said).toContain(noPointLine(language, 2));
    expect(a.said).toContain("2");
  });
  it("without a town's key only the radius is read, and nothing is said of streets without a point", async () => {
    serve("listSpeedCameras", { official: [cam({ id: "a" })], officialTotal: 1, osm: [], osmTotal: 0 });
    const a = await ask("find_speed_cameras", { ...at, language: "de" });
    expect(query("listSpeedCameras")[0]).not.toHaveProperty("ags");
    expect(a.said).not.toContain("ohne Punkt auf der Karte");
    serve("listPlaces", [{ ...row, name: "Musterkreis", kind: "district", ags: null, districtCode: "05315" }]);
    await ask("find_speed_cameras", { place: "Musterkreis", language: "de" });
    expect(query("listSpeedCameras")[1]).not.toHaveProperty("ags");
  });
});

describe("long-distance coaches around a place", () => {
  const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
  const coach = (o: Partial<T.CoachDeparture> = {}): T.CoachDeparture => ({
    line: "N05", vehicle: "coach", operator: "Reisebus Beispiel", destination: "Fernhafen", planned: "2026-03-30T00:20:00Z", expected: "2026-03-30T00:25:00Z", delayMinutes: 5, predictedAt: "2026-03-29T23:59:00Z",
    cancelled: false, stop: { id: "zob", name: "Musterstadt ZOB", location: at, distanceM: 248 }, sourceFamily: "flix-stops", ...o,
  });
  const boards = (stops = [{ id: "1:a", name: "Markt", stopId: "a", distanceM: 5, departures: [] as unknown[] }]) => serve("listStopBoards", { location: at, window: { from: minutes(0), until: minutes(60) }, stops });
  const coaches = (departures: T.CoachDeparture[]) => serve("listCoachDepartures", { location: at, radiusM: 5000, window: { from: minutes(0), until: minutes(360) }, departures });
  const offered = () => mockServer.use(offering(["listCoachDepartures"]));
  const CREDIT = "Fahrplan und Echtzeit FlixBus/FlixTrain: Flixbus France (FlixMobility) via transport.data.gouv.fr";

  golden("Fährt heute ein Fernbus ab Musterstadt?", "get_departures", at, () => {
    offered();
    boards();
    coaches([coach(), coach({ planned: "2026-03-30T00:50:00Z", expected: null, delayMinutes: null, cancelled: true }), coach({ line: "X10", vehicle: "train", planned: "2026-03-30T01:20:00Z", expected: null, delayMinutes: null, predictedAt: null })]);
  }, (a) => {
    expect(query("listCoachDepartures")[0]).toMatchObject({ at: "52.52,13.405", radius_m: "5000", limit: "5" });
    for (const x of ["N05 (Reisebus Beispiel)", "X10 (Reisebus Beispiel)", "Fernhafen", "Musterstadt ZOB (248 m)", "+5 "]) expect(a.said).toContain(x);
    // Seven families of one source: its line once, with its share-alike licence.
    expect(a.text.split(CREDIT)).toHaveLength(2);
    expect(a.text).toContain("Open Database License 1.0");
  });
  it("no stop near, a coach within the wider radius: both said", async () => {
    offered();
    boards([]);
    coaches([coach()]);
    const a = await ask("get_departures", { ...at, language: "de" });
    expect(a.said).toContain("Keine Haltestellen gefunden.");
    expect(a.said).toContain("Fernbusse und Fernzüge im Umkreis von 5 km (1):\n");
    expect(a.text).toContain(CREDIT);
  });
  it("asked only where the API offers it; none near or a failed read leaves the stops' own answer", async () => {
    boards();
    const plain = await ask("get_departures", { ...at, language: "en" });
    expect(query("listCoachDepartures")).toEqual([]);
    offered();
    for (const arrange of [() => coaches([]), () => mockServer.use(handlerFor("listCoachDepartures", () => problem(503, "unavailable")))]) {
      arrange();
      expect((await ask("get_departures", { ...at, language: "en" })).said).toBe(plain.said);
    }
    expect(query("listCoachDepartures").length).toBeGreaterThanOrEqual(2);
  });
  it("beside one named stop: a walk away, only the kinds asked, only from now; a train its board lists is not said twice", async () => {
    offered();
    coaches([coach(), coach({ line: "X10", vehicle: "train" }), coach({ line: "X11", vehicle: "train", planned: "2026-03-30T01:20:00Z" })]);
    const row = exampleOf<{ data: T.Board }>("listStationDepartures").data;
    const train: T.Departure = { line: "X10", category: null, destination: "Fernhafen", plannedAt: "2026-03-30T02:20:00+02:00", expectedAt: null, delayMin: null, platform: null, plannedPlatform: null, platformChanged: false, cancelled: false, mode: "rail" };
    const said = async (args: Record<string, unknown>) => {
      calls.length = 0;
      const a = await ask("get_departures", { stop: "Köln Hbf", language: "en", ...args });
      return ["N05", "X10", "X11"].filter((x) => a.said.includes(`${x} (Reisebus Beispiel)`)).join(" ");
    };
    expect(await said({})).toBe("N05 X10 X11");
    expect(query("listCoachDepartures")[0]).toMatchObject({ radius_m: "1500" });
    expect(await said({ stop: undefined, stop_id: "1:de:04002:2" })).toBe("N05 X10 X11");
    expect(query("listCoachDepartures")[0]).toMatchObject({ at: "47.403474,14.561662" });
    expect(await said({ modes: ["bus"] })).toBe("N05");
    expect(await said({ modes: ["rail"] })).toBe("X10 X11");
    for (const args of [{ modes: ["tram"] }, { when: "2026-03-30T08:00:00+02:00" }]) {
      expect(await said(args)).toBe("");
      expect(query("listCoachDepartures")).toEqual([]);
    }
    serve("listStationDepartures", { ...row, departures: [train] });
    expect(await said({})).toBe("N05 X11");
    serve("listStationDepartures", { ...row, departures: [] });
    expect(await said({})).toBe("N05 X10 X11");
    coaches([coach({ line: "X10", vehicle: "train" })]);
    serve("listStationDepartures", { ...row, departures: [train] });
    expect((await ask("get_departures", { stop: "Köln Hbf", language: "en" })).text).not.toContain(CREDIT);
  });
  it("a line says early, on time, cancelled and timetable time; a missing line, operator or destination leaves no gap", () => {
    const now = new Date("2026-03-30T00:00:00Z");
    const line = (o: Partial<T.CoachDeparture>, live = true) => coachLine(coach(o), live, now, "en");
    expect(line({})).toBe("- 02:20 coach N05 (Reisebus Beispiel) to Fernhafen, from Musterstadt ZOB (248 m) — +5 min (expected 02:25)");
    expect(line({ delayMinutes: -2 })).toContain("— -2 min (expected 02:25)");
    expect(line({ delayMinutes: 0 })).toMatch(/— on time$/u);
    expect(line({ cancelled: true })).toMatch(/— cancelled$/u);
    expect(line({ expected: null, delayMinutes: null })).toMatch(/— timetable time$/u);
    expect(line({ expected: null, delayMinutes: null }, false)).toMatch(/\(248 m\)$/u);
    expect(line({ line: "", operator: null, destination: null, vehicle: "ferry" })).toContain("- 02:20 service, from Musterstadt ZOB");
    expect(coachBlock({ radiusM: 2500, departures: [coach({ predictedAt: null, expected: null, delayMinutes: null })] }, now, "de")).toEqual([
      "Fernbusse und Fernzüge im Umkreis von 2,5 km (1):", "- 02:20 Fernbus N05 (Reisebus Beispiel) nach Fernhafen, ab Musterstadt ZOB (248 m)", "Ohne aktuelle Echtzeit des Betreibers: Fahrplanzeiten. Buchung und Preise nur beim Betreiber."]);
    expect(coachBlock(undefined, now, "de")).toEqual([]);
  });
});
