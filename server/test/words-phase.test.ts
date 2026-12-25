import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { autobahnLine, autobahnOrder, closedWord, inForce, lampLine, roadEventLine, roadworksLine, situationLine } from "../src/tools/handlers.js";
import { roadStatusItem } from "../src/tools/road-status-words.js";
import { phaseData, phaseIdle, phaseWords, withPhase, wordsStart, wordsToCome } from "../src/tools/words-phase.js";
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

describe("the times of works told in phases", () => {
  it("the phase's own words in every language, for each state and for a missing start or end", async () => {
    const open = [RUNS, NEXT, OVER, { ...NEXT, until: null }, { ...RUNS, from: null }, { from: null, until: null, state: "in_force" as const }];
    await pinned("words-phase", LANGUAGES.map((l) => [`${l}`, ...open.map((p) => `  ${phaseWords(p, l)}`), `  ${withPhase(RUNS, "X", l)}`].join("\n")).join("\n"));
  });
  it("works told as a whole keep their one time, and say no phase", () => {
    expect(withPhase(undefined, "bis 1.1.", "de")).toBe("bis 1.1.");
    expect(withPhase(RUNS, "", "en")).toBe(phaseWords(RUNS, "en"));
    expect(phaseData(work())).toEqual({});
    expect(phaseData(work(NEXT))).toEqual({ wordsPhase: NEXT });
    expect(wordsStart(work())).toBe(WHOLE.from);
    expect(wordsStart(work(NEXT))).toBe(NEXT.from);
    expect([undefined, RUNS, NEXT, OVER].map((p) => phaseIdle(work(p)))).toEqual([false, false, true, true]);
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
