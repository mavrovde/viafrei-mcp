import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Envelope } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { autobahnLine, autobahnOrder, closedWord, inForce, lampLine, asNow, lampNow as lampRead, roadEventLine, roadEvents, roadWideLine, roadworksLine, situationLine } from "../src/tools/handlers.js";
import { roadStatusItem } from "../src/tools/road-status-words.js";
import { phaseData, phaseIdle, phaseState, phaseWords, withPhase, wordsStart, wordsToCome } from "../src/tools/words-phase.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-12-25T06:00:00Z");
const WHOLE = { from: "2026-12-01T07:00:00Z", until: "2027-03-31T16:00:00Z" };
const RUNS: T.WordsPhase = { from: "2026-12-20T07:00:00Z", until: "2026-12-28T17:00:00Z", state: "in_force" };
const NEXT: T.WordsPhase = { from: "2027-01-10T07:00:00Z", until: "2027-01-20T17:00:00Z", state: "not_begun" };
const OVER: T.WordsPhase = { from: "2026-12-02T07:00:00Z", until: "2026-12-10T17:00:00Z", state: "ended" };
const work = (wordsPhase?: T.WordsPhase, more: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "1", kind: "closure", severity: "road_closed", road: "A7", direction: null, directionText: null, validity: WHOLE, headline: "Erneuerung der Fahrbahn", description: "Vollsperrung", delayMin: null, lengthM: null,
  closureScope: "carriageway", ...(wordsPhase === undefined ? {} : { wordsPhase }), ...more,
});

beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: NOW }); });
afterAll(() => { vi.useRealTimers(); });

describe("the times of works told in phases", () => {
  it("the phase's own words in every language, for each state and for a missing start or end", async () => {
    const open = [RUNS, NEXT, OVER, { ...NEXT, until: null }, { ...RUNS, from: null }, { from: null, until: null, state: "in_force" as const }];
    const reached = new Date("2026-12-29T00:00:00Z");
    await pinned("words-phase", LANGUAGES.map((l) => [`${l}`, `  ${phaseWords(RUNS, WHOLE.until, l, reached)}`, ...open.map((p) => `  ${phaseWords(p, WHOLE.until, l, NOW)}`), `  ${withPhase(work(RUNS), "X", l, NOW)}`].join("\n")).join("\n"));
  });
  it("works told as a whole keep their one time, and say no phase", () => {
    expect(withPhase(work(), "bis 1.1.", "de")).toBe("bis 1.1.");
    expect(withPhase(work(RUNS), "", "en", NOW)).toBe(phaseWords(RUNS, WHOLE.until, "en", NOW));
    expect(phaseData(work())).toEqual({});
    expect(phaseData(work(NEXT), NOW)).toEqual({ wordsPhase: NEXT });
    expect(wordsStart(work())).toBe(WHOLE.from);
    expect(wordsStart(work(NEXT))).toBe(NEXT.from);
    expect([undefined, RUNS, NEXT, OVER].map((p) => phaseIdle(work(p), NOW))).toEqual([false, false, true, true]);
    expect([undefined, RUNS, NEXT, OVER, { ...NEXT, from: null }].map((p) => wordsToCome(work(p), NOW))).toEqual([false, false, true, false, true]);
    expect(wordsToCome(work(undefined, { validity: { from: "2027-01-01T00:00:00Z", until: null } }), NOW)).toBe(true);
    expect(wordsToCome(work(undefined, { validity: { from: NOW.toISOString(), until: null } }), NOW)).toBe(false);
  });
  it("a closure of the next phase, or of one that is over, is not in force although the works are", () => {
    expect([undefined, RUNS, NEXT, OVER].map((p) => inForce(work(p), NOW))).toEqual([true, true, false, false]);
    expect(closedWord(work(RUNS), "Baustelle", "de", NOW)).toBe("gesperrt");
    expect(closedWord(work(NEXT), "Baustelle", "de", NOW)).toBe("gesperrt ab 10.01.2027, 08:00");
    expect(closedWord(work(OVER), "Baustelle", "de", NOW)).toBeUndefined();
    expect(closedWord(work({ ...NEXT, from: null }), "Baustelle", "de", NOW)).toBeUndefined();
    expect(autobahnOrder([work(NEXT, { id: "next" }), work(OVER, { id: "over", kind: "roadworks", severity: "low" }), work(RUNS, { id: "runs" })], NOW).map((s) => s.id)).toEqual(["runs", "over", "next"]);
  });
  it("the lamp is not red for a phase to come: its start is said as planned", () => {
    const lamp = (p?: T.WordsPhase): string => lampLine({ lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }], situations: [work(p)] } as never, "de", NOW);
    expect(lamp()).toMatch(/^Ampel Rot.*, seit 01\.12\./u);
    expect(lamp(RUNS)).toMatch(/^Ampel Rot.*, seit 20\.12\./u);
    expect(lamp(NEXT)).toMatch(/^Ampel Grün: nichts in Kraft gemeldet; Vollsperrung geplant ab 10\.01\./u);
    expect(lamp(OVER)).toMatch(/^Ampel Grün/u);
  });
  it("every line says the phase's time beside its words and the whole works' time as such", async () => {
    const item = { label: "Arbeitsstelle", road: "A7", namedRoad: true, shown: "Vollsperrung", facts: null, from: WHOLE.from, to: WHOLE.until, measureTo: null };
    const lines = (p?: T.WordsPhase): string[] => (["de", "en"] as const).flatMap((l) => [
      situationLine(work(p), l), roadEventLine(work(p), l), roadworksLine(work(p, { kind: "roadworks" }), l), autobahnLine(work(p), l, NOW), roadStatusItem({ ...item, ...(p === undefined ? {} : { wordsPhase: p }) }, l),
    ]);
    await pinned("words-phase", [undefined, RUNS, NEXT, OVER].map((p) => [p?.state ?? "whole", ...lines(p)].join("\n")).join("\n\n"));
    for (const p of [RUNS, NEXT, OVER]) for (const x of lines(p)) expect(x).toMatch(/diese Bauphase: .*; gesamte Arbeiten: |this phase of the works: .*; the whole works: /u);
    for (const x of lines()) expect(x).not.toMatch(/Bauphase|phase of the works/u);
  });
});

const envelope = (data: unknown, meta: object) => ({ data, meta }) as unknown as Envelope<T.RoadConditionsData>;
/** The lamp of an answer read at 05:55, as the tools say it: the answer brought to `now` (asNow), then lampNow. */
const lampNow = (d: never, now: Date) => lampRead(asNow(envelope(d, { generatedAt: "2026-12-25T05:55:00Z" }), now).data, now);

// The API's answer is kept for minutes and its `state` with it: the clock decides, at the minute.
describe("a phase that begins or ends while its answer is kept", () => {
  const START = "2026-12-25T06:00:00Z", END = "2026-12-25T08:00:00Z";
  const kept: T.WordsPhase = { from: START, until: END, state: "not_begun" };
  const lampOf = (lamp: "red" | "amber" | "green", p: T.WordsPhase, more: object = {}) => ({ lamp, lampReason: null, lampReasons: [], situations: [work(p)], ...more }) as never;
  it.each([["05:59", "not_begun"], ["06:00", "in_force"], ["06:05", "in_force"], ["07:59", "in_force"], ["08:00", "ended"]] as const)("read before its start, asked at %s: %s", (at, state) => {
    const now = new Date(`2026-12-25T${at}:00Z`);
    const s = work(kept);
    const runs = state === "in_force";
    expect(phaseState(kept, WHOLE.until, now)).toBe(state);
    expect(phaseData(s, now)).toEqual({ wordsPhase: { ...kept, state } });
    expect(inForce(s, now)).toBe(runs);
    expect(wordsToCome(s, now)).toBe(state === "not_begun");
    expect(closedWord(s, "Baustelle", "de", now)).toBe(runs ? "gesperrt" : state === "ended" ? undefined : "gesperrt ab 25.12.2026, 07:00");
    expect(lampNow(lampOf("green", kept, { lampReasonsTotal: 1 }), now)).toMatchObject(runs ? { lamp: "red", lampReason: "road_closed", lampReasonsTotal: 2 } : { lamp: "green", lampReason: null, lampReasonsTotal: 1 });
    expect(phaseWords(kept, WHOLE.until, "en", now)).toContain({ not_begun: "not begun yet", in_force: "in force", ended: "over" }[state]);
    expect(autobahnOrder([s, work(undefined, { id: "w", kind: "roadworks", severity: "low" })], now)[0]!.id).toBe(state === "not_begun" ? "w" : "1");
  });
  // At a phase's end the next one may start that minute: only the next reading knows, so nothing read as in force is taken out.
  it.each([["07:59", "runs"], ["08:00", "reached"], ["08:02", "reached"], ["20:00", "over"]] as const)("read while it ran, asked at %s: %s", (at, is) => {
    const now = new Date(`2026-12-25T${at}:00Z`);
    const wordsPhase = { ...kept, state: "in_force" as const };
    const s = work(wordsPhase, { validity: { from: WHOLE.from, until: "2026-12-25T20:00:00Z" } });
    const over = is === "over";
    expect(phaseState(wordsPhase, s.validity.until, now)).toBe(over ? "ended" : "in_force");
    expect(phaseData(s, now)).toEqual({ wordsPhase: { ...kept, state: over ? "ended" : "in_force", ...(is === "reached" ? { nextPhaseUnread: true } : {}) } });
    expect(inForce(s, now)).toBe(!over);
    expect(phaseIdle(s, now)).toBe(over);
    expect(closedWord(s, "Baustelle", "de", now)).toBe(over ? undefined : "gesperrt");
    const line = lampLine({ ...(lampOf("red", wordsPhase) as object), lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }], situations: [s] } as never, "de", now);
    expect(line).toMatch(over ? /^Ampel Grün: .* nichts in Kraft gemeldet/u : /^Ampel Rot/u);
    const said = withPhase(s, "", "de", now);
    expect([said.endsWith(", läuft"), said.endsWith(", Ende dieser Bauphase erreicht, die nächste ist noch nicht gelesen"), said.endsWith(", beendet")]).toEqual([is === "runs", is === "reached", over]);
  });
  it("nothing in force is said only over a list with a closure that is not in force", () => {
    const now = new Date("2026-12-25T06:05:00Z");
    const said = (...situations: T.RoadSituation[]): string => lampLine({ ...(lampOf("green", OVER) as object), situations } as never, "de", now);
    const works = work(undefined, { kind: "roadworks", severity: "low" });
    for (const rows of [[work(OVER)], [works, work(OVER)]]) expect(said(...rows)).toContain("nichts in Kraft gemeldet");
    for (const rows of [[], [works], [work(OVER, { kind: "roadworks", severity: "low" })], [work(RUNS, { closureScope: "ramp" })]]) expect(said(...rows)).toContain("DWD nichts gemeldet");
  });
  it("a listed item: the whole works end with its measure, else with itself", () => {
    const item = { label: "Arbeitsstelle", road: "A7", namedRoad: true, shown: "x", facts: null, from: WHOLE.from, to: END, measureTo: null, wordsPhase: { ...kept, state: "in_force" as const } };
    vi.setSystemTime(new Date(END));
    expect(roadStatusItem(item, "de")).toContain("beendet");
    expect(roadStatusItem({ ...item, measureTo: WHOLE.until }, "de")).toContain("Ende dieser Bauphase erreicht");
    vi.setSystemTime(NOW);
  });
  it("a state the times do not decide is the API's; what was read as in force stands, whatever its own times", () => {
    const after = new Date(END);
    const at = (p: T.WordsPhase, until: string | null = null): string => phaseState(p, until, after);
    expect(at({ from: START, until: null, state: "ended" })).toBe("ended");
    expect(at({ from: START, until: null, state: "not_begun" })).toBe("in_force");
    expect(at({ from: START, until: "2026-12-26T00:00:00Z", state: "ended" })).toBe("in_force");
    expect(at({ from: "2026-12-26T00:00:00Z", until: null, state: "in_force" })).toBe("in_force");
    for (const state of ["not_begun", "in_force", "ended"] as const) {
      expect(at({ from: null, until: null, state })).toBe(state);
      expect(at({ from: START, until: null, state }, END)).toBe("ended");
    }
  });
  it("only a closure of the carriageway that the API read as still to come turns the lamp red", () => {
    const now = new Date("2026-12-25T06:05:00Z");
    const lamp = (s: T.RoadSituation): unknown => lampNow({ ...(lampOf("amber", kept) as object), situations: [s] } as never, now).lamp;
    expect(lamp(work(kept))).toBe("red");
    expect(lampNow(lampOf("amber", kept), now)).toMatchObject({ lamp: "red", lampReason: "road_closed" });
    const red = lampOf("red", kept, { lampReason: "safety", lampReasons: [{ reason: "safety", lamp: "red", count: 1 }], lampReasonsTotal: 1 });
    expect(lampNow(red, now)).toMatchObject({ lamp: "red", lampReason: "road_closed", lampReasonsTotal: 2 });
    expect(lamp(work({ ...kept, state: "in_force" }))).toBe("amber");
    expect(lamp(work())).toBe("amber");
    expect(lamp(work(kept, { closureScope: "ramp" }))).toBe("amber");
    expect(lamp(work(kept, { kind: "roadworks", severity: "low" }))).toBe("amber");
  });
  it("a whole closure begun since the read is red and counted, in the text and in the structured result", () => {
    const now = new Date("2026-12-25T06:05:00Z");
    const at = (from: string | null, more: object = {}, freshness?: object[]) => {
      const d = { lamp: "green", lampReason: null, lampReasons: [{ reason: "jam", lamp: "amber", count: 2 }], lampReasonsTotal: 1, roadWide: { jams: 2, warnings: 0, closures: 1, roadworks: 0, police: { jams: 0, closures: 0, restrictions: 3, roadworks: 0, reports: 0 } }, situations: [work(undefined, { autobahnList: "closure", validity: { from, until: null }, ...more })] };
      return asNow(envelope(d, { generatedAt: "2026-12-25T06:04:00Z", ...(freshness === undefined ? {} : { freshness }) }), now).data;
    };
    // the body was written at 06:04 over a read of 05:55
    const kept = [{ family: "a", dataAsOf: null, ageS: 5 }, { family: "b", dataAsOf: "2026-12-25T05:50:00Z", ageS: 300 }, { family: "c", dataAsOf: "2026-12-25T05:59:00Z", ageS: 60 }, { family: "d", dataAsOf: "2026-12-25T01:00:00Z" }];
    const red = { lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "jam", lamp: "amber", count: 2 }], lampReasonsTotal: 2, roadWide: { closures: 2, jams: 2 } };
    expect(at("2026-12-25T06:04:30Z")).toMatchObject(red);
    expect(at("2026-12-25T06:00:00Z", {}, kept)).toMatchObject(red);
    expect(at("2026-12-25T06:00:00Z", { autobahnList: null }, kept)).toMatchObject({ ...red, roadWide: { closures: 1, police: { closures: 0 } } });
    // another publisher's message joins the messages' count, so no count contradicts the red lamp
    expect(at("2026-12-25T06:00:00Z", { id: "datex:a:1", autobahnList: null }, kept)).toMatchObject({ ...red, roadWide: { closures: 1, police: { closures: 1, restrictions: 3 } } });
    // a phase of works the operator lists has begun: the works were counted before, the lamp turns red
    expect(at("2026-12-01T06:00:00Z", { wordsPhase: { from: "2026-12-25T06:00:00Z", until: null, state: "not_begun" } }, kept)).toMatchObject({ ...red, roadWide: { closures: 1, police: { closures: 0 } } });
    expect(at("2026-12-01T06:00:00Z", { id: "datex:a:1", autobahnList: null, wordsPhase: { from: "2026-12-25T06:00:00Z", until: null, state: "not_begun" } }, kept)).toMatchObject({ ...red, roadWide: { closures: 1, police: { closures: 0 } } });
    for (const d of [at("2026-12-25T06:00:00Z"), at("2026-12-25T05:55:00Z", {}, kept), at("2026-12-25T06:05:01Z"), at(null), at("2026-12-25T06:00:00Z", { closureScope: "ramp" }, kept)]) expect(d).toMatchObject({ lamp: "green", roadWide: { closures: 1 } });
    const s = work(undefined, { validity: { from: "2026-12-25T06:00:00Z", until: null } });
    const bare = asNow(envelope({ lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 3 }], lampReasonsTotal: 1, roadWide: null, situations: [s, s] }, { generatedAt: "2026-12-25T05:55:00Z" }), now).data;
    expect(bare).toMatchObject({ lampReasons: [{ reason: "road_closed", count: 5 }], lampReasonsTotal: 1, roadWide: null });
    expect(asNow(envelope({ lamp: "green", lampReason: null, situations: [s] }, { generatedAt: "2026-12-25T05:55:00Z" }), now).data).toEqual({ lamp: "red", lampReason: "road_closed", situations: [s] });
  });
  it("a closure begun since the read is named once: in force, no longer announced", () => {
    const now = new Date("2026-12-25T06:05:00Z"), START = "2026-12-25T06:00:00Z", LATER = "2026-12-25T09:00:00Z";
    const at = (more: object, announced: object, from = START) => {
      const roadWide = { asOf: "2026-12-25T05:55:00Z", jams: 0, warnings: 0, closures: 0, roadworks: 0, police: { jams: 0, closures: 0, restrictions: 0, roadworks: 0, reports: 0 }, announced: { from: START, closures: 1, roadworks: 0, reports: 0, ...announced }, measured: null };
      return asNow(envelope({ lamp: "green", lampReason: null, situations: [work(undefined, { autobahnList: "closure", validity: { from, until: null }, ...more })], roadWide }, { generatedAt: "2026-12-25T05:55:00Z" }), now).data.roadWide!;
    };
    const own = at({}, {});
    expect(own).toMatchObject({ closures: 1, announced: { from: null, closures: 0 } });
    expect(roadWideLine("A7", own, "de", now)).toBe("A7, gesamte Strecke: 0 Staus; gezählt, in Kraft und geplant: 1 Sperrung, 0 Baustellen — Stand 06:55.");
    expect(at({}, { closures: 3, roadworks: 2 }).announced).toMatchObject({ from: null, closures: 2, roadworks: 2 });
    // the announced count is the operator's alone: a message begun takes nothing out of it
    expect(at({ id: "datex:a:1", autobahnList: null }, {})).toMatchObject({ closures: 0, police: { closures: 1 }, announced: { from: START, closures: 1 } });
    // a start still to come stands; a count that never held it stays at none; a row no count holds, and one not begun, take nothing out
    expect(at({}, { from: LATER, closures: 0 }).announced).toMatchObject({ from: LATER, closures: 0 });
    for (const w of [at({ autobahnList: null }, {}), at({}, {}, LATER), at({ wordsPhase: { from: START, until: null, state: "not_begun" } }, {}, "2026-12-01T06:00:00Z")]) expect(w.announced).toMatchObject({ from: START, closures: 1 });
  });
  it("two phases of one work with the same words are two entries, one phase twice is one", () => {
    const rows = [work(NEXT, { id: "next" }), work(RUNS, { id: "runs" }), work(RUNS, { id: "again" }), work({ ...RUNS, until: null }, { id: "open" }), work(undefined, { id: "whole" })];
    expect(roadEvents(rows).map((s) => s.id)).toEqual(["next", "runs", "open", "whole"]);
  });
});
