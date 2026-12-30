/**
 * The publishers' messages in the answer's language (MessageTranslation, asked by MESSAGE_READS): a finished translation
 * is said in the headline, the place and the quote, a machine's is named as one, names and places stay as published, and
 * German stands wherever there is no finished translation.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { credited } from "./credited.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { autobahnLine as autobahnLineOf, headlineWords, roadEventLine as roadEventLineOf, roadworksLine as roadworksLineOf, situationLine as situationLineOf } from "../src/tools/handlers.js";
import { alertLines } from "../src/tools/transit-words.js";
import { facilitiesData, facilitiesText } from "../src/tools/facilities.js";
import { notesOnce } from "../src/presentation.js";
import { stationData, pageFromApi, stationPageSectionsText } from "../src/tools/station-sections.js";
import { machineNote, translated, translatedQuote } from "../src/tools/translations.js";

const autobahnLine = credited(autobahnLineOf);
const roadEventLine = credited(roadEventLineOf);
const roadworksLine = credited(roadworksLineOf);
const situationLine = credited(situationLineOf);

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

const done = (language: string, text: string | null, o: Partial<T.MessageTranslation> = {}): T.MessageTranslation => ({ state: "done", language, text, machine: true, ...o });
/** A city roadwork as its town publishes it: a German title and one line of place. */
const city = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "c1", kind: "roadworks", severity: "lane_closed", road: null, direction: null, directionText: null, validity: { from: null, until: null },
  headline: "Kanalbau", headlineBy: "publisher", description: "Musterstraße zwischen Beispielweg und Am Markt", delayMin: null, lengthM: null, subtitle: null, sourceFamily: "autobahn", ...o,
});
const inWords = (language: string, o: Partial<T.RoadSituation> = {}, by: Partial<T.MessageTranslation> = {}): T.RoadSituation => city({
  titleTranslation: done(language, "Sewer works", by), descriptionTranslation: done(language, "Musterstraße between Beispielweg and Am Markt", by), ...o,
});
const FURTHER = LANGUAGES.filter((l) => l !== "de");

describe("a finished translation, and nothing else", () => {
  it("is said in its own language only", () => {
    expect(translated(done("en", " Sewer works "), "en")).toBe("Sewer works");
    for (const t of [undefined, done("en", "x", { state: "pending" }), done("en", "x", { state: "none" }), done("ru", "x"), done("en", null), done("en", "  ")]) expect(translated(t, "en")).toBeUndefined();
    expect(translated(done("de", "x"), "de")).toBeUndefined();
  });
});

describe.each(FURTHER)("a road list in %s", (language) => {
  const s = inWords(language);
  it("says the title and the place translated, the names as published", () => {
    expect(headlineWords(s, language)).toBe("Sewer works");
    expect(situationLine(s, language)).toContain("Sewer works · Musterstraße between Beispielweg and Am Markt");
    expect(roadworksLine(s, language)).toContain("Sewer works · Musterstraße between Beispielweg and Am Markt · ");
  });
  it("stays German while the translation is pending, and in a German answer", () => {
    const pending = inWords(language, {}, { state: "pending" });
    expect(roadworksLine(pending, language)).toContain("Kanalbau · Musterstraße zwischen Beispielweg und Am Markt · ");
    expect(roadworksLine(s, "de")).toBe(roadworksLine(city(), "de"));
  });
  it("quotes the translation as one, the German as German", () => {
    for (const line of [roadEventLine, autobahnLine]) {
      const machine = line(s, language);
      expect(machine).toContain(translatedQuote("Sewer works — Musterstraße between Beispielweg and Am Markt", true, language));
      expect(machine).not.toContain("Kanalbau");
      expect(line(inWords(language, {}, { machine: false }), language)).toContain(translatedQuote("Sewer works — Musterstraße between Beispielweg and Am Markt", false, language));
      // One of the two still German: the whole quote is the German one.
      expect(line({ ...s, titleTranslation: done(language, null, { state: "pending" }) }, language)).toBe(line(city(), language));
      expect(line({ ...s, descriptionTranslation: done(language, null, { state: "pending" }) }, language)).toBe(line(city(), language));
    }
  });
  it("names the machine in its own words", () => {
    expect(machineNote(false, language)).toEqual([]);
    expect(machineNote(true, language)).toHaveLength(1);
    expect(machineNote(true, language)[0]).not.toBe(machineNote(true, language === "en" ? "ru" : "en")[0]);
    expect(translatedQuote("x", true, language)).not.toBe(translatedQuote("x", false, language));
  });
});

describe("what is translated of an entry", () => {
  it("the subtitle is a place and stays, the title beside it is translated", () => {
    expect(roadworksLine(inWords("en", { subtitle: "AS Musterstadt-Ost" }), "en")).toContain("Sewer works · AS Musterstadt-Ost · ");
  });
  it("a text that only repeats the headline is no place, translated or not", () => {
    const s = inWords("en", { description: "Kanalbau", descriptionTranslation: done("en", "Sewer works") });
    expect(roadworksLine(s, "en")).toContain("Sewer works · place not given · ");
  });
  it("of a text of several lines the translation's beginning stands, cut", () => {
    const long = inWords("en", { description: "Musterstraße\nVollsperrung", descriptionTranslation: done("en", `Musterstraße ${"full closure ".repeat(30)}`) });
    const place = roadworksLine(long, "en").split(" · ")[1]!;
    expect(place).toMatch(/^Musterstraße full closure .*…$/u);
    expect(place.length).toBeLessThanOrEqual(161);
  });
  it("a headline alone, or a text under ViaFrei's own word, is quoted translated", () => {
    expect(roadEventLine(inWords("en", { description: null }), "en")).toContain('Provider text (machine translation from German): "Sewer works"');
    const message = inWords("en", { headline: "Verkehrsmeldung", headlineBy: "viafrei" });
    delete message.titleTranslation;
    expect(roadEventLine(message, "en")).toContain('Provider text (machine translation from German): "Musterstraße between Beispielweg and Am Markt"');
    expect(roadEventLine(city({ headline: "", description: null }), "en")).not.toContain("Provider text");
  });
});

describe("the tools", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T09:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const NOTE = "Entries in English are machine translations of the publishers' German texts.";
  async function call(name: string, args: Record<string, unknown>, situations: T.RoadSituation[]): Promise<CallToolResult> {
    for (const op of ["getMotorwayConditions", "listRoadConditions", "listStateRoadConditions"]) {
      const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>(op);
      mockServer.use(handlerFor(op, () => HttpResponse.json({ ...ex, data: { ...ex.data, situations, counts: [] }, meta: { ...ex.meta, page: { limit: 20, hasMore: false, nextCursor: null } } })));
    }
    const { client, close } = await connect();
    try {
      return (await client.callTool({ name, arguments: args })) as CallToolResult;
    } finally {
      await close();
    }
  }
  const NEAR = { lat: 50.94, lon: 6.96 };
  const times = (text: string, part: string): number => text.split(part).length - 1;

  it("name the machine once under a list, and not where no machine text is shown", async () => {
    const two = [inWords("en"), inWords("en", { id: "c2" })];
    for (const [tool, where] of [["find_roadworks_ahead", { place: "Köln" }], ["check_road_status", NEAR]] as const) {
      expect(times(textOf(await call(tool, { ...where, language: "en" }, two)), NOTE), tool).toBe(1);
      expect(textOf(await call(tool, { ...where, language: "en" }, [city(), inWords("en", {}, { machine: false })])), tool).not.toContain(NOTE);
      expect(textOf(await call(tool, { ...where, language: "de" }, two)), tool).toContain("Kanalbau");
      // The title alone, and the place alone, each a machine's.
      expect(textOf(await call(tool, { ...where, language: "en" }, [inWords("en", { descriptionTranslation: done("en", null, { state: "pending" }) })])), tool).toContain(NOTE);
      expect(textOf(await call(tool, { ...where, language: "en" }, [inWords("en", { titleTranslation: done("en", null, { state: "pending" }) })])), tool).toContain(NOTE);
    }
  });
  it.each(LANGUAGES)("the whole list, reviewed in %s", async (language) => {
    const at = { validity: { from: "2026-03-20T05:00:00Z", until: "2026-04-30T16:00:00Z" } };
    const rows = [inWords(language, at), inWords(language, { ...at, id: "c2" }, { state: "pending", text: null })];
    await pinned("translations", textOf(await call("find_roadworks_ahead", { place: "Köln", from: "2026-03-30", to: "2026-04-06", language }, rows)));
  });
  it("give the translated headline as data with the publisher's German beside it", async () => {
    const r = await call("check_road_status", { ...NEAR, language: "en" }, [inWords("en"), city({ id: "c2" })]);
    const { events } = r.structuredContent as { events: Record<string, unknown>[] };
    expect(events[0]).toMatchObject({ headline: "Sewer works", headlineOriginal: "Kanalbau", headlineMachineTranslated: true });
    expect(events[1]).toMatchObject({ headline: "Kanalbau" });
    expect(events[1]).not.toHaveProperty("headlineOriginal");
    expect(events[0]).toMatchObject({ textOriginal: "Musterstraße zwischen Beispielweg und Am Markt", textMachineTranslated: true });
    expect(events[1]).not.toHaveProperty("textOriginal");
  });
  it("give the German of every translated text as data: each tool that lists road messages", async () => {
    const rows = [inWords("ru", { road: "A7" }), city({ id: "c2", road: "A7", description: null })];
    for (const [tool, where] of [["find_roadworks_ahead", { place: "Köln" }], ["find_roadworks_ahead", { road: "A7" }], ["find_roadworks_ahead", { road: "A7", place: "Köln" }], ["find_roadworks_ahead", { place: "Hessen" }], ["check_road_status", NEAR], ["check_autobahn_traffic", { roads: ["A7"] }]] as const) {
      const r = await call(tool, { ...where, language: "ru" }, rows);
      const { events } = r.structuredContent as { events: Record<string, unknown>[] };
      expect(events, `${tool} ${JSON.stringify(where)}`).toHaveLength(2);
      const first = events.find((e) => e["id"] === "c1");
      expect(first, tool).toMatchObject({ headline: "Sewer works", headlineOriginal: "Kanalbau", textOriginal: "Musterstraße zwischen Beispielweg und Am Markt", textMachineTranslated: true });
      expect(events.find((e) => e["id"] === "c2"), tool).not.toHaveProperty("textOriginal");
    }
  });
  it("a German text that may not be cut and is too long is not given in part", async () => {
    const long = "Vollsperrung wegen Unfall. ".repeat(20);
    const r = await call("check_road_status", { ...NEAR, language: "en" }, [inWords("en", { description: long, sourceFamily: "polizei_x" })]);
    expect((r.structuredContent as { events: Record<string, unknown>[] }).events[0]).toMatchObject({ textOriginal: null, textMachineTranslated: true });
  });
  it.each(LANGUAGES)("ask the road reads in %s", async (language) => {
    await call("check_road_status", { ...NEAR, language }, [inWords(language)]);
    expect(calls.filter((c) => c.operationId === "listRoadConditions").map((c) => c.url.searchParams.get("lang"))).toEqual([language]);
  });
});

describe("service alerts", () => {
  const alert = (t?: T.MessageTranslation): T.DisruptionAlert => ({ header: "Umleitung Linie 7", lines: ["7"], inForceFrom: null, inForceUntil: null, ...(t === undefined ? {} : { headerTranslation: t }) });
  const lines = (language: Language, ...alerts: T.DisruptionAlert[]): string[] => alertLines(language, "Musterstadt", { alerts, alertsTotal: alerts.length, alertsChecked: true, windowMin: 60, punctuality: null });
  it("a region's are translated, the machine named once", () => {
    expect(lines("ru", alert(done("ru", "Объезд линии 7")), alert(done("ru", "Объезд линии 7"))).slice(1)).toEqual(["- 7: Объезд линии 7", "- 7: Объезд линии 7", ...machineNote(true, "ru")]);
    expect(lines("en", alert(done("en", "Diversion of line 7", { machine: false }))).slice(1)).toEqual(["- 7: Diversion of line 7"]);
    expect(lines("en", alert(done("en", null, { state: "pending" }))).slice(1)).toEqual(["- 7: Umleitung Linie 7"]);
    expect(lines("en", { ...alert(done("en", "x", { machine: false })), header: " " }).at(-1)).toBe("- 7: (no headline published)");
  });
  it("a station page's are, too", () => {
    const page = (t?: T.MessageTranslation): NonNullable<T.StationPage> => ({
      station: { name: "Musterstadt" }, pageUrl: null,
      sections: [{ id: "service_alerts", asOf: null, sources: [], alerts: [{ header: "Aufzug gesperrt", lines: [], atStation: true, until: null, ...(t === undefined ? {} : { headerTranslation: t }) }] }],
    } as unknown as NonNullable<T.StationPage>);
    const said = (t: T.MessageTranslation | undefined, language: Language): string => String(stationPageSectionsText(page(t), language, new Date("2026-03-30T09:00:00Z")));
    expect(said(done("en", "Lift closed"), "en")).toMatch(/Lift closed\nEntries in English are machine translations/u);
    expect(said(done("en", "Lift closed", { machine: false }), "en")).not.toContain("machine translation");
    expect(said(undefined, "en")).toContain("Aufzug gesperrt");
    expect(said(done("en", "Lift closed"), "de")).toContain("Aufzug gesperrt");
  });
});

describe("where a lift is", () => {
  const NOW = new Date("2026-03-30T09:00:00Z");
  const lift = (t?: T.MessageTranslation) => ({ id: "1", kind: "elevator", position: "zu Gleis 2/3 (Halle Nord)", state: "inactive" as const, equipmentNo: null, ...(t === undefined ? {} : { positionTranslation: t }) });
  const page = (language: Language, t?: T.MessageTranslation): string => stationPageSectionsText(pageFromApi({ pageUrl: null, sections: [{ id: "lifts", asOf: null, sources: [], lifts: [lift(t)] }] }, "Musterstadt"), language, NOW);
  const list = (language: Language, t?: T.MessageTranslation): string => facilitiesText(language, { station: { name: "Musterstadt" }, counts: { active: 0, inactive: 1, unknown: 0 }, facilities: [lift(t)] } as unknown as T.StationFacilitiesData, undefined, 10);
  it.each([page, list])("is said translated, a machine's named once; else as before", (say) => {
    expect(say("ru", done("ru", "к пути 2/3 (зал Nord)"))).toContain("к пути 2/3 (зал Nord)");
    expect(say("ru", done("ru", "к пути 2/3 (зал Nord)"))).not.toContain("Halle");
    expect(say("ru", done("ru", "к пути 2/3"))).toContain(machineNote(true, "ru")[0]);
    expect(say("ru", done("ru", "к пути 2/3", { machine: false }))).not.toContain(machineNote(true, "ru")[0]);
    expect(say("ru", done("ru", null, { state: "pending" }))).toBe(say("ru"));
    expect(say("ru")).toContain("«zu Gleis 2/3 (Halle Nord)», по-немецки");
    expect(say("de", done("ru", "x"))).toContain("zu Gleis 2/3 (Halle Nord)");
  });
});

describe("where a lift is, as data", () => {
  const lift = (id: string, state: "active" | "inactive", t?: T.MessageTranslation) => ({ id, kind: "elevator", position: `Halle ${id}`, state, equipmentNo: null, ...(t === undefined ? {} : { positionTranslation: t }) });
  const lifts = (n: number, t?: T.MessageTranslation) => stationData(pageFromApi({ pageUrl: null, sections: [{ id: "lifts", asOf: null, sources: [], lifts: Array.from({ length: n }, (_, i) => lift(String(i), "active", t)) }] }, "Musterstadt"), "ru");
  const units = (list: ReturnType<typeof lift>[], total: number, limit: number) => facilitiesData("ru", { station: { name: "Musterstadt" }, counts: { active: total, inactive: 0, unknown: 0 }, facilities: list } as unknown as T.StationFacilitiesData, limit);
  it("a translated position has the operator's German beside it, any other has none", () => {
    const said = { position: "зал", positionOriginal: "Halle 0", positionMachineTranslated: true };
    expect(units([lift("0", "active", done("ru", "зал"))], 1, 5)["units"]).toEqual([{ id: "0", kind: "elevator", state: "active", ...said }]);
    expect(lifts(1, done("ru", "зал")).structured).toEqual({ lifts: [{ kind: "elevator", state: "active", ...said }], moreLifts: false });
    expect(units([lift("0", "active", done("ru", "зал", { machine: false }))], 1, 5)["units"]).toEqual([expect.objectContaining({ positionMachineTranslated: false })]);
    expect(units([lift("0", "active")], 1, 5)["units"]).toEqual([{ id: "0", kind: "elevator", state: "active", position: "Halle 0" }]);
    expect(units([{ ...lift("0", "active", done("ru", "зал")), position: null as never }], 1, 5)["units"]).toEqual([{ id: "0", kind: "elevator", state: "active", position: null }]);
  });
  it("in the text's order, up to its limit, and says when units are left out", () => {
    const d = units([lift("1", "active"), lift("2", "active"), lift("3", "inactive")], 3, 2);
    expect(d).toMatchObject({ station: "Musterstadt", counts: { active: 3 }, more: true, units: [{ id: "3" }, { id: "1" }] });
    expect(units([lift("1", "active")], 1, 1)["more"]).toBe(false);
    expect(lifts(0)).toEqual({});
    expect(lifts(20).structured).toMatchObject({ moreLifts: false });
    expect(lifts(21).structured).toMatchObject({ moreLifts: true });
    expect(lifts(21).structured!["lifts"]).toHaveLength(20);
  });
});

describe("a family's notes once, whatever the languages of the reads", () => {
  const meta = (language: string, by: Record<string, string[]>, own: string[] = []) => ({
    requestId: "r", generatedAt: "2026-03-30T09:00:00Z", language, notes: { condition: [...Object.values(by).flat(), ...own], purpose: [] },
    notesByFamily: Object.fromEntries(Object.entries(by).map(([f, condition]) => [f, { condition, purpose: [] }])),
  });
  it("the German original of as many notes, whichever read came first; every other family's stays", () => {
    const [de, en] = [meta("de", { a: ["A de"] }), meta("en", { a: ["A en"], b: ["B en"] })];
    expect(notesOnce([en, de], "condition")).toEqual(["B en", "A de"]);
    expect(notesOnce([de, en], "condition")).toEqual(["A de", "B en"]);
    expect(notesOnce([en, de], "purpose")).toEqual([]);
  });
  it("the language that gives more of its notes, so that none is lost", () => {
    expect(notesOnce([meta("de", { a: ["A de"] }), meta("en", { a: ["A en", "A2 en"] })], "condition")).toEqual(["A en", "A2 en"]);
    expect(notesOnce([meta("en", { a: ["A en"] }), meta("en", { a: ["A2 en"] }), meta("de", { a: ["A de"] })], "condition")).toEqual(["A en", "A2 en"]);
  });
  it("a note of the answer itself, one two families share, and a read without families stay", () => {
    expect(notesOnce([meta("en", { a: ["A en"] }, ["Read today."]), meta("de", { a: ["A de"] })], "condition")).toEqual(["Read today.", "A de"]);
    expect(notesOnce([meta("en", { a: ["both"], b: ["both"] }), meta("de", { a: ["A de"] })], "condition")).toEqual(["both", "A de"]);
    const { notesByFamily: _, ...bare } = meta("en", { a: ["A en"] });
    expect(notesOnce([bare, meta("de", { a: ["A de"] })], "condition")).toEqual(["A en", "A de"]);
  });
});
