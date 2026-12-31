/**
 * The API's closed lists in words (src/tools/closed-list.ts). A value this server does not know is said as not known or
 * left out, never as one of the known ones: until 2.24.1 a price whose source says nothing of the tax would have been
 * said to include it. The lists in KNOWN are held to the contract: a value a later contract adds to one of them turns this
 * file red. The other lists of the fixture are deliberately not held: their values are passed on as data, looked up in a map
 * that says or leaves out what it does not hold, or compared with the one value a statement is about.
 */
import { readFileSync } from "node:fs";
import ts from "typescript";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { osmTypeWord } from "../src/tools/address-words.js";
import { priceText } from "../src/tools/charging.js";
import { pricesText, taxNotStated } from "../src/tools/charging-fees.js";
import { NOT_KNOWN, wordOf } from "../src/tools/closed-list.js";
import { placeZoneVerdict } from "../src/tools/driving-rules.js";
import { platformLine } from "../src/tools/facilities.js";
import { closureScopeOf, headlineWords, jamWords, KIND, lampNow, lampText, withClosures } from "../src/tools/handlers.js";
import { zoneHead } from "../src/tools/location.js";
import { isNamed } from "../src/tools/named-place.js";
import { parkingOccupancyText } from "../src/tools/parking-words.js";
import { railReasonLine, stationPageSectionsText } from "../src/tools/station-sections.js";
import { phaseIdle, phaseWords } from "../src/tools/words-phase.js";
import { sectionsText } from "../src/tools/work-facts.js";
import { handlerFor, mockServer, problem, takeRefused } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

const NEW = "a_later_value";
const later = <V>(): V => NEW as V;
const NOW = new Date("2026-12-30T12:00:00Z");
type All<V extends string> = Record<V, true>;

/** What the server knows of each list it says in words; the types keep the maps in src complete, this keeps the types to the contract. */
const KNOWN: Record<string, Record<string, true>> = {
  "ChargingPlace.price.basis": { net: true, gross: true, not_stated: true } satisfies All<T.PriceBasis>,
  "ListedAddress.osmType": { node: true, way: true, relation: true } satisfies All<T.OsmType>,
  "ChargeFeeHours.zone": { local: true, utc: true } satisfies All<T.FeeZone>,
  "MotorwayEntryView.jam.endSide": { past: true, before: true, at: true } satisfies All<T.JamSide>,
  "MotorwayEntryView.jam.trend.direction": { growing: true, shrinking: true, stable: true } satisfies All<T.JamDirection>,
  "MotorwayEntryView.jam.trend.metric": { length: true, delay: true } satisfies All<T.JamMetric>,
  "MotorwayEntryView.jam.usual.verdict": { usual: true, unusual: true } satisfies All<T.JamVerdict>,
  "MotorwayEntryView.jam.howLong.dayKind": { weekday: true, weekend: true } satisfies All<T.JamDays>,
  "WordsPhase.state": { in_force: true, not_begun: true, ended: true } satisfies All<T.PhaseState>,
  "RoadConditionsData.lamp": { green: true, amber: true, red: true } satisfies All<T.Lamp>,
  "RoadConditionsData.lampReason": {
    road_closed: true, ramp_closed: true, safety: true, bridge_closed: true, long_jam: true, jam: true, weather_warning: true, slippery: true, warning: true, narrowing: true, limited_sight: true,
  } satisfies All<T.LampReasonCode>,
  "RoadSituation.kind": { closure: true, roadworks: true, jam: true, accident: true, hazard: true, restriction: true, weather: true, recommendation: true, other: true } satisfies All<T.RoadKind>,
  "RoadSituation.closureScope": { ramp: true, carriageway: true } satisfies All<NonNullable<T.RoadSituation["closureScope"]>>,
  "RoadSituation.headlineBy": { publisher: true, viafrei: true } satisfies All<T.HeadlineBy>,
  "RoadContextItem.detourState": { standby: true, dated: true } satisfies All<T.DetourState>,
  "NearbyPartStatus.status": { ok: true, timeout: true, not_permitted: true, unavailable: true, not_requested: true } satisfies All<T.PartStatus>,
  "NearbyPartStatus.part": { fuel: true, charging: true, parking: true, station: true, junction: true, motorways: true, needs: true, city_places: true } satisfies All<T.NearbyPart>,
  "ParkingSite.occupancy.state": { free: true, filling: true, full: true, closed: true, unknown: true, other: true } satisfies All<T.OccupancyState>,
  "CoachDeparture.vehicle": { coach: true, train: true } satisfies All<T.CoachVehicle>,
  "PlatformFacts.stepFree": { yes: true, partial: true, no: true, unknown: true } satisfies All<T.Limitation>,
  "PageRailAmpel.lamp": { green: true, yellow: true, red: true, unknown: true } satisfies All<T.RailLamp>,
  "PageRailReason.kind": { cancelled: true, late: true, median: true, platform: true, alert: true, sight: true, line: true } satisfies All<T.RailReason["kind"]>,
  "PageLift.state": { active: true, inactive: true, unknown: true } satisfies All<T.StationPageLift["state"]>,
  "PageStepFreePlatform.lift": { ok: true, out: true, unknown: true, none: true } satisfies All<T.ApiPagePlatform["lift"]>,
  "LocationData.lowEmissionZone.verdict": { inside: true, transfer: true, outside: true, unknown: true } satisfies All<T.LowEmissionZone["verdict"]>,
  "ZoneVerdict.kind": { inside: true, transfer: true, outside: true, unknown: true } satisfies All<T.ZoneVerdict["kind"]>,
  "PlaceItem.match": { exact: true, similar: true } satisfies All<NonNullable<T.PlaceItem["match"]>>,
  ...Object.fromEntries(["OSMCarPark", "MotorwayCarPark", "Poi", "Object"].flatMap((schema) => [
    [`${schema}.whoMayPark`, { public: true, visitors: true, customers: true, permit: true, residents: true, employees: true, disabled: true, delivery: true, emergency_services: true, private: true, not_public: true, other: true } satisfies All<T.WhoMayPark>],
    [`${schema}.forVehicles`, { car: true, electric_car: true, shared_car: true, taxi: true, service_vehicle: true, lorry: true, coach: true, motorhome: true, bicycle: true } satisfies All<T.ParkingVehicle>],
    [`${schema}.ruleStatedBy`, { access: true, name: true }],
  ])),
  "RegisterFacility.facility": {
    parking: true, bicycleParking: true, localPublicTransport: true, publicFacilities: true, lockerSystem: true, taxiRank: true, travelNecessities: true, wifi: true, travelCentre: true, railwayMission: true, dbLounge: true, lostAndFound: true, carRental: true,
  } satisfies All<T.StationFacility>,
  "StationStaff.service": { information_desk: true, local_service: true, mobility_service: true } satisfies All<T.StationService>,
  // Read by a comparison that already says any other value as not stated, or nothing of it.
  "ChargeAmount.tax": { included: true, excluded: true, not_stated: true },
  "ChargeTimeFee.countsFrom": { end_of_charging: true, start_of_charging: true, not_stated: true },
  "ChargePoint.availability.state": { available: true, occupied: true, reserved: true, out_of_order: true, unknown: true, other: true, stale: true },
  "RefreshData.state": { pending: true, refreshed: true, none_due: true, refused: true, failed: true },
  "MessageTranslation.state": { done: true, pending: true, none: true },
  "ResolvePlaceMeta.unresolved": { ambiguous: true, outside_germany: true, not_found: true, address_not_found: true, house_number: true, no_coordinate: true, gazetteer_empty: true },
};

const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/api-closed-lists.json", import.meta.url), "utf8")) as { "x-source": { release: string }; lists: Record<string, string[]> };

describe("the values the server knows are the contract's", () => {
  it.each(Object.entries(KNOWN))("%s", (field, known) => {
    expect(Object.keys(known).sort(), `${field}: a value the contract added needs its words, or to be said as not known`).toEqual(FIXTURE.lists[field]);
  });
  it("the fixture is of the API release api.pin names or of a later one", () => {
    const pin = /^api_version=(.+)$/mu.exec(readFileSync(new URL("../api.pin", import.meta.url), "utf8"))![1]!;
    expect(FIXTURE["x-source"].release.localeCompare(pin, "en", { numeric: true })).toBeGreaterThanOrEqual(0);
  });
});

const every = (say: (l: Language) => unknown): unknown[] => LANGUAGES.map(say);

describe("a value not known here is never said as a known one", () => {
  const price = (basis: unknown, l: Language) => priceText({ amount: 0.57, basis, currency: "EUR" } as NonNullable<T.ChargingPlace["price"]>, l)!;
  it("a price: net, gross, and for anything else that the tax is not stated, in the seven languages", () => {
    expect([price("net", "de"), price("gross", "de"), price("not_stated", "de")]).toEqual(["0,57 €/kWh netto", "0,57 €/kWh brutto", "0,57 €/kWh (Steuer nicht angegeben)"]);
    expect([price("net", "en"), price("gross", "en"), price("not_stated", "en")]).toEqual(["0.57 €/kWh net", "0.57 €/kWh gross", "0.57 €/kWh (tax not stated)"]);
    for (const l of LANGUAGES) {
      expect(new Set([price("net", l), price("gross", l), price("not_stated", l)]).size, l).toBe(3);
      expect(price("not_stated", l), l).toContain(taxNotStated(l));
      for (const other of [NEW, null, undefined, "toString"]) expect(price(other, l), l).toBe(price("not_stated", l));
    }
    expect(new Set(every(taxNotStated)).size).toBe(LANGUAGES.length);
  });
  it("wordOf: nothing for none, for an unknown value and for a name every object has", () => {
    expect([wordOf({ a: 1 }, "a"), wordOf({ a: 1 }, "b"), wordOf({ a: 1 }, null), wordOf({ a: 1 }, undefined), wordOf({ a: 1 }, "toString")]).toEqual([1, undefined, undefined, undefined, undefined]);
  });
  it("an address's OpenStreetMap object", () => {
    expect(osmTypeWord(later(), "de")).toBeNull();
    expect(osmTypeWord(null, "en")).toBeNull();
    expect([osmTypeWord("node", "en"), osmTypeWord("relation", "en")]).toEqual(["address point (OSM node)", "multipart outline (OSM relation; point = its centre)"]);
  });
  it("the hours of a fee: the time zone and a day", () => {
    const amount = { amount: 0.1, currency: "EUR", tax: "included", taxRate: null };
    const fee = (zone: string, day: string): string => pricesText({ perKwh: null, perMinute: null, perSession: null, updatedAt: null, timeFees: [{
      perMinute: amount, capAmount: null, fromMinute: null, toMinute: null, countsFrom: "start_of_charging", hours: [{ from: "08:00", to: "20:00", days: [day], zone }], validFrom: null, validUntil: null, texts: [],
    }] }, { from: false, feesDiffer: false }, "en", NOW)!;
    expect(fee("local", "monday")).toContain("Mon 08:00–20:00");
    expect(fee("local", "monday")).not.toMatch(/UTC|time zone/u);
    expect(fee("utc", "monday")).toContain("08:00–20:00 UTC as the operator states");
    expect(fee(NEW, "monday")).toContain("08:00–20:00 (time zone not known)");
    expect(fee("local", NEW)).toContain("other days 08:00–20:00");
  });

  const jam = (o: Partial<T.RoadJam>): T.RoadJam => ({ lengthKm: null, endText: null, endPlace: null, trend: null, usual: null, howLong: null, routeRecommendations: [], ...o });
  it("a jam's end: at the place, or how far from it and no side", () => {
    const end = (side: string, l: Language = "en") => jamWords(l, jam({ endText: "x", endPlace: { km: 2, side, place: "Erkner" } }), NOW);
    expect([end("past"), end("before"), end("at"), end(NEW)]).toEqual([", end of the jam 2.0 km past Erkner", ", end of the jam 2.0 km before Erkner", ", end of the jam at Erkner", ", end of the jam 2.0 km from Erkner"]);
    for (const l of LANGUAGES) expect(new Set(["past", "before", "at", NEW].map((s) => end(s, l))).size, l).toBe(4);
  });
  it("a jam's trend, the hour's usual and how long jams last are left out", () => {
    const trend = (direction: string, metric: string) => jamWords("en", jam({ trend: { direction, metric, earlier: { at: "2026-12-30T11:30:00Z", value: 600 } } as T.RoadJam["trend"] }), NOW);
    expect([trend("growing", "length"), trend("growing", "delay"), trend(NEW, "length"), trend("growing", NEW)]).toEqual([", growing (about 0.6 km 30 min ago)", ", growing (+10 min 30 min ago)", "", ""]);
    const usual = (verdict: string) => jamWords("en", jam({ usual: { verdict, weeks: 8, jamWeeks: 6, weekday: 1, hour: 7 } }), NOW);
    expect([usual("usual").slice(0, 9), usual("unusual").slice(0, 11), usual(NEW)]).toEqual([", usual f", ", unusual f", ""]);
    const howLong = (dayKind: string) => jamWords("en", jam({ howLong: { cases: 9, fromHours: 1, toHours: 2, dayKind, weeks: 8 } }), NOW);
    expect([howLong("weekend").includes("at weekends"), howLong("weekday").includes("on weekdays"), howLong(NEW)]).toEqual([true, true, ""]);
  });
  it("a phase of works: its times alone, and it is not said to be over", () => {
    const phase: T.WordsPhase = { from: null, until: "2027-01-05T17:00:00Z", state: later() };
    const words = phaseWords(phase, null, "en", NOW);
    expect(words).toContain("until");
    expect(words).not.toMatch(/over|not begun|in force|undefined/u);
    expect(phaseIdle({ validity: { from: null, until: null }, wordsPhase: phase }, NOW)).toBe(false);
    expect(phaseIdle({ validity: { from: null, until: null }, wordsPhase: { ...phase, state: "ended" } }, NOW)).toBe(true);
  });
  it("a section of works beside a closed one: nothing of whether it is closed", () => {
    const section = (kind: string, id: string): T.RoadSection => ({ id, kind, severity: "minor", validity: { from: null, until: null }, location: { lat: 50, lon: 7 }, distanceM: 100, place: `P${id}`, lanes: null, lengthM: null });
    const say = (kind: string): string => sectionsText({ kind: "roadworks", validity: { from: null, until: null }, sections: [section("closure", "1"), section(kind, "2")] }, "en", NOW, () => "", (m) => `${m} m`).join("");
    expect(say("roadworks")).toContain("P2, not fully closed");
    expect(say(NEW)).toContain("P2, 100 m");
  });
  it("a road's lamp and its reason, and the kind of a report", () => {
    const lamp = (o: object, l: Language) => lampText({ lamp: "red", lampReason: "jam", ...o } as never, l);
    for (const l of LANGUAGES) {
      // Not known, and nothing else: that nothing is reported is known of green alone.
      for (const lampReason of [null, NEW]) expect(lamp({ lamp: NEW, lampReason }, l), l).toMatch(new RegExp(`^\\p{L}+(?: \\p{L}+)? ${NOT_KNOWN[l]}$`, "u"));
      // Its reason is said beside it where that is known.
      expect(lamp({ lamp: NEW }, l), l).toBe(`${lamp({ lamp: NEW, lampReason: null }, l)}:${lamp({}, l).split(":")[1]}`);
      expect(lamp({ lampReason: null }, l), l).toBe(lamp({}, l).split(":")[0]);
      for (const o of [{ lamp: NEW }, { lampReason: NEW }]) expect(lamp(o, l), l).not.toContain(NEW);
      expect(headlineWords({ kind: NEW, headline: "" } as T.RoadSituation, l), l).toBe(KIND()[l].other);
    }
    expect(lamp({ lampReason: NEW }, "en")).toBe("traffic light red: another reason");
  });
  it("a lamp not known here is not hidden by a green one, nor does it hide a graver one", () => {
    const road = (lamp: string) => ({ data: { lamp, lampReason: null, situations: [{ id: lamp }] }, meta: {} }) as never;
    const both = (works: string, closures: string) => withClosures(road(works), road(closures)).data.lamp;
    expect([both("green", NEW), both(NEW, "green"), both(NEW, "amber"), both("red", NEW), both("green", "amber"), both("red", "amber")]).toEqual([NEW, NEW, "amber", "red", "amber", "red"]);
    // The planned closure's red falls away; the next reason's lamp stands.
    const later = { id: "p", kind: "closure", severity: "road_closed", closureScope: "carriageway", headline: "", validity: { from: "2027-01-05T00:00:00Z", until: null } };
    const now = (...lamps: string[]) => lampNow({ lamp: "red", lampReason: "road_closed", situations: [later], lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }, ...lamps.map((l, i) => ({ reason: `r${i}`, lamp: l, count: 1 }))] } as never, NOW).lamp;
    expect([now(), now("green", NEW), now(NEW, "amber"), now("green", "amber", "red"), now("green")]).toEqual(["green", NEW, "amber", "red", "green"]);
  });
  it("a closure whose scope is not known here is read as one without a scope", () => {
    const closure = (closureScope: unknown, severity: string) => closureScopeOf({ kind: "closure", severity, closureScope, headline: "A8", subtitle: null, validity: { from: null, until: null } } as never);
    expect([closure(NEW, "road_closed"), closure(null, "road_closed"), closure("ramp", "minor"), closure("carriageway", "minor")]).toEqual([null, null, "ramp", "carriageway"]);
  });
  it("a headline worded by someone not known here is not the publisher's", () => {
    const words = (headlineBy: unknown) => headlineWords({ kind: "jam", headline: "A3: Stau", headlineBy } as T.RoadSituation, "de");
    expect([words("publisher"), words(null), words(undefined), words(NEW)]).toEqual(["A3: Stau", "A3: Stau", "A3: Stau", "Stau"]);
  });
  it("a platform's access and a parking site's state", () => {
    const line = platformLine("en", { name: null, tracks: ["1"], stated: true, stepFree: NEW, wheelchair: "yes", tactileGuidance: NEW, levelBoarding: "no", heightCm: null } as never);
    expect(line).toContain("step-free: unknown · wheelchair accessible · tactile guidance: unknown · no level boarding");
    const state = (s: string) => parkingOccupancyText({ free: null, total: null, state: s, observedAt: null }, "en", NOW);
    expect([state("other"), state(NEW)]).toEqual(["no occupancy published", "operator's status: not known"]);
  });
  it("a station page's lamp, lift, reason and step-free way", () => {
    const page = (sections: object[]) => stationPageSectionsText({ station: { name: "X" }, pageUrl: null, sections } as never, "en", NOW);
    const at = "2026-12-30T11:00:00Z";
    const lamp = page([{ id: "rail_ampel", asOf: at, sources: [], lamp: NEW, reasons: [], lines: [{ line: "S1", long: false, lamp: NEW }] }]);
    const grey = page([{ id: "rail_ampel", asOf: at, sources: [], lamp: "unknown", reasons: [], lines: [{ line: "S1", long: false, lamp: "unknown" }] }]);
    const colour = /: (\S+) —/u.exec(grey)![1]!;
    expect(lamp).toContain(`: ${colour} (`);
    expect(lamp).toContain(`S1 ${colour}`);
    expect(railReasonLine({ kind: later() }, "en")).toBe("");
    expect(page([{ id: "rail_ampel", asOf: at, sources: [], lamp: "red", reasons: [{ kind: NEW }], lines: [] }])).not.toMatch(/undefined|—/u);
    expect(page([{ id: "lifts", asOf: at, sources: [], units: [{ kind: "elevator", description: null, tracks: [], state: NEW, reason: null, resumeAt: null }] }])).toContain("unknown");
    const way = (lift: string) => page([{ id: "step_free_now", asOf: at, sources: [], platforms: [{ tracks: ["1"], name: null, lift }], blocked: [], steplessAccess: null }]);
    expect(way("ok")).not.toBe(way("unknown"));
    expect(way(NEW)).toBe(way("unknown"));
    const access = (steplessAccess: string) => page([{ id: "step_free_now", asOf: null, sources: [], platforms: [], blocked: [], steplessAccess }]);
    expect(access(NEW)).toBe(access("unknown"));
    expect(access("yes")).toContain("Step-free access per DB: yes");
  });
  it("a low-emission zone's verdict: neither in nor out, nor that no boundary is held", () => {
    const head = (verdict: string, l: Language) => zoneHead({ verdict, zone: "Umweltzone Köln", distanceM: 900 } as T.LowEmissionZone, l, "Köln");
    for (const l of LANGUAGES) expect(new Set(["inside", "transfer", "outside", "unknown", NEW].map((v) => head(v, l))).size, l).toBe(5);
    expect(head(NEW, "en")).toBe("I cannot say whether Köln lies in a low-emission zone (Umweltzone); the signs on site decide (sign 270.1).");
    for (const l of LANGUAGES) expect(placeZoneVerdict({ kind: later(), distanceM: null }, [], "Köln", l), l).toBe(head(NEW, l));
    expect(placeZoneVerdict({ kind: "unknown", distanceM: null }, [], "Köln", "en")).toBeNull();
  });
  it("a row of the place search is one the text names only where the API says so, or says nothing", () => {
    expect([{}, { match: "exact" }, { match: "similar" }, { match: NEW }].map((p) => isNamed(p as T.PlaceItem))).toEqual([true, true, false, false]);
  });
});

describe("a name the API cannot search with", () => {
  beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
  afterEach(() => mockServer.resetHandlers());
  afterAll(() => mockServer.close());
  const LONG = "Köln Hauptbahnhof am Dom, Gleis 1 bis 11, bitte die nächsten Züge nach Bonn und Koblenz und weiter";
  it.each([["get_train_departures", { station: LONG }, "listStations"], ["check_weather_warnings", { place: LONG }, "resolvePlace"], ["find_cheapest_fuel", { place: LONG, fuel: "e10" }, "resolvePlace"], ["find_cheapest_fuel", { place: "K", fuel: "e10" }, "resolvePlace"], ["get_train_departures", { station: "K" }, "listStations"], ["check_station_facilities", { station: "K" }, "listStations"], ["find_address", { query: "Abc" }, "listAddresses"], ["check_weather_warnings", { place: "K" }, "resolvePlace"]] as const)("%s: a sentence to act on, in every language", async (tool, args, op) => {
    mockServer.use(handlerFor(op, () => problem(400, "invalid-parameter", "One or more parameters are invalid.", ["query.q"])));
    const { client, close } = await connect();
    try {
      const said = new Set<string>();
      for (const language of LANGUAGES) {
        const r = (await client.callTool({ name: tool, arguments: { ...args, language } })) as Parameters<typeof textOf>[0];
        expect(textOf(r)).toContain("Köln Hbf");
        expect(textOf(r)).not.toContain("parameters are invalid");
        // Which it is the API does not say, so each is named.
        if (language === "en") expect(textOf(r)).toContain("too short, too long or not complete");
        said.add(textOf(r));
      }
      expect(said.size).toBe(LANGUAGES.length);
    } finally {
      await close();
    }
    // The catalogue takes such a name and the API does not: that the request is refused is the case itself.
    expect(takeRefused().every((x) => x.startsWith(`${op} query.q`))).toBe(true);
  });
});

/** A word chosen by "this value of a closed list, else the other": `x.basis === "net" ? pick(…) : pick(…)`, both sides words. */
export function choices(file: string, text: string, values: ReadonlySet<string>): string[] {
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const words = (n: ts.Node): boolean => (ts.isParenthesizedExpression(n) ? words(n.expression)
    : ts.isConditionalExpression(n) ? words(n.whenTrue) && words(n.whenFalse)
    : ts.isCallExpression(n) ? n.expression.getText() === "pick" : ts.isStringLiteralLike(n) ? /\p{L}{2}/u.test(n.text) : ts.isTemplateExpression(n));
  const out: string[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isConditionalExpression(n) && ts.isBinaryExpression(n.condition) && /^[!=]==$/u.test(n.condition.operatorToken.getText())
      && ts.isPropertyAccessExpression(n.condition.left) && ts.isStringLiteralLike(n.condition.right) && values.has(n.condition.right.text) && words(n.whenTrue) && words(n.whenFalse)) {
      out.push(`${file}: ${n.condition.getText()}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(tree);
  return out;
}

describe("no word is chosen by one value, else the other", () => {
  const values = new Set(Object.values(FIXTURE.lists).flat());
  /** Each says the rest as not known, or stands behind a check of the value; or its value is no closed list of the API's. */
  const ALLOWED = [
    "src/tools/charging-fees.ts: f.countsFrom === \"end_of_charging\"", // inside a check for the two
    "src/tools/handlers.ts: p.side === \"past\"", // likewise
    "src/tools/named-place.ts: found.why === \"ambiguous\"", // which question is asked, no word of the value
    "src/tools/fuel.ts: s.openingState === \"open\"", // behind a check for the two
    "src/tools/fuel-words.ts: d.hoursFreshness === \"stale\"", // proposed, in no contract yet
  ];
  itReadsSources("in no source", () => {
    const found = [...new Set(sourceFiles().filter((f) => !/operations|home-page|^src\/prompts\//u.test(f)).flatMap((f) => choices(f, sourceText(f), values)))];
    expect(found.filter((f) => !ALLOWED.includes(f))).toEqual([]);
  });
  it("a planted one is found", () => {
    expect(choices("x.ts", 'const b = price.basis === "net" ? (pick(l, a)) : pick(l, b);', values)).toEqual(['x.ts: price.basis === "net"']);
    expect(choices("x.ts", 'const b = z.kind === "node" ? "Knoten" : z.kind === "way" ? "Weg" : "Relation";', values)).toHaveLength(2);
    expect(choices("x.ts", 'const b = x.kind === "ramp" ? 5 : 4;', values)).toEqual([]);
  });
});
