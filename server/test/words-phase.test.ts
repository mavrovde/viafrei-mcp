import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { autobahnLine, autobahnOrder, closedWord, inForce, lampLine, lampNow, roadEventLine, roadEvents, roadworksLine, situationLine } from "../src/tools/handlers.js";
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
    await pinned("words-phase", LANGUAGES.map((l) => [`${l}`, ...open.map((p) => `  ${phaseWords(p, l, NOW)}`), `  ${withPhase(RUNS, "X", l, NOW)}`].join("\n")).join("\n"));
  });
  it("works told as a whole keep their one time, and say no phase", () => {
    expect(withPhase(undefined, "bis 1.1.", "de")).toBe("bis 1.1.");
    expect(withPhase(RUNS, "", "en", NOW)).toBe(phaseWords(RUNS, "en", NOW));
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

// The API's answer is kept for minutes and its `state` with it: the clock decides, at the minute.
describe("a phase that begins or ends while its answer is kept", () => {
  const START = "2026-12-25T06:00:00Z", END = "2026-12-25T08:00:00Z";
  const kept: T.WordsPhase = { from: START, until: END, state: "not_begun" };
  const lampOf = (lamp: "red" | "amber" | "green", p: T.WordsPhase, more: object = {}) => ({ lamp, lampReason: null, lampReasons: [], situations: [work(p)], ...more }) as never;
  it.each([["05:59", "not_begun"], ["06:00", "in_force"], ["06:05", "in_force"], ["07:59", "in_force"], ["08:00", "ended"]] as const)("read before its start, asked at %s: %s", (at, state) => {
    const now = new Date(`2026-12-25T${at}:00Z`);
    const s = work(kept);
    const runs = state === "in_force";
    expect(phaseState(kept, now)).toBe(state);
    expect(phaseData(s, now)).toEqual({ wordsPhase: { ...kept, state } });
    expect(inForce(s, now)).toBe(runs);
    expect(wordsToCome(s, now)).toBe(state === "not_begun");
    expect(closedWord(s, "Baustelle", "de", now)).toBe(runs ? "gesperrt" : state === "ended" ? undefined : "gesperrt ab 25.12.2026, 07:00");
    expect(lampNow(lampOf("green", kept, { lampReasonsTotal: 1 }), now)).toMatchObject(runs ? { lamp: "red", lampReason: "road_closed", lampReasonsTotal: 2 } : { lamp: "green", lampReason: null, lampReasonsTotal: 1 });
    expect(phaseWords(kept, "en", now)).toContain({ not_begun: "not begun yet", in_force: "in force", ended: "over" }[state]);
    expect(autobahnOrder([s, work(undefined, { id: "w", kind: "roadworks", severity: "low" })], now)[0]!.id).toBe(state === "not_begun" ? "w" : "1");
  });
  it("read while it ran, asked after its end: over; a state the times do not decide is the API's", () => {
    const after = new Date(END);
    expect(phaseState({ ...kept, state: "in_force" }, after)).toBe("ended");
    expect(phaseState({ from: START, until: null, state: "ended" }, after)).toBe("ended");
    expect(phaseState({ from: START, until: null, state: "not_begun" }, after)).toBe("in_force");
    expect(phaseState({ from: START, until: "2026-12-26T00:00:00Z", state: "ended" }, after)).toBe("in_force");
    for (const state of ["not_begun", "in_force", "ended"] as const) expect(phaseState({ from: null, until: null, state }, after)).toBe(state);
  });
  it("only a closure of the carriageway that the API read as still to come turns the lamp red", () => {
    const now = new Date("2026-12-25T06:05:00Z");
    const lamp = (s: T.RoadSituation): unknown => lampNow({ ...(lampOf("amber", kept) as object), situations: [s] } as never, now).lamp;
    expect(lamp(work(kept))).toBe("red");
    expect(lampNow(lampOf("amber", kept), now)).toEqual({ lamp: "red", lampReason: "road_closed" });
    const red = lampOf("red", kept, { lampReason: "safety", lampReasons: [{ reason: "safety", lamp: "red", count: 1 }], lampReasonsTotal: 1 });
    expect(lampNow(red, now)).toBe(red);
    expect(lamp(work({ ...kept, state: "in_force" }))).toBe("amber");
    expect(lamp(work())).toBe("amber");
    expect(lamp(work(kept, { closureScope: "ramp" }))).toBe("amber");
    expect(lamp(work(kept, { kind: "roadworks", severity: "low" }))).toBe("amber");
  });
  it("two phases of one work with the same words are two entries, one phase twice is one", () => {
    const rows = [work(NEXT, { id: "next" }), work(RUNS, { id: "runs" }), work(RUNS, { id: "again" }), work({ ...RUNS, until: null }, { id: "open" }), work(undefined, { id: "whole" })];
    expect(roadEvents(rows).map((s) => s.id)).toEqual(["next", "runs", "open", "whole"]);
  });
});
