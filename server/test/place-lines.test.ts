/**
 * A place's road answer names where each entry is (mcp #290 A1; prod re-read 2026-11-30 on 2.8.2, Q9
 * check_road_status "Köln": "- Straßensperrung until 23/12/2026, 00:00 · 400 m" named no street and did not say
 * that the source gives none).
 */
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type * as T from "../src/api/types.js";
import { situationLine as situationLineOf, streetOf as streetOfOf } from "../src/tools/handlers.js";
import { credited } from "./credited.js";

// The lines as a tool call says them, with the credits of what it read.
const situationLine = credited(situationLineOf);
const streetOf = credited(streetOfOf);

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
