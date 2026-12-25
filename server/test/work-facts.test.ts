/**
 * The facts of a city's or Land's roadworks (API 2.28.0's workFacts, viafrei-api #546): each said in words in every
 * language, a value not published not said, hours as the hours of work, and the works that limit a vehicle first when a
 * vehicle is asked for.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { roadworksLine } from "../src/tools/handlers.js";
import { limitsFirst, workFactsData, workFactsMachine, workFactsText } from "../src/tools/work-facts.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

beforeAll(() => {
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

const NONE: T.WorkFacts = { remainingWidthM: null, maxWeightT: null, speedLimitKmh: null, hoursText: null, from: null, to: null, closedPaths: null, explanation: null, publisherPage: null };
const ALL: T.WorkFacts = {
  remainingWidthM: 2.75, maxWeightT: 3.5, speedLimitKmh: 30, hoursText: "Mo-Fr 21:00-5:00", from: "Am Markt", to: "Hafenstraße", closedPaths: ["carriageway", "footway", "cycleway", "bridleway"],
  explanation: "Neue „Leitung“\n im Gehweg", publisherPage: "https://alpha.example/a",
};
type Row = Pick<T.RoadSituation, "workFacts" | "lanes" | "lengthM">;
const row = (workFacts?: T.WorkFacts | null, o: Partial<Row> = {}): Row => ({ ...(workFacts === undefined ? {} : { workFacts }), lanes: { closed: 1, total: 2 }, lengthM: 909, ...o });
const german = (f: Partial<T.WorkFacts>, o: Partial<Row> = {}): string[] => workFactsText(row({ ...NONE, ...f }, { lanes: null, lengthM: null, ...o }), "de");

describe("the facts of roadworks", () => {
  it("in every language, each figure with its own unit", async () => {
    const done = (language: string, text: string): T.MessageTranslation => ({ state: "done", language, text, machine: true });
    await pinned("work-facts", LANGUAGES.map((l) => [l, ...workFactsText(row(ALL), l), ...workFactsText(row({ ...NONE, hoursText: "nachts", hoursTextTranslation: done(l, "HOURS"), explanation: "x", explanationTranslation: done(l, "WHY") }, { lanes: { closed: 1, total: null }, lengthM: null }), l)].join("\n  ")).join("\n"));
  });
  it("nothing published is not said, and a nought is no figure", () => {
    for (const f of [undefined, null]) {
      expect(workFactsText(row(f), "de")).toEqual([]);
      expect(workFactsData(row(f))).toEqual({});
    }
    expect(german({})).toEqual([]);
    expect(german({ remainingWidthM: 0, maxWeightT: 0, speedLimitKmh: 0, hoursText: " ", from: " ", explanation: "" }, { lanes: { closed: 0, total: 2 }, lengthM: 0 })).toEqual([]);
    expect(german({ from: "Markt 1" })).toEqual(["bei Markt 1"]);
    expect(german({ to: " Markt 1 " })).toEqual(["bei Markt 1"]);
    expect(new Set(LANGUAGES.map((l) => workFactsText(row({ ...NONE, from: "Markt 1" }, { lanes: null, lengthM: null }), l)[0]!.replace("Markt 1", "").trim()))).toEqual(new Set(["bei", "at", "у", "при", "біля", "la", "yakınında"]));
    expect(german({ remainingWidthM: 3.256, hoursText: " nachts " })).toEqual(["Restbreite 3,26 m", "Arbeitszeiten laut Herausgeber: „nachts“"]);
    expect(workFactsText({ workFacts: NONE, lengthM: null }, "de")).toEqual([]);
  });
  it("a long explanation is cut in the line and whole in the data", () => {
    const explanation = `${"Wort ".repeat(39)}Wort2 Ende.`;
    expect(explanation.slice(0, 200)).toHaveLength(200);
    expect(german({ explanation })).toEqual([`Erläuterung: „${"Wort ".repeat(39).trim()} …“`]);
    expect(german({ explanation: "ä".repeat(200) })).toEqual([`Erläuterung: „${"ä".repeat(200)}“`]);
    expect(workFactsData(row({ ...ALL, explanation }))).toEqual({ works: {
      remainingWidthM: 2.75, maxWeightT: 3.5, speedLimitKmh: 30, lanesClosed: 1, lanesTotal: 2, closedPaths: ALL.closedPaths, stretchFrom: "Am Markt", stretchTo: "Hafenstraße",
      hoursOfWork: "Mo-Fr 21:00-5:00", explanation, publisherPage: "https://alpha.example/a",
    } });
    expect(workFactsData(row(NONE, { lanes: null }))).toMatchObject({ works: { lanesClosed: null, lanesTotal: null } });
  });
  it("a machine's translation of either text is told to the list", () => {
    const t = (machine: boolean): T.MessageTranslation => ({ state: "done", language: "en", text: "x", machine });
    expect(workFactsMachine(row({ ...NONE, hoursTextTranslation: t(true) }), "en")).toBe(true);
    expect(workFactsMachine(row({ ...NONE, explanationTranslation: t(true) }), "en")).toBe(true);
    expect(workFactsMachine(row({ ...NONE, explanationTranslation: t(false), hoursTextTranslation: t(false) }), "en")).toBe(false);
    expect([undefined, null].map((f) => workFactsMachine(row(f), "en"))).toEqual([false, false]);
  });
  it("the works that limit width or weight come first, both parts in their own order", () => {
    const rows = [["a", {}], ["b", { maxWeightT: 30 }], ["c", { speedLimitKmh: 30 }], ["d", { remainingWidthM: 3 }]].map(([id, f]) => ({ id, workFacts: { ...NONE, ...(f as object) } }));
    expect(limitsFirst([{ id: "z", workFacts: null }, ...rows, { id: "y" }]).map((x) => x.id)).toEqual(["b", "d", "z", "a", "c", "y"]);
  });
});

type Body = { data: { situations: Record<string, unknown>[] } & Record<string, unknown>; meta: Record<string, unknown> };
async function ask(args: Record<string, unknown>) {
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: "check_road_status", arguments: { lat: 52.52, lon: 13.405, ...args } });
    return { text: textOf(r), data: r.structuredContent as { events: Record<string, unknown>[] } };
  } finally {
    await close();
  }
}
describe("check_road_status near a place", () => {
  const example = exampleOf<Body>("listRoadConditions");
  const base = { ...example.data.situations[0]!, kind: "roadworks", severity: "low", road: null, delayMin: null, lengthM: null, lanes: null, closureScope: null, blocked: false };
  const serve = (): void => mockServer.use(handlerFor("listRoadConditions", () => HttpResponse.json({
    data: { ...example.data, situations: [{ ...base, id: "plain" }, { ...base, id: "narrow", workFacts: { ...NONE, remainingWidthM: 3, hoursText: "nachts", hoursTextTranslation: { state: "done", language: "en", text: "at night", machine: true } } }] },
    meta: { ...example.meta, page: { limit: 100, hasMore: false, nextCursor: null } },
  })));
  it("says the facts in the row, in the order published; a lorry's question has the limited works first", async () => {
    serve();
    const plain = await ask({ language: "en" });
    expect(plain.data.events.map((e) => e["id"])).toEqual(["plain", "narrow"]);
    expect(plain.text).toContain("3 m of width left · hours of work as published: \"at night\"");
    expect(plain.text).toContain("Entries in English are machine translations");
    expect(plain.data.events[1]).toMatchObject({ works: { remainingWidthM: 3, hoursOfWork: "nachts" } });
    expect(plain.data.events[0]).not.toHaveProperty("works");
    serve();
    const lorry = await ask({ language: "en", vehicle: "lorry" });
    expect(lorry.data.events.map((e) => e["id"])).toEqual(["narrow", "plain"]);
    expect(lorry.text.split("\n").find((l) => l.startsWith("- "))).toContain("3 m of width left");
  });
  it("find_roadworks_ahead's line says them before the dates", () => {
    expect(roadworksLine({ ...base, id: "x", validity: { from: null, until: null }, workFacts: { ...NONE, maxWeightT: 3.5 } } as unknown as T.RoadSituation, "de")).toMatch(/ · höchstens 3,5 t · ohne Zeitangabe/u);
  });
});
