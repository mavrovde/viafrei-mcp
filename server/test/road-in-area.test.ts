/**
 * check_road_status with a road and a Land, or a road and a place: the area is read page by page until it ends, so a
 * road whose reports stand on a later page is never "no report"; where the bound of the read comes first the answer
 * says so; and the lamp, the counts, the time and the credits are those of the asked road's rows, never the area's.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import * as handlers from "../src/tools/handlers.js";
import type * as T from "../src/api/types.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-22T12:00:00Z")); });
afterEach(() => { vi.useRealTimers(); mockServer.resetHandlers(); calls.length = 0; });
afterAll(() => mockServer.close());

const LANGS = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
const row = (o: Partial<T.RoadSituation>): T.RoadSituation => ({
  id: "s", kind: "roadworks", severity: "lane_closed", road: "B 10", direction: null, directionText: null, validity: { from: "2026-12-01T00:00:00Z", until: null },
  headline: "Baustelle", description: null, delayMin: null, lengthM: null, sourceFamily: "area_feed", ...o,
});
const credit = (family: string, domain = "roads") => ({ family, domain, text: `Credit ${family}`, licence: "CC BY 4.0" });
const fresh = (family: string, dataAsOf: string | null, o: Record<string, unknown> = {}) => ({ family, dataAsOf, staleAfterS: 900, stale: false, ...o });
const META = {
  asOf: "2026-10-05T08:00:00Z",
  attribution: [credit("area_feed"), credit("road_feed"), credit("gazetteer", "places")],
  freshness: [fresh("area_feed", "2026-10-05T08:00:00Z", { stale: true }), fresh("road_feed", "2026-12-22T11:55:00Z"), fresh("gazetteer", null, { staleAfterS: 9_007_199_254_740_991 })],
};
type AreaOp = "listStateRoadConditions" | "listRoadConditions";
const LAND = { op: "listStateRoadConditions" as AreaOp, args: { place: "Baden-Württemberg" } };
const POINT = { op: "listRoadConditions" as AreaOp, args: { lat: 48.78, lon: 9.18 } };

/** Serves the pages in turn by their cursor; with `endless` the last one again and again; `at` answers a page itself, where it gives an answer. */
function pages(op: AreaOp, list: T.RoadSituation[][], endless = false, own: (at: number) => Promise<Response | undefined> | Response | undefined = () => undefined, meta: Record<string, unknown> = META): void {
  mockServer.use(handlerFor(op, async (url) => {
    const at = Number(url.searchParams.get("cursor") ?? 0);
    const answer = await own(at);
    if (answer !== undefined) return answer;
    const hasMore = endless || at + 1 < list.length;
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>(op);
    return HttpResponse.json({
      data: { ...ex.data, lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 4 }, { reason: "jam", lamp: "amber", count: 9 }], situations: list[Math.min(at, list.length - 1)] },
      meta: { ...ex.meta, ...meta, page: { limit: 100, hasMore, nextCursor: hasMore ? String(at + 1) : null } },
    });
  }));
}
async function ask(args: Record<string, unknown>, tool = "check_road_status"): Promise<CallToolResult> {
  const { client, close } = await connect(tool === "slow" ? { pagedReadMs: 60 } : {});
  try {
    return (await client.callTool({ name: tool === "slow" ? "check_road_status" : tool, arguments: { language: "de", ...args } })) as CallToolResult;
  } finally {
    await close();
  }
}
const sc = (r: CallToolResult) => r.structuredContent as { lamp: string | null; counts: unknown; events: { id: string }[]; attribution: string };
const queries = (op: AreaOp) => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
const other = row({ id: "other", kind: "closure", severity: "road_closed" });
const b27 = row({ id: "b27", road: "B 27", sourceFamily: "road_feed", subtitle: "Fahrbahnerneuerung" });
const NO_REPORT = { de: "keine Meldung vor", en: "there is no traffic message", ru: "сообщений нет", bg: "няма съобщение", uk: "повідомлень немає", ro: "nu există nicio raportare", tr: "bildirim yok" };
const UNREAD = { de: "es gibt mehr, als gelesen wurden", en: "there are more than were read", ru: "их больше, чем прочитано", bg: "те са повече от прочетените", uk: "їх більше, ніж прочитано", ro: "sunt mai multe decât s-au citit", tr: "okunandan daha fazlası var" };

describe.each([["a Land", LAND], ["a place", POINT]])("a road in %s", (_name, area) => {
  const { op } = area;
  const args = { road: "B27", ...area.args };
  it("is found on a later page: the read goes on to the end, whatever limit lists", async () => {
    pages(op, [[other], [other, b27], [row({ id: "b27-2", road: "b27", sourceFamily: "road_feed" })]]);
    const r = await ask({ ...args, limit: 1 });
    expect(queries(op).map((q) => [q["limit"], q["road_class"], q["cursor"]])).toEqual([["100", "federal", undefined], ["100", "federal", "1"], ["100", "federal", "2"]]);
    expect(textOf(r)).toContain("- B 27: Baustelle · Fahrbahnerneuerung");
    expect(textOf(r)).not.toContain(NO_REPORT.de);
    expect(textOf(r)).toContain("\n… 1 weitere Meldung zu dieser Straße, hier nicht gelistet.");
    expect(sc(r).events.map((e) => e.id)).toEqual(["b27"]);
    expect(sc(r)).toMatchObject({ more: true, counts: { jams: 0, closed: 0, restricted: 2, entries: 2 } });
    expect(sc(await ask(args))).toMatchObject({ more: false, counts: { entries: 2 } });
  });

  it("speaks of the road's rows in its lamp, counts, time and credits, not of the area's", async () => {
    pages(op, [[other, b27]]);
    const r = await ask(args);
    expect(sc(r)).toMatchObject({ lamp: "amber", lampReason: "narrowing", counts: { jams: 0, closed: 0, restricted: 1, entries: 1 }, asOf: "2026-12-22T11:55:00Z" });
    expect(sc(r).attribution).toBe("Credit road_feed · Credit gazetteer");
    expect(textOf(r)).not.toContain("nicht gelistet");
    expect(textOf(r)).not.toContain(UNREAD.de);
  });

  it("without a row, read to the end: no report, no lamp, the time of the oldest live source, a stale one too", async () => {
    pages(op, [[other], [other]]);
    const r = await ask(args);
    expect(queries(op)).toHaveLength(2);
    expect(textOf(r)).toContain(NO_REPORT.de);
    expect(sc(r)).toMatchObject({ lamp: null, lampReason: null, more: false, events: [], counts: { jams: 0, closed: 0, restricted: 0, entries: 0 }, asOf: "2026-10-05T08:00:00Z" });
    expect(sc(r).attribution).toBe("Credit area_feed · Credit road_feed · Credit gazetteer");
  });

  it("a live source whose time is unknown leaves the answer undated, with a row and without one", async () => {
    const meta = { ...META, freshness: [fresh("area_feed", "2026-12-22T11:50:00Z"), fresh("road_feed", null)] };
    for (const list of [[other], [b27]]) {
      pages(op, [list], false, undefined, meta);
      const r = await ask(args);
      expect(r.structuredContent).not.toHaveProperty("asOf");
      expect(textOf(r)).not.toContain("Stand ");
    }
  });

  it("a row two sources state credits both", async () => {
    pages(op, [[other, { ...b27, alsoFrom: ["area_feed"] } as T.RoadSituation]]);
    expect(sc(await ask(args)).attribution).toBe("Credit area_feed · Credit road_feed · Credit gazetteer");
  });

  it("a later page that fails, or comes after the deadline, leaves what was read, said as not all", async () => {
    pages(op, [[other, b27], [], []], false, (at) => (at === 1 ? problem(503, "unavailable") : undefined));
    const failed = await ask(args);
    expect(failed.isError).toBeUndefined();
    expect(textOf(failed)).toContain("Fahrbahnerneuerung");
    expect(textOf(failed)).toContain("nur die ersten 2; ");
    expect(sc(failed)).toMatchObject({ more: true, counts: null, lamp: "amber" });
    vi.useRealTimers();
    // The later page is held until the answer is there, so only the deadline can have ended the read, however slow the machine.
    let release = (): void => undefined;
    const held = new Promise<void>((r) => { release = r; });
    pages(op, [[other, b27], [], []], false, async (at) => { if (at === 1) await held; return undefined; });
    const t0 = Date.now();
    const late = await ask(args, "slow").finally(release);
    // The setting's deadline, not the 8 s an answer has without one.
    expect(Date.now() - t0).toBeLessThan(5_000);
    expect(textOf(late)).toContain("Fahrbahnerneuerung");
    expect(textOf(late)).toContain("nur die ersten 2; ");
  });

  it("the first page's failure is the answer's", async () => {
    pages(op, [[b27]], false, () => problem(503, "unavailable"));
    expect((await ask(args)).isError).toBe(true);
  });

  it("a row that moved to the next page between two reads is counted once", async () => {
    pages(op, [[b27], [b27]]);
    expect(sc(await ask(args)).counts).toMatchObject({ entries: 1 });
  });

  it.each(LANGS)("the bound reached first is said, never \"no report\" (%s)", async (language) => {
    pages(op, [[other]], true);
    const none = await ask({ ...args, language });
    expect(queries(op)).toHaveLength(5);
    expect(textOf(none)).not.toContain(NO_REPORT[language]);
    expect(textOf(none)).toContain(UNREAD[language]);
    expect(textOf(none)).toContain(" 5 ");
    expect(sc(none)).toMatchObject({ lamp: null, counts: null, more: true, events: [] });
    pages(op, [[other, b27], [other]], true);
    const some = await ask({ ...args, language });
    expect(textOf(some)).toContain("Fahrbahnerneuerung");
    expect(textOf(some)).toContain(UNREAD[language]);
    expect(sc(some)).toMatchObject({ lamp: "amber", counts: null, more: true });
  });
});

describe("the read of an area for one road", () => {
  it.each([["A 8", "motorway"], ["B3", "federal"], ["L1025", "state"], ["S296", "state"]])("%s asks the class its letter names: %s", async (road, cls) => {
    pages(LAND.op, [[row({ road })]]);
    expect(sc(await ask({ ...LAND.args, road })).events).toHaveLength(1);
    expect(queries(LAND.op)).toEqual([expect.objectContaining({ road_class: cls })]);
  });
  it("without a road the area is one read with the asked limit, its lamp the API's", async () => {
    pages(LAND.op, [[other], [b27]]);
    const r = await ask({ ...LAND.args, limit: 3 });
    expect(queries(LAND.op)).toHaveLength(1);
    expect(queries(LAND.op)[0]).toMatchObject({ limit: "3" });
    expect(queries(LAND.op)[0]).not.toHaveProperty("road_class");
    expect(sc(r)).toMatchObject({ lamp: "red", more: true, asOf: META.asOf });
  });
  it("a row that names no source keeps every credit and the read's time", async () => {
    const { sourceFamily: _none, ...bare } = b27;
    pages(LAND.op, [[bare]]);
    expect(sc(await ask({ ...LAND.args, road: "B27" }))).toMatchObject({ asOf: META.asOf, attribution: "Credit area_feed · Credit road_feed · Credit gazetteer" });
  });
});

describe("the lamp of one road's rows", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const jam = (delayMin: number | null) => row({ kind: "jam", severity: "major", delayMin });
  const closure = row({ kind: "closure", severity: "road_closed" });
  const ramp = row({ kind: "closure", severity: "major", closureScope: "ramp" });
  const hazard = (o: Partial<T.RoadSituation>) => row({ kind: "hazard", severity: "info", ...o });
  it.each<[string, T.RoadSituation[], string | null, string | null]>([
    ["nothing", [], null, null],
    ["a closure", [jam(40), closure], "red", "road_closed"],
    ["a closure from tomorrow", [row({ kind: "closure", severity: "road_closed", validity: { from: "2026-12-23T00:00:00Z", until: null } })], null, null],
    ["a jam of 30 minutes over a ramp", [ramp, jam(30)], "red", "long_jam"],
    ["a jam of 29 minutes", [row({}), jam(29)], "amber", "jam"],
    ["a jam with no delay", [jam(null)], "amber", "jam"],
    ["a ramp over a jam", [jam(5), ramp], "amber", "ramp_closed"],
    ["a wrong-way driver", [hazard({ headline: "Falschfahrer unterwegs" })], "red", "safety"],
    ["an object, said in the description", [hazard({ headline: "Gefahr", description: "Gegenstände auf der Fahrbahn" })], "red", "safety"],
    ["an accident with the road closed, by its words", [row({ kind: "accident", severity: "major", headline: "Unfall", description: "Fahrbahn\nvoll   gesperrt" })], "red", "safety"],
    ["the road closed after an accident", [row({ kind: "other", severity: "info", headline: "Vollsperrung", description: "nach Unfall" })], "red", "safety"],
    ["an accident with a lane closed", [row({ kind: "accident", severity: "major", headline: "Unfall", description: "rechter Fahrstreifen gesperrt" })], "amber", "warning"],
    ["an umlaut written out", [hazard({ headline: "Fussgaenger auf der Fahrbahn" })], "red", "safety"],
    ["the same with its umlaut", [hazard({ headline: "Fußgänger auf der Fahrbahn" })], "red", "safety"],
    ["a danger on a message typed as works", [row({ headline: "Hindernis auf der Fahrbahn" })], "red", "safety"],
    ["a danger on a message typed as a restriction", [row({ kind: "restriction", headline: "Verlorene Ladung" })], "red", "safety"],
    ["the operator's works are works, whatever they say", [row({ sourceFamily: "autobahn", autobahnList: "warning", headline: "Hindernis auf der Fahrbahn" })], "amber", "narrowing"],
    ["the operator's hazard by its words", [hazard({ sourceFamily: "autobahn", autobahnList: "warning", headline: "Tiere auf der Autobahn" })], "red", "safety"],
    ["a message's jam with an object on the road", [row({ kind: "jam", severity: "minor", delayMin: 5, headline: "Stau, Gegenstände auf der Fahrbahn" })], "red", "safety"],
    ["the operator's jam is a jam", [row({ kind: "jam", sourceFamily: "autobahn", autobahnList: "warning", delayMin: 5, headline: "Gegenstände auf der Fahrbahn" })], "amber", "jam"],
    ["a hazard over works", [row({}), hazard({ headline: "Gefahr" })], "amber", "warning"],
    ["a restriction", [row({ kind: "restriction" })], "amber", "narrowing"],
  ])("%s", (_n, rows, lamp, lampReason) => {
    expect(handlers.rowsLamp(rows, now)).toEqual({ lamp, lampReason });
  });
});

describe("check_autobahn_traffic with roads and a place", () => {
  const { op, args } = POINT;
  const a3 = (id: string) => row({ id, road: "A3", distanceM: 900 });
  const traffic = async (language: string) => {
    const { client, close } = await connect();
    try {
      return textOf(await client.callTool({ name: "check_autobahn_traffic", arguments: { roads: ["A3"], ...args, language } }));
    } finally {
      await close();
    }
  };
  const FLOOR = { de: "Mindestens 1 Meldung im Umkreis", en: "At least 1 traffic message within", ru: "не менее 1", bg: "поне 1", uk: "щонайменше 1", ro: "Cel puțin 1", tr: "en az 1" };

  it("counts the road's reports of every page around the place", async () => {
    pages(op, [[row({ road: "A5" })], [a3("one")], [a3("two")]]);
    expect(await traffic("de")).toContain("2 Meldungen im Umkreis von 25 km, ");
    expect(queries(op).map((q) => q["cursor"])).toEqual([undefined, "1", "2"]);
  });

  it.each(LANGS)("the bound reached first: at least so many, or none among those read, never an exact count (%s)", async (language) => {
    pages(op, [[a3("one")]], true);
    const some = await traffic(language);
    expect(queries(op)).toHaveLength(5);
    expect(some).toContain(FLOOR[language]);
    expect(some).toContain(UNREAD[language]);
    pages(op, [[row({ road: "A5" })]], true);
    const none = await traffic(language);
    expect(none).toContain(UNREAD[language]);
    expect(none).toContain(" 5 ");
    expect(none).not.toMatch(/(?<!\d)0 |: 0,/u);
  });
});

describe("find_roadworks_ahead with a road and a place", () => {
  it("credits the sources of the sites near the place, and keeps them when a later page fails", async () => {
    const site = row({ id: "near", road: "A3", sourceFamily: "area_feed", subtitle: "Offenbach", location: { lat: 50.1, lon: 8.7 } });
    mockServer.use(handlerFor("listPlaces", () => { const ex = exampleOf<{ data: Record<string, unknown>[] }>("listPlaces"); return HttpResponse.json({ ...ex, data: [{ ...ex.data[0], name: "Frankfurt", location: { lat: 50.1, lon: 8.7 } }] }); }));
    mockServer.use(handlerFor("getMotorwayConditions", (url) => {
      const at = url.searchParams.get("cursor");
      if (at !== null) return problem(503, "unavailable");
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
      const near = url.searchParams.get("limit") === "100";
      return HttpResponse.json({ data: { ...ex.data, situations: [near ? site : row({ road: "A3", id: "far" })] }, meta: { ...ex.meta, ...META, attribution: [credit(near ? "area_feed" : "road_feed")], page: { limit: 20, hasMore: near, nextCursor: near ? "1" : null } } });
    }));
    const r = await ask({ road: "A3", place: "Frankfurt" }, "find_roadworks_ahead");
    expect(r.isError).toBeUndefined();
    expect(textOf(r)).toContain("Offenbach");
    expect(textOf(r)).toContain("Davon mindestens 1 ");
    expect(textOf(r)).toContain("Credit area_feed");
  });
});
