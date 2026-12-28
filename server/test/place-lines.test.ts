/**
 * A place's road answer names where each entry is (mcp #290 A1; prod re-read 2026-11-30 on 2.8.2, Q9
 * check_road_status "Köln": "- Straßensperrung until 23/12/2026, 00:00 · 400 m" named no street and did not say
 * that the source gives none).
 */
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { jamHeadline as jamHeadlineOf, situationLine as situationLineOf, streetOf as streetOfOf } from "../src/tools/handlers.js";
import { credited } from "./credited.js";

// The lines as a tool call says them, with the credits of what it read.
const situationLine = credited(situationLineOf);
const streetOf = credited(streetOfOf);
const jamHeadline = credited(jamHeadlineOf);

const closure = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "k1", kind: "closure", severity: "road_closed", road: null, direction: null, directionText: null,
  validity: { from: null, until: "2026-12-22T23:00:00Z" }, headline: "Straßensperrung", description: null, delayMin: null, lengthM: null,
  distanceM: 400, sourceFamily: "roadworks_koeln", location: { lat: 50.94, lon: 6.96 }, ...o,
});

describe("a place's entry says its street, or that the source gives none (#290 A1)", () => {
  it("the publisher's subtitle, else its text's first line, else its stretch on the road", () => {
    expect(streetOf(closure({ subtitle: "Severinsbrücke" }), "de")).toBe("Severinsbrücke");
    expect(streetOf(closure({ description: "Deutzer Freiheit zwischen Mindener Straße und Siegesstraße\nVollsperrung wegen Bauarbeiten" }), "en")).toBe("Deutzer Freiheit zwischen Mindener Straße und Siegesstraße");
    expect(streetOf(closure({ road: "A3", position: { fromKm: 12.3, toKm: null, junctionFrom: null, junctionTo: null } }), "de")).toBe("km 12,3");
  });
  it("text repeating the headline, blank text, or a bare point: place not given", () => {
    expect(streetOf(closure({ description: "Straßensperrung" }), "en")).toBe("place not given");
    expect(streetOf(closure({ subtitle: "  ", description: "" }), "de")).toBe("Ort nicht angegeben");
    expect(streetOf(closure(), "en")).toBe("place not given");
  });
  it("the line: what, where, until when, how far (de, en)", () => {
    // before the entry's end: one that is over closes nothing
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T12:00:00Z") });
    onTestFinished(() => { vi.useRealTimers(); });
    expect(situationLine(closure({ description: "Hohenzollernring" }), "de")).toBe("- Straßensperrung · Hohenzollernring bis 23.12.2026, 00:00 · 400 m");
    expect(situationLine(closure(), "en")).toBe("- closed · Straßensperrung · place not given until 23/12/2026, 00:00 · 400 m");
  });
  it("a long text is cut at a word", () => {
    const long = `${"Hohenzollernring ".repeat(10)}Ende`;
    expect(streetOf(closure({ description: long }), "de").endsWith("…")).toBe(true);
  });
});

describe("a jam's place in the first line (viafrei-api#599, Berlin on 28 December 2026: \"2 Staus: B2 bei 52.524, 13.412\")", () => {
  /** As answered: our word as the headline, no subtitle, the street in the message alone, and the message's point. */
  const TEXT = "B2 Berlin-Prenzlauer Berg, Greifswalder Straße zwischen Ostseestraße und Schieritzstraße";
  const jam = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => closure({
    kind: "jam", severity: "minor", road: "B2", headline: "Stau", headlineBy: "viafrei", sourceFamily: "traffic_lms_berlin", autobahnList: null,
    description: TEXT, location: { lat: 52.524, lon: 13.412 }, ...o,
  });
  const head = (s: T.RoadSituation, language: Language = "de"): string => jamHeadline({ lampReason: null }, [s], language);

  it("the message's own text, as published, and the road said once", () => {
    expect(head(jam())).toBe(`1 Stau: ${TEXT}.`);
    for (const l of LANGUAGES) expect(head(jam({ descriptionTranslation: { language: l, text: "Greifswalder Str. (translated)", state: "done", machine: true } as T.MessageTranslation }), l)).toContain(TEXT);
    expect(head(jam({ road: "A1", description: "A10 Dreieck Pankow" }))).toBe("1 Stau: A1 A10 Dreieck Pankow.");
    expect(head(jam({ description: "Greifswalder Straße", delayMin: 5 }))).toBe("1 Stau: B2 Greifswalder Straße +5 min.");
  });
  it("its subtitle, its junctions and its kilometre stand before the text; the point only where nothing else is said", () => {
    expect(head(jam({ subtitle: "Alexanderplatz" }))).toBe("1 Stau: B2 Alexanderplatz.");
    expect(head(jam({ position: { fromKm: null, toKm: null, junctionFrom: "Pankow", junctionTo: "Weißensee" } }))).toBe("1 Stau: B2 zwischen Pankow und Weißensee.");
    expect(head(jam({ description: null }))).toBe("1 Stau: B2 bei 52.524, 13.412.");
    expect(head(jam({ description: null, location: null }))).toBe("1 Stau: B2 Ort nicht angegeben.");
    expect(head(jam({ road: null, description: null, location: null }))).toBe("1 Stau: Ort nicht angegeben.");
  });
  it("the road operator's text opens with the times: no place is read from it", () => {
    expect(head(jam({ road: "A1", autobahnList: "warning", sourceFamily: "autobahn", description: "Beginn: 13.01.26 um 09:00 Uhr" }))).toBe("1 Stau: A1 bei 52.524, 13.412.");
  });
  it("a police message too long to stand whole is never cut: that it names the place is said", () => {
    expect(head(jam({ sourceFamily: "traffic_sh", description: "Ort ".repeat(200) }))).toBe("1 Stau: B2 Ort steht in der Meldung der Quelle, hier nicht gezeigt.");
  });
  it("a police message of more than 100 characters does not fill the first line, one of 100 stands whole", () => {
    const of = (n: number): string => head(jam({ sourceFamily: "traffic_sh", description: `B2 ${"x".repeat(n - 3)}` }));
    expect(of(100)).toBe(`1 Stau: B2 ${"x".repeat(97)}.`);
    expect(of(101)).toBe("1 Stau: B2 Ort steht in der Meldung der Quelle, hier nicht gezeigt.");
  });
});
