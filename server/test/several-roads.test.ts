/**
 * check_autobahn_traffic over several roads (viafrei-api#599, production on 28 December 2026): asked for A1, A3 and A4
 * the text held 20 entries of the A1 and three of the A3, reached TOOL_RESULT_CHARS, and the A4 was missing without a
 * word. No road asked may be missing from the text.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, TOOL_RESULT_CHARS } from "../src/presentation.js";
import { lampNow, roadsInTurns, trafficKinds } from "../src/tools/handlers.js";
import { calls, exampleOf, handlerFor, mockServer, problem, rawHandlerFor } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-28T06:40:00Z")); });
afterEach(() => { vi.useRealTimers(); mockServer.resetHandlers(); calls.length = 0; });
afterAll(() => mockServer.close());

type Read = { situations: T.RoadSituation[]; hasMore?: boolean; data?: Partial<T.RoadConditionsData> };
const example = () => exampleOf<{ data: T.RoadConditionsData; meta: Record<string, unknown> }>("getMotorwayConditions");
/** A works entry as long as the road operator's are: some 350 characters a line. */
const LONG = `Zeitraum dieser Bauphase: Beginn: 13.01.25 um 09:00 Uhr Ende: 28.10.27 um 00:00 Uhr ${"Umleitung ".repeat(20)}`;
const works = (road: string, i: number, text: string): T.RoadSituation => {
  const { distanceM: _, ...row } = example().data.situations[0]!;
  return {
    ...row, id: `${road}-${i}`, kind: "roadworks", severity: "minor", road, headline: `${road} Ersatzneubau der Brücke Nummer ${i} zwischen zwei Anschlussstellen`, subtitle: null, directionText: "Bremen -> Osnabrück",
    description: text, validity: { from: "2026-08-03T04:00:00Z", until: "2027-02-26T17:00:00Z" }, delayMin: null,
  };
};
const some = (road: string, n: number, text = LONG): Read => ({ situations: Array.from({ length: n }, (_, i) => works(road, i, text)) });

function serve(roads: Record<string, Read>): void {
  mockServer.use(handlerFor("getMotorwayConditions", (url) => {
    const read = roads[url.pathname.split("/").at(-2)!];
    if (read === undefined) return problem(404, "not-found");
    const ex = example();
    return HttpResponse.json({ ...ex, data: { ...ex.data, lamp: "amber", lampReason: "narrowing", lampReasons: [], counts: [], ...read.data, situations: read.situations }, meta: { ...ex.meta, page: { limit: 20, hasMore: read.hasMore === true, nextCursor: null } } });
  }));
}
async function ask(args: Record<string, unknown>): Promise<{ text: string; body: string; r: CallToolResult }> {
  const { client, close } = await connect();
  try {
    const r = (await client.callTool({ name: "check_autobahn_traffic", arguments: { language: "de", ...args } })) as CallToolResult;
    const text = textOf(r);
    return { text, body: text.slice(0, text.lastIndexOf("\n\n")), r };
  } finally {
    await close();
  }
}
/** How many entries of a road the text lists. */
const listed = (text: string, road: string): number => text.split("\n").filter((l) => l.startsWith(`• Baustelle: ${road} `)).length;
const FIVE = ["A1", "A2", "A3", "A4", "A5"];

describe("several roads in one answer", () => {
  it("every road asked stands in one line first, and none is missing where the entries are long", async () => {
    serve({ A1: some("A1", 20), A3: some("A3", 20), A4: some("A4", 20) });
    const { body, r } = await ask({ roads: ["A1", "A3", "A4"] });
    expect(body.split("\n").slice(0, 3)).toEqual(["A1", "A3", "A4"].map((x) => `${x} — Kein Stau gemeldet. Ampel Gelb: Baustelle oder Einschränkung.`));
    expect(["A1", "A3", "A4"].map((x) => listed(body, x))).toEqual([7, 7, 6]);
    for (const [road, left] of [["A1", 13], ["A3", 13], ["A4", 14]] as const) expect(body).toContain(`\n… ${left} weitere Meldungen zur ${road}, hier nicht gelistet; eine Frage nur zur ${road} zeigt mehr.`);
    expect(body.length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    const data = r.structuredContent as { events: { road: string }[]; byRoad: Record<string, unknown>[] };
    expect(data.events.map((e) => e.road).join(" ")).toBe(Array.from({ length: 20 }, (_, i) => ["A1", "A3", "A4"][i % 3]).join(" "));
    expect(data.byRoad).toMatchObject([{ road: "A1", entriesListed: 7, more: true }, { road: "A3", entriesListed: 7, more: true }, { road: "A4", entriesListed: 6, more: true }]);
  });
  it("where the text is full before the limit, the roads are cut alike and each says what it leaves out", async () => {
    serve(Object.fromEntries(FIVE.map((x) => [x, { ...some(x, 50), hasMore: x === "A5" }])));
    const { body, text } = await ask({ roads: FIVE, limit: 50 });
    const n = FIVE.map((x) => listed(body, x));
    expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
    expect(Math.min(...n)).toBeGreaterThan(1);
    expect(body.length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    expect(body.length).toBeGreaterThan(TOOL_RESULT_CHARS - 500);
    expect(body).toContain(`… ${50 - n[0]!} weitere Meldungen zur A1`);
    expect(body).toContain(`… mindestens ${50 - n[4]!} weitere Meldungen zur A5`);
    expect(body.split("\n")).not.toContain("…");
    expect(text.slice(body.length)).toContain(" · Stand ");
  });
  it("a limit below the number of roads leaves no road out; a road without entries has its line alone, an unknown one its sentence", async () => {
    serve({ A1: some("A1", 3, "kurz"), A3: { situations: [] }, A4: some("A4", 1, "kurz") });
    const l = (await ask({ roads: ["A1", "A3", "A99", "A4"], limit: 1 })).body.split("\n");
    expect(l.slice(0, 4).map((x) => x.split(/[ :]/u)[0])).toEqual(["A1", "A3", "A99", "A4"]);
    expect(l[2]).toMatch(/^A99: keine bekannte Autobahnnummer/u);
    expect(l.slice(4)).toEqual(["", "A1:", expect.stringMatching(/^• Baustelle: A1 /u), "… 2 weitere Meldungen zur A1, hier nicht gelistet; eine Frage nur zur A1 zeigt mehr.", "", "A4:", "… 1 weitere Meldung zur A4, hier nicht gelistet; eine Frage nur zur A4 zeigt mehr."]);
  });
  it("the plans of a road count as its entries, and its figures head its part", async () => {
    const roadWide: T.RoadWide = { asOf: "2026-12-28T06:38:00Z", jams: 0, warnings: 0, closures: 1, roadworks: 2, police: { jams: 0, closures: 0, restrictions: 0, roadworks: 0, reports: 0 }, announced: { from: null, closures: 0, roadworks: 0, reports: 0 }, measured: null };
    const plannedNow = [{ where: "Grünpflege", window: { from: "2026-12-28T05:00:00Z", to: "2026-12-28T10:00:00Z" } }];
    serve({ A1: { ...some("A1", 1, "kurz"), data: { roadWide, plannedNow } }, A3: { situations: [], hasMore: true } });
    const l = (await ask({ roads: ["A1", "A3"] })).body.split("\n");
    expect(l[3]).toMatch(/^A1, gesamte Strecke: 0 Staus; /u);
    expect(l[5]).toMatch(/^• Arbeitsstelle kürzerer Dauer .* A1: Grünpflege/u);
    expect(l.slice(6)).toEqual(["", "A3:", "… mindestens 1 weitere Meldung zur A3, hier nicht gelistet; eine Frage nur zur A3 zeigt mehr."]);
  });
  it("beside a place each road's line counts its entries near it, and they lead its part; what is whole says no more is there", async () => {
    const near = { ...works("A3", 9, "kurz"), id: "near", headline: "A3 nahe Baustelle", distanceM: 900, location: { lat: 50.1, lon: 8.7 } };
    serve({ A1: some("A1", 1, "kurz"), A3: some("A3", 1, "kurz") });
    const ex = example();
    mockServer.use(handlerFor("listRoadConditions", () => HttpResponse.json({ ...ex, data: { ...ex.data, situations: [near], counts: [] }, meta: { ...ex.meta, page: { limit: 100, hasMore: false, nextCursor: null } } })));
    const { body, r } = await ask({ roads: ["A1", "A3"], lat: 50.1, lon: 8.7 });
    const l = body.split("\n");
    expect(l[0]).toBe("A1 — Kein Stau gemeldet. 0 Meldungen im Umkreis von 25 km, 1 auf der gesamten A1. Ampel Gelb: Baustelle oder Einschränkung.");
    expect(l[1]).toContain(" 1 Meldung im Umkreis von 25 km, 1 auf der gesamten A3. ");
    expect(l[l.indexOf("A3:") + 1]).toContain("A3 nahe Baustelle");
    expect((r.structuredContent as { byRoad: unknown[] }).byRoad).toMatchObject([{ entriesListed: 1, more: false }, { entriesListed: 2, more: false }]);
  });
  it("one road alone keeps its form and the whole limit", async () => {
    serve({ A1: some("A1", 20, "kurz") });
    const { body } = await ask({ roads: ["A1"] });
    expect(body.split("\n").slice(0, 2)).toEqual(["A1 — Kein Stau gemeldet.", "Ampel Gelb: Baustelle oder Einschränkung."]);
    expect(listed(body, "A1")).toBe(20);
    expect(body).not.toContain("nicht gelistet");
  });
  it("what is left out, in every language", async () => {
    serve({ A1: some("A1", 2, "kurz"), A3: { ...some("A3", 25, "kurz"), hasMore: true } });
    const said: string[] = [];
    for (const language of LANGUAGES) said.push(...(await ask({ roads: ["A1", "A3"], limit: 2, language })).body.split("\n").filter((l) => l.startsWith("…")));
    await pinned("several-roads", said);
  });
});

/** Another kind of entry on a road. */
const other = (road: string, id: string, kind: T.RoadSituation["kind"], headline: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({ ...works(road, 0, "kurz"), id, kind, headline, severity: "info", ...o });
const driver = (road: string): T.RoadSituation => other(road, `${road}-driver`, "hazard", "Falschfahrer");
const crash = (road: string): T.RoadSituation => other(road, `${road}-crash`, "accident", "Unfall");
const shut = (road: string): T.RoadSituation => other(road, `${road}-shut`, "closure", "Vollsperrung", { severity: "road_closed", closureScope: "carriageway" });
const jam = (road: string): T.RoadSituation => other(road, `${road}-jam`, "jam", "Stau", { severity: "minor" });
const short = (road: string, n: number, ...more: T.RoadSituation[]): Read => ({ situations: [...some(road, n, "kurz").situations, ...more] });
const ids = (r: CallToolResult): string[] => (r.structuredContent as { events: { id: string }[] }).events.map((e) => e.id);

describe("no limit hides a danger (viafrei-api#599)", () => {
  it("five roads, two with five roadworks and a wrong-way driver each: both drivers first, in the data and in the text", async () => {
    serve(Object.fromEntries(FIVE.map((x) => [x, ["A1", "A3"].includes(x) ? short(x, 5, driver(x)) : short(x, 5)])));
    const { body, r } = await ask({ roads: FIVE });
    expect(ids(r).slice(0, 5)).toEqual(["A1-driver", "A3-driver", "A2-0", "A4-0", "A5-0"]);
    expect(ids(r)).toHaveLength(20);
    const l = body.split("\n");
    for (const road of ["A1", "A3"]) expect(l[l.indexOf(`${road}:`) + 1]).toContain("Falschfahrer");
  });
  it("A1 and A3: the accident on the second road is listed at limits 1, 3 and 20", async () => {
    serve({ A1: short("A1", 5), A3: short("A3", 5, crash("A3")) });
    for (const [limit, first] of [[1, ["A3-crash"]], [3, ["A3-crash", "A1-0", "A1-1"]], [20, ["A3-crash", "A1-0", "A1-1", "A3-0"]]] as const) {
      const { body, r } = await ask({ roads: ["A1", "A3"], limit });
      expect(ids(r).slice(0, 4)).toEqual(first);
      expect(body).toContain("Unfall");
    }
  });
  it("a limit below the number of roads keeps the gravest: the closure of the A3, not a roadwork of the A1", async () => {
    serve({ A1: short("A1", 5), A3: short("A3", 5, shut("A3")) });
    const { body, r } = await ask({ roads: ["A1", "A3"], limit: 1 });
    expect(ids(r)).toEqual(["A3-shut"]);
    expect(body).toContain("\nA3:\n• Sperrung: Vollsperrung · ");
    expect(body).toContain("… 5 weitere Meldungen zur A1");
  });
  it("where the text is full before the limit, every danger still stands in it", async () => {
    serve(Object.fromEntries(FIVE.map((x) => [x, { situations: [...some(x, 20).situations, driver(x), crash(x)] }])));
    const { body } = await ask({ roads: FIVE, limit: 50 });
    expect(body.length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    expect(body.split("\n").filter((l) => l.includes("Falschfahrer"))).toHaveLength(5);
    expect(body.split("\n").filter((l) => l.startsWith("• Unfall"))).toHaveLength(5);
  });
  it("one road alone: a small limit cuts after the order, and the cursor goes through every entry once", async () => {
    serve({ A3: short("A3", 3, jam("A3"), shut("A3"), crash("A3"), driver("A3")) });
    const got: string[][] = [];
    let cursor: string | undefined;
    do {
      const { r } = await ask({ roads: ["A3"], limit: 2, ...(cursor === undefined ? {} : { cursor }) });
      got.push(ids(r));
      cursor = (r._meta as { nextCursor?: string } | undefined)?.nextCursor;
    } while (cursor !== undefined && got.length < 9);
    expect(got).toEqual([["A3-driver", "A3-crash"], ["A3-jam", "A3-shut"], ["A3-0", "A3-1"], ["A3-2"]]);
  });
  /** Serves the A3 by the API's paging (a cursor is an offset) and its kinds filter, and `near` around the place. */
  function servePaged(rows: T.RoadSituation[], near: T.RoadSituation[] = []): void {
    const answer = (of: T.RoadSituation[]) => (url: URL) => {
      const kinds = url.searchParams.get("kinds")?.split(",");
      const from = Number(url.searchParams.get("cursor") ?? 0);
      const limit = Number(url.searchParams.get("limit"));
      const held = of.filter((s) => kinds === undefined || kinds.includes(s.kind));
      const more = held.length > from + limit;
      const ex = example();
      return HttpResponse.json({ ...ex, data: { ...ex.data, counts: [], situations: held.slice(from, from + limit) }, meta: { ...ex.meta, page: { limit, hasMore: more, nextCursor: more ? String(from + limit) : null } } });
    };
    mockServer.use(rawHandlerFor("getMotorwayConditions", answer(rows)), rawHandlerFor("listRoadConditions", answer(near)));
  }
  /**
   * Every page's ids, to the last or to `most` pages: more than any list here has. A cursor that never ends (a mutant's)
   * is walked no further, and a page without a new entry ends the test: each page reads the road again, its memory grows
   * with the walk, and a walk outlives its test's time limit.
   */
  async function pages(args: Record<string, unknown>, most = 12): Promise<string[][]> {
    const got: string[][] = [];
    let cursor: string | undefined;
    do {
      const { r } = await ask({ roads: ["A3"], ...args, ...(cursor === undefined ? {} : { cursor }) });
      expect(r.isError).toBeUndefined();
      const page = ids(r);
      expect(page.some((id) => !got.flat().includes(id)), "a page brings something new").toBe(true);
      got.push(page);
      cursor = (r._meta as { nextCursor?: string } | undefined)?.nextCursor;
      vi.setSystemTime(Date.now() + 60_000);
    } while (cursor !== undefined && got.length < most);
    return got;
  }
  const PLACE = { lat: 50.1, lon: 8.7 };
  it("one road beside a place: every entry stands on one page, once, in one order, at limits 1, 2 and 5", async () => {
    const six = some("A3", 6, "kurz").situations;
    const near = [4, 5].map((i) => ({ ...six[i]!, distanceM: i * 100 }));
    servePaged([shut("A3"), ...six], near);
    const order = ["A3-4", "A3-5", "A3-shut", "A3-0", "A3-1", "A3-2", "A3-3"];
    for (const limit of [1, 2, 5]) {
      const got = await pages({ ...PLACE, limit });
      expect(got.flat()).toEqual(order);
      expect(got).toHaveLength(Math.ceil(7 / limit));
    }
  });
  it("more than the API's page holds: the dangers and the near entries beyond it lead, and come only once", async () => {
    const works104 = some("A3", 104, "kurz").situations;
    const rows = [...works104, driver("A3")];
    const near = [{ ...works104[102]!, distanceM: 50 }];
    servePaged(rows, near);
    const lead = ["A3-driver", "A3-102", "A3-0"];
    // Each page reads the road again: the small limits are walked to the end above, over a short list.
    for (const limit of [1, 2]) expect((await pages({ ...PLACE, limit }, 3)).flat().slice(0, 3)).toEqual(lead);
    for (const limit of [20, 50]) {
      const got = (await pages({ ...PLACE, limit })).flat();
      expect(got.slice(0, 3)).toEqual(lead);
      expect([...got].sort()).toEqual(rows.map((s) => s.id).sort());
    }
    expect((await pages({ limit: 50 })).flat()).toHaveLength(105);
  });
  it("a page whose order needs the dangers fails where they cannot be read, and a cursor made without them asks for none", async () => {
    const rows = some("A3", 104, "kurz").situations;
    let fails = false;
    const serveFailing = () => {
      servePaged([...rows, driver("A3")]);
      mockServer.use(rawHandlerFor("getMotorwayConditions", (url) => (fails && url.searchParams.get("kinds") !== null ? problem(503, "unavailable") : HttpResponse.json(paged(rows, url)))));
    };
    const paged = (of: T.RoadSituation[], url: URL) => {
      const from = Number(url.searchParams.get("cursor") ?? 0);
      const ex = example();
      const kinds = url.searchParams.get("kinds") !== null;
      return { ...ex, data: { ...ex.data, counts: [], situations: kinds ? [driver("A3")] : of.slice(from, from + 100) }, meta: { ...ex.meta, page: { limit: 100, hasMore: !kinds && from === 0, nextCursor: !kinds && from === 0 ? "100" : null } } };
    };
    serveFailing();
    const cursorOf = (r: CallToolResult): string => (r._meta as { nextCursor: string }).nextCursor;
    const first = cursorOf((await ask({ roads: ["A3"], limit: 2 })).r);
    fails = true;
    expect((await ask({ roads: ["A3"], limit: 2, cursor: first })).r.isError).toBe(true);
    const without = await ask({ roads: ["A3"], limit: 2 });
    expect(ids(without.r)).toEqual(["A3-0", "A3-1"]);
    calls.length = 0;
    expect(ids((await ask({ roads: ["A3"], limit: 2, cursor: cursorOf(without.r) })).r)).toEqual(["A3-2", "A3-3"]);
    expect(calls).toHaveLength(1);
  });
  it("one road whose entries fill the text: what does not stand in it is on the next page", async () => {
    servePaged(some("A3", 40).situations);
    const { body, r } = await ask({ roads: ["A3"], limit: 40 });
    expect(body.length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    expect(listed(body, "A3")).toBe(ids(r).length);
    expect(body.split("\n").at(-1)).toBe("… weitere Einträge auf der nächsten Seite.");
    expect((await pages({ limit: 40 })).flat()).toHaveLength(40);
  });
  it("a danger in other words than the lamp's leads the list, and the lamp keeps the API's rule", async () => {
    const say = (id: string, headline: string): T.RoadSituation => other("A3", id, "other", headline, { headlineBy: "publisher" });
    servePaged([jam("A3"), shut("A3"), say("calm", "Veranstaltung"), say("crash", "Schwerer Unfall"), say("people", "Personen auf Fahrbahn"), say("things", "Gegenstände auf der A3")]);
    expect((await pages({})).flat()).toEqual(["people", "things", "crash", "A3-jam", "A3-shut", "calm"]);
    expect(lampNow({ lamp: null, lampReason: null, situations: [say("people", "Personen auf Fahrbahn")] } as never, new Date()).lampReason).not.toBe("safety");
  });
  it("a danger is named by a whole word: no lane, hard shoulder or district pushes the full closure off a short list", async () => {
    const say = (headline: string): T.RoadSituation => other("A3", headline, "other", headline, { headlineBy: "publisher" });
    const calm = ["Nur ein Fahrstreifen auf der A3 frei", "Standstreifen auf 2 km nicht befahrbar", "Ortsteile auf der Westseite"];
    servePaged([...calm.map(say), shut("A3")]);
    expect((await pages({})).flat()).toEqual(["A3-shut", ...calm]);
    const dangers = ["Personen auf Fahrbahn", "Gegenstände auf der A3", "Fahrzeugteile auf der A3", "Ladungsteile auf dem linken Fahrstreifen", "Reifenteile auf dem Standstreifen", "Lkw-Reifen auf der Fahrbahn", "Tier auf der A3", "Falschfahrerin gemeldet"];
    servePaged([shut("A3"), ...dangers.map(say)]);
    expect((await pages({})).flat()).toEqual([...dangers, "A3-shut"]);
  });
  it("a cursor over several roads goes on in each of them", async () => {
    serve({ A1: short("A1", 5), A3: short("A3", 3, crash("A3")) });
    expect(ids((await ask({ roads: ["A1", "A3"], cursor: `0.3.${Math.floor(Date.now() / 1000).toString(36)}` })).r)).toEqual(["A1-3", "A3-2", "A1-4"]);
  });
  it("a danger beyond the page read is read on its own; where it cannot be, the answer says so in every language", async () => {
    const said: string[] = [];
    let fails = false;
    mockServer.use(rawHandlerFor("getMotorwayConditions", (url) => {
      const ex = example();
      const dangers = url.searchParams.get("kinds") !== null;
      if (dangers && fails) return problem(503, "unavailable");
      return HttpResponse.json({ ...ex, data: { ...ex.data, counts: [], situations: dangers ? [driver("A3")] : some("A3", 100, "kurz").situations }, meta: { ...ex.meta, page: { limit: 100, hasMore: !dangers, nextCursor: dangers ? null : "100" } } });
    }));
    for (const roads of [["A3"], ["A3", "A1"]]) expect(ids((await ask({ roads, limit: 1 })).r)).toEqual(["A3-driver"]);
    fails = true;
    for (const language of LANGUAGES) said.push((await ask({ roads: ["A3"], limit: 1, language })).body);
    await pinned("several-roads", said);
  });
  it("in a Land and around a position too", async () => {
    const ex = example();
    const land = exampleOf<{ data: T.RoadConditionsData; meta: Record<string, unknown> }>("listStateRoadConditions");
    const { situations } = short("A3", 5, driver("A3"));
    const page = { limit: 100, hasMore: false, nextCursor: null };
    mockServer.use(handlerFor("listStateRoadConditions", () => HttpResponse.json({ ...land, data: { ...land.data, situations, counts: [] }, meta: { ...land.meta, page } })),
      handlerFor("listRoadConditions", () => HttpResponse.json({ ...ex, data: { ...ex.data, situations, counts: [] }, meta: { ...ex.meta, page } })));
    for (const where of [{ land: "hessen" }, { lat: 50.1, lon: 8.7 }]) {
      const { r } = await ask({ ...where, limit: 1 });
      expect(ids(r)).toEqual(["A3-driver"]);
      expect(r.structuredContent).toMatchObject({ entriesListed: 1, more: true });
    }
  });
  it("a Land and a position say what they leave out, in every language, also where the text is full", async () => {
    const land = exampleOf<{ data: T.RoadConditionsData; meta: Record<string, unknown> }>("listStateRoadConditions");
    const said: string[] = [];
    const serveLand = (n: number, hasMore: boolean, text = "kurz") => mockServer.use(rawHandlerFor("listStateRoadConditions", (url) => HttpResponse.json({ ...land, data: { ...land.data, counts: [], situations: url.searchParams.get("kinds") === null ? some("A3", n, text).situations : [] }, meta: { ...land.meta, page: { limit: 100, hasMore, nextCursor: null } } })));
    const last = async (args: Record<string, unknown>): Promise<string> => (await ask({ land: "hessen", ...args })).body.split("\n").at(-1)!;
    for (const language of LANGUAGES) {
      serveLand(3, false);
      for (const limit of [1, 2]) said.push(await last({ limit, language }));
      serveLand(30, true);
      said.push(await last({ limit: 1, language }));
    }
    await pinned("several-roads", said);
    serveLand(2, false);
    expect(await last({ limit: 2 })).toMatch(/^• /u);
    serveLand(40, false, LONG);
    const { body, r } = await ask({ land: "hessen", limit: 40 });
    expect(ids(r)).toHaveLength(40);
    expect(body.split("\n").at(-1)).toMatch(new RegExp(`^… ${40 - listed(body, "A3")} weitere Meldungen, hier nicht gelistet`, "u"));
  });
});

describe("the order the roads' entries are taken in", () => {
  it("dangers of every road, each road's first, the gravest first, then rank by rank, the roads in turns", () => {
    expect(roadsInTurns([[7, 7, 7], [0, 7], [3, 4]])).toEqual([1, 2, 0, 2, 0, 1, 0]);
    expect(roadsInTurns([[7, 7], [4], [3, 3]])).toEqual([2, 1, 0, 2, 0]);
    expect(roadsInTurns([[1], [0, 0], [0, 1]])).toEqual([1, 2, 1, 0, 2]);
  });
  it("what only starts later is no road's first; no road, no entry", () => {
    expect(roadsInTurns([[8], [7, 7], []])).toEqual([1, 1, 0]);
    expect(roadsInTurns([])).toEqual([]);
  });
});

describe("the kinds the API is asked", () => {
  it("live traffic in the API's own words; all three are no filter", () => {
    expect(trafficKinds(undefined)).toBeUndefined();
    expect(trafficKinds(["roadworks", "warning", "closure"])).toBeUndefined();
    expect(trafficKinds(["closure"])).toEqual(["closure"]);
    expect(trafficKinds(["warning", "closure"])).toEqual(["jam", "accident", "hazard", "weather", "other", "closure"]);
  });
});
