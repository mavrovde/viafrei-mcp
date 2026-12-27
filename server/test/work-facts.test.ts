/**
 * The facts of a city's or Land's roadworks (API 2.28.0's workFacts, viafrei-api #546): each said in words in every
 * language, a value not published not said, hours as the hours of work, and the works that limit a vehicle first when a
 * vehicle is asked for.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import type * as T from "../src/api/types.js";
import { berlinDateTime, LANGUAGES } from "../src/presentation.js";
import { roadworksLine, situationLine } from "../src/tools/handlers.js";
import { forVehicle, limitsUnsaid, nearestM, sectionsData, sectionsText, worksNow, workFactsData, workFactsMachine, workFactsText } from "../src/tools/work-facts.js";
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
      expect(workFactsText(row(f, { lanes: null }), "de")).toEqual([]);
      expect(workFactsText(row(f, { lanes: { closed: null, total: 2 } }), "de")).toEqual([]);
      expect(workFactsData(row(f, { lanes: null }))).toEqual({});
      // closed lanes are said where the publisher states nothing else
      expect(workFactsText(row(f), "de")).toEqual(["gesperrte Fahrstreifen: 1 von 2", "909 m lang"]);
      expect(workFactsText(row(f, { lanes: { closed: 1, total: 1 }, lengthM: 0 }), "en")).toEqual(["lanes closed: 1 of 1"]);
      expect(workFactsData(row(f))).toMatchObject({ works: { lanesClosed: 1, lanesTotal: 2, remainingWidthM: null, publisherPage: null } });
    }
    expect(german({})).toEqual([]);
    expect(german({ remainingWidthM: 0, maxWeightT: 0, speedLimitKmh: 0, hoursText: " ", from: " ", explanation: "" }, { lanes: { closed: 0, total: 2 }, lengthM: 0 })).toEqual([]);
    expect(german({ from: "Markt 1" })).toEqual(["bei Markt 1"]);
    expect(german({ to: " Markt 1 " })).toEqual(["bei Markt 1"]);
    expect(german({ from: "Markt 1", to: " Markt 1 " })).toEqual(["bei Markt 1"]);
    expect(new Set(LANGUAGES.map((l) => workFactsText(row({ ...NONE, from: "Markt 1" }, { lanes: null, lengthM: null }), l)[0]!.replace("Markt 1", "").trim()))).toEqual(new Set(["bei", "at", "у", "при", "біля", "la", "yakınında"]));
    expect(german({ remainingWidthM: 3.256, hoursText: " nachts " })).toEqual(["Restbreite 3,26 m", "Arbeitszeiten laut Herausgeber: „nachts“"]);
    expect(workFactsText({ workFacts: NONE, lengthM: null }, "de")).toEqual([]);
  });
  it("sections are told once, those alike with their number, with what differs between them", () => {
    const own = { from: "2025-05-15T22:00:00Z", until: "2027-07-31T22:00:00Z" };
    const sec = (id: string, o: Partial<T.RoadSection> = {}): T.RoadSection => ({ id, kind: "closure", severity: "road_closed", validity: own, location: { lat: 52.5, lon: 12.3 }, distanceM: 600, place: "L96, 761 m", lanes: { closed: 1, total: 1 }, lengthM: 761, ...o });
    const later = { from: "2025-11-23T23:00:00Z", until: own.until };
    const sections = [sec("a"), sec("b"), sec("c", { kind: "roadworks", validity: later, lanes: { closed: 0, total: 1 }, lengthM: 232, distanceM: 900 }), sec("d", { kind: "roadworks", lanes: null, lengthM: null, place: "Mühlenstraße" }), sec("e", { kind: "roadworks", lanes: null, lengthM: 80, workFacts: null })];
    const said = (list: T.RoadSection[] | undefined, l: "de" | "en" = "de") => sectionsText({ kind: "closure", validity: own, ...(list === undefined ? {} : { sections: list }) }, l, new Date("2026-12-25T12:00:00Z"), (v) => `T${v.from!.slice(0, 10)}`, (m) => `${m} m weg`);
    expect(said(sections)).toEqual(["5 Abschnitte: 2 × gesperrt, gesperrte Fahrstreifen: 1 von 1, 761 m lang, 600 m weg; nicht voll gesperrt, 232 m lang, T2025-11-23, 900 m weg; Mühlenstraße, nicht voll gesperrt, 600 m weg; nicht voll gesperrt, 80 m lang, 600 m weg"]);
    expect(said(sections.slice(0, 2), "en")).toEqual(["2 sections (all: L96, 761 m, lanes closed: 1 of 1, 761 m long): 2 × 600 m weg"]);
    expect(said([sec("a", { validity: { ...own, until: null } }), sec("b")])[0]).toContain("T2025-05-15");
    expect(said([sec("a"), sec("b", { place: "L96, 80 m", lengthM: 80, distanceM: 40 }), sec("c", { place: null })])).toEqual(["3 Abschnitte (alle: gesperrte Fahrstreifen: 1 von 1): 2 × 761 m lang, 600 m weg; 80 m lang, 40 m weg"]);
    expect([nearestM({}), nearestM({ distanceM: 9 }), nearestM({ distanceM: 600, sections: [sec("a"), sec("b", { distanceM: 40 })] })]).toEqual([undefined, 9, 40]);
    expect([said(undefined), said([sec("a")])]).toEqual([[], []]);
    expect(new Set(LANGUAGES.map((l) => said(sections, l as "de")[0])).size).toBe(LANGUAGES.length);
    expect(sectionsData({})).toEqual({});
    expect(sectionsData({ sections })["sections"]).toHaveLength(5);
    expect((sectionsData({ sections })["sections"] as unknown[])[2]).toEqual({ id: "c", kind: "roadworks", severity: "road_closed", place: "L96, 761 m", ...later, distanceM: 900, lengthM: 232, lanesClosed: 0, lanesTotal: 1, works: expect.objectContaining({ lanesClosed: 0 }) });
    expect((sectionsData({ sections })["sections"] as unknown[])[3]).toMatchObject({ lanesClosed: null, lanesTotal: null, lengthM: null });
    expect(workFactsMachine({ sections: [sec("a", { workFacts: { ...NONE, hoursTextTranslation: { state: "done", language: "en", text: "x", machine: true } } })] }, "en")).toBe(true);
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
  it("the note on what is not said: under a list with facts of works alone, in every language its own", () => {
    for (const rows of [[], [{}], [{ workFacts: null }]]) expect(limitsUnsaid(rows, "de")).toEqual([]);
    expect(limitsUnsaid([{}, { workFacts: NONE }], "de")).toEqual(["Wo keine Breite oder kein Gewicht steht, ist nichts veröffentlicht; eine Grenze kann es trotzdem geben."]);
    expect(new Set(LANGUAGES.map((l) => limitsUnsaid([{ workFacts: NONE }], l)[0]!.length > 40 && limitsUnsaid([{ workFacts: NONE }], l)[0])).size).toBe(7);
  });
  it("what the works close is closed now only while they last", async () => {
    const f = { ...NONE, closedPaths: ["carriageway", "footway", "cycleway"] };
    const at = (from: string | null, until: string | null, wordsPhase?: T.WordsPhase): string => worksNow({ validity: { from, until }, ...(wordsPhase === undefined ? {} : { wordsPhase }) }, new Date("2026-03-30T00:00:00Z"));
    expect([at(null, null), at("2026-03-30T00:00:00Z", "2026-03-30T00:00:01Z"), at("2026-03-30T00:00:01Z", null), at(null, "2026-03-30T00:00:00Z")]).toEqual(["now", "now", "to_come", "over"]);
    const phase = (state: T.WordsPhase["state"]): T.WordsPhase => ({ from: null, until: null, state });
    expect([at(null, null, phase("not_begun")), at(null, null, phase("ended")), at(null, null, phase("in_force"))]).toEqual(["to_come", "over", "now"]);
    expect(workFactsText(row({ ...f, maxWeightT: 3 }, { lengthM: null }), "de", "over")).toEqual(["höchstens 3 t"]);
    await pinned("work-paths", LANGUAGES.map((l) => workFactsText(row(f, { lanes: null, lengthM: null }), l, "to_come").join(" · ")).join("\n"));
  });
  it("a vehicle's list: closures and jams, then the works that limit width or weight, then the rest, each part in its own order", () => {
    type Listed = { id: unknown; workFacts?: T.WorkFacts | null };
    const rows: Listed[] = [["a", {}], ["b", { maxWeightT: 30 }], ["c", { speedLimitKmh: 30 }], ["d", { remainingWidthM: 3 }]].map(([id, f]) => ({ id, workFacts: { ...NONE, ...(f as object) } }));
    expect(forVehicle<Listed>([{ id: "z", workFacts: null }, ...rows, { id: "y" }], () => false).map((x) => x.id)).toEqual(["b", "d", "z", "a", "c", "y"]);
    expect(forVehicle<Listed>([...rows, { id: "y" }], (x) => ["y", "d"].includes(x.id as string)).map((x) => x.id)).toEqual(["d", "y", "b", "a", "c"]);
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
  it("a closed bridge and a jam stay before the limited works, also in a short list; the note stands once", async () => {
    const limited = ["l1", "l2", "l3"].map((id) => ({ ...base, id, workFacts: { ...NONE, maxWeightT: 7.5 } }));
    const rows = [...limited, { ...base, id: "bridge", kind: "closure", closureScope: "carriageway", blocked: true }, { ...base, id: "jam", kind: "jam" }];
    mockServer.use(handlerFor("listRoadConditions", () => HttpResponse.json({ data: { ...example.data, situations: rows }, meta: { ...example.meta, page: { limit: 100, hasMore: false, nextCursor: null } } })));
    const a = await ask({ language: "de", vehicle: "lorry", limit: 3 });
    expect(a.data.events.map((e) => e["id"])).toEqual(["bridge", "jam", "l1"]);
    expect(a.text.split("Wo keine Breite oder kein Gewicht steht")).toHaveLength(2);
    mockServer.use(handlerFor("listRoadConditions", () => HttpResponse.json({ data: { ...example.data, situations: [base] }, meta: { ...example.meta, page: { limit: 100, hasMore: false, nextCursor: null } } })));
    expect((await ask({ language: "de" })).text).not.toContain("Wo keine Breite");
  });
  it("a closure begun since the API's read is red in the answer, also from a later page", async () => {
    const begun = { ...base, id: "begun", kind: "closure", severity: "road_closed", closureScope: "carriageway", blocked: true, validity: { from: new Date(Date.now() - 60_000).toISOString(), until: null } };
    const written = new Date(Date.now() - 300_000).toISOString();
    const page = (situations: object[], nextCursor: string | null) => HttpResponse.json({ data: { ...example.data, lamp: "green", lampReason: null, lampReasons: [], situations }, meta: { ...example.meta, generatedAt: written, freshness: [], page: { limit: 100, hasMore: nextCursor !== null, nextCursor } } });
    mockServer.use(handlerFor("listRoadConditions", () => page([begun], null)));
    const one = await ask({ language: "de" });
    expect(one.data).toMatchObject({ lamp: "red" });
    mockServer.use(handlerFor("listRoadConditions", (url) => (url.searchParams.has("cursor") ? page([begun], null) : page([base], "next"))));
    const { client, close } = await connect();
    try {
      const r = await client.callTool({ name: "find_roadworks_ahead", arguments: { place: "Musterstadt", language: "de" } });
      expect(textOf(r)).toContain("Ampel Rot");
    } finally {
      await close();
    }
  });
  it("works still to come are said as planned from their start, and what they close as to be closed", () => {
    const s = { ...base, id: "x", validity: { from: "2026-04-10T06:00:00Z", until: "2026-05-01T06:00:00Z" }, workFacts: { ...NONE, closedPaths: ["carriageway"] } } as unknown as T.RoadSituation;
    expect(situationLine(s, "de")).toContain("Fahrbahn wird gesperrt · geplant ab 10.04.2026, 08:00 bis 01.05.2026, 08:00");
    expect(roadworksLine(s, "de")).toContain("Fahrbahn wird gesperrt · 10.04.2026, 08:00 – 01.05.2026, 08:00");
    expect(new Set(LANGUAGES.map((l) => situationLine({ ...s, workFacts: null }, l))).size).toBe(7);
    // a closure still to come says its start once, in every language
    for (const l of LANGUAGES) {
      const closure = situationLine({ ...s, workFacts: null, kind: "closure", severity: "road_closed" } as T.RoadSituation, l);
      expect(closure.split(berlinDateTime("2026-04-10T06:00:00Z", l)), l).toHaveLength(2);
      expect(closure, l).toContain(berlinDateTime("2026-05-01T06:00:00Z", l));
    }
    const now = situationLine({ ...s, validity: { from: "2026-03-01T06:00:00Z", until: null } }, "de");
    expect(now).toContain("Fahrbahn gesperrt");
    expect(now).not.toContain("geplant");
  });
  it("find_roadworks_ahead's line says them before the dates", () => {
    expect(roadworksLine({ ...base, id: "x", validity: { from: null, until: null }, workFacts: { ...NONE, maxWeightT: 3.5 } } as unknown as T.RoadSituation, "de")).toMatch(/ · höchstens 3,5 t · ohne Zeitangabe/u);
  });
});
