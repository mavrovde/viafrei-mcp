/**
 * A closed road is said to be closed wherever a road entry is listed, and an approximate position to be approximate
 * (viafrei-api#599, #598). From API 2.33.0 on the works that close a road stand among the roadworks ahead of a place,
 * each under its own kind; an answer of 2.32.0, which has neither, reads as before.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import * as handlers from "../src/tools/handlers.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { credited } from "./credited.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

const roadworksLine = credited(handlers.roadworksLine);
const situationLine = credited(handlers.situationLine);
const roadEventLine = credited(handlers.roadEventLine);
const autobahnLine = credited(handlers.autobahnLine);
const closureWhere = credited(handlers.closureWhere);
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
  it("the line says closed first, with the publisher's words, place and dates as of any site, in every language", async () => {
    expect(roadworksLine(works(), "de")).toMatch(/^- Kanalbau · Beispielweg.* · 02\.12\.2026, 07:00 – 04\.12\.2026, 17:00 · 1,2 km$/u);
    expect(roadworksLine(closing(), "de")).toBe(roadworksLine(works(), "de").replace("- ", "- gesperrt · "));
    expect(roadworksLine(closing(), "en")).toBe(roadworksLine(works(), "en").replace("- ", "- closed · "));
    await pinned("closed-roads", LANGUAGES.map((l) => roadworksLine(closing(), l)));
  });
  it("ViaFrei's word for the works does not hide it; a headline that says it is not doubled", () => {
    expect(parts(roadworksLine(closing({ headline: "Baustelle", headlineBy: "viafrei" }), "de")).slice(0, 2)).toEqual(["gesperrt", "Baustelle"]);
    expect(parts(roadworksLine(closing({ headline: "Vollsperrung wegen Kanalbau" }), "de"))[0]).toBe("Vollsperrung wegen Kanalbau");
    expect(parts(roadworksLine(closing({ headline: "" }), "en"))[0]).toBe("Closure (Sperrung)");
  });
  it("a ramp's closure is the ramp's, and roadworks graded as closing the road close it", () => {
    expect(parts(roadworksLine(closing({ closureScope: "ramp" }), "de"))[0]).toBe("Anschlussstelle gesperrt");
    expect(parts(roadworksLine(works({ severity: "road_closed" }), "de"))[0]).toBe("gesperrt");
  });
  it("a phase still to come closes the road, one that is over does not", () => {
    const phase = (state: T.WordsPhase["state"], from: string, until: string): Partial<T.RoadSituation> => ({ validity: { from: "2026-11-01T06:00:00Z", until: "2027-02-01T06:00:00Z" }, wordsPhase: { from, until, state } });
    expect(parts(roadworksLine(closing(phase("not_begun", "2026-12-02T06:00:00Z", "2026-12-03T06:00:00Z")), "de"))[0]).toBe("gesperrt");
    expect(parts(roadworksLine(closing(phase("ended", "2026-11-02T06:00:00Z", "2026-11-03T06:00:00Z")), "de"))[0]).toBe("Kanalbau");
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
    expect(t.filter((l) => l.startsWith("- ")).map((l) => parts(l)[0])).toEqual(["Kanalbau", "gesperrt"]);
  });
  it("an answer without a closure reads as before", async () => {
    serve([works({ id: "a" }), works({ id: "b" })]);
    expect(await head("de")).toBe("Im Zeitraum 30.11.2026–06.12.2026 2 Baustellen:");
    expect((await data())["counts"]).toEqual({ entries: 2 });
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
  });
  it("is in the data of all three tools where the API says it, and absent else", async () => {
    serve([works({ positionApproximate: true }), works({ id: "b" })]);
    const events = async (name: string, args: Record<string, unknown>): Promise<unknown[]> => ((await call(args, name)).structuredContent!["events"] as Record<string, unknown>[]).map((e) => e["positionApproximate"]);
    expect(await events("find_roadworks_ahead", { road: "A7", ...window })).toEqual([true, undefined]);
    expect(await events("check_road_status", { place: "Hamburg-Altona" })).toEqual([true, undefined]);
    expect(await events("check_autobahn_traffic", { roads: ["A7"] })).toEqual([true, undefined]);
  });
});
