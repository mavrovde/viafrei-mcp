/** #289 A: the lamp is red for a full closure only while one is in force; a planned one is said with its start; a ramp alone is yellow. */
import { describe, expect, it } from "vitest";
import { inForce, lampLine, lampNow } from "../src/tools/handlers.js";
import type * as T from "../src/api/types.js";

const NOW = new Date("2026-11-27T11:00:00Z");
const closure = (from: string | null, until: string | null, o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: `c-${from}-${until}`, kind: "closure", severity: "road_closed", road: "A9", direction: null, directionText: null,
  validity: { from, until }, headline: "Vollsperrung", description: null, delayMin: null, lengthM: null, ...o,
});
const ramp = (id: string, until: string | null): T.RoadSituation => ({ ...closure(null, until), id, severity: "major", headline: "AS gesperrt" });
const works: T.RoadSituation = { ...closure(null, null), id: "w", kind: "roadworks", severity: "narrowing" };
const red = (situations: T.RoadSituation[], closed = 1, extra: T.LampReason[] = []) => ({
  lamp: "red", lampReason: "road_closed", situations, lampReasons: [{ reason: "road_closed", lamp: "red", count: closed }, ...extra],
});

describe("inForce", () => {
  it("a start exactly now is in force, an end exactly now or a minute ago is not, open ends are", () => {
    expect(inForce(closure(NOW.toISOString(), null), NOW)).toBe(true);
    expect(inForce(closure(null, NOW.toISOString()), NOW)).toBe(false);
    expect(inForce(closure(null, "2026-11-27T10:59:00Z"), NOW)).toBe(false);
    expect(inForce(closure(null, "2026-11-27T11:01:00Z"), NOW)).toBe(true);
    expect(inForce(closure("2026-11-27T11:01:00Z", null), NOW)).toBe(false);
    expect(inForce(closure(null, null), NOW)).toBe(true);
  });
});

describe("lampNow (#289 A)", () => {
  it("red stands while a closure in force is read", () => {
    expect(lampNow(red([closure("2026-11-27T11:00:00Z", null)]), NOW).lamp).toBe("red");
    expect(lampLine(red([closure(null, "2026-12-01T00:00:00Z")]), "de", NOW)).toBe("Ampel Rot: Vollsperrung — A9, Ort nicht angegeben.");
  });
  it("a closure valid only from a later time never turns the lamp red; its start is said", () => {
    const d = red([closure("2026-12-03T19:00:00Z", "2026-12-04T05:00:00Z"), works], 1, [{ reason: "narrowing", lamp: "amber", count: 1 }]);
    expect(lampNow(d, NOW)).toMatchObject({ lamp: "amber", lampReason: "narrowing", plannedFrom: "2026-12-03T19:00:00Z" });
    expect(lampLine(d, "de", NOW)).toMatch(/^Ampel Gelb: Baustelle, Fahrbahn eingeengt; Vollsperrung geplant ab .*03\.12\..*20:00, jetzt nicht in Kraft\.$/u);
    expect(lampLine(d, "en", NOW)).toMatch(/^traffic light yellow: roadworks narrowing the carriageway; full closure planned from .*20:00, not in force now\.$/u);
  });
  it("a closure ended a minute ago does not hold red; with nothing else the lamp is green, not blank", () => {
    const d = red([closure(null, "2026-11-27T10:59:00Z")]);
    expect(lampNow(d, NOW)).toEqual({ lamp: "green", lampReason: null });
    expect(lampLine(d, "en", NOW)).toMatch(/^traffic light green: nothing in force reported/u);
  });
  it("only planned closures: green, the planned start said", () => {
    const d = red([closure("2026-12-03T19:00:00Z", null)]);
    expect(lampLine(d, "de", NOW)).toMatch(/^Ampel Grün: nichts in Kraft gemeldet; Vollsperrung geplant ab .*20:00, jetzt nicht in Kraft\.$/u);
    expect(lampLine(d, "en", NOW)).toMatch(/^traffic light green: nothing in force reported; full closure planned from/u);
  });
  it("the earliest planned start is said, and the reason count drops by the closure", () => {
    const d = { ...red([closure("2026-12-05T19:00:00Z", null), closure("2026-12-03T19:00:00Z", null)], 2, [{ reason: "jam", lamp: "amber", count: 1 }]), lampReasonsTotal: 3 };
    expect(lampNow(d, NOW)).toEqual({ lamp: "amber", lampReason: "jam", lampReasonsTotal: 2, plannedFrom: "2026-12-03T19:00:00Z" });
  });
  it("a closure the API counted but this read did not carry keeps red (it may be in force)", () => {
    expect(lampNow(red([closure("2026-12-03T19:00:00Z", null)], 2), NOW).lamp).toBe("red");
    expect(lampNow(red([works]), NOW).lamp).toBe("red");
  });
  it("another red reason leads when the full closure is only planned", () => {
    const read = [closure("2026-12-03T19:00:00Z", null), ramp("r1", null), ramp("r2", "2026-12-04T00:00:00Z")];
    const d = red(read, 1, [{ reason: "ramp_closed", lamp: "red", count: 2 }, { reason: "safety", lamp: "red", count: 1 }]);
    expect(lampNow(d, NOW)).toMatchObject({ lamp: "red", lampReason: "safety" });
    const ramps = red(read, 1, [{ reason: "ramp_closed", lamp: "red", count: 2 }]);
    expect(lampNow(ramps, NOW)).toMatchObject({ lamp: "amber", lampReason: "ramp_closed", plannedFrom: "2026-12-03T19:00:00Z" });
  });
  it("a ramp closure in force does not keep the full closure's red; one more closure in force than ramps does", () => {
    const d = red([closure("2026-12-03T19:00:00Z", null), ramp("r1", null)], 1, [{ reason: "ramp_closed", lamp: "amber", count: 1 }]);
    expect(lampNow(d, NOW)).toMatchObject({ lamp: "amber", lampReason: "ramp_closed", plannedFrom: "2026-12-03T19:00:00Z" });
    expect(lampLine(d, "de", NOW)).toMatch(/^Ampel Gelb: Anschlussstelle gesperrt; Vollsperrung geplant ab /u);
    const two = red([closure("2026-12-03T19:00:00Z", null), ramp("r1", null), ramp("r2", null)], 1, [{ reason: "ramp_closed", lamp: "amber", count: 1 }]);
    expect(lampNow(two, NOW).lamp).toBe("red");
    // A closure in force with the road_closed severity may be the full one: red stands.
    expect(lampNow(red([closure("2026-12-03T19:00:00Z", null), closure(null, null)], 1, [{ reason: "ramp_closed", lamp: "amber", count: 1 }]), NOW).lamp).toBe("red");
  });
  it("the counted ramp closures must be read too: a planned full closure beside unread ramp closures keeps red", () => {
    expect(lampNow(red([closure("2026-12-03T19:00:00Z", null), ramp("r1", null)], 1, [{ reason: "ramp_closed", lamp: "red", count: 2 }]), NOW).lamp).toBe("red");
  });
  it("without the API's lamp reasons, its lamp is kept", () => {
    const d = { lamp: "red", lampReason: "road_closed", situations: [closure("2026-12-03T19:00:00Z", null)] };
    expect(lampNow(d, NOW)).toBe(d);
  });
  it("a ramp closure alone is yellow at most, named as a ramp closure", () => {
    const d = { lamp: "red", lampReason: "ramp_closed", situations: [], lampReasons: [{ reason: "ramp_closed", lamp: "red", count: 3 }, { reason: "jam", lamp: "amber", count: 1 }] };
    expect(lampLine(d, "de", NOW)).toBe("Ampel Gelb: Anschlussstelle gesperrt.");
    expect(lampLine({ ...d, lampReasonsTotal: 2 }, "en", NOW)).toBe("traffic light yellow: a junction ramp closed (and 1 more reason).");
  });
  it("a lamp that is not red, or red for another reason, is the API's", () => {
    const amber = { lamp: "amber", lampReason: "jam", situations: [] };
    expect(lampNow(amber, NOW)).toBe(amber);
    const safety = { lamp: "red", lampReason: "safety", situations: [], lampReasons: [{ reason: "safety", lamp: "red", count: 1 }] };
    expect(lampNow(safety, NOW)).toBe(safety);
  });
});
