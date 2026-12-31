/**
 * A closed road is said to be closed wherever a road entry is listed, and an approximate position to be approximate
 * (viafrei-api#599, #586). From API 2.33.0 on the works that close a road stand among the roadworks ahead of a place,
 * each under its own kind; an answer of 2.32.0, which has neither, reads as before.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, roDe, type Language } from "../src/presentation.js";
import * as handlers from "../src/tools/handlers.js";
import { unrankedLine } from "../src/tools/fuel-words.js";
import { skippedNote } from "../src/tools/transit-words.js";
import { noWarning, warningsHead } from "../src/tools/weather-words.js";
import { calls, exampleOf, handlerFor, mockServer, problem, rawHandlerFor } from "./api-mock.js";
import { credited } from "./credited.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

const roadworksLine = credited(handlers.roadworksLine);
const situationLine = credited(handlers.situationLine);
const roadEventLine = credited(handlers.roadEventLine);
const autobahnLine = credited(handlers.autobahnLine);
const closureWhere = credited(handlers.closureWhere);
const unnamedPlace = credited(handlers.unnamedPlace);
const jamHeadline = credited(handlers.jamHeadline);

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-30T12:00:00Z")); });
afterEach(() => {
  vi.useRealTimers();
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

/** The recorded row of a motorway's works, given a city's words. */
const recorded = (): T.RoadSituation => (JSON.parse(readFileSync(new URL("./fixtures/roadworks-a7.json", import.meta.url), "utf8")) as { data: T.RoadConditionsData }).data.situations[0]!;
const works = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  ...recorded(), road: null, position: null, headline: "Kanalbau", subtitle: "Beispielweg", distanceM: 1_200,
  validity: { from: "2026-12-02T06:00:00Z", until: "2026-12-04T16:00:00Z" }, ...o,
});
const closing = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => works({ id: "shut", kind: "closure", severity: "road_closed", ...o });
const parts = (line: string): string[] => line.replace(/^- /u, "").split(" · ");

function serve(situations: T.RoadSituation[], o: { page?: Record<string, unknown>; counts?: unknown[] } = {}): void {
  const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
  const answer = () => HttpResponse.json({ ...ex, data: { ...ex.data, situations, counts: o.counts ?? [] }, meta: { ...ex.meta, page: { limit: 100, hasMore: false, nextCursor: null, ...o.page } } });
  mockServer.use(handlerFor("getMotorwayConditions", answer), handlerFor("listRoadConditions", answer));
}
async function call(args: Record<string, unknown>, name = "find_roadworks_ahead"): Promise<CallToolResult> {
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name, arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}
const window = { from: "2026-11-30", to: "2026-12-06" };
/** The line of the answer that counts the window's sites. */
const head = async (language: string, o: Record<string, unknown> = {}): Promise<string> => textOf(await call({ road: "A7", ...window, language, ...o })).split("\n")[1]!;
const data = async (o: Record<string, unknown> = {}): Promise<Record<string, unknown>> => (await call({ road: "A7", ...window, ...o })).structuredContent!;

describe("the works that close their road, among the roadworks ahead", () => {
  /** In force since the day before. */
  const since = { validity: { from: "2026-11-29T06:00:00Z", until: "2026-12-04T16:00:00Z" } };
  it("the line says closed first, from when where that is to come, with the publisher's words, place and dates as of any site, in every language", async () => {
    expect(roadworksLine(works(), "de")).toMatch(/^- Kanalbau · Beispielweg.* · 02\.12\.2026, 07:00 – 04\.12\.2026, 17:00 · 1,2 km$/u);
    expect(roadworksLine(closing(), "de")).toBe(roadworksLine(works(), "de").replace("- ", "- gesperrt ab 02.12.2026, 07:00 · "));
    expect(roadworksLine(closing(since), "de")).toBe(roadworksLine(works(since), "de").replace("- ", "- gesperrt · "));
    expect(roadworksLine(closing(), "en")).toBe(roadworksLine(works(), "en").replace("- ", "- closed from 02/12/2026, 07:00 · "));
    expect(roadworksLine(closing(since), "en")).toBe(roadworksLine(works(since), "en").replace("- ", "- closed · "));
    await pinned("closed-roads", LANGUAGES.map((l) => [closing(), closing(since), closing({ validity: { from: null, until: "2026-11-30T08:00:00Z" } })].map((s) => roadworksLine(s, l))));
  });
  it("ViaFrei's word for the works does not hide it; a headline that says it is not doubled", () => {
    expect(parts(roadworksLine(closing({ ...since, headline: "Baustelle", headlineBy: "viafrei" }), "de")).slice(0, 2)).toEqual(["gesperrt", "Baustelle"]);
    expect(parts(roadworksLine(closing({ ...since, headline: "Vollsperrung wegen Kanalbau" }), "de"))[0]).toBe("Vollsperrung wegen Kanalbau");
    expect(parts(roadworksLine(closing({ ...since, headline: "" }), "en"))[0]).toBe("Closure (Sperrung)");
  });
  it("a ramp's closure is the ramp's, and roadworks graded as closing the road close it", () => {
    expect(parts(roadworksLine(closing({ ...since, closureScope: "ramp" }), "de"))[0]).toBe("Anschlussstelle gesperrt");
    expect(parts(roadworksLine(works({ ...since, severity: "road_closed" }), "de"))[0]).toBe("gesperrt");
  });
  it("a phase still to come closes the road, one that is over does not", () => {
    const phase = (state: T.WordsPhase["state"], from: string, until: string): Partial<T.RoadSituation> => ({ validity: { from: "2026-11-01T06:00:00Z", until: "2027-02-01T06:00:00Z" }, wordsPhase: { from, until, state } });
    expect(parts(roadworksLine(closing(phase("not_begun", "2026-12-02T06:00:00Z", "2026-12-03T06:00:00Z")), "de"))[0]).toBe("gesperrt ab 02.12.2026, 07:00");
    expect(parts(roadworksLine(closing(phase("ended", "2026-11-02T06:00:00Z", "2026-11-03T06:00:00Z")), "de"))[0]).toBe("Kanalbau");
  });
  it("an entry past its end closes nothing, whatever its phase or grade", () => {
    const past = { validity: { from: "2026-11-01T06:00:00Z", until: "2026-11-30T08:00:00Z" } };
    expect(parts(roadworksLine(closing(past), "de")).slice(0, 2)).toEqual(["beendet", "Kanalbau"]);
    expect(parts(roadworksLine(works({ ...past, severity: "road_closed" }), "en"))[0]).toBe("over");
    expect(situationLine(closing(past), "de")).toMatch(/^- Kanalbau · /u);
    expect(roadEventLine(works({ ...past, severity: "road_closed" }), "de")).toMatch(/^• Baustelle:/u);
    // the very moment of its end is past it, a millisecond before is not
    expect(parts(roadworksLine(closing({ validity: { from: null, until: "2026-11-30T12:00:00Z" } }), "de"))[0]).toBe("beendet");
    expect(parts(roadworksLine(closing({ validity: { from: null, until: "2026-11-30T12:00:00.001Z" } }), "de"))[0]).toBe("gesperrt");
  });
  it("a city's closure as the source states it: the title names works and street, the restriction stands in the text", async () => {
    const level = closing({
      headline: "Fahrbahnsanierung: Bahnübergang Hessenweg", headlineBy: "publisher", subtitle: "Bahnübergang Hessenweg, Wesel",
      description: "Vollsperrung; Arbeiten im Gleisbett zur Verlegung eines Bahnüberganges sowie Straßenbauarbeiten",
      validity: { from: "2026-11-05T23:00:00Z", until: "2026-12-31T23:00:00Z" }, distanceM: 2_400,
    });
    expect(roadworksLine(level, "de")).toMatch(/^- gesperrt · Fahrbahnsanierung: Bahnübergang Hessenweg · Bahnübergang Hessenweg, Wesel.* · 06\.11\.2026, 00:00 – 01\.01\.2027, 00:00 · 2,4 km$/u);
    serve([level, works({ id: "a", distanceM: 300 })]);
    const t = textOf(await call({ place: "Wesel", ...window, language: "de" }));
    expect(t).toContain("Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung und 1 Baustelle:");
    expect(t).toContain("\n- gesperrt · Fahrbahnsanierung: Bahnübergang Hessenweg · ");
  });
});

describe("the count: a closure is no roadworks site", () => {
  const three = (): T.RoadSituation[] => [works({ id: "a" }), closing(), works({ id: "b" })];
  it("both counts, the closures first, in every language", async () => {
    serve(three());
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung und 2 Baustellen:");
    expect(await head("en")).toBe("1 closure and 2 roadworks sites for 2026-11-30–2026-12-06:");
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(await head(l), await head(l, { limit: 2 }));
    serve([closing()]);
    for (const l of LANGUAGES) said.push(await head(l));
    await pinned("closed-roads", said);
  });
  it("a list cut short says how many it holds; closures alone name no roadworks", async () => {
    serve(three());
    expect(await head("de", { limit: 2 })).toBe("Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung und 2 Baustellen; hier die ersten 2:");
    serve([closing()]);
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung:");
  });
  it("where not every site was read, at least the closures read, beside the count, the ceiling or the floor of all", async () => {
    const all: string[] = [];
    for (const o of [{ page: { hasMore: true }, counts: [{ sourceFamily: "x", situations: 43 }] }, { page: { hasMore: true, total: 20 } }, { page: { hasMore: true } }]) {
      serve(three(), o);
      for (const l of LANGUAGES) all.push(await head(l));
    }
    expect(all.filter((_, i) => i % LANGUAGES.length === LANGUAGES.indexOf("de"))).toEqual([
      "Im Zeitraum 30.11.2026–06.12.2026 43 Baustellen und Sperrungen, davon mindestens 1 Sperrung; hier die ersten 3:",
      "Im Zeitraum 30.11.2026–06.12.2026 höchstens 20 Baustellen und Sperrungen, davon mindestens 1 Sperrung; hier die ersten 3:",
      "Im Zeitraum 30.11.2026–06.12.2026 mindestens 4 Baustellen und Sperrungen, davon mindestens 1 Sperrung; hier die ersten 3:",
    ]);
    await pinned("closed-roads", all);
  });
  it("the data hold both counts where every site was read, the total alone else", async () => {
    serve(three());
    expect((await data({ limit: 1 }))["counts"]).toEqual({ entries: 3, closed: 1, roadworks: 2 });
    serve(three(), { page: { hasMore: true }, counts: [{ sourceFamily: "x", situations: 43 }] });
    expect((await data())["counts"]).toEqual({ entries: 43 });
  });
  it("around a place, as the next API answers it: the closure in its place by distance, said closed", async () => {
    serve([closing({ distanceM: 900 }), works({ id: "a", distanceM: 300 })]);
    const t = textOf(await call({ place: "Hamburg-Altona", ...window, language: "de" })).split("\n");
    expect(t).toContain("Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung und 1 Baustelle:");
    expect(t.filter((l) => l.startsWith("- ")).map((l) => parts(l)[0])).toEqual(["Kanalbau", "gesperrt ab 02.12.2026, 07:00"]);
  });
  it("an answer without a closure reads as before", async () => {
    serve([works({ id: "a" }), works({ id: "b" })]);
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 2 Baustellen:");
    expect((await data())["counts"]).toEqual({ entries: 2 });
  });
});

describe("no works, and the lamp's reason is works or a restriction (viafrei-api#599, the S36 on 28 December 2026)", () => {
  /** The S36's rows as answered: two sources, each stating the same restriction twice, with no place and no words of its own. */
  const restriction = (id: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
    ...recorded(), id, kind: "restriction", severity: "minor", road: "S36", directionText: null, headline: "Verkehrseinschränkung", headlineBy: "viafrei",
    subtitle: null, description: null, position: null, location: null, validity: { from: "2026-04-12T22:00:00Z", until: "2027-12-31T22:59:00Z" }, ...o,
  });
  const four = ["a", "b", "c", "d"].map((id) => restriction(id));
  /** The API as it answers: the works and the closures of the window are none, the restrictions those given; null: that read fails. */
  function serveKinds(restrictions: T.RoadSituation[] | null, lampReason = "narrowing", lampReasons: unknown[] = [], more = false): void {
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    const answer = (url: URL) => {
      const own = url.searchParams.get("kinds") === "restriction";
      if (own && restrictions === null) return problem(503, "unavailable");
      return HttpResponse.json({
        ...ex, data: { ...ex.data, situations: own ? restrictions : [], counts: [], lamp: "amber", lampReason, lampReasons },
        meta: { ...ex.meta, attribution: own ? [{ family: "works_sn", domain: "roads", text: "Sperrungen Sachsen: Freistaat Sachsen", licence: "dl-de/by-2-0" }] : [], page: { limit: 100, hasMore: own && more, nextCursor: null } },
      });
    };
    mockServer.use(...["getMotorwayConditions", "listRoadConditions", "listStateRoadConditions"].map((op) => rawHandlerFor(op, answer)));
  }
  const asked = () => calls.filter((c) => c.url.searchParams.get("kinds") === "restriction");

  it("names the restrictions of the window, the same one once, with their credit, in every language", async () => {
    serveKinds(four);
    const r = await call({ road: "S36", ...window, language: "de" });
    expect(textOf(r).split("\n").slice(0, 4)).toEqual([
      "Ampel Gelb: Baustelle oder Einschränkung.",
      "Im Zeitraum 30.11.2026–06.12.2026 ist keine Baustelle und keine Sperrung gemeldet.",
      "Im selben Zeitraum 1 Einschränkung:",
      "- S36: Verkehrseinschränkung · Ort nicht angegeben · 13.04.2026, 00:00 – 31.12.2027, 23:59",
    ]);
    expect(textOf(r)).toContain("Sperrungen Sachsen: Freistaat Sachsen");
    expect(r.structuredContent).toMatchObject({ counts: { entries: 0 }, events: [], restrictions: [{ id: four[0]!.id, kind: "restriction" }] });
    expect(r.structuredContent!["restrictions"]).toHaveLength(1);
    expect(asked()).toHaveLength(1);
    expect((await call({ road: "S36", ...window, limit: 1 })).structuredContent!["restrictions"]).toHaveLength(1);
    const banned = [restriction("x", { headline: "Durchfahrtsverbot für Lkw über 7,5 t", headlineBy: "publisher", subtitle: "Ortsdurchfahrt" }), ...four];
    serveKinds(banned);
    const said: string[] = [];
    for (const l of LANGUAGES) for (const limit of [undefined, 1]) said.push(textOf(await call({ road: "S36", ...window, language: l, ...(limit === undefined ? {} : { limit }) })).split("\n\n")[0]!);
    await pinned("closed-roads", said.join("\n\n"));
  });
  it("where the API holds more than were read the count is a lower bound, in every language", async () => {
    serveKinds([restriction("a"), restriction("b", { headline: "Durchfahrtsverbot", headlineBy: "publisher" })], undefined, undefined, true);
    const said: string[] = [];
    for (const language of LANGUAGES) for (const limit of [20, 1]) said.push(textOf(await call({ road: "S36", ...window, limit, language })).split("\n")[2]!);
    expect(said[0]).toBe("Im selben Zeitraum mindestens 2 Einschränkungen:");
    await pinned("closed-roads", said);
  });
  it("the notes under the answer are about the restrictions it shows", async () => {
    const lorry = restriction("x", { headline: "Durchfahrtsverbot", headlineBy: "publisher", workFacts: { remainingWidthM: null, maxWeightT: null, speedLimitKmh: null, hoursText: null, from: null, to: null, closedPaths: null, explanation: null, publisherPage: null } });
    serveKinds([restriction("a"), lorry]);
    const at = async (limit: number): Promise<string> => textOf(await call({ road: "S36", ...window, limit, language: "en" }));
    expect(await at(1)).not.toContain("none is published");
    expect(await at(2)).toContain("Where no width or no weight is stated, none is published");
  });
  it("around a place and in a Land too", async () => {
    serveKinds([restriction("a")]);
    for (const place of ["Hamburg-Altona", "Sachsen"]) {
      const r = await call({ place, ...window, language: "en" });
      expect(textOf(r)).toContain("\n1 restriction for the same days:\n- S36: ");
      expect(textOf(r)).toContain("Sperrungen Sachsen: Freistaat Sachsen");
      expect(r.structuredContent).toMatchObject({ restrictions: [{ id: "a" }] });
    }
    expect(asked().map((c) => [c.url.searchParams.get("radius_m"), c.url.searchParams.get("limit"), c.url.searchParams.get("from")])).toEqual([["5000", "100", window.from], [null, "100", window.from]]);
    expect(asked()).toHaveLength(2);
  });
  it("restrictions that could not be read are said, and the answer stands", async () => {
    serveKinds(null);
    const r = await call({ road: "S36", ...window, language: "de" });
    expect(textOf(r)).toContain("ist keine Baustelle und keine Sperrung gemeldet.\nEinschränkungen konnten gerade nicht mitgelesen werden; check_road_status nennt sie.");
    expect(r.structuredContent).toMatchObject({ restrictions: null });
    await pinned("closed-roads", await Promise.all(LANGUAGES.map(async (l) => textOf(await call({ road: "S36", ...window, language: l })).split("\n")[2])));
  });
  it("none held in the window, and nothing is said of them", async () => {
    serveKinds([restriction("a", { validity: { from: "2027-02-01T00:00:00Z", until: null } }), restriction("b", { kind: "hazard" })]);
    const r = await call({ road: "S36", ...window, language: "en" });
    expect(textOf(r)).not.toMatch(/for the same days|Freistaat/u);
    expect(r.structuredContent).toMatchObject({ restrictions: [] });
  });
  it("asked only where the lamp gives that reason, among others too, and the window holds no works", async () => {
    serveKinds(four, "warning");
    expect((await call({ road: "S36", ...window })).structuredContent).not.toHaveProperty("restrictions");
    serveKinds(four, "warning", [{ reason: "narrowing", lamp: "amber", count: 0 }]);
    await call({ road: "S36", ...window });
    expect(asked()).toHaveLength(0);
    serveKinds(four, "warning", [{ reason: "warning", lamp: "amber", count: 1 }, { reason: "narrowing", lamp: "amber", count: 4 }]);
    await call({ road: "S36", ...window });
    expect(asked()).toHaveLength(1);
    calls.length = 0;
    serve([works({ id: "a" })]);
    await call({ road: "A7", ...window });
    expect(asked()).toHaveLength(0);
  });
});

describe("the lamp's reasons in words", () => {
  it("each reason, as the lamp's sentence and as counted on a motorway, in every language", async () => {
    const reasons = ["road_closed", "ramp_closed", "safety", "bridge_closed", "long_jam", "jam", "warning", "narrowing"];
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    mockServer.use(handlerFor("getMotorwayConditions", () => HttpResponse.json({ ...ex, data: { ...ex.data, situations: [works({ road: "A7" })], lampReasons: reasons.map((reason) => ({ reason, lamp: "amber", count: 2 })) } })));
    const said: string[] = [];
    for (const l of LANGUAGES) {
      said.push(textOf(await call({ road: "A7", language: l }, "check_road_status")).split("\n").find((x) => x.startsWith("A7: "))!);
      said.push(...[...reasons, "weather_warning", "slippery", "limited_sight"].map((lampReason) => handlers.lampText({ lamp: "amber", lampReason }, l)));
    }
    expect(said[0]).toMatch(/, 2× Baustelle oder Einschränkung\.$/u);
    await pinned("closed-roads", said);
  });
});

describe("a site that is over by now", () => {
  const over = { validity: { from: "2026-11-20T06:00:00Z", until: "2026-11-30T08:00:00Z" } };
  it("is no site ahead: neither listed nor counted, by road and around a place", async () => {
    serve([closing(over), works({ id: "a" })]);
    for (const where of [{ road: "A7", place: undefined }, { road: undefined, place: "Hamburg-Altona" }]) {
      const r = await call({ ...where, ...window, language: "de" });
      expect(textOf(r)).toContain("Im Zeitraum 30.11.2026–06.12.2026 eine Baustelle:");
      expect(r.structuredContent).toMatchObject({ counts: { entries: 1 }, more: false });
      expect(textOf(r).match(/^- /gmu)).toHaveLength(1);
    }
  });
  it("a window of past days keeps what it held, said to be over", async () => {
    serve([closing(over), works({ id: "a", ...over })]);
    const t = textOf(await call({ road: "A7", from: "2026-11-23", to: "2026-11-29", language: "de" })).split("\n");
    expect(t[1]).toBe("Im Zeitraum 23.11.2026–29.11.2026 1 Sperrung und 1 Baustelle:");
    expect(t.filter((l) => l.startsWith("- ")).map((l) => parts(l)[0])).toEqual(["beendet", "beendet"]);
  });
});

describe("a window from a past day into the coming ones", () => {
  it("keeps what ended in it, said to be over, and counts it as what it was", async () => {
    const ended = { validity: { from: "2026-11-16T06:00:00Z", until: "2026-11-20T16:00:00Z" } };
    serve([closing(ended), works({ id: "a", ...ended })]);
    const r = await call({ road: "A7", from: "2026-11-15", to: "2026-12-06", language: "de" });
    const t = textOf(r).split("\n");
    expect(t[1]).toBe("Im Zeitraum 15.11.2026–06.12.2026 1 Sperrung und 1 Baustelle:");
    expect(t.filter((l) => l.startsWith("- ")).map((l) => parts(l)[0])).toEqual(["beendet", "beendet"]);
    expect(r.structuredContent).toMatchObject({ counts: { entries: 2, closed: 1, roadworks: 1 } });
  });
});

describe("a road's and a Land's closures, which the API lists under their own kind", () => {
  type Read = { rows: T.RoadSituation[]; lamp?: string; reason?: string; page?: Record<string, unknown>; counts?: number };
  /** Each read its own answer, by the kinds it asks. */
  function reads(by: Record<string, Read | "fails">): void {
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    const answer = (url: URL): Response => {
      const r = by[url.searchParams.get("kinds")!];
      if (r === undefined || r === "fails") return problem(503, "unavailable");
      const { lampReasons: _, ...d } = ex.data;
      return HttpResponse.json({ data: { ...d, situations: r.rows, counts: r.counts === undefined ? [] : [{ sourceFamily: "x", situations: r.counts }], lamp: r.lamp ?? "green", lampReason: r.reason ?? null }, meta: { ...ex.meta, page: { limit: 20, hasMore: false, nextCursor: null, ...r.page } } });
    };
    for (const op of ["getMotorwayConditions", "listStateRoadConditions"]) mockServer.use(rawHandlerFor(op, answer));
  }
  const now = { validity: { from: "2026-11-29T06:00:00Z", until: "2026-12-04T16:00:00Z" } };
  const many = (n: number, of: typeof works, id: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation[] => Array.from({ length: n }, (_, i) => of({ id: `${id}${i}`, headline: `${id}${i}`, ...now, ...o }));

  it("a closed road without roadworks is never an answer of none, by road and by Land", async () => {
    reads({ roadworks: { rows: [] }, closure: { rows: [closing(now)], lamp: "red", reason: "road_closed" } });
    const t = textOf(await call({ road: "A7", ...window, language: "de" })).split("\n");
    expect(t[0]).toMatch(/^Ampel Rot: Vollsperrung/u);
    expect(t.slice(1, 3)).toEqual(["Im Zeitraum 30.11.2026–06.12.2026 1 Sperrung:", expect.stringMatching(/^- gesperrt · Kanalbau/u)]);
    expect(textOf(await call({ place: "Bayern", ...window, language: "en" }))).toContain("1 closure for 2026-11-30–2026-12-06:");
  });
  it("none of either: said of both, in every language; the graver lamp of the works stays", async () => {
    reads({ roadworks: { rows: [] }, closure: { rows: [] } });
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(await head(l));
    expect(said[LANGUAGES.indexOf("en")]).toBe("No roadworks and no closures are reported for 2026-11-30–2026-12-06.");
    reads({ roadworks: { rows: [works()], lamp: "amber", reason: "narrowing" }, closure: { rows: [closing()] } });
    expect(textOf(await call({ road: "A7", ...window, language: "de" }))).toMatch(/^Ampel Gelb/u);
    await pinned("closed-roads", said);
  });
  it("closures that could not be read leave the works answered, and the answer says so, in every language", async () => {
    reads({ roadworks: { rows: [] }, closure: "fails" });
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 ist keine Baustelle gemeldet.");
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(textOf(await call({ road: "A7", ...window, language: l })).split("\n")[2]!);
    expect(said.every((x) => x.includes("check_road_status"))).toBe(true);
    await pinned("closed-roads", said);
  });
  it("the two take turns in a short list, the closures first; both counted whole", async () => {
    reads({ roadworks: { rows: many(3, works, "w") }, closure: { rows: many(2, closing, "c") } });
    const t = textOf(await call({ road: "A7", ...window, limit: 4, language: "de" })).split("\n");
    expect(t[1]).toBe("Im Zeitraum 30.11.2026–06.12.2026 2 Sperrungen und 3 Baustellen; hier die ersten 4:");
    expect(t.filter((l) => l.startsWith("- ")).map((l) => l.match(/ ([cw]\d) /u)?.[1])).toEqual(["c0", "w0", "c1", "w1"]);
    expect((await data({ limit: 5 }))["events"]).toHaveLength(5);
  });
  it("the counts of the two reads are one: exact by the API's counts, a ceiling by a page's total, a floor where one is unknown", async () => {
    const works2 = { rows: many(2, works, "w"), page: { hasMore: true } };
    const closed = { rows: many(1, closing, "c") };
    reads({ roadworks: { ...works2, counts: 40 }, closure: { ...closed, counts: 1 } });
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 41 Baustellen und Sperrungen, davon mindestens 1 Sperrung; hier die ersten 3:");
    reads({ roadworks: { ...works2, page: { hasMore: true, total: 20 } }, closure: closed });
    expect(await head("de")).toContain(" höchstens 21 Baustellen und Sperrungen, ");
    reads({ roadworks: { rows: many(2, works, "w"), counts: 2 }, closure: { ...closed, page: { hasMore: true, total: 9 } } });
    expect(await head("de")).toContain(" höchstens 11 Baustellen und Sperrungen, ");
    reads({ roadworks: { rows: many(2, works, "w"), counts: 2 }, closure: { ...closed, page: { hasMore: true } } });
    expect(await head("de")).toContain(" mindestens 4 Baustellen und Sperrungen, ");
  });
  const ended = { validity: { from: "2026-11-20T06:00:00Z", until: "2026-11-30T08:00:00Z" } };
  it("each read asks a whole page whatever the limit, and the list is cut after what is over is set aside", async () => {
    reads({ roadworks: { rows: [...many(3, works, "o", ended), ...many(3, works, "w")] }, closure: { rows: [...many(3, closing, "p", ended), ...many(2, closing, "c")] } });
    const t = textOf(await call({ road: "A7", ...window, limit: 2, language: "de" })).split("\n");
    expect(calls.filter((c) => c.operationId === "getMotorwayConditions").map((c) => c.url.searchParams.get("limit"))).toEqual(["100", "100"]);
    expect(t[1]).toBe("Im Zeitraum 30.11.2026–06.12.2026 2 Sperrungen und 3 Baustellen; hier die ersten 2:");
    expect(t.filter((l) => l.startsWith("- "))).toHaveLength(2);
  });
  it("entries read that are all over, and more not read, are never an answer of none", async () => {
    const old = { roadworks: { rows: many(1, works, "o", ended), counts: 53 }, closure: { rows: many(1, closing, "p", ended), counts: 4 } };
    const more = { page: { hasMore: true } };
    const said = "Im Zeitraum 30.11.2026–06.12.2026: Von den gelesenen Einträgen ist keiner mehr aktuell; es gibt weitere, die nicht gelesen wurden.";
    for (const [w, c] of [[more, more], [more, {}], [{}, more]] as const) {
      reads({ roadworks: { ...old.roadworks, ...w }, closure: { ...old.closure, ...c } });
      const r = await call({ road: "A7", ...window, limit: 1, language: "de" });
      expect(textOf(r).split("\n")[1]).toBe(said);
      expect(r.structuredContent).toMatchObject({ counts: null, more: true, events: [] });
    }
    const all: string[] = [];
    for (const l of LANGUAGES) all.push(await head(l));
    expect(new Set(all).size).toBe(LANGUAGES.length);
    // both read to the end: none is none
    reads({ roadworks: { rows: old.roadworks.rows }, closure: { rows: old.closure.rows } });
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 ist keine Baustelle und keine Sperrung gemeldet.");
    await pinned("closed-roads", all);
  });
  it("where some of the entries read are over, those not read may be too: their count is a ceiling", async () => {
    reads({ roadworks: { rows: [...many(1, works, "o", ended), works({ id: "w" })], counts: 43, page: { hasMore: true } }, closure: { rows: [] } });
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 höchstens 42 Baustellen; hier die ersten 1:");
  });
  it("a slow read of the closures is not waited for beyond the optional reads' time", async () => {
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    mockServer.use(rawHandlerFor("getMotorwayConditions", async (url) => {
      if (url.searchParams.get("kinds") === "closure") await new Promise((r) => { setTimeout(r, 3_000); });
      return HttpResponse.json({ data: { ...ex.data, situations: [works()], counts: [] }, meta: { ...ex.meta, page: { limit: 100, hasMore: false, nextCursor: null } } });
    }));
    const { client, close } = await connect({ optionalReadMs: 150 });
    const began = performance.now();
    try {
      const t = textOf((await client.callTool({ name: "find_roadworks_ahead", arguments: { road: "A7", ...window, language: "de" } })) as CallToolResult);
      expect(performance.now() - began).toBeLessThan(2_000);
      expect(t).toContain("eine Baustelle:");
      expect(t).toContain("Sperrungen konnten gerade nicht mitgelesen werden");
    } finally {
      await close();
    }
  });
  it("sites near a place come from a read of their own: the count is never below what is held", async () => {
    const near = many(5, closing, "n", { road: "A7", location: { lat: 48.24375, lon: 7.01625 } });
    const first = { rows: many(1, works, "w") };
    reads({ roadworks: { ...first, page: { hasMore: true } }, closure: { rows: [] }, "roadworks,closure": { rows: near } });
    const at = async (): Promise<string> => textOf(await call({ road: "A7", place: "Frankfurt am Main", ...window, limit: 1, language: "de" })).split("\n")[1]!;
    expect(await at()).toBe("Im Zeitraum 30.11.2026–06.12.2026 mindestens 6 Baustellen und Sperrungen, davon mindestens 5 Sperrungen; hier die ersten 1:");
    reads({ roadworks: { ...first, page: { hasMore: true }, counts: 2 }, closure: { rows: [] }, "roadworks,closure": { rows: near } });
    expect(await at()).toBe("Im Zeitraum 30.11.2026–06.12.2026 5 Sperrungen und 1 Baustelle; hier die ersten 1:");
  });
});

describe("Romanian counts", () => {
  it("\"de\" from 20 on, by the last two digits", () => {
    expect([1, 2, 19, 20, 43, 100, 101, 119, 120].map((n) => `${n} ${roDe(n)}x`)).toEqual(["1 x", "2 x", "19 x", "20 de x", "43 de x", "100 de x", "101 x", "119 x", "120 de x"]);
  });
  it("in the counts of warnings, trips and minutes, never in another language's", () => {
    const warning = {} as T.WeatherWarning;
    expect([19, 20].map((n) => unrankedLine("ro", 1, n, "E10").match(/cele .*?benzinării/u)?.[0])).toEqual(["cele 19 benzinării", "cele 20 de benzinării"]);
    expect(warningsHead("ro", "Wesel", Array.from({ length: 21 }, () => warning))).toContain("21 de notificări oficiale");
    expect(noWarning("ro", "Wesel", 0, 0)).toContain("24 de ore");
    expect(skippedNote("ro", 23)).toContain("23 de curse sar");
    expect(skippedNote("ro", 19)).toContain("19 curse sar");
    expect(skippedNote("en", 23)).not.toContain(" de ");
  });
  it("in the window's count", async () => {
    serve([works()], { page: { hasMore: true }, counts: [{ sourceFamily: "x", situations: 43 }] });
    expect(await head("ro")).toBe("43 de șantiere pentru 30.11.2026–06.12.2026; primele 1:");
  });
});

describe("the other lists of road entries", () => {
  it("roadworks graded as closing the road lead as a closure in the status by road and on the motorway; an accident stays one", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    vi.setSystemTime(now);
    const kinds = (s: T.RoadSituation): string[] => [roadEventLine(s, "de"), autobahnLine(s, "de", now)].map((l) => l.split(":")[0]!);
    expect(kinds(works({ severity: "road_closed" }))).toEqual(["• Sperrung", "• Sperrung"]);
    expect(kinds(works())).toEqual(["• Baustelle", "• Baustelle"]);
    expect(kinds(works({ kind: "accident", severity: "road_closed" }))).toEqual(["• Unfall", "• Unfall"]);
  });
});

describe("the counts of the other tools' data", () => {
  it("an entry past its end is no closure and no restriction there", async () => {
    const past = { validity: { from: "2026-11-01T06:00:00Z", until: "2026-11-30T08:00:00Z" } };
    const since = { validity: { from: "2026-11-01T06:00:00Z", until: null } };
    serve([closing({ id: "1", ...past }), works({ id: "2", ...past }), closing({ id: "3", ...since }), works({ id: "4", ...since })]);
    const counts = async (name: string, args: Record<string, unknown>): Promise<unknown> => (await call(args, name)).structuredContent!;
    expect(await counts("check_road_status", { place: "Hamburg-Altona" })).toMatchObject({ counts: { closed: 1, restricted: 1, over: 2, entries: 4 } });
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    const { roadWide: _, lampReasons: __, ...d } = ex.data;
    mockServer.use(handlerFor("getMotorwayConditions", () => HttpResponse.json({ data: { ...d, situations: [closing({ id: "1", ...past }), works({ id: "2", ...past }), closing({ id: "3", ...since }), works({ id: "4", ...since })] }, meta: { ...ex.meta, page: { limit: 100, hasMore: false, nextCursor: null } } })));
    expect(await counts("check_autobahn_traffic", { roads: ["A7"] })).toMatchObject({ byRoad: [{ counts: { closures: 1, closuresPlanned: 0, roadworks: 1 } }] });
  });
});

describe("an approximate position", () => {
  const lines = (s: T.RoadSituation, l: Language): string[] => [roadworksLine(s, l), situationLine(s, l), roadEventLine(s, l), autobahnLine(s, l, new Date())];
  it("is said once in every list's line, in every language; without the field, or false, nothing is said", async () => {
    for (const s of lines(works({ positionApproximate: true }), "de")) expect(s.match(/Lage ungefähr/gu), s).toHaveLength(1);
    expect(roadworksLine(works({ positionApproximate: true }), "en")).toBe(`${roadworksLine(works(), "en")} · position approximate`);
    expect(lines(works({ positionApproximate: false }), "de")).toEqual(lines(works(), "de"));
    expect(lines(works(), "de").join("\n")).not.toContain("ungefähr");
    const { distanceM: _, ...noDistance } = works({ positionApproximate: true });
    expect(situationLine(noDistance, "de")).toMatch(/[^·] · Lage ungefähr$/u);
    await pinned("closed-roads", LANGUAGES.map((l) => lines(works({ positionApproximate: true }), l)));
  });
  it("is said where a bare point stands for a jam or the closure behind the lamp", () => {
    const at = { headline: "", subtitle: null, description: null, location: { lat: 50.3, lon: 9.8 } };
    expect(closureWhere(closing({ ...at, positionApproximate: true }), "de")).toBe("bei 50.300, 9.800 (Lage ungefähr)");
    expect(closureWhere(closing(at), "de")).toBe("bei 50.300, 9.800");
    expect(jamHeadline({ lampReason: null }, [works({ ...at, kind: "jam", positionApproximate: true })], "en")).toBe("1 jam: at 50.300, 9.800 (position approximate).");
    expect(closureWhere(closing({ ...at, location: null, positionApproximate: true }), "de")).toBe("Ort nicht angegeben");
    // The town or the Land the API placed it in says more than nothing.
    expect(unnamedPlace(closing({ state: "03", town: null }), "en")).toBe("Lower Saxony, exact place not given");
    // The town is one near its junction, never the place itself.
    const near = { state: "03", town: { name: "Göttingen" } };
    expect([unnamedPlace(closing(near), "de"), unnamedPlace(closing(near), "en"), unnamedPlace(closing(near), "ro")]).toEqual(["in der Nähe von Göttingen, genauer Ort nicht angegeben", "near Göttingen, exact place not given", "în apropiere de Göttingen, locul exact neindicat"]);
    expect(unnamedPlace(closing({ state: "03" }), "ro")).toMatch(/, locul exact neindicat$/u);
    for (const none of [{ state: null }, { state: "99" }, { town: { name: " " } }]) expect(unnamedPlace(closing(none), "en")).toBe("place not given");
  });
  it("is in the data of all three tools where the API says it, and absent else", async () => {
    serve([works({ positionApproximate: true }), works({ id: "b" })]);
    const events = async (name: string, args: Record<string, unknown>): Promise<unknown[]> => ((await call(args, name)).structuredContent!["events"] as Record<string, unknown>[]).map((e) => e["positionApproximate"]);
    expect(await events("find_roadworks_ahead", { road: "A7", ...window })).toEqual([true, undefined]);
    expect(await events("check_road_status", { place: "Hamburg-Altona" })).toEqual([true, undefined]);
    expect(await events("check_autobahn_traffic", { roads: ["A7"] })).toEqual([true, undefined]);
  });
});
