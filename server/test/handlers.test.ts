/**
 * What each tool answers, case by case: the body text in German and English (pinned as text files under
 * test/__snapshots__/handlers, reviewed like code), the operation asked with which query, the credit and the notes
 * in `_meta`, and the model-actionable errors. Every answer starts from the API contract's v0.3.0 example
 * (test/fixtures/api-openapi.json), changed only in the fields a case is about.
 */
import { LANGUAGES } from "../src/presentation.js";
import { namedTowns } from "../src/tools/context.js";
import { gazetteer as placesHeld, gazetteer, row as placeRow } from "./gazetteer.js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { ApiError } from "../src/api/client.js";
import { pinned } from "./pinned.js";
import { haversineM } from "../src/tools/location.js";
import { connect, textOf } from "./harness.js";
import { atMoment } from "./moment.js";
import { placeZoneVerdict } from "../src/tools/driving-rules.js";
import { GAPS, HANDLERS, jamHeadline, lampText, lorryLine, nearestMotorways, poiOrder, roadworksWindow } from "../src/tools/handlers.js";
import type * as T from "../src/api/types.js";
import { noMobileLine, SPEED_NOTICE_DE } from "../src/tools/speed-cameras.js";
import { kmText } from "../src/tools/nearby.js";
import { conditionSentence } from "../src/tools/watch-words.js";
import { linePunctualityNote, TRANSIT_WORDS } from "../src/tools/transit.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

type Body = { data: unknown; meta: Record<string, unknown> };
const LANGS = ["de", "en"] as const;
/** The contract's warning without the issuer-text keys (an API release before them): the legacy block. */
const legacyWarning = (w: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(w).filter(([k]) => !["description", "instruction", "urgency", "certainty", "english", "unaltered"].includes(k)));
const at = { lat: 52.52, lon: 13.405 };

async function call(tool: string, args: Record<string, unknown>, o: Parameters<typeof connect>[0] = {}): Promise<CallToolResult> {
  const { client, close } = await connect(o);
  try {
    return (await client.callTool({ name: tool, arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}

/** The answer without its credit footer (the part after the last blank line). */
const body = (r: CallToolResult): string => {
  const t = textOf(r);
  const i = t.lastIndexOf("\n\n");
  return i < 0 ? t : t.slice(0, i);
};
const footer = (r: CallToolResult): string => textOf(r).slice(textOf(r).lastIndexOf("\n\n") + 2);

/** Answers `op` with its contract example, `data` replaced (and `meta` merged) where given. */
function serve(op: string, data?: unknown, meta: Record<string, unknown> = {}): void {
  mockServer.use(
    handlerFor(op, () => {
      const ex = exampleOf<Body>(op);
      return HttpResponse.json({ data: data === undefined ? ex.data : data, meta: { ...ex.meta, ...meta } });
    }),
  );
}
const ex = <T>(op: string): T => exampleOf<{ data: T; meta: Record<string, unknown> }>(op).data;
const ops = (): string[] => calls.map((c) => c.operationId);
const query = (op: string): Record<string, string>[] => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
const paths = (op: string): string[] => calls.filter((c) => c.operationId === op).map((c) => c.url.pathname);
const meta = (r: CallToolResult) => r._meta as Record<string, unknown>;

type Sit = Record<string, unknown>;
const situation = (o: Sit = {}): Sit => ({ ...(ex<{ situations: Sit[] }>("getMotorwayConditions").situations[0] as Sit), ...o });
const roads = (situations: Sit[], lampReason = "narrowing"): Record<string, unknown> => ({ ...ex<object>("getMotorwayConditions"), lampReason, situations });
const rich = [
  situation({ road: "A1", directionText: "Richtung Köln", headline: "Stau", delayMin: 12, validity: { from: "2026-03-30T08:00:00Z", until: "2026-03-30T10:00:00Z" }, distanceM: 1800 }),
  situation({ road: null, headline: "Unfall", delayMin: null, distanceM: 400 }),
  situation({ road: "B 27", headline: "Baustelle" }),
];

describe("check_autobahn_traffic", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T09:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  for (const language of LANGS) {
    it(`two roads (${language}): one read per road, each block headed by its road, situation details rendered`, async () => {
      serve("getMotorwayConditions", roads(rich));
      const r = await call("check_autobahn_traffic", { roads: ["A1", "A7"], kinds: ["warning"], limit: 2, cursor: "c1", language });
      expect(r.isError).toBeUndefined();
      expect(query("getMotorwayConditions")).toEqual([
        { kinds: "jam,accident,hazard,weather,other", limit: "100", cursor: "c1", lang: language },
        { kinds: "jam,accident,hazard,weather,other", limit: "100", cursor: "c1", lang: language },
      ]);
      expect(paths("getMotorwayConditions")).toEqual(["/v1/motorways/A1/conditions", "/v1/motorways/A7/conditions"]);
      await pinned("handlers", body(r));
      expect(meta(r)["nextCursor"]).toBeUndefined();
    });
  }

  it("asks five roads, refuses a sixth as the schema does; one road passes its next cursor on", async () => {
    serve("getMotorwayConditions", roads([]), { page: { limit: 20, hasMore: true, nextCursor: "next-1" } });
    const six = await call("check_autobahn_traffic", { roads: ["A1", "A2", "A3", "A4", "A5", "A6"], language: "en" });
    expect(textOf(six)).toBe("MCP error -32602: Input validation error: Invalid arguments for tool check_autobahn_traffic: Too big: expected array to have <=5 items at roads");
    expect(calls).toHaveLength(0);
    await call("check_autobahn_traffic", { roads: ["A1", "A2", "A3", "A4", "A5"], language: "en" });
    // More than a page holds: the hazards and accidents of each road are read on their own as well (viafrei-api#599).
    const five = ["A1", "A2", "A3", "A4", "A5"].map((r) => `/v1/motorways/${r}/conditions`);
    expect(paths("getMotorwayConditions").sort()).toEqual([...five, ...five].sort());
    expect(query("getMotorwayConditions").filter((q) => q["kinds"] === "hazard,accident,other" && q["limit"] === "100")).toHaveLength(5);
    calls.length = 0;
    const one = await call("check_autobahn_traffic", { roads: ["A1"], language: "en" });
    expect(meta(one)["nextCursor"]).toMatch(/^next-1\.0\.[0-9a-z]+-d$/u);
    expect(body(one)).toBe("A1 — No jam reported.\ntraffic light yellow: roadworks or a restriction.\n… more entries on the next page.");
  });

  it("without a limit lists twenty situations", async () => {
    serve("getMotorwayConditions", roads(Array.from({ length: 25 }, (_, i) => situation({ headline: `S${i}` }))));
    const r = await call("check_autobahn_traffic", { roads: ["A1"], language: "en" });
    expect(body(r).split("\n").filter((l) => l.startsWith("• "))).toHaveLength(20);
    expect(body(r)).toContain("S19");
    expect(body(r)).not.toContain("S20");
  });

  it("a Land by its name: the state's motorway conditions, asked by its Land code", async () => {
    serve("listStateRoadConditions", { ...exampleOf<{ data: T.RoadConditionsData }>("listStateRoadConditions").data, situations: exampleOf<{ data: T.RoadConditionsData }>("listStateRoadConditions").data.situations.filter((s) => s.kind === "roadworks") });
    const r = await call("check_autobahn_traffic", { land: "saarland", kinds: ["roadworks"], limit: 1, language: "en" });
    expect(paths("listStateRoadConditions")).toEqual(["/v1/states/10/road-conditions"]);
    expect(query("listStateRoadConditions")).toEqual([{ kinds: "roadworks", road_class: "motorway", limit: "100", lang: "en" }]);
    expect(body(r)).toBe("No jam reported.\nCounted, in force and planned: 1 roadworks site or restriction.\ntraffic light yellow: traffic message.\nOutside Saarland on the same roads, counted, not listed: A101 7.\n• Roadworks (Baustelle): A103, since 2026-03-29 21:33");
  });

  it("a position: the motorway conditions around it, the radius in metres", async () => {
    const r = await call("check_autobahn_traffic", { ...at, radius_km: 3, language: "en" });
    expect(query("listRoadConditions")).toEqual([{ at: "52.52,13.405", radius_m: "3000", road_class: "motorway", limit: "100", lang: "en" }]);
    expect(body(r)).toBe("No jam reported. Searched within 25 km of 52.520, 13.405.\ntraffic light yellow: roadworks or a restriction.\n• Roadworks (Baustelle): A103, since 2026-03-29 21:33, about 0.5 km away");
  });

  for (const language of LANGS) {
    it(`no road, no Land, no position (${language}): asks for a road or a Land in today's words, asks the API nothing`, async () => {
      const r = await call("check_autobahn_traffic", { language });
      expect(r).toEqual({
        content: [{ type: "text", text: language === "de" ? 'Bitte roads (Autobahnnummern, z. B. ["A9"]) oder land (ein Bundesland, z. B. "bayern") angeben. Hat die Person nichts davon genannt, bitte fragen, welche Autobahn oder welches Bundesland; für den Verkehr in einer Stadt check_road_status. Zum Beispiel {"roads": ["A9"]} oder {"land": "bayern"}.' : 'Give roads (motorway numbers, e.g. ["A9"]) or land (one Bundesland, e.g. "bayern"). If the person named neither, ask which motorway or which Land; for a town\'s own traffic use check_road_status. For example {"roads": ["A9"]} or {"land": "bayern"}.' }],
        isError: true,
        _meta: { errorCode: "invalid_input", errorReason: "place_missing" },
      });
      expect(calls).toHaveLength(0);
    });
  }
});

describe("check_road_status", () => {
  it("a Land as the place: the Land's situations by its key, the road kept", async () => {
    serve("listStateRoadConditions", roads([]));
    const r = await call("check_road_status", { road: "L1025", place: "niedersachsen", language: "de" });
    expect(paths("listStateRoadConditions")).toEqual(["/v1/states/03/road-conditions"]);
    expect(ops()).not.toContain("listPlaces");
    expect(body(r)).toBe("L1025 in Niedersachsen: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist.");
  });
  it("a lorry question about a city that is also a Land keeps the place's point", async () => {
    serve("listRoadConditions", roads([]));
    serve("listLorryRules", []);
    await call("check_road_status", { place: "Bremen", vehicle: "lorry", language: "de" });
    expect(ops()).not.toContain("listStateRoadConditions");
    expect(query("listLorryRules")[0]?.["at"]).toMatch(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/u);
  });
  for (const language of LANGS) {
    it(`a lorry question about a place not found: the lorry answer's own sentence; without a vehicle, the tool's (${language})`, async () => {
      serve("listPlaces", []);
      const lorry = await call("check_road_status", { place: "Bremen-Gröpelingen", vehicle: "lorry", language });
      expect(lorry.isError).toBe(true);
      expect(textOf(lorry)).toBe(language === "de"
        ? 'Ort "Bremen-Gröpelingen" nicht gefunden. Bitte genauer angeben, z. B. mit Postleitzahl.'
        : 'Place "Bremen-Gröpelingen" not found. Please be more specific, e.g. with a postcode.');
      const plain = await call("check_road_status", { place: "Bremen-Gröpelingen", language });
      expect(textOf(plain)).not.toContain("Postleitzahl");
      expect(textOf(plain)).not.toContain("postcode");
    });
  }
  it("a Land by its English name, named in the answer's language", async () => {
    serve("listStateRoadConditions", roads([]));
    const de = await call("check_road_status", { road: "L1025", place: "Lower Saxony", language: "de" });
    expect(body(de)).toBe("L1025 in Niedersachsen: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist.");
    const en = await call("check_road_status", { road: "L1025", place: "Lower Saxony", language: "en" });
    expect(body(en)).toBe("L1025 in Lower Saxony: there is no traffic message — which explicitly does not mean the road is clear.");
    expect(paths("listStateRoadConditions")).toEqual(["/v1/states/03/road-conditions", "/v1/states/03/road-conditions"]);
  });

  it("a motorway number in any spelling asks its conditions with the horizon", async () => {
    serve("getMotorwayConditions", roads(rich));
    const r = await call("check_road_status", { road: "a 1", horizon_days: 3, limit: 5, language: "en" });
    expect(paths("getMotorwayConditions")).toEqual(["/v1/motorways/A1/conditions"]);
    expect(query("getMotorwayConditions")).toEqual([{ horizon_days: "3", limit: "100", lang: "en" }]);
    await pinned("handlers", body(r));
  });

  it("another road at a position keeps only that road's situations", async () => {
    serve("listRoadConditions", roads(rich, "narrowing"));
    const r = await call("check_road_status", { ...at, road: "b27", horizon_days: 2, language: "en" });
    expect(query("listRoadConditions")).toEqual([{ at: "52.52,13.405", radius_m: "5000", horizon_days: "2", limit: "100", road_class: "federal", lang: "en" }]);
    // The API's lamp reasons counted every road there: only the asked road's listed reports are known.
    expect(body(r)).toBe("No jam among the listed traffic messages. Searched within 5 km of 52.520, 13.405.\n- B 27: Baustelle · place not given");
  });

  it("no road at a position keeps every situation", async () => {
    serve("listRoadConditions", roads(rich, "narrowing"));
    const r = await call("check_road_status", { ...at, language: "en" });
    expect(body(r).split("\n")).toHaveLength(5);
  });

  for (const language of LANGS) {
    it(`a lorry adds the lorry rules (${language}), ten at most`, async () => {
      const rule = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listLorryRules")[0], ...o });
      serve("listLorryRules", [
        rule({ road: "A1", street: "Hauptstraße", municipality: "Köln", publishedText: "Durchfahrt verboten", kind: "ban" }),
        rule({ road: null, kind: "weight", publishedText: null }),
        rule({}),
        ...Array.from({ length: 10 }, (_, i) => rule({ road: `A${i + 10}` })),
      ]);
      const r = await call("check_road_status", { road: "A1", vehicle: "lorry", language });
      expect(query("listLorryRules")).toEqual([{ vehicle: "lorry", road: "A1", lang: language }]);
      await pinned("handlers", body(r));
    });
  }
  it("a lorry's rules as prod sent them near Haan: one line per rule, its layer and figure in words, never the code", async () => {
    const rule = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listLorryRules")[0], road: null, kind: null, publishedText: null, value: null, unit: null, direction: null, ...o });
    // The same street's priority route, published as ten segments.
    serve("listLorryRules", [
      ...Array.from({ length: 10 }, () => rule({ layer: "priority_route", street: "Kaiserstraße", municipality: "Haan" })),
      rule({ layer: "restriction", kind: "height", value: 3.8, unit: "m", street: "Bahnstraße", municipality: "Haan", direction: "Richtung Hilden" }),
      rule({ layer: "zone", street: null, municipality: null }),
    ]);
    const de = body(await call("check_road_status", { place: "Haan", vehicle: "lorry", language: "de" })).split("Lkw-Regeln:\n")[1]!.split("\n\n")[0];
    expect(de).toBe(["- Kaiserstraße, Haan: Lkw-Vorrangroute", "- Bahnstraße, Haan: Beschränkung: Höhe 3,8 m (Richtung Hilden)", "- Lkw-Zone"].join("\n"));
    expect(lorryLine(rule({ layer: "restriction", kind: "weight", value: 7.5, unit: "t" }) as never, "en")).toBe("- restriction: weight limit 7.5 t");
    // Every kind and layer the contract names is said in its words, in both languages, never as the code.
    const kinds = ["height", "weight", "width", "length", "axle_load", "ban"];
    expect(kinds.map((kind) => lorryLine(rule({ layer: "restriction", kind }) as never, "de"))).toEqual(
      ["Höhe", "Gewicht", "Breite", "Länge", "Achslast", "Durchfahrtverbot"].map((w) => `- Beschränkung: ${w}`));
    expect(kinds.map((kind) => lorryLine(rule({ layer: "restriction", kind }) as never, "en"))).toEqual(
      ["height limit", "weight limit", "width limit", "length limit", "axle-load limit", "no through traffic"].map((w) => `- restriction: ${w}`));
    const layers = ["long_lorry", "restriction", "priority_route", "zone"];
    expect(layers.map((layer) => lorryLine(rule({ layer }) as never, "de"))).toEqual(
      ["Lang-Lkw-Positivnetz", "Beschränkung", "Lkw-Vorrangroute", "Lkw-Zone"].map((w) => `- ${w}`));
    expect(layers.map((layer) => lorryLine(rule({ layer }) as never, "en"))).toEqual(
      ["long-lorry positive network (Lang-Lkw-Positivnetz)", "restriction", "lorry priority route (Lkw-Vorrangroute)", "lorry zone"].map((w) => `- ${w}`));
    // A kind the API adds later is said as published (open enumeration).
    expect(lorryLine(rule({ layer: "restriction", kind: "Gefahrgut" }) as never, "de")).toBe("- Beschränkung: Gefahrgut");
    expect(lorryLine(rule({ layer: "priority_route", street: "Kaiserstraße", municipality: "Haan", direction: " " }) as never, "en")).toBe("- Kaiserstraße, Haan: lorry priority route (Lkw-Vorrangroute)");
    expect(lorryLine(rule({ layer: "something_new", publishedText: "Nur Anlieger" }) as never, "de")).toBe("- something_new: Nur Anlieger");
  });

  it("a situation with no road (a city's closure, prod: Köln) starts with its words; a provider code is said by its kind", async () => {
    serve("listRoadConditions", { ...ex<Record<string, unknown>>("listRoadConditions"), situations: [
      situation({ road: "", directionText: null, headline: "Straßensperrung", kind: "closure", validity: { from: null, until: null }, distanceM: 400 }),
      situation({ road: "A46", directionText: null, headline: "maintenanceWorks", kind: "roadworks", validity: { from: null, until: null }, distanceM: 1_500 }),
    ] });
    const lines = body(await call("check_road_status", { place: "Köln", language: "de" })).split("\n");
    // Whether a jam is reported leads: a lone closure is never the whole answer (#290 D7, round Q9 "Stau in Köln").
    // And which sources report jams at all: city streets have none throughout, so "no jam" is not "no jam in town".
    expect(lines.slice(0, 4)).toEqual(["Kein Stau gemeldet. Gesucht im Umkreis von 25 km um Matfienland.", "Staus auf Stadtstraßen erfasst keine meiner Quellen flächendeckend; Staus melden die Autobahn GmbH und, wo angebunden, Verkehrsmeldungen von Land oder Stadt.", "- Straßensperrung · Ort nicht angegeben · 400 m", "- A46: Baustelle · Ort nicht angegeben · 1,5 km"]);
    // A road asked at the place, or a Land, says no city-street note.
    expect(body(await call("check_road_status", { place: "Köln", road: "A46", language: "de" }))).not.toContain("Stadtstraßen");
  });

  it("a jam at the place is named first, with its delay (#290 D7)", async () => {
    serve("listRoadConditions", { ...ex<Record<string, unknown>>("listRoadConditions"), lampReasons: [{ reason: "jam", lamp: "amber", count: 1 }], situations: [
      situation({ road: "A3", kind: "jam", headline: "Stau", subtitle: "AS Köln-Mülheim", delayMin: 9, validity: { from: null, until: null }, distanceM: 2_000 }),
    ] });
    expect(body(await call("check_road_status", { place: "Köln", language: "en" })).split("\n")[0]).toBe("1 jam: A3 AS Köln-Mülheim +9 min. Searched within 25 km of Matfienland.");
  });

  it("a long lorry at a position passes the position and its reach to the lorry rules; none found is said with it", async () => {
    serve("listLorryRules", []);
    const r = await call("check_road_status", { ...at, vehicle: "long_lorry", language: "en" });
    expect(query("listLorryRules")).toEqual([{ vehicle: "long_lorry", at: "52.52,13.405", radius_m: "25000", lang: "en" }]);
    expect(body(r)).toBe(`${String(meta(r)["conditionNote"])}\nNo jam reported. Searched within 25 km of 52.520, 13.405.\nNone of my sources covers jams on city streets throughout; jams come from the Autobahn GmbH and, where connected, from Land or city traffic messages.\n- A103: Roadworks (Baustelle) · Saarland, exact place not given · 500 m\n\nLorry rules: none in my sources within 25 km. That does not mean none applies there; the signs decide.`);
    expect(meta(r)["sources"]).toEqual(["roads_alpha", "lorry_bast_langlkw"]);
  });

  it("no vehicle asks no lorry rules", async () => {
    await call("check_road_status", { road: "A1", language: "en" });
    expect(ops()).toEqual(["getMotorwayConditions"]);
  });

  it("no road and no position: asks for a place", async () => {
    const r = await call("check_road_status", { language: "en" });
    expect(r.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  for (const road of ["b 27", "L1025", "S296"]) {
    it(`a ${road} by its number alone asks the road's own conditions`, async () => {
      serve("getMotorwayConditions", roads(rich.slice(2)));
      const r = await call("check_road_status", { road, horizon_days: 2, language: "de" });
      expect(paths("getMotorwayConditions")).toEqual([`/v1/motorways/${road.replace(" ", "").toUpperCase()}/conditions`]);
      expect(query("getMotorwayConditions")).toEqual([{ horizon_days: "2", lang: "de" }]);
      expect(body(r)).toBe("Kein Stau gemeldet.\n- B 27: Baustelle · Ort nicht angegeben");
    });
  }

  for (const language of LANGS) {
    it(`nothing listed is never a clear road (${language}); a road at a place is named with the place`, async () => {
      serve("getMotorwayConditions", roads([]));
      expect(body(await call("check_road_status", { road: "b 27", language }))).toBe(language === "de"
        ? "B27: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist."
        : "B27: there is no traffic message — which explicitly does not mean the road is clear.");
      serve("listRoadConditions", roads([]));
      expect(body(await call("check_road_status", { ...at, road: "s 177", language }))).toBe(language === "de"
        ? "S177 bei 52.520, 13.405: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist. Gesucht im Umkreis von 5 km um 52.520, 13.405."
        : "S177 near 52.520, 13.405: there is no traffic message — which explicitly does not mean the road is clear. Searched within 5 km of 52.520, 13.405.");
    });
  }

  it("shows no lamp, so it credits no weather family", async () => {
    serve("getMotorwayConditions", { ...roads(rich), lampReason: "weather_warning", lampReasons: [{ reason: "weather_warning", lamp: "red", count: 1 }] }, { attribution: [WX, ROADS, LORRY] });
    const r = await call("check_road_status", { road: "A1", language: "de" });
    expect((r._meta as { attribution: string }).attribution).toBe(`${ROADS.text} · ${LORRY.text}`);
  });
});

const WX = { family: "dwd_warnings", domain: "weather", text: "Quelle: Deutscher Wetterdienst", licence: "CC BY 4.0" };
const WX_ROAD = { family: "dwd_road_forecast", domain: "weather", text: "Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder", licence: "CC BY 4.0" };
const LORRY = { family: "lorry_bast_langlkw", domain: "rules", text: "Lang-Lkw-Netz: BASt", licence: "dl-de/by-2-0" };
const ROADS = { family: "autobahn", domain: "roads", text: "Verkehrsdaten: Autobahn GmbH des Bundes", licence: "open data" };

describe("check_autobahn_traffic leads with the jams", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T10:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const jam = (o: Sit = {}): Sit => situation({ kind: "jam", road: "A3", headline: "abnormalTraffic", subtitle: null, description: null, delayMin: null, position: null, location: null, ...o });
  const works = situation({ kind: "roadworks", road: "A3", headline: "Baustelle Metten" });
  const reasons = (jams: number) => [{ reason: "narrowing", lamp: "amber", count: 1 }, ...(jams > 0 ? [{ reason: "jam", lamp: "amber", count: jams - 1 }, { reason: "long_jam", lamp: "amber", count: 1 }] : [])];
  const lines = async (situations: Sit[], lampReasons: unknown, language: "de" | "en" = "de") => {
    serve("getMotorwayConditions", { ...roads(situations), lampReasons });
    return body(await call("check_autobahn_traffic", { roads: ["A3"], language })).split("\n");
  };
  it("the first line counts the jams (jam and long_jam reasons) and names them with place and delay; the jams lead the list", async () => {
    const l = await lines([works, jam({ subtitle: "AS Metten", delayMin: 12 }), jam()], reasons(4));
    expect(l[0]).toBe("A3 — 4 Staus: A3 AS Metten +12 min; A3 Ort nicht angegeben; 2 weitere.");
    expect(l[1]).toBe("Ampel Gelb: Baustelle oder Einschränkung.");
    expect(l.filter((x) => x.startsWith("• ")).map((x) => x.split(":")[0])).toEqual(["• Stau", "• Stau", "• Baustelle"]);
    expect(l[3]).toMatch(/^• Stau: A3, Ort nicht angegeben/u);
    expect((await lines([jam({ subtitle: "AS Metten", delayMin: 12 })], reasons(1), "en"))[0]).toBe("A3 — 1 jam: A3 AS Metten +12 min.");
  });
  it("no jam is said, never left out; without the API's reasons only the listed reports are known; a jam's place falls back to its road position", async () => {
    expect((await lines([works], reasons(0)))[0]).toBe("A3 — Kein Stau gemeldet.");
    expect((await lines([works], reasons(0), "en"))[0]).toBe("A3 — No jam reported.");
    expect((await lines([works], undefined, "en"))[0]).toBe("A3 — No jam among the listed traffic messages.");
    expect((await lines([works], undefined))[0]).toBe("A3 — Kein Stau unter den gelisteten Meldungen.");
    expect((await lines([jam({ position: { junctionFrom: "Deggendorf", junctionTo: "Hengersberg" }, delayMin: 0 })], undefined, "en"))[0]).toBe("A3 — 1 jam: A3 between Deggendorf and Hengersberg.");
    // A headline that is only the road's number says no place.
    expect((await lines([jam({ headline: "A3" })], reasons(1), "en"))[0]).toBe("A3 — 1 jam: A3 place not given.");
    expect((await lines([jam({ headline: "Stau zwischen A und B" }), jam(), jam(), jam()], reasons(2), "en"))[0]).toBe("A3 — 4 jams: A3 Stau zwischen A und B; A3 place not given; A3 place not given; 1 more.");
  });
  it("a hazard holding traffic up (a delay, or the publisher's jam block) is a jam and is named in line 1; a bare kind word is no place", async () => {
    const hazard = situation({ kind: "hazard", road: "A3", headline: "Gefahr", subtitle: "AS Metten", description: null, delayMin: 15, position: null, location: null });
    const l = await lines([works, hazard], undefined, "en");
    expect(l[0]).toBe("A3 — 1 jam: A3 AS Metten +15 min.");
    expect(l[2]).toMatch(/^• Hazard/u);
    // The jam block is proposed, not yet in the API contract: the headline reads it where it comes.
    const blocked = { ...hazard, headline: "Stau", subtitle: null, delayMin: null, jam: { lengthKm: 2, endText: null, endPlace: null, trend: null, usual: null, howLong: null } } as T.RoadSituation;
    expect(jamHeadline({ lampReason: null }, [blocked], "de")).toBe("1 Stau: A3 Ort nicht angegeben.");
    expect((await lines([situation({ ...hazard, delayMin: 0 })], undefined, "en"))[0]).toBe("A3 — No jam among the listed traffic messages.");
    // An accident or an unmapped message with a delay is one too; roadworks and a closure never are (#289 AC 6).
    for (const kind of ["accident", "other"] as const) expect((await lines([situation({ ...hazard, kind })], undefined, "en"))[0]).toBe("A3 — 1 jam: A3 AS Metten +15 min.");
    for (const kind of ["roadworks", "closure"] as const) {
      const own = situation({ ...hazard, kind, headline: kind === "roadworks" ? "Baustelle" : "Sperrung", delayMin: 8 });
      expect((await lines([own], undefined, "en"))[0]).toBe("A3 — No jam among the listed traffic messages.");
      expect(jamHeadline({ lampReason: null }, [{ ...own, jam: blocked.jam } as T.RoadSituation], "en")).toBe("No jam among the listed traffic messages.");
    }
  });
  it("a jam the API's lamp names but this read does not list is said, not denied", async () => {
    const { lampReasons: _r, ...plain } = roads([works]);
    serve("getMotorwayConditions", { ...plain, lamp: "amber", lampReason: "jam" });
    expect(body(await call("check_autobahn_traffic", { roads: ["A3"], language: "de" })).split("\n")[0]).toBe("A3 — Ein Stau ist gemeldet, steht aber nicht unter den gelisteten Meldungen.");
    serve("getMotorwayConditions", { ...plain, lamp: "red", lampReason: "long_jam" });
    expect(body(await call("check_autobahn_traffic", { roads: ["A3"], language: "en" })).split("\n")[0]).toBe("A3 — A jam is reported, but it is not among the listed entries.");
  });
});

describe("the road answers say the lamp of what is in force (#289 A)", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-27T11:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const planned = situation({ kind: "closure", severity: "road_closed", road: "A9", headline: "Vollsperrung", validity: { from: "2026-12-03T19:00:00Z", until: null } });
  const red = { lamp: "red", lampReasons: [{ reason: "road_closed", lamp: "red", count: 1 }] };
  it("check_autobahn_traffic: a closure valid only next week never turns the headline red", async () => {
    serve("getMotorwayConditions", { ...roads([planned], "road_closed"), ...red });
    const l = body(await call("check_autobahn_traffic", { roads: ["A9"], language: "de" })).split("\n");
    expect(l[1]).toMatch(/^Ampel Grün: nichts in Kraft gemeldet; Vollsperrung geplant ab .*20:00, jetzt nicht in Kraft\.$/u);
  });
  it("find_roadworks_ahead heads with the same lamp", async () => {
    serve("getMotorwayConditions", { ...roads([planned], "road_closed"), ...red });
    const l = body(await call("find_roadworks_ahead", { road: "A9", language: "en" })).split("\n");
    expect(l[0]).toMatch(/^traffic light green: nothing in force reported; full closure planned from/u);
  });
});

describe("check_autobahn_traffic with a place beside the road (#289 AC 7)", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T10:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const far = situation({ id: "far", kind: "roadworks", road: "A3", headline: "Baustelle Altdorf" });
  const near2 = situation({ id: "near2", kind: "roadworks", road: "A3", headline: "Baustelle Offenbach", distanceM: 900 });
  const near1 = situation({ id: "near1", kind: "closure", road: "A3", headline: "Sperrung Frankfurt-Süd", distanceM: 200 });
  const other = situation({ id: "other", kind: "roadworks", road: "A5", headline: "Baustelle A5", distanceM: 100 });
  const ask = async (language: "de" | "en", counts?: unknown) => {
    serve("getMotorwayConditions", { ...roads([far, near2]), ...(counts === undefined ? {} : { counts }) });
    serve("listRoadConditions", roads([near2, other, near1]));
    return body(await call("check_autobahn_traffic", { roads: ["A3"], place: "Frankfurt", lat: 50.1, lon: 8.7, radius_km: 20, language })).split("\n");
  };
  it("the road's entries near the place lead, nearest first, and the headline counts them beside the road-wide total", async () => {
    const l = await ask("de", [{ sourceFamily: "autobahn", situations: 38 }, { sourceFamily: "roadworks_bast", situations: 3 }]);
    expect(l[1]).toBe("2 Meldungen im Umkreis von 20 km um Frankfurt, 41 auf der gesamten A3.");
    expect(l.filter((x) => x.startsWith("• ")).map((x) => (x.includes("Frankfurt-Süd") ? "near1" : x.includes("Offenbach") ? "near2" : x.includes("Altdorf") ? "far" : x))).toEqual(["near1", "near2", "far"]);
    expect(query("listRoadConditions")).toEqual([{ at: "50.1,8.7", radius_m: "20000", limit: "100", road_class: "motorway", lang: "de" }]);
    expect((await ask("en", []))[1]).toBe("2 traffic messages within 20 km of Frankfurt, 2 on the whole A3.");
  });
  it("one report, and a position without a place's name", async () => {
    serve("getMotorwayConditions", roads([far]));
    serve("listRoadConditions", roads([near1]));
    const l = body(await call("check_autobahn_traffic", { roads: ["a 3"], lat: 50.1, lon: 8.7, language: "en" })).split("\n");
    expect(l[1]).toBe("1 traffic message within 25 km, 8 on the whole A3.");
    expect(l.filter((x) => x.startsWith("• "))).toHaveLength(2);
  });
  it("a place given by its name alone beside the roads is resolved, never refused as no place (prod 2026-11-30, corpus Q3)", async () => {
    serve("getMotorwayConditions", roads([far]));
    serve("listRoadConditions", roads([near1]));
    serve("resolvePlace", { ...ex<object>("resolvePlace"), label: "Frankfurt am Main", kind: "municipality", location: { lat: 50.11, lon: 8.68 } });
    const r = await call("check_autobahn_traffic", { roads: ["A3"], place: "Frankfurt am Main", kinds: ["roadworks"], limit: 5, language: "de" });
    expect(r.isError).toBeFalsy();
    expect(query("resolvePlace")).toEqual([{ q: "Frankfurt am Main", lang: "de" }]);
    expect(query("listRoadConditions")).toEqual([{ at: "50.11,8.68", radius_m: "25000", kinds: "roadworks", limit: "100", road_class: "motorway", lang: "de" }]);
    expect(body(r).split("\n")[1]).toMatch(/im Umkreis von 25 km um Frankfurt am Main/u);
  });
  it("a place alone, with no roads and no land, is still no place: the town's traffic is check_road_status's", async () => {
    const r = await call("check_autobahn_traffic", { place: "Frankfurt am Main", language: "de" });
    expect(r.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
  it("without a place nothing is read around a position", async () => {
    serve("getMotorwayConditions", roads([far]));
    await call("check_autobahn_traffic", { roads: ["A3"], language: "de" });
    expect(paths("listRoadConditions")).toEqual([]);
  });
  it("credits the families of the read around the place too", async () => {
    const POLICE = { family: "traffic_hessen", domain: "roads", text: "Verkehrsmeldungen: Land Hessen", licence: "dl-de/by-2-0" };
    serve("getMotorwayConditions", roads([far]), { attribution: [ROADS] });
    serve("listRoadConditions", roads([near1]), { attribution: [POLICE] });
    const credits = ((await call("check_autobahn_traffic", { roads: ["A3"], lat: 50.1, lon: 8.7, language: "de" }))._meta as { attribution: string }).attribution;
    expect(credits).toContain(POLICE.text);
    expect(credits).toContain(ROADS.text);
  });
});

describe("check_autobahn_traffic's lamp, as today's ampel says it", () => {
  for (const language of LANGS) {
    it(`names the first reason, and no count until the API folds the reasons as today's ampel does (${language})`, async () => {
      serve("getMotorwayConditions", { ...roads([]), lamp: "red", lampReason: "road_closed", lampReasons: [{ reason: "road_closed", lamp: "red", count: 5 }, { reason: "jam", lamp: "amber", count: 3 }] });
      expect(body(await call("check_autobahn_traffic", { roads: ["A9"], language })).split("\n").slice(0, 2)).toEqual(language === "de"
        ? ["A9 — 3 Staus: Ort nicht angegeben (nicht unter den gelisteten Meldungen).", "Ampel Rot: Vollsperrung (die Sperrung steht nicht unter den gelisteten Meldungen)."]
        : ["A9 — 3 jams: place not given (not among the listed entries).", "traffic light red: full closure (the closure is not among the listed entries)."]);
    });
  }

  it("credits the weather families only for a weather reason, in the summary form", async () => {
    const credit = async (reasons: { reason: string; lamp: string; count: number }[]) => {
      serve("getMotorwayConditions", { ...roads([]), lamp: "red", lampReason: reasons[0]?.reason ?? null, lampReasons: reasons }, { attribution: [ROADS, WX, WX_ROAD] });
      return ((await call("check_autobahn_traffic", { roads: ["A9"], language: "de" }))._meta as { attribution: string }).attribution;
    };
    expect(await credit([{ reason: "road_closed", lamp: "red", count: 1 }])).toBe(ROADS.text);
    const summary = `${ROADS.text} · Datenbasis: Deutscher Wetterdienst, zusammengefasst · Datenbasis: Deutscher Wetterdienst, zusammengefasst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder`;
    expect(await credit([{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "weather_warning", lamp: "red", count: 1 }])).toBe(summary);
    expect(await credit([{ reason: "slippery", lamp: "amber", count: 1 }])).toBe(summary);
  });
});

describe("find_roadworks_ahead", () => {
  it("a road: the roadworks of today and the seven days after on it, the window the API's", async () => {
    const w = roadworksWindow(undefined, undefined, new Date());
    const r = await call("find_roadworks_ahead", { road: "a 3", limit: 4, language: "en" });
    expect(paths("getMotorwayConditions")).toEqual(["/v1/motorways/A3/conditions", "/v1/motorways/A3/conditions"]);
    expect(query("getMotorwayConditions")).toEqual(["roadworks", "closure"].map((kinds) => ({ kinds, from: w.from, to: w.to, limit: "100", lang: "en" })));
    expect(body(r).split("\n").slice(0, 2)).toEqual(["traffic light yellow: DWD warning.", `8 roadworks sites for ${w.from}–${w.to}; the first 2:`]);
  });

  it("the asked days are the window (round Q13 'next week' read a fixed fortnight)", async () => {
    await call("find_roadworks_ahead", { road: "A7", from: "2026-11-30", to: "2026-12-06", language: "de" });
    expect(query("getMotorwayConditions")).toEqual(["roadworks", "closure"].map((kinds) => ({ kinds, from: "2026-11-30", to: "2026-12-06", limit: "100", lang: "de" })));
    expect(roadworksWindow("2026-11-30", undefined, new Date())).toEqual({ from: "2026-11-30", to: "2026-12-07" });
    expect(roadworksWindow(undefined, undefined, new Date("2026-03-28T23:30:00Z"))).toEqual({ from: "2026-03-29", to: "2026-04-05" });
  });

  for (const key of ["place"]) {
    it(`a place (${key}): the roadworks around the resolved place`, async () => {
      const r = await call("find_roadworks_ahead", { [key]: "Köln", language: "en" });
      expect(ops()).toEqual(["resolvePlace", "listRoadConditions"]);
      expect(query("resolvePlace")).toEqual([{ q: "Köln", lang: "en" }]);
      const w = roadworksWindow(undefined, undefined, new Date());
      expect(query("listRoadConditions")).toEqual([{ at: "48.24375,7.01625", radius_m: "5000", kinds: "roadworks", from: w.from, to: w.to, limit: "100", lang: "en" }]);
      expect(body(r).split("\n").slice(0, 3)).toEqual(["traffic light yellow: roadworks or a restriction.", "Searched within 25 km of Matfienland.", `One roadworks site for ${w.from}–${w.to}:`]);
      expect(body(r).split("\n")[3]).toMatch(/^- A103: Roadworks \(Baustelle\) · .+ · .+ · 500 m$/u);
    });
  }

  for (const language of LANGS) {
    it(`an unknown place (${language}) is named back`, async () => {
      serve("listPlaces", []);
      const r = await call("find_roadworks_ahead", { place: "Nirgendwo", language });
      expect(r).toEqual({
        content: [{ type: "text", text: language === "de" ? "„Nirgendwo“ habe ich als Ort nicht gefunden." : 'I could not find "Nirgendwo" as a place.' }],
        isError: true,
        _meta: { errorCode: "not_found" },
      });
    });
  }
});

describe("fuel", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-30T00:20:00Z"));
  });
  afterEach(() => { vi.useRealTimers(); });
  const station = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listFuelOptions")[0], ...o });
  const stations = [
    station({ name: "Aral Mitte", brand: "Aral", distanceM: 1234, prices: [{ fuel: "e10", priceEur: 1.699, reportedAt: "2026-03-30T00:00:00Z", current: true }, { fuel: "diesel", priceEur: 1.589, reportedAt: "2026-03-30T00:00:00Z", current: true }] }),
    station({ name: "Freie Tankstelle", brand: null, distanceM: 640.4, openingState: "closed", prices: [] }),
  ];

  const address = { street: "Marktweg", number: "1", postcode: "10001", place: "Kansilkamp" };
  const withAddress = () => serve("getFuelStation", { ...ex<Record<string, unknown>>("getFuelStation"), address });

  for (const language of LANGS) {
    it(`find_cheapest_fuel (${language}): e10 by price unless asked otherwise, only the asked fuel's price`, async () => {
      serve("listFuelOptions", stations);
      withAddress();
      const r = await call("find_cheapest_fuel", { ...at, language });
      expect(query("listFuelOptions")).toEqual([{ at: "52.52,13.405", radius_m: "5000", fuel: "e10", sort: "price", limit: "5", lang: language }]);
      await pinned("handlers", body(r));
      expect(meta(r)["purposeNote"]).toBe("Nur zur Information von Verbraucherinnen und Verbrauchern (synthetisch).");
      expect(textOf(r).startsWith("Nur zur Information von Verbraucherinnen und Verbrauchern (synthetisch).\n")).toBe(true);
    });
  }

  it("find_fuel_station: by distance, every fuel's price; each filter passed on", async () => {
    serve("listFuelOptions", stations, { query: { at: { lat: 52.52, lon: 13.405 }, radiusM: 3000, sort: "price", matched: 2, droppedClosed: 0, droppedUnknown: 0, droppedNotWholeDay: 0, openAt: "2026-03-30T06:00:00Z" } });
    withAddress();
    const r = await call("find_fuel_station", { ...at, radius_km: 3, brand: "Aral", name: "Mitte", open_now: true, open_at: "2026-03-30T08:00", whole_day: false, sort: "price", limit: 2, language: "en" });
    expect(query("listFuelOptions")).toEqual([{ at: "52.52,13.405", radius_m: "3000", brand: "Aral", name: "Mitte", open_now: "true", open_at: "2026-03-30T08:00", whole_day: "false", sort: "price", limit: "2", lang: "en" }]);
    expect(body(r).split("\n").slice(1)).toEqual([
      'Filling stations around 52.520, 13.405 (within 3 km) — brand Aral, name contains "Mitte", open now, open at 2026-03-30T08:00+02:00:',
      "1. Aral, Marktweg 1, 10001 Kansilkamp — diesel 1.589 €/l, Super E10 1.699 €/l, refreshed 20 minutes ago (02:00), 1.2 km, open",
      "2. Freie Tankstelle, Marktweg 1, 10001 Kansilkamp — no price yet, 0.6 km, closed",
    ]);
  });

  it("find_fuel_station without a sort sorts by distance and sends today's 5 km default", async () => {
    await call("find_fuel_station", { ...at, fuel: "diesel", language: "en" });
    expect(query("listFuelOptions")).toEqual([{ at: "52.52,13.405", radius_m: "5000", fuel: "diesel", sort: "distance", lang: "en" }]);
  });

  for (const language of LANGS) {
    it(`no station held and none priced in reach (${language}): today's sentence, and the refresher is asked`, async () => {
      serve("listFuelOptions", [], { query: { at: { lat: 52.52, lon: 13.405 }, radiusM: 5000, sort: "price", matched: 0, droppedClosed: 0, droppedUnknown: 0, droppedNotWholeDay: 0, openAt: null } });
      serve("createRefresh", { id: "7", source: "fuel-prices-de", state: "refused", createdAt: "2026-03-30T00:00:00Z", settledAt: "2026-03-30T00:00:00Z", reason: "spacing", reused: false, queue: null });
      const r = await call("find_cheapest_fuel", { ...at, language });
      expect(body(r).split("\n").at(-1)).toBe(language === "de"
        ? "Für 52.520, 13.405 liegen im Umkreis von 5 km keine Tankstellenpreise vor. Auch im größtmöglichen Umkreis von 25 km beobachten wir dort keine Tankstelle mit Super E10-Preis — ein größerer Radius hilft hier also nicht. Wir beobachten nur einen Teil der Tankstellen in Deutschland. Diese Gegend beobachten wir noch nicht, und gerade können wir sie nicht beim Anbieter abfragen — neue Gegenden fragen wir nacheinander ab, höchstens eine Anfrage je Minute, und eine schon abgefragte so bald nicht noch einmal. Bitte später noch einmal fragen."
        : "No fuel prices are held within 5 km of 52.520, 13.405. Within the largest radius the provider allows (25 km) we watch no station there with a Super E10 price either, so a larger radius will not help. We watch only part of Germany's filling stations. We do not watch this area yet, and we cannot ask the provider about it right now — new areas are asked about one at a time, at most one request a minute, and one already asked about not again for a while. Please ask again later.");
      expect(ops()).toContain("createRefresh");
    });
  }
});

describe("find_charging_station", () => {
  const site = (o: Record<string, unknown>, summary: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listChargingOptions")[0], ...o, summary });
  for (const language of LANGS) {
    it(`renders points, power and free points (${language}); passes every filter`, async () => {
      atMoment("2026-04-01T10:00:00Z");
      serve("listChargingOptions", [
        site({ name: "Laden Mitte", distanceM: 2985 }, { chargePoints: 3, availableNow: 1, maxPowerKw: 150 }),
        site({ name: null, operator: "Strom AG" }, { chargePoints: 2, availableNow: null, maxPowerKw: null }),
        site({ name: null, operator: null, id: "cs-9" }, { chargePoints: 1, availableNow: 0, maxPowerKw: 22 }),
      ]);
      const r = await call("find_charging_station", { ...at, radius_km: 1, connector: "ccs2", min_power_kw: 50, max_power_kw: 350, operator: "Strom AG", conditions: ["free", "open247"], only_available: true, limit: 3, language });
      expect(query("listChargingOptions")).toEqual([{ at: "52.52,13.405", radius_m: "1000", connector: "ccs2", min_kw: "50", max_kw: "350", operator: "Strom AG", conditions: "free,open247", only_available: "true", limit: "3", lang: language, group: "place" }]);
      await pinned("handlers", body(r));
    });
    it(`none held in the radius (${language}): today's sentence, the 10 km default sent and said`, async () => {
      serve("listChargingOptions", []);
      expect(body(await call("find_charging_station", { ...at, language }))).toBe(language === "de"
        ? "Im Umkreis von 10 km um 52.520, 13.405 kenne ich keine Ladestandorte. Die Abdeckung ist bundesweit, aber nicht lückenlos — ein größerer Radius (bis 25 km) hilft oft."
        : "I hold no charging sites within 10 km of 52.520, 13.405. Coverage is nationwide but not complete — a larger radius (up to 25 km) often helps.");
      expect(query("listChargingOptions")).toEqual([{ at: "52.52,13.405", radius_m: "10000", group: "place", lang: language }]);
    });
    it(`a filter in a circle with no site at all (${language}): today's sentence, the filter notwithstanding`, async () => {
      serve("listChargingOptions", []);
      expect(body(await call("find_charging_station", { ...at, min_power_kw: 150, language }))).toBe(language === "de"
        ? "Im Umkreis von 10 km um 52.520, 13.405 kenne ich keine Ladestandorte. Die Abdeckung ist bundesweit, aber nicht lückenlos — ein größerer Radius (bis 25 km) hilft oft."
        : "I hold no charging sites within 10 km of 52.520, 13.405. Coverage is nationwide but not complete — a larger radius (up to 25 km) often helps.");
      // The circle is read a second time without the filter, to count what it holds.
      expect(query("listChargingOptions")).toEqual([
        { at: "52.52,13.405", radius_m: "10000", min_kw: "150", group: "place", lang: language },
        { at: "52.52,13.405", radius_m: "10000", limit: "100", lang: language },
      ]);
    });
    it(`none matching a filter (${language}): the sites the circle holds without it, and the filter named`, async () => {
      const sites = ex<Record<string, unknown>[]>("listChargingOptions");
      mockServer.use(handlerFor("listChargingOptions", (url) => {
        const e = exampleOf<Body>("listChargingOptions");
        return HttpResponse.json({ ...e, data: url.searchParams.get("connector") === null ? [...sites, ...sites] : [], meta: { ...e.meta, page: { limit: 100, hasMore: false } } });
      }));
      expect(body(await call("find_charging_station", { ...at, radius_km: 5, connector: "ccs2", min_power_kw: 50, language }))).toBe(language === "de"
        ? "Im Umkreis von 5 km um 52.520, 13.405 kenne ich 4 Ladestandorte, aber keinen (CCS2, ≥ 50 kW). Ohne Filter oder mit größerem Radius finden Sie mehr."
        : "Within 5 km of 52.520, 13.405 I know 4 charging sites, but none (CCS2, ≥ 50 kW). Widen the radius or drop the filter.");
      expect(query("listChargingOptions")[0]).toMatchObject({ radius_m: "5000" });
    });
  }
});

describe("find_hydrogen_station", () => {
  const h2 = (o: Record<string, unknown>) => ({ ...ex<{ stations: Record<string, unknown>[] }>("listHydrogenOptions").stations[0], ...o });
  it("how old an entry is, in the five languages Intl words: days up to 59, months up to 23, then years", async () => {
    const ages: string[] = [];
    atMoment("2026-12-29T12:00:00Z");
    for (const language of ["ru", "bg", "uk", "ro", "tr"]) {
      for (const day of ["2026-12-30", "2026-12-29", "2026-12-28", "2026-11-19", "2026-10-31", "2026-10-30", "2025-01-01", "2024-12-20", "2022-12-01"]) {
        serve("listHydrogenOptions", { stations: [h2({ providerUpdatedAt: `${day}T08:00:00Z` })], nearest: null });
        const line = body(await call("find_hydrogen_station", { ...at, language })).split("\n").find((l) => l.startsWith("1. "))!;
        ages.push(`${language} ${day} ${line.split(" · ").at(-1)!}`);
      }
    }
    await pinned("hydrogen", ages.join("\n"));
  });
  it("lists the stations in the radius: name or brand, address, pumps, operator, hours, the record's age", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-22T17:00:00Z"));
    serve("listHydrogenOptions", { stations: [
      h2({ address: { street: "Hafenweg", house_number: "3", postcode: "10001", city: "Kansilkamp" }, refill: [{ solution: "gaseousHydrogen700barCar" }, { solution: "gaseousHydrogen700barCar" }, { solution: "gaseousHydrogen350barTruck" }],
        opening: [...["monday", "tuesday", "wednesday", "thursday", "friday"].map((day) => ({ day, from: "06:00", to: "22:00" })), { day: "sunday", from: "08:00", to: "20:00" }], providerUpdatedAt: "2026-10-13T08:00:00Z" }),
      h2({ name: null, operator: null, brand: "Shell", refill: [{ solution: "liquidHydrogen" }], providerUpdatedAt: "2026-11-21T08:00:00Z" }),
      h2({ name: null, operator: null, brand: null, distanceM: 950 }),
    ], nearest: null });
    const r = await call("find_hydrogen_station", { ...at, radius_km: 100, vehicle: "car", limit: 4, language: "de" });
    vi.useRealTimers();
    expect(query("listHydrogenOptions")).toEqual([{ at: "52.52,13.405", radius_m: "100000", vehicle: "car", limit: "4", lang: "de" }]);
    expect(body(r)).toBe([
      "Wasserstofftankstellen für Pkw nahe 52.520, 13.405 (Umkreis 100 km), nächste zuerst:",
      "1. H2 Schömpingbach — 62,4 km · Hafenweg 3, 10001 Kansilkamp · 2× 700 bar Pkw, 350 bar Lkw/Bus · Betreiber: H2 Synthetic · Öffnungszeiten: Mo–Fr 06:00–22:00, So 08:00–20:00 · Eintrag zuletzt geändert 13.10.2026 (vor 40 Tagen)",
      "2. Wasserstofftankstelle, Shell — 62,4 km · Wasserstoff (liquidHydrogen) · Öffnungszeiten: nicht veröffentlicht (unbekannt) · Eintrag zuletzt geändert 21.11.2026 (gestern)",
      "3. Wasserstofftankstelle, Betreiber unbekannt — 1,0 km · 700 bar Pkw · Öffnungszeiten: nicht veröffentlicht (unbekannt) · Änderungsdatum des Eintrags unbekannt",
      "Verfügbarkeit, Preis und Betriebsstatus veröffentlicht der Betreiber nicht — vor der Fahrt prüfen, ob die Station in Betrieb ist.",
    ].join("\n"));
  });
  it("none in the radius: the nearest one beyond it, and the wider radius when it reaches", async () => {
    serve("listHydrogenOptions", { stations: [], nearest: h2({ name: "H2 Fern", distanceM: 120_000 }) });
    expect(body(await call("find_hydrogen_station", { ...at, language: "en" }))).toBe([
      "No hydrogen station within 50 km of 52.520, 13.405.",
      "The nearest one is outside the radius: H2 Fern — 120.0 km · 700 bar car · operator: H2 Synthetic · opening hours: not published (unknown) · record date unknown",
      "Radius up to 150 km possible.",
      "No live availability, price or operating status is published — check that the station is working before you drive.",
    ].join("\n"));
    expect(query("listHydrogenOptions")).toEqual([{ at: "52.52,13.405", radius_m: "50000", limit: "5", lang: "en" }]);
    serve("listHydrogenOptions", { stations: [], nearest: h2({ name: "H2 Fern", distanceM: 160_000 }) });
    expect(body(await call("find_hydrogen_station", { ...at, language: "en" }))).not.toContain("Radius up to");
  });
  for (const language of LANGS) {
    it(`none at all (${language})`, async () => {
      serve("listHydrogenOptions", { stations: [], nearest: null });
      expect(body(await call("find_hydrogen_station", { ...at, vehicle: "truck", language }))).toBe(language === "de"
        ? "Keine Wasserstofftankstelle für Lkw/Bus im Umkreis von 50 km um 52.520, 13.405.\nIn unseren Daten gibt es keine Wasserstofftankstelle mit Lkw/Bus-Zapfpunkt."
        : "No hydrogen station for trucks/buses within 50 km of 52.520, 13.405.\nOur data holds no hydrogen station with a truck/bus pump.");
    });
  }
});

describe("find_parking", () => {
  // The listing's reading is 7 min old, the motorway's 4 h 22 min: fresh and stale on one clock.
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-29T20:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const park = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listParkingOptions")[0], ...o });
  const sites = [
    park({}),
    park({ name: null, operator: "Parkraum GmbH", kind: "garage", distanceM: null, occupancy: { free: 5, total: null } }),
    park({ name: null, operator: null, id: "p:3", kind: "street", distanceM: 80, occupancy: null }),
    park({ name: "Nur Zahl", occupancy: { free: null, total: 40 } }),
  ];
  for (const language of LANGS) {
    it(`renders kind, distance and free spaces (${language})`, async () => {
      serve("listParkingOptions", sites);
      const r = await call("find_parking", { ...at, radius_km: 1, kind: "car_park", only_with_free_spaces: true, facilities: ["charging"], limit: 4, language });
      expect(query("listParkingOptions")).toEqual([{ at: "52.52,13.405", radius_m: "1000", kind: "car_park", free_min: "1", facilities: "charging", include: "forecast", limit: "4", lang: language }]);
      await pinned("handlers", body(r));
      expect(meta(r)["conditionNote"]).toBeUndefined();
    });
  }

  it("a motorway: its parking, any kind, free spaces not required", async () => {
    const r = await call("find_parking", { road: "a 7", kind: "any", only_with_free_spaces: false, language: "en" });
    expect(paths("listMotorwayParking")).toEqual(["/v1/motorways/A7/parking-options"]);
    expect(query("listMotorwayParking")).toEqual([{ lang: "en" }]);
    expect(body(r)).toBe("Parking along the A7:\n1. Stunsaltal Parken — Rest area (Rastanlage), 229 spaces, last reported 32 free, 86 % occupied, operator's status: spaces available (as of 17:37, 4 h 22 min ago)\n   closed, opens 2026-03-30 06:00 (Mon–Fri 06:00–22:00, Sat 08:00–20:00, closed on public holidays); fee: \"2 EUR\"; longest stay 13 h; spaces for disabled people: 4; Marktweg 1, 10001 Kansilkamp");
    expect(textOf(r).endsWith("\nWhere no \"free\" count is shown the operator publishes no occupancy — it does not mean the site is full.")).toBe(true);
  });

  for (const language of LANGS) {
    it(`disabled-badge bays: today's list from listParkingBays, nearest first, with the radius counts (${language})`, async () => {
      const r = await call("find_parking", { ...at, kind: "disabled_badge", language });
      expect(query("listParkingBays")).toEqual([{ at: "52.52,13.405", kind: "disabled", radius_m: "10000", limit: "5", lang: language }]);
      expect(body(r)).toBe(language === "de" ? [
        "Behindertenparkplätze am Straßenrand um 52.520, 13.405 (Umkreis 10 km), nächste zuerst:",
        "1. Hauptstraße 1, 10000 Schömpingbach — 23 m, frei (Sensor, 01:40)",
        "2. Hauptstraße 7, 10000 Schömpingbach — 0,1 km, keine aktuelle Sensormeldung (zuletzt 29.03. 21:00)",
        "3. Bahnhofstraße, 10000 Schömpingbach — 0,2 km, reservierte Plätze: 2, reserviert: Mo-Fr 8-18 Uhr (kein Sensor, keine Belegung veröffentlicht)",
        "Im Umkreis: 2 Behindertenparkplätze mit Sensor, davon 1 frei und 0 belegt gemeldet; die übrigen ohne aktuelle Meldung.",
        "Ohne Sensor im Umkreis: 1 Standort mit 2 reservierten Plätzen — ob ein Platz frei ist, wird nicht veröffentlicht.",
        'Nur mit gültigem Parkausweis für Menschen mit Behinderung. "Keine aktuelle Sensormeldung" heißt unbekannt, nicht frei.',
      ].join("\n") : [
        "Disabled-badge bays on the street around 52.520, 13.405 (within 10 km), nearest first:",
        "1. Hauptstraße 1, 10000 Schömpingbach — 23 m, free (sensor, 01:40)",
        "2. Hauptstraße 7, 10000 Schömpingbach — 0.1 km, no current sensor reading (last 2026-03-29 21:00)",
        '3. Bahnhofstraße, 10000 Schömpingbach — 0.2 km, reserved spaces: 2, reserved: Provider text (German): "Mo-Fr 8-18 Uhr" (no sensor, no occupancy published)',
        "Within the radius: 2 disabled-badge bays with a sensor, 1 reported free and 0 occupied; the rest have no current reading.",
        "Without a sensor within the radius: 1 site with 2 reserved spaces — whether a space is free is not published.",
        'For holders of a disabled parking permit only. "No current sensor reading" means unknown, not free.',
      ].join("\n"));
      expect(footer(r)).toContain("Behindertenparkplätze: Stadt Frankfurt am Main");
      const sc = r.structuredContent as { bayCounts: unknown; bays: Record<string, unknown>[]; onlyWithFreeSpaces: boolean };
      expect(sc.bayCounts).toEqual({ total: 3, sensors: 2, free: 1, occupied: 0, unknown: 1, staticSites: 1, staticSpaces: 2 });
      expect(sc.onlyWithFreeSpaces).toBe(false);
      expect(sc.bays.map((b) => [b["bayId"], b["state"], b["distanceKm"], b["source"]])).toEqual([
        ["dortmund:011", "free", 0.02, "dortmund_parksensoren_bays"], ["dortmund:012", "unknown", 0.09, "dortmund_parksensoren_bays"], ["frankfurt:014", "no_sensor", 0.24, "frankfurt_behindertenparkplaetze"]]);
    });
    it(`disabled-badge bays, free only and sensor-less sites: no counts, the plural, the time words (${language})`, async () => {
      const base = ex<{ bays: Record<string, unknown>[]; counts: Record<string, number> }>("listParkingBays");
      const bay = (o: Record<string, unknown>) => ({ ...base.bays[2], ...o });
      serve("listParkingBays", { kind: "disabled", counts: { ...base.counts, sensors: 0, staticSites: 2, staticSpaces: 4 }, bays: [
        bay({ street: "Marktplatz 3", houseNumber: "3", reservedWhen: " Werktags" }), bay({ street: null, houseNumber: null, postcode: null, city: null, id: "x:9", spaces: null, reservedWhen: null }),
        { ...base.bays[0], state: "occupied", messageAt: null }, { ...base.bays[1], messageAt: null }] });
      const text = body(await call("find_parking", { ...at, kind: "disabled_badge", radius_km: 2.5, limit: 4, language }));
      expect(text.split("\n").slice(1, 5)).toEqual(language === "de" ? [
        "1. Marktplatz 3, 10000 Schömpingbach — 0,2 km, reservierte Plätze: 2, reserviert:  Werktags (kein Sensor, keine Belegung veröffentlicht)",
        "2. x:9 — 0,2 km, reservierte Plätze: 1 (kein Sensor, keine Belegung veröffentlicht)",
        "3. Hauptstraße 1, 10000 Schömpingbach — 23 m, belegt (Sensor, ?)",
        "4. Hauptstraße 7, 10000 Schömpingbach — 0,1 km, keine Sensormeldung",
      ] : [
        "1. Marktplatz 3, 10000 Schömpingbach — 0.2 km, reserved spaces: 2, reserved: on working days (no sensor, no occupancy published)",
        "2. x:9 — 0.2 km, reserved spaces: 1 (no sensor, no occupancy published)",
        "3. Hauptstraße 1, 10000 Schömpingbach — 23 m, occupied (sensor, ?)",
        "4. Hauptstraße 7, 10000 Schömpingbach — 0.1 km, no sensor reading",
      ]);
      expect(text.split("\n").slice(5)).toEqual(language === "de"
        ? ["Ohne Sensor im Umkreis: 2 Standorte mit zusammen 4 reservierten Plätzen — ob ein Platz frei ist, wird nicht veröffentlicht.", "Nur mit gültigem Parkausweis für Menschen mit Behinderung."]
        : ["Without a sensor within the radius: 2 sites with 4 reserved spaces between them — whether a space is free is not published.", "For holders of a disabled parking permit only."]);
      expect(query("listParkingBays")[0]).toMatchObject({ radius_m: "2500", limit: "4" });
      serve("listParkingBays");
      const free = body(await call("find_parking", { ...at, kind: "disabled_badge", only_with_free_spaces: true, language }));
      expect(query("listParkingBays")[1]).toMatchObject({ only_free: "true" });
      expect(free.split("\n")[0]).toBe(language === "de"
        ? "Behindertenparkplätze am Straßenrand um 52.520, 13.405 (Umkreis 10 km, nur freie), nächste zuerst:"
        : "Disabled-badge bays on the street around 52.520, 13.405 (within 10 km, free only), nearest first:");
      expect(free).not.toMatch(/Im Umkreis:|Within the radius:|Ohne Sensor|Without a sensor/u);
    });
    it(`disabled-badge bays, none: today's two sentences, only the place credited (${language})`, async () => {
      serve("listParkingBays", { kind: "disabled", counts: { total: 0, sensors: 0, free: 0, occupied: 0, unknown: 0, staticSites: 0, staticSpaces: 0 }, bays: [] });
      const none = await call("find_parking", { ...at, kind: "disabled_badge", language });
      expect(body(none)).toBe(language === "de"
        ? "Im Umkreis von 10 km um 52.520, 13.405 kenne ich keine Behindertenparkplätze am Straßenrand. Ich halte sie nur, wo eine Kommune sie als offene Daten veröffentlicht; Parkhäuser mit Behindertenplätzen nennt find_parking ohne kind."
        : "I hold no disabled-badge bays on the street within 10 km of 52.520, 13.405. I hold them only where a municipality publishes them as open data; car parks with disabled spaces are listed by find_parking without a kind.");
      expect(footer(none)).not.toContain("Frankfurt");
      expect(none.structuredContent).toMatchObject({ kind: "disabled_badge", bays: [], bayCounts: { total: 0 } });
      expect(body(await call("find_parking", { ...at, kind: "disabled_badge", only_with_free_spaces: true, language }))).toBe(language === "de"
        ? "Im Umkreis von 10 km um 52.520, 13.405 meldet gerade kein Sensor einen freien Behindertenparkplatz am Straßenrand."
        : "No sensor reports a free disabled-badge bay on the street within 10 km of 52.520, 13.405 right now.");
    });
    it(`a filter that emptied the answer where sites are held keeps the short answer: its sentence counts them (${language})`, async () => {
      mockServer.use(handlerFor("listParkingOptions", (url) => Response.json({ ...exampleOf("listParkingOptions"), data: url.searchParams.get("limit") === "1" ? exampleOf<{ data: unknown[] }>("listParkingOptions").data : [] })));
      expect(body(await call("find_parking", { ...at, facilities: ["shower"], language }))).toBe(language === "de" ? "Keine Parkplätze gefunden. Gesucht im Umkreis von 10 km um 52.520, 13.405." : "No car parks found. Searched within 10 km of 52.520, 13.405.");
      expect(query("listParkingOptions")[1]).toEqual({ at: "52.52,13.405", radius_m: "10000", limit: "1", lang: language });
      expect(body(await call("find_parking", { ...at, only_with_free_spaces: true, language }))).toBe(language === "de" ? "Keine Parkplätze gefunden. Gesucht im Umkreis von 10 km um 52.520, 13.405." : "No car parks found. Searched within 10 km of 52.520, 13.405.");
    });
    it(`a filter that emptied the answer where nothing is held at all: today's sentences (${language})`, async () => {
      serve("listParkingOptions", []);
      const shower = await call("find_parking", { ...at, kind: "truck", facilities: ["shower"], language });
      expect(body(shower)).toBe(language === "de"
        ? "Ich kenne um 52.520, 13.405 (Umkreis 10 km) keinen Lkw-Parkplatz. Die Abdeckung ist bundesweit, aber nicht lückenlos — ein größerer Radius (bis 25 km) hilft oft. Durchsucht: Synthetic data from family alpha, licence CC BY 4.0."
        : "I know of no lorry parking (Lkw-Parkplatz) around 52.520, 13.405 (within 10 km). Coverage is nationwide but not complete — a larger radius (up to 25 km) often helps. Searched: Synthetic data from family alpha, licence CC BY 4.0.");
      // No attribution on the empty read: the publishers of the families the API looked at, by the source register;
      // a family the register names no publisher for (or does not hold) is the "not named" sentence, never its id.
      const register = (rows: { family: string; publisher: string | null }[]) => mockServer.use(handlerFor("listSources", () => {
        const ex = exampleOf<{ data: Record<string, unknown>[] }>("listSources");
        return Response.json({ ...ex, data: rows.map((r) => ({ ...ex.data[0]!, ...r })) });
      }));
      register([{ family: "lorry_alpha", publisher: "Alpha Lorry Parks" }, { family: "lorry_beta", publisher: "Beta Rest Areas" }]);
      serve("listParkingOptions", [], { attribution: [], freshness: [{ family: "lorry_alpha", dataAsOf: null }, { family: "lorry_beta", dataAsOf: null }] });
      const named = body(await call("find_parking", { ...at, kind: "truck", language }));
      expect(named).toMatch(language === "de" ? / Durchsucht: Alpha Lorry Parks; Beta Rest Areas\.$/u : / Searched: Alpha Lorry Parks; Beta Rest Areas\.$/u);
      expect(named).not.toContain("lorry_alpha");
      register([{ family: "lorry_alpha", publisher: "Alpha Lorry Parks" }]);
      expect(body(await call("find_parking", { ...at, kind: "truck", language }))).toMatch(language === "de" ? / Die durchsuchten Quellen nennt die Antwort nicht\.$/u : / The answer does not name the sources searched\.$/u);
      register([{ family: "lorry_alpha", publisher: "Alpha Lorry Parks" }, { family: "lorry_beta", publisher: " " }]);
      expect(body(await call("find_parking", { ...at, kind: "truck", language }))).toMatch(language === "de" ? / Die durchsuchten Quellen nennt die Antwort nicht\.$/u : / The answer does not name the sources searched\.$/u);
      mockServer.use(handlerFor("listSources", () => Response.json({ error: { code: "unavailable", message: "down" } }, { status: 503 })));
      expect(body(await call("find_parking", { ...at, kind: "truck", language }))).toMatch(language === "de" ? / Die durchsuchten Quellen nennt die Antwort nicht\.$/u : / The answer does not name the sources searched\.$/u);
      serve("listParkingOptions", [], { attribution: [], freshness: [] });
      expect(body(await call("find_parking", { ...at, kind: "truck", language }))).toMatch(language === "de" ? / Die durchsuchten Quellen nennt die Antwort nicht\.$/u : / The answer does not name the sources searched\.$/u);
      serve("listParkingOptions", []);
      expect(body(await call("find_parking", { ...at, only_with_free_spaces: true, language }))).toBe(language === "de"
        ? "Um 52.520, 13.405 (Umkreis 10 km) meldet keine Anlage, die ich führe, eine Belegung — ob gerade Plätze frei sind, kann ich nicht sagen. Ohne die Einschränkung auf freie Plätze nenne ich, was es dort gibt."
        : "No site I hold around 52.520, 13.405 (within 10 km) publishes its occupancy, so I cannot say whether spaces are free right now. Asked without the free-spaces filter, I list what is there.");
      serve("listMotorwayParking", []);
      expect(body(await call("find_parking", { road: "A7", facilities: ["toilet"], only_with_free_spaces: true, language }))).toBe(language === "de"
        ? "Ich kenne an der A7 keine Parkmöglichkeiten. Die Abdeckung ist bundesweit, aber nicht lückenlos."
        : "I know of no parking along the A7. Coverage is nationwide but not complete.");
    });
    it(`disabled-badge parking without a place asks for the place first (${language})`, async () => {
      const r = await call("find_parking", { kind: "disabled_badge", language });
      expect(textOf(r)).toBe(language === "de"
        ? "Bitte place (Freitext), lat+lon oder road (z. B. \"A3\") angeben. Hat die Person nichts davon genannt, bitte fragen, wo: eine Stadt, eine Postleitzahl, ihren Standort oder die Autobahn. Zum Beispiel {\"place\": \"Fulda\"} oder {\"road\": \"A3\"}."
        : "Give a place (free text), or lat+lon, or a road like \"A3\". If the person named none, ask where: a town, a postcode, their position or the motorway. For example {\"place\": \"Fulda\"} or {\"road\": \"A3\"}.");
      expect(calls).toHaveLength(0);
      const road = await call("find_parking", { kind: "disabled_badge", road: "A7", language });
      expect(road).toEqual({
        content: [{ type: "text", text: language === "de"
          ? "Behindertenparkplätze am Straßenrand liegen in Orten, nicht an einer Autobahn: bitte place oder lat/lon statt road angeben."
          : "Disabled-badge bays are on town streets, not along a motorway: pass place or lat/lon instead of road." }],
        isError: true, _meta: { errorCode: "invalid_input", errorReason: "road_not_point" },
      });
      expect(calls).toHaveLength(0);
    });
  }

  it("none held around a place: today's sentence, the 10 km default sent and said, the wider radius offered", async () => {
    serve("listParkingOptions", []);
    const r = await call("find_parking", { ...at, language: "de" });
    expect(query("listParkingOptions")).toEqual([{ at: "52.52,13.405", radius_m: "10000", include: "forecast", lang: "de" }]);
    expect(textOf(r).split("\n")[0]).toBe("Ich kenne um 52.520, 13.405 (Umkreis 10 km) keine Parkmöglichkeiten. Die Abdeckung ist bundesweit, aber nicht lückenlos — ein größerer Radius (bis 25 km) hilft oft.");
    expect(r.structuredContent).toMatchObject({ place: "52.520, 13.405", road: null, kind: "any", radiusKm: 10, facilities: [], facilitiesInScope: 0, facilitiesAnyKind: 0, withoutOccupancy: 0, onlyWithFreeSpaces: false });
    serve("listParkingOptions", []);
    const en = await call("find_parking", { place: "Kassel", kind: "car_park", radius_km: 2, language: "en" });
    expect(textOf(en).split("\n")[0]).toBe("I know of no car park (Parkhaus) around Matfienland (within 2 km). Coverage is nationwide but not complete — a larger radius (up to 25 km) often helps.");
    expect(en.structuredContent).not.toHaveProperty("facilitiesAnyKind");
  });

  it("none held along a motorway: the kind named, no radius offered, nothing credited", async () => {
    serve("listMotorwayParking", []);
    const r = await call("find_parking", { road: "A7", kind: "truck", only_with_free_spaces: true, language: "de" });
    // #295 A2: which sources were searched, for a lorry park none of them lists.
    expect(textOf(r)).toMatch(/^Ich kenne an der A7 keinen Lkw-Parkplatz\. Die Abdeckung ist bundesweit, aber nicht lückenlos\. Durchsucht: Synthetic data from family alpha, licence CC BY 4\.0\.\n\nStand [\d. :]+$/u);
    serve("listMotorwayParking", []);
    expect(textOf(await call("find_parking", { road: "A2", language: "en" })).split("\n")[0]).toBe("I know of no parking along the A2. Coverage is nationwide but not complete.");
  });

  it("no place: asks for one", async () => {
    expect((await call("find_parking", { language: "en" })).isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  const terms = [
    { parameter: "accept_terms", accept: "sid-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] },
    { parameter: "accept_terms", accept: "sid-2", id: "sid2", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] },
  ];
  for (const language of LANGS) {
    it(`accepted SID terms (${language}): every accept token passed, the condition note shown verbatim`, async () => {
      serve("listMotorwayParking", [lorry()], { terms });
      const r = await call("find_parking", { road: "A7", lorry_occupancy: true, accept_terms: "sid-1,sid-2", language });
      expect(query("listMotorwayParking")).toHaveLength(2);
      expect(query("listMotorwayParking")).toEqual(expect.arrayContaining([{ kind: "truck", lang: language }, { kind: "truck", accept_terms: "sid-1,sid-2", lang: language }]));
      const note = language === "de" ? "Lkw-Stellplatzbelegung: Toll Collect GmbH" : "Truck-parking occupancy: Toll Collect GmbH";
      expect(String(meta(r)["conditionNote"]).startsWith(note)).toBe(true);
      expect(textOf(r).startsWith(note)).toBe(true);
    });
  }

  // #295 A3 (round Q40): occupancy withheld says why, with the sites; free lorry spaces asked are read without the filter.
  const lorry = (o: Record<string, unknown> = {}) => ({ ...ex<Record<string, unknown>[]>("listMotorwayParking")[0], kind: "truck", termsRequired: true, occupancy: null, ...o });
  it("how full they are, not accepted: the lorry parks without occupancy, and one question for all offers of the same terms", async () => {
    serve("listMotorwayParking", [lorry()], { terms });
    const r = await call("find_parking", { road: "A7", lorry_occupancy: true, language: "de" });
    expect(textOf(r).split("wenn Sie den Nutzungsbedingungen von ViaFrei, Abschnitt 2, zustimmen: https://viafrei.de/terms#sid")).toHaveLength(2);
    expect(textOf(r)).toContain('accept_terms "sid-1,sid-2"');
    expect(query("listMotorwayParking")).toEqual([{ kind: "truck", lang: "de" }]);
  });
  it("free lorry spaces, not accepted: the sites read again without the filter, once, and the question", async () => {
    let n = 0;
    mockServer.use(handlerFor("listMotorwayParking", () => HttpResponse.json({ data: n++ === 0 ? [] : [lorry()], meta: { ...exampleOf<Body>("listMotorwayParking").meta, terms } })));
    const r = await call("find_parking", { road: "A7", kind: "truck", only_with_free_spaces: true, language: "en" });
    expect(query("listMotorwayParking")).toEqual([{ kind: "truck", free_min: "1", lang: "en" }, { kind: "truck", lang: "en" }]);
    expect(textOf(r)).toContain("https://viafrei.de/en/terms#sid - Do you accept them (yes or no)?");
  });
  it("no lorry park in the answer: no withheld sentence", async () => {
    serve("listMotorwayParking", [lorry({ kind: "rest_area", termsRequired: false })], { terms });
    expect(textOf(await call("find_parking", { road: "A7", language: "en" }))).not.toContain("Toll Collect SID");
  });
  it("no terms in the answer: nobody is asked; a stated acceptance the API refuses is answered without it", async () => {
    mockServer.use(handlerFor("listMotorwayParking", (url) => (url.searchParams.has("accept_terms") ? problem(403, "terms-not-accepted") : HttpResponse.json(exampleOf<Body>("listMotorwayParking")))));
    const r = await call("find_parking", { road: "A7", lorry_occupancy: true, accept_terms: "sid-1", language: "en" });
    expect(r.isError ?? false).toBe(false);
    expect(textOf(r)).not.toMatch(/terms of use|terms in force/u);
  });
});

describe("find_speed_cameras", () => {
  const cam = (o: Record<string, unknown>) => ({ ...ex<{ osm: Record<string, unknown>[] }>("listSpeedCameras").osm[0], ...o });
  const OFFICIAL_ATTR = { family: "city_x_speed", text: "Geschwindigkeitsüberwachung X: Stadt X, dl-de/by-2-0", licence: "dl-de/by-2-0" };
  const withOfficial = (attr: Record<string, unknown>[]) => ({
    attribution: [...attr, ...(exampleOf<Body>("listSpeedCameras").meta["attribution"] as Record<string, unknown>[])],
    freshness: [{ family: "city_x_speed", dataAsOf: "2026-03-28T08:00:00Z", ageS: 1, staleAfterS: 9, stale: false }, ...(exampleOf<Body>("listSpeedCameras").meta["freshness"] as Record<string, unknown>[])],
  });
  it("what a town states of its checks stands in its row with the period, its office and its page once below the list, and all of it as data", async () => {
    const office = { phone: "0000/1", email: "p@alpha.example" };
    const counts = { from: "2024-01-01", to: "2024-12-31", cases: 5000, checks: null, vehicles: null, violations: null };
    const site = (o: Record<string, unknown>): Record<string, unknown> => cam({ kind: "measuring_site", municipality: "Köln", limitKmh: null, enforces: null, office, publisherUrl: "https://alpha.example/a", sourceFamily: "city_x_speed", ...o });
    serve("listSpeedCameras", {
      official: [site({ id: "x:1", street: "Königsstraße", counts, basis: "yearly_statistic" }), site({ id: "x:2", street: "Schulweg", reason: "Gefahrenstelle Schule", basis: "list" })],
      officialTotal: 9, osm: [cam({ street: "Ring", municipality: null, limitKmh: 50, enforces: null })], osmTotal: 1,
    }, withOfficial([OFFICIAL_ATTR]));
    const r = await call("find_speed_cameras", { place: "Köln", language: "de" });
    const said = body(r).split("\n");
    const first = said.indexOf("- Königsstraße, Köln — Fälle: 5.000 (2024)");
    expect(said.slice(first, first + 6)).toEqual([
      "- Königsstraße, Köln — Fälle: 5.000 (2024)", "- Schulweg, Köln — Grund laut Stadt: „Gefahrenstelle Schule“",
      "Einträge mit Zahlen sind Orte, an denen die Stadt im genannten Zeitraum gemessen hat; das heißt nicht, dass dort jetzt ein Messgerät steht.",
      "Seite der Stadt (Köln): https://alpha.example/a", "Auskunft der Stadt (Köln): 0000/1, p@alpha.example", "… und 7 weitere Standorte in diesem Gebiet.",
    ]);
    expect(body(r).split("0000/1")).toHaveLength(2);
    expect((r.structuredContent as { locations: unknown[] }).locations).toMatchObject([
      { counts, basis: "yearly_statistic", office, publisherUrl: "https://alpha.example/a", reason: null }, { counts: null, reason: "Gefahrenstelle Schule" }, { street: "Ring" },
    ]);
  });
  for (const language of LANGS) {
    it(`the official lists by kind, then OpenStreetMap's block, each with its own more-count, one Stand per source (${language})`, async () => {
      serve("listSpeedCameras", {
        official: [
          cam({ id: "x:1", kind: "fixed", street: "Ringstraße", municipality: "Köln", enforces: "speed_red_light", limitKmh: 50, lorryLimitKmh: 40, direction: "Nord", sourceFamily: "city_x_speed", dataAsOf: "2026-03-01" }),
          cam({ id: "x:3", kind: "fixed", street: "Hauptstraße", municipality: "Köln", limitKmh: null, sourceFamily: "city_x_speed", dataAsOf: null }),
          cam({ id: "x:2", kind: "mobile_announced", street: "Allee", municipality: "Köln", limitKmh: 30, firstDay: "2026-03-30", lastDay: "2026-03-31", staleYear: 2024, sourceFamily: "city_x_speed", dataAsOf: "2026-03-02" }),
        ],
        officialTotal: 4,
        osm: [cam({ locationLabel: null, location: { lat: 49.001349, lon: 8.3450512 }, limitKmh: null }), cam({ locationLabel: null, location: null, limitKmh: null, enforces: null })],
        osmTotal: 3,
      }, withOfficial([OFFICIAL_ATTR]));
      const r = await call("find_speed_cameras", { place: "Köln", radius_km: 2.5, limit: 2, language });
      expect(query("listSpeedCameras")).toEqual([{ at: "48.24375,7.01625", radius_m: "2500", limit: "2", lang: language }]);
      const lines = body(r).split("\n");
      const head = language === "de" ? lines.slice(1) : lines.slice(4);
      if (language === "en") expect(lines.slice(1, 4)).toEqual(["The notice in its original wording (German):", SPEED_NOTICE_DE, ""]);
      expect(head).toEqual(language === "de" ? [
        "Geschwindigkeitsüberwachung — veröffentlichte Standorte für Matfienland (Umkreis 2,5 km), nach Art und Straße:",
        "Feste Anlagen:",
        "- Ringstraße, Köln — Geschwindigkeit und Rotlicht · 50 km/h · Lkw 40 km/h · Richtung Nord",
        "- Hauptstraße, Köln — Geschwindigkeit",
        "Angekündigte mobile Kontrollen:",
        "- Allee, Köln — Geschwindigkeit · 30 km/h · 2026-03-30 bis 2026-03-31 · Datenstand 2024, älter als ein Jahr",
        "… und 1 weitere Standorte in diesem Gebiet.",
        "Feste Anlagen (OpenStreetMap):",
        "- 49.00135, 8.34505 — Geschwindigkeit",
        "- Ort ohne Straßenangabe — ",
        "… und 1 weitere in OpenStreetMap eingetragene Anlagen in diesem Gebiet.",
        "Stand Geschwindigkeitsüberwachung X: gelesen 28.03.2026, Datenstand 02.03.2026",
        "Stand Blitzer (OpenStreetMap): gelesen 29.03.2026, Datenstand 28.02.2026",
      ] : [
        "Speed enforcement — published locations for Matfienland (radius 2.5 km), by kind and street:",
        "Fixed cameras:",
        "- Ringstraße, Köln — speed and red light · 50 km/h · HGV 40 km/h · direction Nord",
        "- Hauptstraße, Köln — speed",
        "Announced mobile checks:",
        "- Allee, Köln — speed · 30 km/h · 2026-03-30 to 2026-03-31 · data from 2024, over a year old",
        "… and 1 more locations in this area.",
        "Fixed cameras (OpenStreetMap):",
        "- 49.00135, 8.34505 — speed",
        "- place without a street — ",
        "… and 1 more cameras mapped in OpenStreetMap in this area.",
        "Stand Geschwindigkeitsüberwachung X: read 2026-03-28, data as of 2026-03-02",
        "Stand Blitzer (OpenStreetMap): read 2026-03-29, data as of 2026-02-28",
      ]);
      const sc = r.structuredContent as Record<string, unknown>;
      expect(sc["asOf"]).toBe("2026-03-29T12:00:00Z");
      expect(sc["stand"]).toEqual([
        { source: "city_x_speed", name: "Geschwindigkeitsüberwachung X", readAt: "2026-03-28T08:00:00Z", dataAsOf: "2026-03-02" },
        { source: "osm_speed_cameras", name: "Blitzer (OpenStreetMap)", readAt: "2026-03-29T12:00:00Z", dataAsOf: "2026-02-28" },
      ]);
      expect({ place: sc["place"], radiusKm: sc["radiusKm"], total: sc["total"], osmTotal: sc["osmTotal"], planningOnly: sc["planningOnly"], noticeDe: sc["noticeDe"] })
        .toEqual({ place: "Matfienland", radiusKm: 2.5, total: 4, osmTotal: 3, planningOnly: true, noticeDe: SPEED_NOTICE_DE });
      expect((sc["locations"] as Record<string, unknown>[])[0]).toEqual({
        kind: "fixed", kindLabel: language === "de" ? "Feste Anlagen" : "Fixed cameras", enforces: "speed_red_light", enforcesLabel: language === "de" ? "Geschwindigkeit und Rotlicht" : "speed and red light",
        // The row's label and point are the contract example's (cam), not set by this case.
        street: "Ringstraße", locationText: cam({}).locationLabel, municipality: "Köln", direction: "Nord", maxSpeedKmh: 50, maxSpeedHgvKmh: 40,
        validFrom: null, validTo: null, dataAsOf: "2026-03-01", staleYear: null, basis: "list", reason: null, counts: null, office: null, publisherUrl: null, lat: (cam({}).location as { lat: number }).lat, lon: (cam({}).location as { lon: number }).lon, source: "city_x_speed",
      });
    });
  }
  // Round Q49 "mobile Blitzer in Bielefeld": fixed OpenStreetMap cameras only, and no word of mobile checks.
  for (const language of LANGS) {
    it(`a list with no announced mobile check says that no source announces one (${language})`, async () => {
      serve("listSpeedCameras", { official: [], officialTotal: 0, osm: [cam({ locationLabel: null, location: { lat: 52.03211, lon: 8.53319 }, limitKmh: 60 })], osmTotal: 1 });
      const lines = body(await call("find_speed_cameras", { place: "Bielefeld", language })).split("\n");
      const i = lines.indexOf(noMobileLine(language));
      expect(i).toBeGreaterThan(lines.findIndex((l) => l.startsWith("- 52.03211, 8.53319")));
      expect(lines[i + 1]).toMatch(/^Stand Blitzer/u);
      expect(noMobileLine(language)).toBe(language === "de"
        ? "Angekündigte mobile Kontrollen: Für dieses Gebiet kündigt keine unserer Quellen eine an. Mobile Kontrollen sind trotzdem jederzeit und überall möglich."
        : "Announced mobile checks: none of our sources announces one for this area. Mobile checks are still possible anywhere at any time.");
    });
  }
  it("a list with an announced mobile check, or none at all, does not say it", async () => {
    serve("listSpeedCameras", { official: [cam({ id: "x:2", kind: "mobile_announced", street: "Allee", firstDay: null, lastDay: null, sourceFamily: "osm_speed_cameras" })], officialTotal: 1, osm: [], osmTotal: 0 });
    expect(body(await call("find_speed_cameras", { place: "Köln", language: "en" }))).not.toContain(noMobileLine("en"));
    serve("listSpeedCameras", { official: [], officialTotal: 0, osm: [], osmTotal: 0 });
    expect(body(await call("find_speed_cameras", { place: "Köln", language: "de" }))).not.toContain(noMobileLine("de"));
  });
  for (const language of LANGS) {
    it(`none: nothing published is not no checks; coordinates name the point; the Stand is the time we looked (${language})`, async () => {
      serve("listSpeedCameras", { official: [], officialTotal: 0, osm: [], osmTotal: 0 });
      const r = await call("find_speed_cameras", { ...at, language });
      expect(body(r).split("\n").at(-1)).toBe(language === "de"
        ? "Für 52.520, 13.405 (Umkreis 5 km) ist in unseren Quellen kein Standort veröffentlicht. Das heißt nicht, dass dort nicht kontrolliert wird."
        : "No location is published in our sources for 52.520, 13.405 (radius 5 km). That does not mean there are no checks there.");
      expect(query("listSpeedCameras")).toEqual([{ at: "52.52,13.405", radius_m: "5000", lang: language }]);
      expect((r.structuredContent as Record<string, unknown>)["asOf"]).toBe("2026-03-30T00:00:00Z");
    });
  }
});

describe("find_place, find_poi, find_address", () => {
  it("find_place maps the catalogue's kind to the contract's and lists coordinates to five places", async () => {
    serve("listPlaces", [{ ...ex<object[]>("listPlaces")[0], name: "Köln", kind: "municipality", location: { lat: 50.9375123, lon: 6.9602789 } }]);
    const r = await call("find_place", { query: "Köln", kind: "city", radius_km: 10, limit: 3, language: "en" });
    expect(query("listPlaces")).toEqual([{ q: "Köln", kind: "municipality", radius_m: "10000", limit: "3", lang: "en" }]);
    expect(body(r)).toBe('"Köln" — one match:\n1. Köln — town, Schleswig-Holstein, 50.93751, 6.96028');
  });

  it("find_place with more matches than shown names today's cap of 10, the catalogue's own", async () => {
    const row = ex<object[]>("listPlaces")[0];
    // Two places of one name far apart (one place held twice would be said once: onePerPlace).
    serve("listPlaces", [{ ...row, name: "Marienplatz" }, { ...row, name: "Marienplatz", location: { lat: 51.0, lon: 9.0 } }], { page: { limit: 2, hasMore: true, nextCursor: null } });
    const r = await call("find_place", { query: "Marienplatz", limit: 2, language: "en" });
    expect(body(r).split("\n")[0]).toBe('"Marienplatz" — the first 2 matches; more exist, so this is not a count of every place with that name (narrow with near or kind, limit up to 10):');
  });

  it("find_place says the Kreis the API names, the English name beside the German one, no empty slot without one", async () => {
    const row = ex<object[]>("listPlaces")[0];
    serve("listPlaces", [
      { ...row, name: "Ahaus, Marienplatz", kind: "stop", districtCode: "05554004", kreis: "Kreis Borken", location: { lat: 52.07743, lon: 7.00896 } },
      { ...row, name: "München", nameEn: "Munich", kind: "municipality", districtCode: "09162000", kreis: "kreisfreie Stadt", location: { lat: 48.13705, lon: 11.57539 } },
      { ...row, name: "Marienplatz", kind: "station_area", districtCode: "09162000", kreis: "kreisfreie Stadt München", location: { lat: 48.13705, lon: 11.57539 } },
      { ...row, name: "Bayern", kind: "region", districtCode: "09", location: { lat: 48.9, lon: 11.4 } },
    ], { asOf: "2026-11-22T23:03:00Z" });
    const en = body(await call("find_place", { query: "Marienplatz", language: "en" })).split("\n");
    expect(en.slice(1, 5)).toEqual([
      "1. Ahaus, Marienplatz — stop, North Rhine-Westphalia, district Borken, 52.07743, 7.00896",
      "2. München (Munich) — town, Bavaria, independent city, 48.13705, 11.57539",
      "3. Marienplatz — station, Bavaria, independent city München, 48.13705, 11.57539",
      "4. Bayern — administrative area, 48.90000, 11.40000",
    ]);
    const de = body(await call("find_place", { query: "Marienplatz", language: "de" })).split("\n");
    expect(de.slice(1, 4)).toEqual([
      "1. Ahaus, Marienplatz — Haltestelle, Nordrhein-Westfalen, Kreis Borken, 52.07743, 7.00896",
      "2. München — Stadt/Gemeinde, Bayern, kreisfreie Stadt, 48.13705, 11.57539",
      "3. Marienplatz — Bahnhof, Bayern, kreisfreie Stadt München, 48.13705, 11.57539",
    ]);
  });

  it("find_place's as-of is the place data's day, never a clock time; with no time known, no as-of is said", async () => {
    const row = ex<object[]>("listPlaces")[0];
    serve("listPlaces", [{ ...row, name: "Essen", kind: "municipality" }], { asOf: "2026-11-22T23:03:00Z" });
    const dated = await call("find_place", { query: "Essen", language: "en" });
    expect(textOf(dated).split("\n").at(-1)).toMatch(/ · As of 2026-11-23$/u);
    expect(textOf(await call("find_place", { query: "Essen", language: "de" })).split("\n").at(-1)).toMatch(/ · Stand 23\.11\.2026$/u);
    serve("listPlaces", [{ ...row, name: "Essen", kind: "municipality" }], { asOf: null });
    expect(dated._meta).toMatchObject({ asOf: "2026-11-22T23:03:00Z" });
    const undatedResult = await call("find_place", { query: "Essen", language: "en" });
    const undated = textOf(undatedResult);
    expect(undated).not.toMatch(/As of/u);
    // No data time: none sent either, never the time of this read.
    expect(undatedResult._meta).not.toHaveProperty("asOf");
    expect(undatedResult._meta).not.toHaveProperty("asOfLocal");
    expect(undatedResult._meta).toHaveProperty("attribution");
    expect(undated.split("\n").at(-1)).toMatch(/GeoNames.*bearbeitet[^·]*$/u);
  });

  for (const [kind, contract] of [["district", "district"], ["admin", "region"], ["station", "station_area"], ["stop", "station_area"]]) {
    it(`find_place kind=${kind} asks kind=${contract}`, async () => {
      await call("find_place", { query: "Xy", kind, language: "en" });
      expect(query("listPlaces")[0]!["kind"]).toBe(contract);
    });
  }

  it("find_place near a named place resolves it first; near a position passes it", async () => {
    await call("find_place", { query: "Neustadt", near: "Hamburg", language: "en" });
    expect(query("resolvePlace")).toEqual([{ q: "Hamburg", lang: "en" }]);
    expect(query("listPlaces")).toEqual([{ q: "Neustadt", at: "48.24375,7.01625", lang: "en" }]);
    calls.length = 0;
    await call("find_place", { query: "Neustadt", ...at, language: "en" });
    expect(query("listPlaces")).toEqual([{ q: "Neustadt", at: "52.52,13.405", lang: "en" }]);
  });

  it("find_place near an unknown place says so", async () => {
    serve("listPlaces", []);
    const r = await call("find_place", { query: "Neustadt", near: "Nirgendwo", language: "en" });
    expect(textOf(r)).toBe('I do not know the place "Nirgendwo". Please be more specific or give coordinates.');
  });

  for (const language of LANGS) {
    it(`find_place and find_poi with nothing found (${language})`, async () => {
      serve("listPlaces", []);
      serve("listPois", []);
      serve("getPlacesCoverage", { kinds: [{ kind: "municipality", count: 1 }], lands: [], addresses: [] });
      const want = language === "de" ? "Keine Orte gefunden." : "No places found.";
      expect(body(await call("find_place", { query: "Xy", language }))).toBe(language === "de" ? '"Xy" finde ich nicht im Ortsverzeichnis.' : 'I do not find "Xy" in the place index.');
      expect(body(await call("find_poi", { name: "Xy", language }))).toBe(want);
    });

    it(`find_place with no place index loaded says so (${language})`, async () => {
      serve("listPlaces", []);
      serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [] });
      expect(body(await call("find_place", { query: "Xy", language }))).toBe(language === "de" ? "Für diese Installation ist kein Ortsverzeichnis geladen." : "This installation holds no place index.");
    });
  }

  it("find_poi: name, kind or category; street and town; distance; the next cursor; every filter passed", async () => {
    const poi = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listPois")[0], ...o });
    serve("listPois", [poi({}), poi({ name: null, number: null, postcode: null, distanceM: null }), poi({ name: null, kind: null, street: null, place: null, distanceM: 1800 })], { page: { limit: 3, hasMore: true, nextCursor: "poi-2" } });
    const r = await call("find_poi", { name: "Apotheke", in: "Köln", ...at, radius_km: 2, category: "amenity", limit: 3, cursor: "poi-1", language: "de" });
    // A town given is the scope: the position is not sent with it, nor its radius, as today's in before near.
    expect(query("listPois")).toEqual([{ name: "Apotheke", in: "Köln", category: "amenity", limit: "3", cursor: "poi-1", lang: "de" }]);
    expect(body(r)).toBe([
      '"Apotheke" in Köln:',
      "1. Pharmacy Pößfül — Apotheke, Marktweg 1, 10001 Kansilkamp, 0,2 km von Köln, 47.60983, 7.89724",
      "2. Apotheke, Betreiber unbekannt — Marktweg, Kansilkamp, 47.60983, 7.89724",
      "3. Einrichtung, nähere Angaben unbekannt — 10001, 1,8 km von Köln, 47.60983, 7.89724",
      "",
      "Stand der OpenStreetMap-Daten: 2026-02-26",
    ].join("\n"));
    expect(meta(r)["nextCursor"]).toBe("poi-2");
  });

  it("find_poi with in and near: near is never resolved, only the town asked", async () => {
    serve("listPois", [{ ...ex<Record<string, unknown>[]>("listPois")[0] }]);
    const r = await call("find_poi", { name: "Apotheke", in: "Köln", near: "Nirgendwo", radius_km: 2, language: "en" });
    expect(r.isError).toBeUndefined();
    expect(ops()).toEqual(["listPois"]);
    expect(query("listPois")).toEqual([{ name: "Apotheke", in: "Köln", lang: "en" }]);
    expect(body(r).split("\n")[0]).toBe('"Apotheke" in Köln:');
  });

  for (const language of LANGS) {
    it(`find_poi: today's head around a place, the brand, the page count and the oldest extract day (${language})`, async () => {
      const poi = (o: Record<string, unknown>) => ({ ...ex<Record<string, unknown>[]>("listPois")[0], ...o });
      serve("listPois", [poi({ name: "Hauptbahnhof", category: "amenity", kind: "bus_station", brand: "BSAG", distanceM: 733, dataAsOf: "2026-10-27" }), poi({ name: "Hbf", brand: "Hbf", kind: "no_such_value", category: "shop", dataAsOf: "2026-10-20" })], { page: { limit: 2, nextCursor: "n2", total: 10 } });
      const r = await call("find_poi", { name: "Hauptbahnhof", near: "Köln", limit: 2, language });
      // The name spelt as asked first, though farther than the shorter "Hbf".
      expect(body(r)).toBe(language === "de" ? [
        '"Hauptbahnhof" im Umkreis von 10 km um Matfienland:',
        "1. Hauptbahnhof (BSAG) — Busbahnhof, Marktweg 1, 10001 Kansilkamp, 0,7 km von Matfienland, 47.60983, 7.89724",
        "2. Hbf — Geschäft, Marktweg 1, 10001 Kansilkamp, 0,2 km von Matfienland, 47.60983, 7.89724",
        "",
        "10 Treffer, hier 1–2 — die nächsten auf der nächsten Seite.",
        "",
        "Stand der OpenStreetMap-Daten: 2026-10-20",
      ].join("\n") : [
        '"Hauptbahnhof" within 10 km of Matfienland:',
        "1. Hauptbahnhof (BSAG) — bus station, Marktweg 1, 10001 Kansilkamp, 0.7 km from Matfienland, 47.60983, 7.89724",
        "2. Hbf — no such value, Marktweg 1, 10001 Kansilkamp, 0.2 km from Matfienland, 47.60983, 7.89724",
        "",
        "10 matches, 1–2 shown — the next on the next page.",
        "",
        "OpenStreetMap data as of 2026-10-20",
      ].join("\n"));
      serve("listPois", [poi({ dataAsOf: null })], { page: { limit: 2, nextCursor: null, total: 3 } });
      const last = body(await call("find_poi", { name: "Apotheke", lat: 52.52, lon: 13.405, radius_km: 3, language }));
      expect(last.split("\n")[0]).toBe(language === "de" ? '"Apotheke" im Umkreis von 3 km um 52.52000, 13.40500:' : '"Apotheke" within 3 km of 52.52000, 13.40500:');
      expect(last).toContain(language === "de" ? "0,2 km von (52.52000, 13.40500)" : "0.2 km from (52.52000, 13.40500)");
      expect(last.endsWith(language === "de" ? "\n\n3 Treffer, hier 1–1." : "\n\n3 matches, 1–1 shown.")).toBe(true);
      serve("listPois", [poi({})], { page: { limit: 2, nextCursor: "x", total: 3 } });
      expect(body(await call("find_poi", { name: "Apotheke", cursor: "c", language }))).not.toMatch(/Treffer|matches/u);
      serve("listPois", [poi({})], { page: { limit: 2, nextCursor: null, total: 1 } });
      expect(body(await call("find_poi", { name: "Apotheke", language }))).not.toMatch(/Treffer|matches/u);
    });
  }

  it("find_poi lists nearest first around a position, and in a town keeps the API's order", async () => {
    const poi = (name: string, distanceM: number | null) => ({ ...ex<Record<string, unknown>[]>("listPois")[0], name, distanceM });
    serve("listPois", [poi("Fern", 900), poi("Nah", 100), poi("Mitte", 400)]);
    const near = body(await call("find_poi", { name: "Apotheke", near: "Köln", language: "en" })).split("\n").slice(1, 4).map((l) => l.split(" — ")[0]);
    expect(near).toEqual(["1. Nah", "2. Mitte", "3. Fern"]);
    const inTown = body(await call("find_poi", { name: "Apotheke", in: "Köln", language: "en" })).split("\n").slice(1, 4).map((l) => l.split(" — ")[0]);
    expect(inTown).toEqual(["1. Fern", "2. Nah", "3. Mitte"]);
  });

  it("find_poi around a position keeps the name rank, nearest first within it: an exact match farther away stays first", async () => {
    const poi = (name: string, distanceM: number | null) => ({ ...ex<Record<string, unknown>[]>("listPois")[0], name, brand: null, distanceM });
    serve("listPois", [poi("Rathaus-Apotheke", 100), poi("Apotheke am Markt", 500), poi("Apotheke", 900), poi("Apotheke am Bahnhof", 200)]);
    const near = body(await call("find_poi", { name: "apotheke", near: "Köln", language: "en" })).split("\n").slice(1, 5).map((l) => l.split(" — ")[0]);
    expect(near).toEqual(["1. Apotheke", "2. Apotheke am Bahnhof", "3. Apotheke am Markt", "4. Rathaus-Apotheke"]);
    // The fold: case, ß and diacritics; a nameless object and an unknown distance last in their rank.
    const rows = [{ name: null, distanceM: 1 }, { name: "Straßencafé", distanceM: null }, { name: "Strassencafe Süd", distanceM: 50 }, { name: "STRASSENCAFE", distanceM: 700 }];
    expect(poiOrder(rows, "Straßencafé").map((x) => x.name)).toEqual(["STRASSENCAFE", "Straßencafé", "Strassencafe Süd", null]);
  });

  it("find_poi near a named place resolves it", async () => {
    await call("find_poi", { name: "Apotheke", near: "Köln", language: "en" });
    expect(ops()).toEqual(["resolvePlace", "listPois"]);
    expect(query("listPois")[0]!["at"]).toBe("48.24375,7.01625");
  });

  it("find_poi near an unknown place says so", async () => {
    serve("listPlaces", []);
    expect((await call("find_poi", { name: "Apotheke", near: "Nirgendwo", language: "en" })).isError).toBe(true);
    expect(ops()).toEqual(["resolvePlace"]);
  });

  it("find_address: street and number, postcode and town, coordinate", async () => {
    const a = ex<{ addresses: Record<string, unknown>[] }>("listAddresses").addresses[0]!;
    // The fixture's row has no Land; the second carries one, said in the answer's language.
    serve("listAddresses", { addresses: [a, { ...a, number: null, postcode: null, land: "Bayern", location: { lat: 1.234567, lon: 2.5 } }] });
    const r = await call("find_address", { query: "Marktweg 1", limit: 2, language: "en" });
    expect(query("listAddresses")).toEqual([{ q: "Marktweg 1", limit: "2", lang: "en" }]);
    expect(body(r).split("\n").slice(0, 3)).toEqual([
      "\"Marktweg 1\" — 2 mapped objects at this address:",
      "1. Marktweg 1, 20000 Kansilkamp — 47.60983, 7.89724",
      expect.stringMatching(/^2\. Marktweg, Kansilkamp, Bavaria — 1\.23457, 2\.50000 — \d+ m from point 1$/u),
    ]);
  });

  for (const language of LANGS) {
    it(`find_address with nothing found (${language})`, async () => {
      serve("listAddresses", { addresses: [] });
      expect(body(await call("find_address", { query: "Xyzzy", language }))).toBe(language === "de" ? "Keine Adressen gefunden." : "No addresses found.");
    });
  }

  it("find_address with a street and number alone: the API's 400 said in the person's words, asking for the town (place_missing)", async () => {
    // The API's answer to "Hauptstraße 1" on prod: a 400 whose sentence names no parameter, and its errors do.
    mockServer.use(handlerFor("listAddresses", () => problem(400, "invalid-parameter", "One or more parameters are invalid.", ["query.q"])));
    const de = await call("find_address", { query: " Hauptstraße 1 ", language: "de" });
    expect(de.isError).toBe(true);
    expect(body(de)).toBe("„Hauptstraße 1“ habe ich als Straße und Hausnummer gelesen — dazu fehlt der Ort oder die Postleitzahl. Bitte mit angeben, z. B. „Hauptstraße 1, Fulda“.");
    expect(de._meta).toMatchObject({ errorCode: "invalid_input", errorReason: "place_missing" });
    const en = await call("find_address", { query: "Hauptstraße 1", language: "en" });
    expect(body(en)).toBe('I read "Hauptstraße 1" as a street and house number — the town or postcode is missing. Please add it, e.g. "Hauptstraße 1, Fulda".');
    // With a town or a postcode typed, the refusal is the API's own: it is about something else.
    // A town alone ("Fulda") or any text with no house number is no street and number: the API's own refusal.
    for (const query of ["Hauptstraße 1, Fulda", "Hauptstraße 1 36037", "Fulda", "xyzzy"]) {
      const r = await call("find_address", { query, language: "en" });
      expect(body(r)).toMatch(/^I cannot search with this name: it is too short, too long or not complete/u);
      expect(r._meta).not.toHaveProperty("errorReason");
    }
  });
});

describe("describe_location", () => {
  const place = (name: string, lat: number, lon: number, code?: string) => ({ id: name, name, location: { lat, lon }, distanceM: null, sourceFamily: "x", ...(code === undefined ? {} : { code }) });
  const loc = (o: Record<string, unknown>) => ({
    address: null, municipality: place("Ort A", 52.53, 13.405), district: place("Kreis B", 52.6, 13.5, "12"), state: null, mayLieOutsideGermany: false,
    lowEmissionZone: { verdict: "unknown", zone: null, distanceM: null, liftedOn: null }, ...o,
  });
  const lez = { verdict: "outside", zone: "Umweltzone Köln", distanceM: 2_345, liftedOn: null };
  const noAddresses = () => serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [] });
  for (const language of LANGS) {
    for (const [name, zone] of [
      ["inside", { ...lez, verdict: "inside", plaque: { from: "curated_entry", entry: "Köln", plakette: "green", covered: true }, boundaryReadAt: "2026-11-18T08:00:00Z" }],
      ["transfer", { ...lez, verdict: "transfer", zone: "Randbereich Nord" }],
      ["outside", lez],
      ["outside, under a kilometre", { ...lez, distanceM: 4 }],
      ["lifted", { ...lez, verdict: "inside", liftedOn: "01.01.2025" }],
      ["unknown", { ...lez, verdict: "unknown", zone: null }],
    ] as const) {
      it(`place, district, Land and the low-emission zone ${name} (${language})`, async () => {
        noAddresses();
        serve("describeLocation", loc({ lowEmissionZone: zone }));
        const r = await call("describe_location", { ...at, language });
        expect(query("describeLocation")).toEqual([{ at: "52.52,13.405", lang: language }]);
        await pinned("handlers", body(r));
      });
    }
    it(`an address, the point maybe abroad (no zone said there), no place (${language})`, async () => {
      serve("describeLocation", loc({
        address: { street: "Hauptstraße", number: "5", postcode: null, place: "Berlin", land: "Berlin", distanceM: 30, dataAsOf: "2026-11-01", sourceFamily: "osm", location: at },
        municipality: null, district: null, state: place("Brandenburg", 52.4, 13.0, "12"), mayLieOutsideGermany: true,
      }));
      const r = await call("describe_location", { ...at, language });
      expect(ops()).toEqual(["describeLocation", "listRoadContext"]);
      await pinned("handlers", body(r));
    });
    it(`addresses loaded but none near (${language})`, async () => {
      serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [{ land: "Berlin", dataAsOf: "2026-11-01" }] });
      serve("describeLocation", loc({ municipality: null, district: null, lowEmissionZone: null }));
      expect(body(await call("describe_location", { ...at, language }))).toBe(language === "de"
        ? "Beschreibung für 52.5200, 13.4050:\n- Keine Adresse in der Nähe bekannt."
        : "Description of 52.5200, 13.4050:\n- No address known nearby.");
    });
    it(`without lon (${language}): the schema's refusal, as today's server words it`, async () => {
      const r = await call("describe_location", { lat: 52.5, language });
      expect(r.isError).toBe(true);
      expect(textOf(r)).toBe("MCP error -32602: Input validation error: Invalid arguments for tool describe_location: Invalid input: expected number, received undefined at lon");
      expect(calls).toHaveLength(0);
    });
  }
  it("the Land is named from the district's key in the answer's language, before the API's Land row", async () => {
    noAddresses();
    serve("describeLocation", loc({ state: place("Irgendwo", 0, 0, "09") }));
    expect(body(await call("describe_location", { ...at, language: "en" }))).toContain("\n- State (Land): Brandenburg\n");
  });
  it("distances are today's: a sphere from the asked point to the place's point, not the API's rounded distance", async () => {
    expect(Math.round(haversineM(50.5546, 9.6773, 50.4509, 9.9157))).toBe(20_427);
    noAddresses();
    serve("describeLocation", loc({ municipality: { ...place("Ort A", 52.53, 13.405), distanceM: 99_000 } }));
    expect(body(await call("describe_location", { ...at, language: "de" }))).toContain("\n- Ort: Ort A (1,1 km)\n");
  });
});

describe("find_nearby and find_sharing", () => {
  const SHARING_SOURCES = [["gbfs_donkey", "Donkey Republic"], ["gbfs_nextbike", "nextbike GmbH"]].map(([family, name]) => ({
    family, domain: "transit", publisher: `Bikesharing: ${name} (GBFS), CC0 1.0`, attribution: `Bikesharing: ${name} (GBFS), CC0 1.0`, licence: "CC0 1.0", licenceUrl: "https://licences.example/cc0", status: "green",
  }));
  const nbFuel = (name: string | null, brand: string | null, distanceM: number, reportedAt: string, current = true) => ({ id: "f", name, brand, location: at, distanceM, prices: [{ fuel: "e5", priceEur: 1.789, reportedAt, reportedAtLocal: reportedAt, current }], sourceFamily: "tk" });
  const nbStation = { id: "s", name: "Musterstadt Hbf", location: at, stopCode: null, eva: null, evaNumbers: [], districtCode: null, modes: [], distanceM: 2500, sourceFamily: "s" };
  const nbJunction = (name: string, road: string | null, distanceM = 3000) => ({ id: "j", name, road, number: null, location: at, distanceM, sourceFamily: "r" });

  it("find_nearby: the needs asked, each on its line with its radius, or what it holds when it holds nothing", async () => {
    const p = (name: string, distanceM = 120) => ({ name, kind: "shop=supermarket", street: null, houseNo: null, location: at, distanceM, sourceFamily: "osm" });
    serve("listNearby", { needs: [{ need: "groceries", radiusM: 5000, widened: false, places: [p("A"), p("B", 2000)] }, { need: "food", radiusM: 8000, widened: true, places: [p("C", 30)] }, { need: "money", radiusM: 2000, widened: false, places: [] }] });
    const r = await call("find_nearby", { place: "Kassel", radius_km: 5, categories: ["groceries", "food", "money"], language: "de" });
    expect(query("listNearby")).toEqual([{ at: "48.24375,7.01625", radius_m: "5000", categories: "groceries,food,money", lang: "de" }]);
    expect(body(r).split("\n")).toEqual([
      "In der Nähe von Matfienland (Umkreis 5 km):",
      "- Lebensmittel (Umkreis 5,0 km): A (0,1 km); B (2,0 km)",
      "- Essen (wenige in der Nähe, Umkreis 8,0 km): C (30 m)",
      "- Geld & Post: nichts im Umkreis von 2,0 km in den OpenStreetMap-Daten",
    ]);
  });
  it("find_nearby lists nearest first and says what each everyday place is (#294, round Q68, Q81)", async () => {
    const p = (name: string, kind: string, distanceM: number) => ({ name, kind, street: null, houseNo: null, location: at, distanceM, sourceFamily: "osm" });
    serve("listNearby", { needs: [
      { need: "health", radiusM: 2000, widened: false, places: [p("Dom-Apotheke", "amenity=pharmacy", 1e3), p("Dr. Mustermann", "amenity=doctors", 1.1e3), p("Hbf", "amenity=pharmacy", 100), p("Zwei", "amenity=pharmacy", 1e3)] },
      { need: "money", radiusM: 2000, widened: false, places: [p("Sparkasse", "amenity=bank", 300), p("Sparkasse", "amenity=atm", 200)] },
    ] });
    const de = body(await call("find_nearby", { place: "Kassel", categories: ["health", "money"], language: "de" })).split("\n");
    expect(de[1]).toMatch(/: Hbf \(Apotheke, 0,1 km\); Dom-Apotheke \(1,0 km\); Zwei \(Apotheke, 1,0 km\); Dr\. Mustermann \(Arztpraxis, 1,1 km\)$/u);
    expect(de[2]).toMatch(/: Sparkasse \(Geldautomat, 0,2 km\); Sparkasse \(Bank, 0,3 km\)$/u);
    const en = body(await call("find_nearby", { place: "Kassel", categories: ["health", "money"], language: "en" })).split("\n");
    expect(en[1]).toMatch(/: Hbf \(pharmacy, 0\.1 km\); Dom-Apotheke \(pharmacy, 1\.0 km\); Zwei \(pharmacy, 1\.0 km\); Dr\. Mustermann \(doctor's practice, 1\.1 km\)$/u);
    // One kind in the group: no kind words, the group's name says it.
    serve("listNearby", { needs: [{ need: "health", radiusM: 2000, widened: false, places: [p("Zwei", "amenity=pharmacy", 1e3), p("Hbf", "amenity=pharmacy", 100)] }] });
    expect(body(await call("find_nearby", { place: "Kassel", categories: ["health"], language: "de" })).split("\n")[1]).toMatch(/: Hbf \(0,1 km\); Zwei \(1,0 km\)$/u);
  });

  it("find_nearby's structuredContent carries the everyday places the text lists, nearest first, per need asked (#294 AC3, round Q81)", async () => {
    const p = (name: string, kind: string, distanceM: number) => ({ name, kind, street: "Marienplatz", houseNo: "1", distanceM });
    serve("listNearby", { needs: [
      { need: "health", radiusM: 2000, widened: false, total: 322, places: [p("Zwei", "amenity=pharmacy", 1e3), p("Hbf", "amenity=pharmacy", 100)] },
      { need: "money", radiusM: 1000, widened: true, places: [p("Sparkasse", "amenity=atm", 200)] },
    ] });
    const r = await call("find_nearby", { place: "Kassel", categories: ["health", "money"], language: "en" });
    const s = r.structuredContent as { needs?: Record<string, { radiusKm: number; widened: boolean; total: number; license: string; places: { name: string; kind: string; distanceKm: number; street: string | null; houseNumber: string | null }[] }> };
    expect(s.needs).toEqual({
      health: { radiusKm: 2, widened: false, total: 322, license: "ODbL 1.0", places: [
        { name: "Hbf", kind: "amenity=pharmacy", distanceKm: 0.1, street: "Marienplatz", houseNumber: "1" },
        { name: "Zwei", kind: "amenity=pharmacy", distanceKm: 1, street: "Marienplatz", houseNumber: "1" },
      ] },
      money: { radiusKm: 1, widened: true, total: 1, license: "ODbL 1.0", places: [{ name: "Sparkasse", kind: "amenity=atm", distanceKm: 0.2, street: "Marienplatz", houseNumber: "1" }] },
    });
    // No need asked: no needs key, the vehicle arrays as before.
    serve("listNearby", { stations: [] });
    expect((await call("find_nearby", { place: "Kassel", categories: ["station"], language: "en" })).structuredContent).not.toHaveProperty("needs");
  });

  for (const language of LANGS) {
    it(`find_nearby without categories: one line per vehicle category, in the fixed order, places joined, each price with its time (${language})`, async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-03-30T12:00:00Z"));
      onTestFinished(() => { vi.useRealTimers(); });
      const now = Date.now();
      const old = new Date(now - 2 * 60 * 60 * 1000).toISOString();
      const fresh = new Date(now - 10 * 60 * 1000).toISOString();
      const charging = { id: "c", name: null, operator: "EnBW", location: at, distanceM: 1800, access: "public", summary: { chargePoints: 4, availableNow: null, maxPowerKw: 150 } };
      serve("listNearby", { fuel: [nbFuel("Tank A", "Aral", 300, fresh), nbFuel(null, null, 400, old, false)], charging: [charging], parking: [], stations: [nbStation], junctions: [nbJunction("Musterstadt-Nord", "A101"), nbJunction("Musterstadt A101-Süd", "A101", 3500), nbJunction("Ortsumgehung", "B2", 40)] });
      const r = await call("find_nearby", { ...at, language });
      expect(query("listNearby")).toEqual([{ at: "52.52,13.405", lang: language }]);
      expect(body(r).split("\n")).toEqual(language === "de" ? [
        "In der Nähe von 52.520, 13.405 (Umkreis 5 km):",
        "- Tankstellen, Super E5: Aral, 1,789 €/l (0,3 km), aktualisiert vor 10 Minuten (13:50); Tankstelle, Betreiber unbekannt, 1,789 €/l (0,4 km), aktualisiert heute um 12:00",
        "  Ältere Preise können sich seitdem geändert haben.",
        "- Ladepunkte: Ladestation, EnBW (1,8 km)",
        "- Parkplätze: nichts im Umkreis",
        "- Bahnhöfe: Musterstadt Hbf (2,5 km)",
        "- Autobahnanschlüsse: Musterstadt-Nord (A101) (3,0 km); Musterstadt A101-Süd (3,5 km)",
        "- Weitere Anschlussstellen (keiner Autobahn zugeordnet, z. B. autobahnähnliche Bundesstraßen): Ortsumgehung (B2) (40 m)",
      ] : [
        "Near 52.520, 13.405 (within 5 km):",
        "- fuel stations, Super E5: Aral, 1.789 €/l (0.3 km), refreshed 10 minutes ago (13:50); Filling station, operator unknown, 1.789 €/l (0.4 km), refreshed today at 12:00",
        "  Older prices may have changed since then.",
        "- charging: Charging station, EnBW (1.8 km)",
        "- parking: nothing nearby",
        "- stations: Musterstadt Hbf (2.5 km)",
        "- motorway junctions: Musterstadt-Nord (A101) (3.0 km); Musterstadt A101-Süd (3.5 km)",
        "- Other junctions (not on a motorway we can name, e.g. dual-carriageway federal roads): Ortsumgehung (B2) (40 m)",
      ]);
      expect((r.structuredContent as { fuel: unknown[] }).fuel[1]).toEqual({ name: null, label: language === "de" ? "Tankstelle, Betreiber unbekannt" : "Filling station, operator unknown", distanceKm: 0.4, price: 1.789, fuel: "e5", observedAt: old, priceOlderThan24h: true });
    });
  }

  it("find_nearby: no price nearby is said as such; a category that did not answer is said by its status, never as nothing nearby", async () => {
    const parts = (s: Record<string, string>) => ({ parts: Object.entries(s).map(([part, status]) => ({ part, status })) });
    serve("listNearby", { fuel: [], stations: [nbStation] }, parts({ fuel: "ok", charging: "timeout", parking: "unavailable", station: "ok", junction: "not_permitted", needs: "not_requested" }));
    expect(body(await call("find_nearby", { ...at, language: "en" })).split("\n")).toEqual([
      "Near 52.520, 13.405 (within 5 km):",
      "- fuel stations: no prices nearby",
      "- stations: Musterstadt Hbf (2.5 km)",
      "- charging: did not answer in time – please ask again shortly.",
      "- parking: not available right now.",
      "- motorway junctions: not included in this access.",
    ]);
    serve("listNearby", {}, parts({ needs: "timeout" }));
    expect(body(await call("find_nearby", { ...at, categories: ["food"], language: "de" })).split("\n").slice(1)).toEqual(["- Orte des Alltags: hat nicht rechtzeitig geantwortet – bitte gleich noch einmal fragen."]);
    // a status and a part of a later API: that there is no answer, never a reason, and no code read out
    serve("listNearby", { stations: [nbStation] }, parts({ charging: "a_later_status", a_later_part: "timeout", city_places: "unavailable" }));
    expect(body(await call("find_nearby", { ...at, categories: ["station"], language: "en" })).split("\n").slice(2)).toEqual([
      "- charging: there is no answer to this right now.", "- more: did not answer in time – please ask again shortly.", "- the city's lists: not available right now.",
    ]);
  });

  it("find_nearby: categories asked out of order are said in the fixed order, the needs after the vehicle ones", async () => {
    serve("listNearby", { stations: [nbStation], parking: [], needs: [{ need: "toilets", radiusM: 1000, widened: false, places: [] }] });
    const lines = body(await call("find_nearby", { ...at, categories: ["toilets", "station", "parking"], language: "en" })).split("\n");
    expect(lines.slice(1)).toEqual(["- parking: nothing nearby", "- stations: Musterstadt Hbf (2.5 km)", "- public toilets: nothing within 1.0 km in the OpenStreetMap data"]);
  });

  it("find_nearby's distance: metres under 50 m, else a tenth of a kilometre", () => {
    expect([kmText(49, "de"), kmText(50, "de"), kmText(1849, "en"), kmText(0, "en")]).toEqual(["49 m", "0,1 km", "1.8 km", "0 m"]);
  });

  const bike = (over: Record<string, unknown> = {}) => ({
    id: "st-1", name: "Station 1", systemLabel: "Nextbike", system: "nextbike_de", distanceM: 300, location: at, sourceFamily: "gbfs_nextbike",
    bikes: 4, electricBikes: 1, freeDocks: 2, available: true, current: true, renting: true, virtual: false,
    countedAt: "2026-03-30T08:00:00Z", reportedAt: "2026-03-30T08:00:00Z", ...over,
  });
  const fleet = (count = 0, over: Record<string, unknown> = {}) => ({ count, electric: 0, atLeast: false, nearest: count === 0 ? [] : [{ distanceM: 420, propulsion: "human", rangeLeftM: null, vehicleType: "bicycle", sourceFamily: "gbfs_donkey" }], ...over });
  for (const language of LANGS) {
    it(`find_sharing (${language}): each station in today's words, its docks, the free-floating bikes`, async () => {
      // The clock pinned on a day that is none of the fixtures' (29.03. and 30.03.): each count keeps its date.
      // On the real clock a run on one of those days said that count with its time only.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-27T11:00:00Z"));
      onTestFinished(() => { vi.useRealTimers(); });
      serve("listSharingOptions", {
        stations: [
          bike(), bike({ id: "st-2", name: null, systemLabel: null, bikes: null, current: false }), bike({ name: "Zone", virtual: true, freeDocks: 3, electricBikes: 0, distanceM: 1234 }),
          bike({ name: "Alt", current: false, virtual: true, bikes: 1, countedAt: "2026-03-29T06:00:00Z" }), bike({ name: "Zu", renting: false }), bike({ name: "Ohne Zahl", freeDocks: null, bikes: 1, electricBikes: null }),
        ],
        stationsInRadius: 6, vehicles: fleet(201, { atLeast: true, electric: 3 }),
      });
      const r = await call("find_sharing", { ...at, radius_km: 1.5, limit: 6, only_available: false, language });
      expect(query("listSharingOptions")).toEqual([{ at: "52.52,13.405", radius_m: String(1.5 * 1000), limit: "6", only_available: "false", lang: language }]);
      await pinned("handlers", body(r));
      expect(r.structuredContent).toMatchObject({
        place: "52.520, 13.405", radiusKm: 1.5,
        stations: [{ name: "Station 1", system: "Nextbike", distanceM: 300, lat: 52.52, lon: 13.405, vehiclesAvailable: 4, electricAvailable: 1, docksAvailable: 2, isVirtual: false, isRenting: true, countedAt: "2026-03-30T08:00:00.000Z", stale: false }, { stale: null }, { docksAvailable: null, isVirtual: true }, { stale: true }, {}, {}],
        freeFloating: { count: 201, atLeast: true, electric: 3, nearest: [{ distanceM: 420, formFactor: "bicycle", propulsion: "human", rangeM: null }] },
      });
    });
    it(`find_sharing (${language}): nothing in the radius, the nearest station within 5 km named`, async () => {
      serve("listSources", SHARING_SOURCES);
      mockServer.use(handlerFor("listSharingOptions", (url) => Response.json({ ...exampleOf("listSharingOptions"), data: url.searchParams.get("radius_m") === "5000"
        ? { stations: [bike({ distanceM: 3_400 })], stationsInRadius: 1, vehicles: fleet() }
        : { stations: [], stationsInRadius: 0, vehicles: fleet() } })));
      const r = await call("find_sharing", { ...at, language });
      expect(query("listSharingOptions")).toEqual([{ at: "52.52,13.405", lang: language }, { at: "52.52,13.405", radius_m: "5000", limit: "1", only_available: "false", lang: language }]);
      await pinned("handlers", body(r));
    });
  }
  it("find_sharing names the systems the API's list of sources holds: a new one appears, a list that cannot be read claims none", async () => {
    serve("listSharingOptions", { stations: [], stationsInRadius: 1, vehicles: fleet() });
    serve("listSources", [...SHARING_SOURCES, { ...SHARING_SOURCES[0]!, family: "gbfs_new", attribution: "E-Bikesharing: Musterrad AG (GBFS), CC0 1.0" }, { ...SHARING_SOURCES[0]!, family: "park", attribution: "Parkhäuser: Stadt Muster" }]);
    expect(body(await call("find_sharing", { ...at, language: "de" }))).toContain("Abgedeckt sind nextbike, Musterrad und Donkey Republic; E-Scooter");
    mockServer.use(handlerFor("listSources", () => problem(503, "overloaded")));
    expect(body(await call("find_sharing", { ...at, language: "en" }))).toContain("Covered are sharing systems with an open licence; e-scooters");
  });
  it("find_sharing: stations in the radius but none to rent, and no wider read; nothing within 5 km says nothing more", async () => {
    serve("listSources", SHARING_SOURCES);
    serve("listSharingOptions", { stations: [], stationsInRadius: 2, vehicles: fleet() });
    const two = body(await call("find_sharing", { ...at, language: "de" }));
    expect(two).toContain("2 Stationen im Umkreis, aber keine mit einem ausleihbaren Rad laut aktueller Zählung; ohne die Einschränkung auf ausleihbare Räder gefragt, nenne ich sie alle.");
    // The systems covered are the API's list of sources, read once and kept.
    expect(ops()).toEqual(["listSharingOptions", "listRoadContext", "listSources"]);
    serve("listSharingOptions", { stations: [], stationsInRadius: 0, vehicles: fleet() });
    const none = body(await call("find_sharing", { ...at, radius_km: 5, only_available: false, language: "en" }));
    expect(none).toBe("No shared bikes found within 5 km of 52.520, 13.405 — neither at a station nor free-floating. Radius up to 5 km possible. Covered are nextbike and Donkey Republic; e-scooters and operators without an open licence are not.");
    expect(ops()).toEqual(["listSharingOptions", "listRoadContext", "listSources", "listSharingOptions", "listRoadContext", "listSources", "describeLocation"]);
  });
  it("find_sharing: nothing listed credits nothing; the nearest station past the radius credits its own publisher alone", async () => {
    const ex = exampleOf<{ meta: { attribution: Record<string, unknown>[] } }>("listSharingOptions");
    const nextbike = ex.meta.attribution[0]!;
    const donkey = { ...nextbike, family: "gbfs_donkey", publisher: "Donkey Republic", text: "Bikesharing: Donkey Republic (GBFS), CC0 1.0" };
    const wideMeta = { ...ex.meta, attribution: [nextbike, donkey], generatedAt: "2026-03-30T08:00:00Z" };
    mockServer.use(handlerFor("listSharingOptions", (url) => Response.json({ meta: wideMeta, data: url.searchParams.get("radius_m") === "5000"
      ? { stations: [bike({ distanceM: 3_400, sourceFamily: "gbfs_donkey" })], stationsInRadius: 1, vehicles: fleet() }
      : { stations: [], stationsInRadius: 0, vehicles: fleet() } })));
    const near = await call("find_sharing", { ...at, language: "de" });
    expect(footer(near)).toContain("Donkey Republic");
    expect(footer(near)).not.toContain(String(nextbike["text"]));
    expect(meta(near)["attribution"]).not.toContain(String(nextbike["text"]));
    serve("listSharingOptions", { stations: [], stationsInRadius: 0, vehicles: fleet() }, { generatedAt: "2026-03-30T08:00:00Z" });
    const none = await call("find_sharing", { ...at, radius_km: 5, language: "en" });
    expect(footer(none)).toBe("As of 2026-03-30 10:00");
    expect(meta(none)["attribution"] ?? "").toBe("");
  });
  it("find_sharing: only free-floating bikes still head the answer", async () => {
    serve("listSharingOptions", { stations: [], stationsInRadius: 0, vehicles: fleet(1) });
    expect(body(await call("find_sharing", { ...at, language: "de" }))).toBe("Leihräder nahe 52.520, 13.405 (Umkreis 1 km):\nOhne Station: 1 frei abgestelltes Rad im Umkreis, das nächste 0,4 km entfernt.");
  });
});

describe("get_driving_rules", () => {
  const rule = (id: string, o: Record<string, unknown> = {}): Record<string, unknown> => ({ id, text: `Text ${id}.`, legalBasis: `§ ${id} StVO`, sourceUrl: `https://alpha.example/${id}`, reviewedOn: "2026-09-19", unconfirmed: null, ...o });
  const rulesOf = (topic: string, rules: Record<string, unknown>[], o: Record<string, unknown> = {}): Record<string, unknown> => ({ topic, title: `Titel ${topic}`, rules, reviewedOn: "2026-09-01", disclaimer: "Informational, not legal advice.", ...o });
  /** Answers each topic with its own rules: `topic.1`, `topic.2`. */
  const serveByTopic = (extra: (topic: string) => Record<string, unknown> = () => ({})): void => {
    mockServer.use(handlerFor("getDrivingRules", (url) => {
      const t = url.searchParams.get("topic") ?? "";
      return HttpResponse.json({ data: rulesOf(t, [rule(`${t}.1`, { reviewedOn: t === "toll" ? "2026-08-30" : "2026-09-19" }), rule(`${t}.2`)], extra(t)), meta: exampleOf<Body>("getDrivingRules").meta });
    }));
  };

  for (const language of LANGS) {
    it(`a topic: its headline, one bullet per rule with its citation and its open doubt, the review date as the Stand, the disclaimer last (${language})`, async () => {
      serve("getDrivingRules", rulesOf("winter", [rule("winter.a"), rule("winter.b", { legalBasis: null, unconfirmed: language === "de" ? "die Frist" : "the deadline", reviewedOn: "2026-09-02" })], { title: language === "de" ? "Winterreifen" : "Winter tyres" }));
      const r = await call("get_driving_rules", { topic: "winter", language });
      expect(query("getDrivingRules")).toEqual([{ topic: "winter", lang: language }]);
      expect(body(r)).toBe(language === "de"
        ? "Regeln in Deutschland — Winterreifen:\n• Text winter.a. (§ winter.a StVO)\n• Text winter.b. (nicht bestätigt: die Frist — bitte an der Quelle nachlesen)"
        : "Driving in Germany — Winter tyres:\n• Text winter.a. (§ winter.a StVO)\n• Text winter.b. (not confirmed: the deadline — check the source)");
      expect(footer(r).endsWith(language === "de"
        ? " · Stand 02.09.2026\nGeprüft am 02.09.2026 · Informativ, keine Rechtsberatung (informational, not legal advice)."
        : " · As of 2026-09-02\nReviewed 2026-09-02 · Informational, not legal advice.")).toBe(true);
      const sc = r.structuredContent as Record<string, unknown>;
      expect(sc["asOf"]).toBe("2026-09-02T00:00:00.000Z");
      expect({ ...sc, asOf: undefined, attribution: undefined, license: undefined }).toEqual({
        topic: "winter", city: null, language, reviewedAt: "2026-09-02", omittedLines: 0,
        facts: [
          { key: "winter.a", topic: "winter", text: "Text winter.a.", source: "https://alpha.example/winter.a", sourceName: "§ winter.a StVO", lastReviewed: "2026-09-19" },
          { key: "winter.b", topic: "winter", text: "Text winter.b.", source: "https://alpha.example/winter.b", sourceName: null, lastReviewed: "2026-09-02", toVerify: language === "de" ? "die Frist" : "the deadline" },
        ],
        lines: [
          { key: "winter.a", text: "• Text winter.a. (§ winter.a StVO)" },
          { key: "winter.b", text: language === "de" ? "• Text winter.b. (nicht bestätigt: die Frist — bitte an der Quelle nachlesen)" : "• Text winter.b. (not confirmed: the deadline — check the source)" },
        ],
        toVerify: [{ key: "winter.b", note: language === "de" ? "die Frist" : "the deadline" }],
        disclaimer: language === "de" ? "Geprüft am 02.09.2026 · Informativ, keine Rechtsberatung (informational, not legal advice)." : "Reviewed 2026-09-02 · Informational, not legal advice.",
        asOf: undefined, attribution: undefined, license: undefined,
      });
    });
  }

  it("no topic: the first rule of each of the nine topics under its title, in order, the oldest review of them; the city goes to the zone topic only", async () => {
    serveByTopic((t) => (t === "lez" ? { zoneCity: { name: "Köln", zone: "Zone im Autobahnring.", plakette: "green", covered: true } } : {}));
    const r = await call("get_driving_rules", { city: "Köln", language: "de" });
    expect(query("getDrivingRules")).toEqual(["lez", "speed", "winter", "alcohol", "toll", "truck_ban", "equipment", "emergency", "ev"].map((t) => (t === "lez" ? { topic: t, city: "Köln", lang: "de" } : { topic: t, lang: "de" })));
    const lines = body(r).split("\n");
    expect(lines[0]).toBe("Autofahren in Deutschland — das Wichtigste in neun Themen (topic=… für Details):");
    expect(lines[1]).toBe("• Köln: Zone im Autobahnring. Erforderlich: die grüne Plakette (Schadstoffgruppe 4); ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette. Die Plakette gibt es bei Zulassungsstellen, TÜV/DEKRA/GTÜ/KÜS und anerkannten Werkstätten gegen Vorlage der Zulassungsbescheinigung Teil I.");
    expect(lines[2]).toBe('• Titel lez (topic="lez"): Text lez.1. (§ lez.1 StVO)');
    expect(lines[10]).toBe('• Titel ev (topic="ev"): Text ev.1. (§ ev.1 StVO)');
    expect(lines).toHaveLength(11);
    expect((r.structuredContent as { reviewedAt: string }).reviewedAt).toBe("2026-08-30");
  });

  it("more than eleven lines: eleven are kept, and the last line names how many were left and the narrower call", async () => {
    serve("getDrivingRules", rulesOf("speed", Array.from({ length: 13 }, (_, i) => rule(`speed.r${i + 1}`))));
    const r = await call("get_driving_rules", { topic: "speed", language: "en" });
    const lines = body(r).split("\n");
    expect(lines).toHaveLength(13);
    expect(lines[11]).toBe("• Text speed.r11. (§ speed.r11 StVO)");
    expect(lines[12]).toBe('… and 2 more rules on this topic — ask again with city="…" for the rest.');
    expect((r.structuredContent as { omittedLines: number }).omittedLines).toBe(2);
  });

  for (const language of LANGS) {
    it(`the zone topic with a city: the list's entry leads, the list caveat closes (${language})`, async () => {
      serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneCity: { name: "Stuttgart", zone: "Ganzes Stadtgebiet.", plakette: "green", covered: true } }));
      const r = await call("get_driving_rules", { topic: "lez", city: "Stuttgart", language });
      expect(body(r).split("\n")).toEqual(language === "de" ? [
        "Umweltzone Stuttgart: Ja, Sie brauchen die grüne Feinstaubplakette; ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette.",
        "• Stuttgart: Ganzes Stadtgebiet.",
        "• Text lez.1. (§ lez.1 StVO)",
        "• Diese Liste ist unsere Abschrift der Liste des Umweltbundesamts, nicht das amtliche Verzeichnis: Fehlt eine Stadt hier, heißt das nicht, dass sie keine Umweltzone hat. Die maßgebliche Liste führt das Umweltbundesamt.",
      ] : [
        "Low-emission zone Stuttgart: yes, you need the green Feinstaubplakette; exempt are, among others, vehicles with an E plate or E sticker.",
        "• Stuttgart: Ganzes Stadtgebiet.",
        "• Text lez.1. (§ lez.1 StVO)",
        "• This list is our copy of the Umweltbundesamt's list, not the official register: a city missing here is not a city without a zone. The authoritative list is kept by the Umweltbundesamt.",
      ]);
    });
  }

  it("a city under a closed licence: there is a zone, we may not say where; a city with no entry: no entry is not no zone", async () => {
    serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneCity: { name: "Düsseldorf", zone: "Düsseldorf hat eine Umweltzone.", plakette: null, covered: false } }));
    const closed = body(await call("get_driving_rules", { topic: "lez", city: "Düsseldorf", language: "de" })).split("\n");
    expect(closed[0]).toBe("Umweltzone Düsseldorf: von uns nicht abgedeckt (geschlossene Lizenz) — es gibt dort eine Zone, also nicht ohne grüne Plakette hineinfahren (ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette).");
    expect(closed[1]).toBe("• Düsseldorf: Düsseldorf hat eine Umweltzone. Die Zonendaten für Düsseldorf stehen unter einer geschlossenen Lizenz, die uns die Weitergabe verbietet. Das heißt ausdrücklich nicht, dass es keine Zone gibt: ohne grüne Plakette besser nicht hineinfahren (ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette) und die Angaben der Stadt Düsseldorf sowie die Liste des Umweltbundesamts prüfen.");
    serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneCity: { name: "Atlantis", zone: null, plakette: null, covered: false } }));
    const none = body(await call("get_driving_rules", { topic: "lez", city: "Atlantis", language: "en" })).split("\n");
    expect(none[0]).toBe("Low-emission zone Atlantis: no entry with us — that does not mean there is no zone.");
    expect(none[1]?.startsWith('• We have no zone entry for "Atlantis" — that does not mean the city has no low-emission zone.')).toBe(true);
  });

  it("an electric car in a city: the API's rule on what an E plate brings where, said first, and no sentence of ours beside it; another topic in a city: the same nationwide rules, said last", async () => {
    serve("getDrivingRules", rulesOf("ev", [rule("ev.e_kennzeichen"), rule("ev.privileges_per_city"), rule("ev.plugs")]));
    const ev = async (args: Record<string, unknown>): Promise<string[]> => ((await call("get_driving_rules", { topic: "ev", language: "de", ...args })).structuredContent as { lines: { key: string }[] }).lines.map((l) => l.key);
    expect(await ev({ city: "München" })).toEqual(["ev.privileges_per_city", "ev.e_kennzeichen", "ev.plugs"]);
    expect(await ev({})).toEqual(["ev.e_kennzeichen", "ev.privileges_per_city", "ev.plugs"]);
    serve("getDrivingRules", rulesOf("speed", [rule("speed.1")]));
    const speed = body(await call("get_driving_rules", { topic: "speed", city: "München", language: "en" })).split("\n");
    expect(speed.at(-1)).toBe('• The same nationwide rules apply in München; the only city-specific topic here is the low-emission zone (topic="lez").');
  });

  it("a place with no topic is the zone question at its position; a place with another topic is not looked up, and the answer says so", async () => {
    await call("get_driving_rules", { ...at, language: "en" });
    expect(query("getDrivingRules")).toEqual([{ topic: "lez", at: "52.52,13.405", lang: "en" }]);
    calls.length = 0;
    serve("getDrivingRules", rulesOf("speed", [rule("speed.1")]));
    const r = await call("get_driving_rules", { place: "Köln", topic: "speed", language: "en" });
    expect(ops()).toEqual(["getDrivingRules"]);
    expect(body(r).split("\n")[1]).toBe("Note: a place (place or lat/lon) is checked for low-emission zones only (topic=lez); these rules apply across Germany.");
  });

  for (const language of LANGS) {
    it(`an unknown place in today's words, coded not_found (${language})`, async () => {
      serve("listPlaces", []);
      expect(await call("get_driving_rules", { place: "Nirgendwo", language })).toEqual({
        content: [{ type: "text", text: language === "de" ? "„Nirgendwo“ habe ich als Ort nicht gefunden." : 'I could not find "Nirgendwo" as a place.' }],
        isError: true, _meta: { errorCode: "not_found" },
      });
      expect(ops()).toEqual(["resolvePlace"]);
    });
  }

  it("a point we hold no boundary for: the caveat opens the answer and is its condition; the zone block is a blank line", async () => {
    serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneVerdict: { kind: "unknown", distanceM: null } }), { notes: { purpose: [], condition: [] } });
    const r = await call("get_driving_rules", { lat: 50.9413, lon: 6.9583, language: "de" });
    const caveat = "Achtung: Für 50.941, 6.958 liegt uns keine Umweltzonen-Grenze vor. Daraus folgt NICHT, dass Sie dort ohne Plakette fahren dürfen — es kann dort eine Umweltzone geben; maßgeblich ist die Beschilderung (Zeichen 270.1), die vollständige Liste der Zonen führt das Umweltbundesamt.";
    expect(body(r).split("\n").slice(0, 4)).toEqual([caveat, "Umweltzone und Plakette — 50.941, 6.958:", "", "• Text lez.1. (§ lez.1 StVO)"]);
    expect(meta(r)["conditionNote"]).toBe(caveat);
    serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneVerdict: { kind: "outside", distanceM: 4000 } }), { notes: { purpose: [], condition: [] } });
    const outside = await call("get_driving_rules", { lat: 50.9413, lon: 6.9583, language: "en" });
    expect(body(outside).split("\n").slice(0, 2)).toEqual(["50.941, 6.958 lies outside the low-emission zone; its boundary is 4.0 km away.", "Low-emission zone and plaque — 50.941, 6.958:"]);
    expect(meta(outside)["conditionNote"]).toBeUndefined();
  });

  // Round Q56 "Alexanderplatz in der Umweltzone?" listed the rules with no verdict (mcp #293).
  for (const language of LANGS) {
    it(`a place inside a zone: the verdict with the zone's name opens the answer, then the rules (${language})`, async () => {
      const zones = [{ key: "berlin/umweltzone", name: "Umweltzone Berlin", city: "Berlin", inside: true, distanceM: 0, role: "zone" }];
      serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneVerdict: { kind: "inside", zone: "berlin/umweltzone", distanceM: null }, zones }), { notes: { purpose: [], condition: [] } });
      const r = await call("get_driving_rules", { topic: "lez", lat: 52.5219, lon: 13.4132, language });
      const lines = body(r).split("\n");
      expect(lines[0]).toBe(language === "de" ? "52.522, 13.413 liegt in der Umweltzone Berlin." : "52.522, 13.413 lies inside the Umweltzone Berlin (Umweltzone).");
      expect(lines[1]).toBe(language === "de" ? "Umweltzone und Plakette — 52.522, 13.413:" : "Low-emission zone and plaque — 52.522, 13.413:");
      expect((r.structuredContent as Record<string, unknown>)["zoneVerdict"]).toEqual({ kind: "inside", text: lines[0] });
    });
  }

  it("the zone named by its city where its row has no name; the verdict's key no row carries: the word alone", () => {
    const v = { kind: "outside" as const, zone: "k", distanceM: 1_200 };
    expect(placeZoneVerdict(v, [{ key: "k", name: " ", city: "Köln", inside: false, distanceM: 1_200 }], "Ehrenfeld", "de")).toBe("Ehrenfeld liegt außerhalb der Umweltzone Köln; ihre Grenze ist 1,2 km entfernt.");
    // A register's own key is no name.
    expect(placeZoneVerdict(v, [{ key: "k", name: "DE_NW_23", city: "Köln", inside: false, distanceM: 1_200 }], "Ehrenfeld", "en")).toBe("Ehrenfeld lies outside the low-emission zone Köln; its boundary is 1.2 km away.");
    // The name the API says to show goes before both; one that is a key itself is none.
    const row = { key: "k", name: "DE_NW_23", city: "Köln", inside: false, distanceM: 1_200 };
    expect(placeZoneVerdict(v, [{ ...row, label: "Umweltzone Köln" }], "Ehrenfeld", "en")).toBe("Ehrenfeld lies outside the Umweltzone Köln; its boundary is 1.2 km away.");
    expect(placeZoneVerdict({ ...v, zoneName: "Umweltzone Köln" }, [], "Ehrenfeld", "de")).toBe("Ehrenfeld liegt außerhalb der Umweltzone Köln; ihre Grenze ist 1,2 km entfernt.");
    expect(placeZoneVerdict({ ...v, zoneName: "DE_NW_23" }, [{ ...row, label: " " }], "Ehrenfeld", "de")).toBe("Ehrenfeld liegt außerhalb der Umweltzone Köln; ihre Grenze ist 1,2 km entfernt.");
    expect(placeZoneVerdict(v, [], "Ehrenfeld", "en")).toBe("Ehrenfeld lies outside the low-emission zone; its boundary is 1.2 km away.");
    expect(placeZoneVerdict({ kind: "unknown", distanceM: null }, [], "X", "de")).toBeNull();
    expect(placeZoneVerdict(undefined, [], "X", "de")).toBeNull();
  });

  it("a list entry that carries no description yet is still an entry: green plaque, not 'no entry'", async () => {
    serve("getDrivingRules", rulesOf("lez", [rule("lez.1")], { zoneCity: { name: "Berlin", zone: null, plakette: "green", covered: true } }));
    const lines = body(await call("get_driving_rules", { topic: "lez", city: "Berlin", language: "en" })).split("\n");
    expect(lines[0]).toBe("Low-emission zone Berlin: yes, you need the green Feinstaubplakette; exempt are, among others, vehicles with an E plate or E sticker.");
    expect(lines[1]).toBe("• Text lez.1. (§ lez.1 StVO)");
    expect(body(await call("get_driving_rules", { city: "Berlin", language: "en" })).split("\n")[1]).toMatch(/^• Berlin: Required: the green plaque \(emission group 4\); exempt are, /u);
  });
});

describe("check_transit_disruption", () => {
  const alerts = [
    { header: "Bauarbeiten", lines: ["RE 1", "RB 2"], inForceFrom: null, inForceUntil: null },
    { header: null, lines: [], inForceFrom: null, inForceUntil: null },
  ];
  const punct = { code: "11", name: "Berlin", level: "state", windowMin: 60, observed: 4_437, late: 1_007, lateOverMin: 5, stopsReporting: 672, untimed: 0, tripsSkippingStops: 512, medianWorstDelaySeconds: 150, observedAt: null, sourceFamily: "delfi_rt_tu", previous: { observed: 4_400, late: 1_012 } };
  for (const language of LANGS) {
    it(`P1/P2/P3/P4: Berlin as region (${language}): the share with its counts and window, the skips, the notes, the trend, the alerts sentence`, async () => {
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, punctuality: punct, alertsCoverage: { covered: false, lookbackDays: 14, lands: [{ land: "11", alertsSeen: 0, newestAlertSeenAt: null }] } });
      const r = await call("check_transit_disruption", { region: "Berlin", language });
      expect(query("listTransitDisruptions")).toEqual([{ area: "11", lang: language }]);
      const lines = body(r).split("\n");
      expect(lines[0]).toBe(language === "de"
        ? "Berlin: 23 % der beobachteten Fahrten mehr als 5 Minuten zu spät (1.007 von 4.437 Fahrten in den letzten 60 Minuten, Meldungen von 672 Haltestellen); außerdem 512 Fahrten lassen mindestens einen Halt aus (Umleitung, gesperrte Haltestelle oder vorzeitiges Ende)."
        : "Berlin: 23% of observed trips more than 5 minutes late (1,007 of 4,437 trips in the last 60 minutes, reports from 672 stops); in addition, 512 trips skip at least one stop (a detour, a closed stop or a trip ending early).");
      expect(lines).toContain(language === "de" ? "Trend: etwa wie in den 60 Minuten davor (23 %)." : "Trend: about the same as the 60 minutes before (23%).");
      expect(lines.some((l) => l.startsWith(language === "de" ? "Gezählt werden Fahrten, nicht Meldungen" : "Trips are counted, not reports"))).toBe(true);
      expect(lines.some((l) => l.startsWith(language === "de" ? "Die Quelle meldet nur Änderungen" : "The source reports changes only"))).toBe(true);
      expect(lines.find((l) => /^(Störungsmeldungen|Service alerts) für|for Berlin/u.test(l))).toContain(language === "de" ? "hat je eine Störung für dieses Gebiet gemeldet" : "has ever reported a disruption for this area");
      expect(body(r)).not.toMatch(/No disruptions found|Keine Störungen gefunden/u);
      expect(r.structuredContent).toMatchObject({ lateThresholdMinutes: 5, tripsObserved: 4_437, tripsLate: 1_007, previous: { tripsObserved: 4_400, tripsLate: 1_012, lateShare: 1_012 / 4_400 }, trend: "unchanged" });
    });
  }
  it("P6: a Land code, a Kreis code, a name and a position reach the same figures", async () => {
    serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, alertsCoverage: null, punctuality: punct });
    serve("describeLocation", { ...ex<object>("describeLocation"), district: { name: "Berlin", code: "11000", location: { lat: 52.52, lon: 13.405 } } });
    const figures = (t: string): string => t.split("\n")[0]!.replace(/^[^:]*: /u, "");
    const answers: string[] = [];
    for (const args of [{ region: "11" }, { region: "11000" }, { region: "Berlin" }, at]) answers.push(figures(body(await call("check_transit_disruption", { ...args, language: "en" }))));
    expect(query("listTransitDisruptions").map((q) => q["area"])).toEqual(["11", "11000", "11", "11000"]);
    expect(new Set(answers)).toEqual(new Set(["23% of observed trips more than 5 minutes late (1,007 of 4,437 trips in the last 60 minutes, reports from 672 stops); in addition, 512 trips skip at least one stop (a detour, a closed stop or a trip ending early)."]));
  });
  it("P7: the disruption read failing is said, never a silent empty", async () => {
    mockServer.use(handlerFor("listTransitDisruptions", () => problem(503, "unavailable")));
    const r = await call("check_transit_disruption", { region: "11", language: "en" });
    expect(r.isError).toBe(true);
    expect(body(r)).not.toBe("");
    expect(body(r)).not.toMatch(/none in force|No disruptions/u);
  });
  for (const language of LANGS) {
    it(`an official region code (${language}): asked as is; the window's share, then the alerts, then the line's timetable word`, async () => {
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts, alertsTotal: 2, alertsChecked: true, punctuality: punct, line: { key: "RE1", checked: true, inTimetable: false } });
      const r = await call("check_transit_disruption", { region: "05315", line: "RE 1", window_min: 30, language });
      expect(ops()).toEqual(["listTransitDisruptions"]);
      expect(query("listTransitDisruptions")).toEqual([{ area: "05315", line: "RE 1", window_min: "30", lang: language }]);
      await pinned("handlers", body(r));
    });
    it(`no counted trip, no alert, the feeds alive (${language}): says both, never a bare "no disruptions"`, async () => {
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, punctuality: null, alertsCoverage: null });
      const lines = body(await call("check_transit_disruption", { region: "11", language })).split("\n");
      expect(lines[0]).toBe(language === "de" ? "11: keine Echtzeitmeldungen aus dem Nahverkehr dieser Region." : "11: no public-transport realtime reports from this region.");
      expect(lines.at(-1)).toBe(language === "de" ? "Veröffentlichte Störungsmeldungen für 11 (Umleitungen, gesperrte Haltestellen): derzeit keine in Kraft. Ob die örtlichen Verkehrsbetriebe an diese Quellen melden, weiß ich nicht; bitte beim Betreiber nachsehen." : "Published service alerts for 11 (diversions, closed stops): none in force now. Whether the local operators report to these sources I do not know; check with the operator.");
    });
    it(`a line alone (${language}): its alerts anywhere, or that the feeds are not current`, async () => {
      serve("listPlaces", []);
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [alerts[0]], alertsTotal: 1, alertsChecked: true, punctuality: null, alertsCoverage: null, line: { key: "S1", checked: true, inTimetable: true } });
      expect(body(await call("check_transit_disruption", { line: "S1", language }))).toBe(language === "de" ? `1 Störungsmeldung in Kraft für Linie S1:\n- RE 1, RB 2: Bauarbeiten\n${linePunctualityNote("de", "Linie S1")}` : `1 service alert in force for line S1:\n- RE 1, RB 2: Bauarbeiten\n${linePunctualityNote("en", "line S1")}`);
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: false, punctuality: null, alertsCoverage: null, line: null });
      expect(body(await call("check_transit_disruption", { line: "S1", language }))).toContain(language === "de" ? "Störungsmeldungen für Linie S1: Die Meldungsquellen sind gerade nicht aktuell" : "Service alerts for line S1: the alert feeds are not current right now");
    });
    it(`#270 Q98, a line alone with no alert (${language}): its punctuality is said not available, the region's figures offered, the Stand the read's time`, async () => {
      serve("listPlaces", []);
      // The API's asOf a timetable time (the round's "Stand 00:35"), its read 22:40 Berlin.
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, punctuality: null, alertsCoverage: null, line: { key: "RB33", checked: true, inTimetable: true } }, { asOf: "2026-11-30T23:35:00Z", generatedAt: "2026-11-30T21:40:00Z" });
      const r = await call("check_transit_disruption", { line: "RB33", language });
      const lines = body(r).split("\n");
      expect(lines[0]).toBe(language === "de" ? "Veröffentlichte Störungsmeldungen für Linie RB33 (Umleitungen, gesperrte Haltestellen): derzeit keine in Kraft. Ob die örtlichen Verkehrsbetriebe an diese Quellen melden, weiß ich nicht; bitte beim Betreiber nachsehen." : "Published service alerts for line RB33 (diversions, closed stops): none in force now. Whether the local operators report to these sources I do not know; check with the operator.");
      expect(lines[1]).toBe(language === "de"
        ? 'Pünktlichkeit (Linie RB33): Einzelne Linien, Fahrten oder Haltestellen kann ich mit den Verspätungszahlen nicht beurteilen — sie werden nur als Summe über die Region ausgewertet. Die Verspätungszahlen der Region, in der die Linie fährt, nenne ich, wenn Sie die Region angeben (Bundesland, Stadt oder Kreis, z. B. "Köln").'
        : 'Punctuality (line RB33): individual lines, trips or stops cannot be judged from the delay figures — they are evaluated as a region-wide total only. Name the region the line runs in (a Bundesland, city or Kreis, for example "Köln") and I give that region\'s delay figures.');
      expect(lines).toHaveLength(2);
      expect(meta(r)["asOf"]).toBe("2026-11-30T21:40:00Z");
      expect(meta(r)["asOfLocal"]).toContain("22:40");
      expect(footer(r)).toMatch(language === "de" ? /Stand [^\n]*22:40/u : /As of [^\n]*22:40/u);
      expect(footer(r)).not.toContain("00:35");
    });
    it(`an unknown region (${language})`, async () => {
      serve("listPlaces", []);
      const r = await call("check_transit_disruption", { region: "Atlantis", language });
      expect(r).toEqual({ content: [{ type: "text", text: language === "de" ? '"Atlantis" kenne ich als Region nicht. Die Daten sind auf Kreisebene gemeldet — bitte ein Bundesland, eine kreisfreie Stadt oder den Kreis nennen (z. B. "Bayern", "Köln", "Landkreis Fulda").' : 'I do not know "Atlantis" as a region. The data is filed at Kreis level — name a Bundesland, a city or the Kreis (for example "Bayern", "Köln", "Landkreis Fulda").' }], isError: true, _meta: { errorCode: "not_found", errorReason: "region" } });
      expect(ops()).toEqual(["listPlaces", "resolvePlace"]);
    });
  }
  it("a region asked by its code is said by the API's name for it; a nameless one keeps the code", async () => {
    serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsChecked: true, alertsCoverage: null, punctuality: punct });
    expect(body(await call("check_transit_disruption", { region: "11", language: "en" })).split("\n")[0]).toMatch(/^Berlin: 23% of observed trips more than 5 minutes late \(1,007 of 4,437 trips in the last 60 minutes/u);
    serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsChecked: true, alertsCoverage: null, punctuality: { ...punct, name: null } });
    expect(body(await call("check_transit_disruption", { region: "11", language: "en" })).split("\n")[0]).toMatch(/^11: 23% of observed/u);
  });
  it("a region name: the key of the place the resolver says it names", async () => {
    await call("check_transit_disruption", { region: "VBB", language: "en" });
    expect(query("listPlaces")).toEqual([{ q: "VBB", kind: "district", limit: "10", lang: "en" }, { q: ex<{ name: string }[]>("listPlaces")[0]!.name, kind: "district", limit: "5", lang: "en" }]);
    expect(query("listTransitDisruptions")).toEqual([{ area: "01", lang: "en" }]);
  });
  /**
   * The gazetteer as production holds a Kreis (read 2026-11-30): its BKG row with the key, and a GeoNames copy with
   * none, which can rank first ("Rhein-Sieg-Kreis") or be the only row of the name with the Kreis word ("Landkreis
   * Fulda"); a kreisfreie Stadt and the Landkreis of its name are two keyed Kreise of one name (München).
   */
  const kreise: [string, string, string | null, string?][] = [
    ["Landkreis Fulda", "district", null], ["Fulda", "district", "06631"], ["Fulda", "municipality", "06631009", "Kreis Fulda"],
    ["Rhein-Sieg-Kreis", "district", null], ["Rhein-Sieg-Kreis", "district", "05382"], ["Region Hannover", "district", null], ["Region Hannover", "district", "03241"],
    ["Städteregion Aachen", "district", null], ["Städteregion Aachen", "district", "05334"], ["Landkreis München", "district", null],
    ["München", "municipality", "09162000", "kreisfreie Stadt"], ["München", "district", "09162"], ["München", "district", "09184"],
    ["Köln", "municipality", "05315000", "kreisfreie Stadt"], ["Köln", "district", "05315"],
  ];
  const gazetteer = (): void => {
    const row = ex<Record<string, unknown>[]>("listPlaces")[0]!;
    mockServer.use(handlerFor("listPlaces", (url) => {
      const q = url.searchParams.get("q")!.toLocaleLowerCase("de");
      const kind = url.searchParams.get("kind");
      const data = kreise.filter(([name, k]) => name.toLocaleLowerCase("de").startsWith(q) && (kind === null || k === kind))
        .map(([name, k, code, kreis]) => ({ ...row, name, kind: k, districtCode: code, ...(kreis === undefined ? {} : { kreis }) }));
      return HttpResponse.json({ data, meta: exampleOf<Body>("listPlaces").meta });
    }));
  };
  for (const language of LANGS) {
    it(`every Kreis wording reaches its Kreis, the keyless copy passed over (${language})`, async () => {
      gazetteer();
      serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, alertsCoverage: null, punctuality: { ...punct, name: null } });
      const landkreis = language === "de" ? "München (Landkreis)" : "München (district)";
      const city = language === "de" ? "München (kreisfreie Stadt)" : "München (independent city)";
      for (const [region, area, label] of [
        ["Landkreis Fulda", "06631", "Fulda"], ["Kreis Fulda", "06631", "Fulda"], ["LK Fulda", "06631", "Fulda"], ["Fulda", "06631", "Fulda"],
        ["Rhein-Sieg-Kreis", "05382", "Rhein-Sieg-Kreis"], ["Region Hannover", "03241", "Region Hannover"], ["Städteregion Aachen", "05334", "Städteregion Aachen"],
        ["Landkreis München", "09184", landkreis], ["München, Landkreis", "09184", landkreis], ["München", "09162", city], ["Stadt München", "09162", city],
      ] as const) {
        calls.length = 0;
        const r = await call("check_transit_disruption", { region, language });
        expect(r.isError, region).toBeFalsy();
        expect(query("listTransitDisruptions"), region).toEqual([{ area, lang: language }]);
        expect(body(r).split("\n")[0]!.startsWith(`${label}: `), `${region}: ${body(r).split("\n")[0]}`).toBe(true);
      }
    });
  }
  it("the refusal names only examples that are answered, in every language", async () => {
    gazetteer();
    serve("listTransitDisruptions", { ...ex<object>("listTransitDisruptions"), alerts: [], alertsTotal: 0, alertsChecked: true, alertsCoverage: null, punctuality: punct });
    for (const language of ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const) {
      const examples = [...TRANSIT_WORDS.unknownRegion(language, "Atlantis").matchAll(/"([^"]+)"/gu)].map((m) => m[1]!).filter((e) => e !== "Atlantis");
      expect(examples, language).toEqual(["Bayern", "Köln", "Landkreis Fulda"]);
      for (const region of examples) {
        calls.length = 0;
        const r = await call("check_transit_disruption", { region, language });
        expect(r.isError, `${language}: ${region}`).toBeFalsy();
        expect(query("listTransitDisruptions")[0]?.["area"], `${language}: ${region}`).toMatch(/^[0-9]{2}([0-9]{3})?$/u);
      }
    }
  });
  it("a region name nothing bears, with a line: the line alone", async () => {
    serve("listPlaces", []);
    await call("check_transit_disruption", { region: "Irgendwo", line: "S1", language: "en" });
    expect(query("listTransitDisruptions")).toEqual([{ line: "S1", lang: "en" }]);
  });
  it("a place without a key (a station) is read in the Kreis its point lies in; a Land by its own key, never the Kreis of its middle", async () => {
    const at = { lat: 50.94, lon: 6.96 };
    serve("describeLocation", { ...ex<object>("describeLocation"), district: { name: "Köln", code: "05315", location: at }, state: { name: "Nordrhein-Westfalen", code: "05", location: at } });
    placesHeld([placeRow("Köln Hbf", "station_area", 50.94, 6.96)]);
    calls.length = 0;
    expect(body(await call("check_transit_disruption", { region: "Köln Hbf", language: "en" }))).toMatch(/^Köln \(the district Köln Hbf lies in/u);
    expect(query("listTransitDisruptions")).toEqual([{ area: "05315", lang: "en" }]);
    calls.length = 0;
    placesHeld([placeRow("Freistaat Beispiel", "state", 50.94, 6.96)]);
    expect(body(await call("check_transit_disruption", { region: "Freistaat Beispiel", language: "en" }))).toMatch(/^Nordrhein-Westfalen: /u);
    expect(query("listTransitDisruptions")).toEqual([{ area: "05", lang: "en" }]);
    calls.length = 0;
    // An administrative region is asked by its own key, which only the place search gives; one of a similar name is none.
    const region = (name: string, code: string) => ({ ...placeRow(name, "region", 48, 12), match: name === "Oberbayern" ? "exact" as const : "similar" as const, districtCode: code });
    serve("resolvePlace", { name: "Oberbayern", label: "Oberbayern", kind: "region", location: { lat: 48, lon: 12 }, districtCode: null, alternatives: [] });
    serve("listPlaces", [region("Oberbayerngau", "092"), region("Oberbayern", "091")]);
    await call("check_transit_disruption", { region: "Oberbayern", language: "en" });
    expect(query("listTransitDisruptions")).toEqual([{ area: "091", lang: "en" }]);
  });
  it("a position: the district's code, else the Land's", async () => {
    serve("describeLocation", { ...ex<object>("describeLocation"), district: { name: "Köln", code: "05315", location: { lat: 50.94, lon: 6.96 } } });
    await call("check_transit_disruption", { ...at, language: "en" });
    expect(query("describeLocation")).toEqual([{ at: "52.52,13.405", lang: "en" }]);
    expect(query("listTransitDisruptions")).toEqual([{ area: "05315", lang: "en" }]);
    mockServer.resetHandlers();
    calls.length = 0;
    await call("check_transit_disruption", { ...at, language: "en" });
    expect(query("listTransitDisruptions")).toEqual([{ area: "01", lang: "en" }]);
  });
  it("a position with no code at all and no line: the region is unknown, its read credited", async () => {
    serve("describeLocation", { ...ex<object>("describeLocation"), state: { name: "X", code: null, location: { lat: 52.5, lon: 13.4 } } });
    const r = await call("check_transit_disruption", { ...at, language: "en" });
    expect(body(r)).toBe("I do not know this region.");
    expect(meta(r)["sources"]).toEqual(["bkg_gvisys", "geonames", "osm"]);
  });
  for (const language of LANGS) {
    it(`a position with no punctuality read: today's words, no window said, the region with its centre's distance (${language})`, async () => {
      serve("describeLocation", { ...ex<object>("describeLocation"), district: { name: "Hamburg", code: String(2_000).padStart(5, "0"), location: { lat: 53.5511, lon: 9.9937 } } });
      // The window asked (window_min 120) bounds nothing; it is only echoed. The source counted none, so no span is said.
      serve("listTransitDisruptions", { alerts: [], alertsTotal: 0, alertsChecked: false, duplicatesOmitted: 0, punctuality: null, windowMin: 120 });
      const r = await call("check_transit_disruption", { lat: 53.551, lon: 9.993, window_min: 120, language });
      expect(body(r).split("\n")[0]).toBe(language === "de"
        ? "Hamburg (nächstgelegene Region zum Punkt, Mittelpunkt 48 m entfernt): keine Echtzeitmeldungen aus dem Nahverkehr dieser Region."
        : "Hamburg (nearest region to the point, centre 48 m away): no public-transport realtime reports from this region.");
      expect(body(r)).not.toMatch(/120|60 Minuten|60 minutes/u);
      expect(r.structuredContent).toMatchObject({ windowMinutes: null });
      serve("describeLocation", { ...ex<object>("describeLocation"), district: { name: "Hamburg", code: String(2_000).padStart(5, "0"), location: { lat: 53.6, lon: 9.9937 } } });
      expect(body(await call("check_transit_disruption", { lat: 53.551, lon: 9.993, language }))).toContain(language === "de" ? "Mittelpunkt 5,4 km entfernt" : "centre 5.4 km away");
    });
  }
  it("only a latitude: no position, no region, so no place in today's words", async () => {
    const r = await call("check_transit_disruption", { lat: 52.5, language: "en" });
    expect(r).toEqual({
      content: [{ type: "text", text: 'No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, "36037 Fulda") as region, or their position as lat+lon — for example {"region": "Fulda"} or {"lat": 50.55, "lon": 9.68}.' }],
      isError: true,
      _meta: { errorCode: "invalid_input", errorReason: "place_missing" },
    });
    expect(calls).toHaveLength(0);
  });
});

describe("a town and a thing the place search does not hold", () => {
  const placesOnly = (known: string) => gazetteer([placeRow(known, "municipality", 50.9, 6.9)]);
  for (const language of LANGS) {
    it(`the town's centre, saying what was not found (${language})`, async () => {
      placesOnly("Köln");
      serve("getWeatherRisk", { warnings: [] });
      const r = await call("check_weather_warnings", { place: "Köln Hbf", language });
      expect(query("resolvePlace").map((q) => q["q"])).toEqual(["Köln Hbf", "Köln"]);
      expect(body(r)).toContain(language === "de" ? "Köln (gemessen ab der Ortsmitte — „Hbf“ finde ich dort nicht)" : 'Köln (measured from the town centre — I found no "Hbf" there)');
    });
  }
  it("a centre word: the centre is the answer, no note", async () => {
    placesOnly("Kiel");
    serve("getWeatherRisk", { warnings: [] });
    const r = await call("check_weather_warnings", { place: "Kiel Zentrum", language: "de" });
    expect(body(r)).toContain("Kiel");
    expect(body(r)).not.toContain("Ortsmitte");
  });
  it("the longest leading words first, at most three", async () => {
    placesOnly("Frankfurt am Main");
    serve("getWeatherRisk", { warnings: [] });
    await call("check_weather_warnings", { place: "Frankfurt am Main Hbf", language: "de" });
    expect(query("resolvePlace").map((q) => q["q"])).toEqual(["Frankfurt am Main Hbf", "Frankfurt am Main"]);
    calls.length = 0;
    // The API reads no name of one letter: "x" is not asked.
    await call("check_weather_warnings", { place: "x xb xc xd xe", language: "de" });
    expect(query("resolvePlace").map((q) => q["q"])).toEqual(["x xb xc xd xe", "x xb xc", "x xb"]);
    expect(query("listPlaces")).toEqual([]);
  });

  // Production, 2026-12-25: "Leipziger Straße 1, St. Wendel" was answered at a bus stop "Leipziger Straße" in Hameln.
  describe("the town named beside a street wins over a place called like the street", () => {
    const row = (name: string, kind: string, lat: number) => ({ ...ex<Record<string, unknown>[]>("listPlaces")[0], id: `${name} ${lat}`, name, kind, ags: undefined, nameEn: undefined, districtCode: null, population: undefined, location: { lat, lon: 9.4 } });
    /** What the place search and the resolver hold; `resolves` is the one place the resolver names instead. */
    const held = (towns: Record<string, unknown>[], resolves: Record<string, unknown> | null = null) => {
      serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [{ land: "Hessen", dataAsOf: "2026-11-01" }] });
      serve("getWeatherRisk", { warnings: [] });
      gazetteer(towns as unknown as T.PlaceItem[]);
      if (resolves !== null) mockServer.use(handlerFor("resolvePlace", (url) => HttpResponse.json({ ...exampleOf<object>("resolvePlace"), data: resolves["name"] === url.searchParams.get("q") ? resolves : null })));
    };
    const at = () => query("getWeatherRisk").map((q) => q["at"]);
    const wendel = { name: "St. Wendel", label: "St. Wendel (town), also: St. Wendel (district)", kind: "municipality", location: { lat: 49.468, lon: 7.173 }, districtCode: "10046117", alternatives: [] };
    for (const place of ["Leipziger Straße 1, St. Wendel", "Leipziger Straße 1, 36037 St. Wendel", "Leipziger Straße 1 St. Wendel", "St. Wendel, Leipziger Straße 1", "Leipziger Straße, St. Wendel"]) {
      it(`${place}: the town's centre, the street said not to be found there`, async () => {
        held([], wendel);
        const r = await call("check_weather_warnings", { place, language: "en" });
        expect(at()).toEqual(["49.468,7.173"]);
        expect(body(r)).toContain(`St. Wendel (measured from the town centre — I found no "Leipziger Straße${place.includes("1") ? " 1" : ""}" there)`);
      });
    }
    it("a town the resolver knows as a stop alone is read from the place search", async () => {
      held([row("Musterstadt", "municipality", 50.5)], { ...wendel, name: "Musterstadt", label: "Musterstadt", kind: "stop" });
      const r = await call("check_weather_warnings", { place: "Leipziger Straße 1a, Musterstadt", language: "en" });
      expect(at()).toEqual(["50.5,9.4"]);
      expect(body(r)).toContain('Musterstadt (measured from the town centre — I found no "Leipziger Straße 1a" there)');
    });
    it("a town's name several share is asked about", async () => {
      held([row("Neustadt", "municipality", 50.5), row("Neustadt", "municipality", 53.5)]);
      const r = await call("check_weather_warnings", { place: "Leipziger Straße 1, Neustadt", language: "en" });
      expect(at()).toEqual([]);
      expect(r.structuredContent).toMatchObject({ ambiguous: true, query: "Neustadt" });
    });
    it("no town of the name: the place is unknown, never the place called like the street", async () => {
      held([]);
      for (const place of ["Leipziger Straße 1, Nirgendheim", "Leipziger Straße 1 Nirgendheim", "Leipziger Straße Ecke"]) {
        expect(body(await call("check_weather_warnings", { place, language: "en" }))).toContain(`I do not know "${place}"`);
      }
      expect(at()).toEqual([]);
    });
    it("of an address the leading words are a town's only when they are its name", async () => {
      held([row("Köln", "municipality", 50.94), row("Kelnischer Hof", "municipality", 51)]);
      const r = await call("check_weather_warnings", { place: "Köln Leipziger Straße 5", language: "en" });
      expect(body(r)).toContain('Köln (measured from the town centre — I found no "Leipziger Straße 5" there)');
      expect(body(await call("check_weather_warnings", { place: "Kelnisch Straße 5", language: "en" }))).toContain('I do not know "Kelnisch Straße 5"');
    });
    it("the departures around such a place ask about a shared name too", async () => {
      held([row("Neustadt", "municipality", 50.5), row("Neustadt", "municipality", 53.5)]);
      serve("listStations", []);
      const r = await call("get_departures", { place: "Ecke, Neustadt", language: "en" });
      expect(r.structuredContent).toMatchObject({ ambiguous: true, query: "Neustadt" });
    });
    it("a Land or the country beside the town is where it lies, never the town", () => {
      expect(namedTowns("Hauptstraße 5, Leipzig, Sachsen")).toEqual({ towns: [{ town: "Leipzig", thing: "Hauptstraße 5" }], land: "14" });
      expect(namedTowns("36037 Fulda, Hessen, Deutschland")).toEqual({ towns: [{ town: "Fulda", thing: "" }], land: "06" });
      expect(namedTowns("Hauptstraße 5 Fulda, Germany")).toEqual({ towns: [{ town: "Fulda", thing: "Hauptstraße 5" }] });
      expect(namedTowns("Germany, Saxony")).toEqual({ towns: [], land: "14" });
      expect(namedTowns("Hauptstraße, Leipzig, Sachsen").towns.map((t) => t.town)).toEqual(["Leipzig", "Hauptstraße"]);
      for (const city of ["Berlin", "Hamburg", "Bremen"]) expect(namedTowns(`Hauptstraße 5, ${city}`)).toEqual({ towns: [{ town: city, thing: "Hauptstraße 5" }] });
    });
    it("a Land's name beside a street alone is a town in that Land, or nothing", async () => {
      expect(namedTowns("Hauptstraße 5, Brandenburg")).toEqual({ towns: [{ town: "Brandenburg", thing: "Hauptstraße 5" }], land: "12" });
      expect(namedTowns("Hauptstraße, Brandenburg").towns.at(-1)).toEqual({ town: "Brandenburg", thing: "Hauptstraße" });
      for (const q of ["Hauptstraße 5, 36037, Brandenburg", "A 10, Brandenburg", "B1, Brandenburg"]) expect(namedTowns(q)).toEqual({ towns: [], land: "12" });
      // The resolver gives the Land of that name, so the towns of the Land are read.
      held([{ ...row("Brandenburg an der Havel", "municipality", 52.41), districtCode: "12051000" }, { ...row("Brandenburger Feld", "municipality", 52.5), districtCode: "12051999" }], { ...wendel, name: "Brandenburg", label: "Brandenburg", kind: "state", districtCode: null });
      const r = await call("check_weather_warnings", { place: "Hauptstraße 5, Brandenburg", language: "en" });
      expect(at()).toEqual(["52.41,9.4"]);
      expect(body(r)).toContain('Brandenburg an der Havel (measured from the town centre — I found no "Hauptstraße 5" there)');
      expect(query("listPlaces").at(-1)).toMatchObject({ q: "Brandenburg", kind: "municipality", state: "12" });
      held([]);
      expect((await call("check_weather_warnings", { place: "Hauptstraße 5, Sachsen", language: "en" })).isError).toBe(true);
      expect(query("listPlaces")).toContainEqual(expect.objectContaining({ q: "Sachsen", state: "14" }));
    });
    it("the town of a text with its Land, not a town called like the Land", async () => {
      const rows = [{ ...row("Sachsen b.Ansbach", "municipality", 49.29), districtCode: "09571196" }, { ...row("Brandenburg an der Havel", "municipality", 52.41), districtCode: "12051000" }, { ...row("Leipzig", "municipality", 51.34), districtCode: "14713000" }, { ...row("Cottbus", "municipality", 51.76), districtCode: "12052000" }];
      held(rows);
      const r = await call("check_weather_warnings", { place: "Leipziger Straße 1, Leipzig, Sachsen", language: "en" });
      expect(body(r)).toContain('Leipzig (measured from the town centre — I found no "Leipziger Straße 1" there)');
      expect(query("resolvePlace").at(-1)).toMatchObject({ q: "Leipzig" });
      const c = await call("check_weather_warnings", { place: "36037 Cottbus, Brandenburg", language: "en" });
      expect(at()).toEqual(["51.34,9.4", "51.76,9.4"]);
      expect(body(c)).not.toContain("town centre");
    });
    it("the resolver's town in another Land than the one named is not taken", async () => {
      held([], wendel);
      expect((await call("check_weather_warnings", { place: "Leipziger Straße 1, St. Wendel, Hessen", language: "en" })).isError).toBe(true);
      held([], wendel);
      await call("check_weather_warnings", { place: "Leipziger Straße 1, St. Wendel, Saarland", language: "en" });
      expect(at()).toEqual(["49.468,7.173"]);
    });
    it("two towns and no street: the question which, never the larger one unasked", async () => {
      held([{ ...row("Köln", "municipality", 50.94), population: 1000000 }, { ...row("Burg", "municipality", 52.27), population: 20000 }]);
      const said = await Promise.all(LANGUAGES.map((language) => call("check_weather_warnings", { place: "Köln, Burg", language })));
      expect(at()).toEqual([]);
      for (const a of said) expect(a.structuredContent).toMatchObject({ ambiguous: true, query: "Köln, Burg", candidates: [{ name: "Burg" }, { name: "Köln" }] });
      expect(new Set(said.map((a) => body(a).split("\n")[0])).size).toBe(LANGUAGES.length);
      expect(body(said[LANGUAGES.indexOf("en")]!)).toContain('"Köln, Burg" names several places');
    });
    it("of several towns named one is shared: the question which of that name", async () => {
      held([row("Burg", "municipality", 52.27), row("Burg", "municipality", 51.1)]);
      expect((await call("check_weather_warnings", { place: "Nirgendheim, Burg", language: "en" })).structuredContent).toMatchObject({ ambiguous: true, query: "Burg", candidates: [{ lat: 52.27 }, { lat: 51.1 }] });
      expect((await call("check_weather_warnings", { place: "Burg Nirgendheim", language: "en" })).structuredContent).toMatchObject({ ambiguous: true, query: "Burg" });
    });
    it("a town and a thing that is no town: the town", async () => {
      held([row("Köln", "municipality", 50.94)]);
      expect(body(await call("check_weather_warnings", { place: "Köln, Hbf", language: "en" }))).toContain('Köln (measured from the town centre — I found no "Hbf" there)');
    });
    it("a lone name has no town beside it; of many parts the last three are read", () => {
      expect(["Hamburg", "36037", "Hauptstraße 5", "36037, "].map((q) => namedTowns(q))).toEqual([{ towns: [] }, { towns: [] }, { towns: [] }, { towns: [] }]);
      expect(namedTowns("A 7 Hamburg")).toEqual({ towns: [{ town: "Hamburg", thing: "A 7" }] });
      expect(namedTowns("a, b, c, d")).toEqual({ towns: [{ town: "d", thing: "a, b, c" }, { town: "c", thing: "a, b, d" }, { town: "b", thing: "a, c, d" }] });
    });
  });
});

describe("works their publisher states in several sections (viafrei-api #546)", () => {
  it("check_road_status near a place names them once, with each section", async () => {
    atMoment("2026-04-01T10:00:00Z");
    const own = { from: "2026-03-15T23:00:00Z", until: "2026-12-31T23:00:00Z" };
    const sec = (id: string, o: object = {}) => ({ id, kind: "closure", severity: "road_closed", validity: own, location: { lat: 52.5, lon: 12.3 }, distanceM: 600, place: "L96, 761 m", lanes: { closed: 1, total: 1 }, lengthM: 761, ...o });
    const base = ex<{ situations: Record<string, unknown>[] }>("listRoadConditions");
    const work = { ...base.situations[0], id: "roadworks:x:1", kind: "closure", severity: "road_closed", road: "L96", directionText: null, headline: "Straßenbau", subtitle: null, description: "Vollsperrung im Ort", delayMin: null, distanceM: 600, validity: own, lengthM: 761, lanes: { closed: 1, total: 1 }, workFacts: undefined, wordsPhase: undefined, sections: [sec("roadworks:x:1", { distanceM: 200 }), sec("roadworks:x:2"), sec("roadworks:x:3", { validity: { ...own, until: null } })] };
    serve("listRoadConditions", { ...base, situations: [work] });
    const r = await call("check_road_status", { lat: 52.5, lon: 12.3, language: "en" });
    const line = body(r).split("\n").find((l) => l.includes("L96"))!;
    expect(line).toContain("3 sections (all: L96, 761 m, lanes closed: 1 of 1, 761 m long): 200 m; 600 m; 16/03/2026, 00:00 – ?, 600 m");
    expect(line).toMatch(/ · 200 m$/u);
    expect(r.structuredContent).toMatchObject({ counts: { closed: 1 }, events: [{ distanceM: 200, sections: [{ id: "roadworks:x:1" }, { id: "roadworks:x:2", lanesClosed: 1 }, { id: "roadworks:x:3", until: null }] }] });
  });
});

describe("parity of four answers with today's server", () => {
  const sit = (o: Record<string, unknown>) => ({ ...ex<{ situations: Record<string, unknown>[] }>("getMotorwayConditions").situations[0], road: "A1", directionText: null, delayMin: null, distanceM: undefined, ...o });
  const mw = (situations: unknown[], lampReasons: unknown[] = [], hasMore = false) => serve("getMotorwayConditions", { ...ex<object>("getMotorwayConditions"), lampReasons, counts: [{ sourceFamily: "autobahn", situations: 300 }], situations }, { generatedAt: new Date().toISOString(), freshness: [], page: { limit: 100, hasMore } });

  it("check_road_status A1: the counts head without an article, closures first, one entry per event with its provider text, the rest counted", async () => {
    const works = sit({ kind: "roadworks", severity: "narrowing", headline: "A1 Fahrbahnerneuerung", subtitle: "Beispielstadt -> Musterstadt", description: "Zeitraum dieser Bauphase: bis 26.02.27\n\nA1 Fahrbahnerneuerung", validity: { from: "2026-08-03T04:00:00Z", until: "2027-02-26T17:00:00Z" } });
    const closed = sit({ kind: "closure", severity: "road_closed", headline: "A1 Brückenarbeiten", subtitle: "AS Beispiel-Nord", description: null, validity: { from: "2026-10-09T22:00:00Z", until: null } });
    const code = sit({ kind: "jam", severity: "minor", headline: "abnormalTraffic", subtitle: null, description: null, validity: { from: null, until: "2026-11-24T19:35:00Z" } });
    mw([works, works, code, closed], [{ reason: "road_closed", lamp: "red", count: 1 }, { reason: "ramp_closed", lamp: "amber", count: 13 }, { reason: "narrowing", lamp: "amber", count: 2 }, { reason: "weather_warning", lamp: "amber", count: 9 }, { reason: "limited_sight", lamp: "amber", count: 3 }]);
    const lines = body(await call("check_road_status", { road: "A1", limit: 3, language: "en" })).split("\n");
    expect(query("getMotorwayConditions")).toEqual([{ limit: "100", lang: "en" }]);
    expect(lines).toEqual([
      "A1: 1× full closure, 13× junction ramp closed, 2× roadworks or a restriction.",
      '• Closure (Sperrung) A1: Provider text (German): "A1 Brückenarbeiten · AS Beispiel-Nord" (from 10/10/2026, 00:00)',
      '• Roadworks (Baustelle) A1: Provider text (German): "A1 Fahrbahnerneuerung · Beispielstadt -> Musterstadt — Zeitraum dieser Bauphase: bis 26.02.27" (03/08/2026, 06:00–26/02/2027, 18:00)',
      "• Jam (Stau) A1: (until 24/11/2026, 20:35)",
    ]);
  });
  it("check_road_status A1: rows are cut after the dedupe and the sort; the tail counts the deduplicated rest and its closures", async () => {
    const w = (n: number) => sit({ kind: "roadworks", severity: "narrowing", headline: `Baustelle ${n}`, subtitle: null, description: null, validity: { from: null, until: null } });
    const c = (n: number) => sit({ kind: "closure", severity: "road_closed", headline: `Sperrung ${n}`, subtitle: null, description: null, validity: { from: null, until: null } });
    mw([w(1), w(1), w(2), w(3), c(1), c(2), w(4)], [], true);
    for (const language of LANGS) {
      const lines = body(await call("check_road_status", { road: "A1", limit: 2, language })).split("\n");
      expect(lines.slice(0, 2)).toEqual(language === "de"
        ? ['• Sperrung A1: Meldungstext: "Sperrung 1"', '• Sperrung A1: Meldungstext: "Sperrung 2"']
        : ['• Closure (Sperrung) A1: Provider text (German): "Sperrung 1"', '• Closure (Sperrung) A1: Provider text (German): "Sperrung 2"']);
      expect(lines.at(-1)).toBe(language === "de"
        ? "… 4 weitere Meldungen, und weitere über diese Lesung hinaus — mit einem Ort (Straße und Ort zusammen) oder einem kürzeren Zeitfenster eingrenzen."
        : "… 4 more, and more beyond this read — narrow it with a place (road and place together) or a shorter window.");
    }
    mw([w(1), w(2), c(1), c(2), c(3)]);
    expect(body(await call("check_road_status", { road: "A1", limit: 2, language: "en" })).split("\n").at(-1)).toBe("… 3 more, 1 of them closures — narrow it with a place (road and place together) or a shorter window.");
  });

  it("check_weather_warnings: each warning as today's block: level, hazard, area and cell, window, headline, the drive", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-24T21:13:00Z"));
    try {
      const w = legacyWarning(ex<{ warnings: Record<string, unknown>[] }>("getWeatherRisk").warnings[0]!);
      const frost = { ...w, headline: "Official WARNING of FROST", level: 1, levelName: "Minor", event: "FROST", inForce: true, area: { name: "Stadt Hannover", cellId: "803241001" }, validity: { from: "2026-11-24T15:00:00Z", until: "2026-11-25T11:00:00Z" } };
      const fog = { ...frost, headline: "Official WARNING of FOG", event: "NEBEL", validity: { from: "2026-11-24T17:08:00Z", until: "2026-11-25T06:00:00Z" } };
      serve("getWeatherRisk", { warnings: [frost, fog] });
      expect(body(await call("check_weather_warnings", { ...at, language: "en" }))).toBe([
        "2 official notices for 52.520, 13.405, highest level 1 of 4:",
        "",
        "1. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) — Frost (FROST)",
        "   Area: Stadt Hannover (warn cell 803241001)",
        "   Valid: until 2026-11-25 12:00 (since 2026-11-24 16:00)",
        "   „Official WARNING of FROST“",
        "   For the drive: Follow the official advice and adapt your driving to the conditions.",
        "",
        "2. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) — Fog (NEBEL)",
        "   Area: Stadt Hannover (warn cell 803241001)",
        "   Valid: until 2026-11-25 07:00 (since 2026-11-24 18:08)",
        "   „Official WARNING of FOG“",
        "   For the drive: With visibility below 50 m in fog, snow or rain the limit is 50 km/h (§ 3 (1) StVO); the rear fog light only in fog with visibility below 50 m (§ 17 (3) StVO).",
      ].join("\n"));
      serve("getWeatherRisk", { warnings: [{ ...frost, headline: "Amtliche WARNUNG vor FROST" }] });
      expect(body(await call("check_weather_warnings", { ...at, language: "de" })).split("\n").slice(2)).toEqual([
        "1. Stufe 1 von 4 — Wetterwarnung — FROST",
        "   Gebiet: Stadt Hannover (Warnzelle 803241001)",
        "   Gültig: bis 25.11. 12:00 (seit 24.11. 16:00)",
        "   „Amtliche WARNUNG vor FROST“",
        "   Für die Fahrt: Auf die amtlichen Hinweise achten und die Fahrweise den Verhältnissen anpassen.",
      ]);
      const { inForce: _, ...unknown } = frost;
      serve("getWeatherRisk", { warnings: [{ ...unknown, headline: " ", event: null, area: { name: null, cellId: null } }] });
      expect(body(await call("check_weather_warnings", { ...at, language: "en" })).split("\n").slice(2)).toEqual([
        "1. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning)",
        "   Area: warn cell",
        "   Valid: until 2026-11-25 12:00 (since 2026-11-24 16:00)",
        "   For the drive: Follow the official advice and adapt your driving to the conditions.",
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  describe("get_departures around a place", () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-24T18:40:00Z")); });
    afterEach(() => { vi.useRealTimers(); });
    const st = (id: string, code: string, name: string, d: number, districtCode = "11000") => ({ id, name, location: { lat: 52.52, lon: 13.41 }, stopCode: code, eva: null, evaNumbers: [], distanceM: d, districtCode });
    const d = (o: Record<string, unknown>) => ({ line: "S9", category: "S", mode: "sbahn", destination: "Flughafen BER", plannedAt: "2026-11-24T18:42:00Z", expectedAt: null, delayMin: null, platform: "3", plannedPlatform: null, platformChanged: false, cancelled: false, realtime: false, noForecast: false, ...o });
    const window = { from: "2026-11-24T18:40:00Z", until: "2026-11-24T19:40:00Z" };
    /**
     * The gazetteer knows Berlin (and its centre) only; the stop search answers `named` by name, `near` by position.
     * listStopBoards answers 404 here, so the stops are read one by one (the path these cases hold to today's answer).
     */
    function world(named: unknown[], near: unknown[], boards: (path: string) => unknown[] | "fail"): void {
      mockServer.use(handlerFor("listStopBoards", () => problem(404, "not-found")));
      gazetteer([placeRow("Berlin", "municipality", 52.52, 13.405, { districtCode: "11000" }), ...(named as { name: string; location: { lat: number; lon: number } }[]).map((x) => placeRow(x.name, "stop", x.location.lat, x.location.lon, { nameEn: "Berlin Alexanderplatz" }))]);
      mockServer.use(handlerFor("listStations", (url) => HttpResponse.json({ ...exampleOf<Body>("listStations"), data: url.searchParams.get("q") !== null ? named : near })));
      mockServer.use(handlerFor("listStationDepartures", (url) => {
        const b = boards(url.pathname);
        return b === "fail" ? problem(503, "unavailable") : HttpResponse.json({ ...exampleOf<Body>("listStationDepartures"), data: { station: { id: "x", name: "Board of x" }, window, departures: b } });
      }));
    }
    const alex = st("1:a", "de:1:a", "S+U Alexanderplatz Bhf (Berlin)", 0);

    it("a stop of the name asked, in the town the place names, is the point; one per stop code; each board with its realtime state", async () => {
      world([alex], [st("1:a", "de:1:a", alex.name, 21), st("1:a::2", "de:1:a", alex.name, 30), st("1:b", "de:1:b", "U Rotes Rathaus (Berlin)", 400)], (path) => (path.includes("1%3Aa")
        ? [d({ delayMin: 2, expectedAt: "2026-11-24T18:44:00Z", realtime: true }), d({ cancelled: true, line: "S7" }), d({ delayMin: 0, realtime: true, line: "S3" }), d({ mode: "tram", line: "M4", destination: null, platform: null, noForecast: true })]
        : [d({ line: "U5", mode: "subway", destination: "U Hönow (Berlin)", platform: "2" })]));
      const r = await call("get_departures", { place: "Berlin Alexanderplatz", language: "en" });
      expect(query("listStations")).toEqual([{ at: "52.52,13.41", radius_m: "5000", limit: "40", lang: "en" }]);
      // Today's words around a place: the window's end in the head, one line per stop, each departure indented.
      expect(body(r).split("\n")).toEqual([
        "The nearest stops around S+U Alexanderplatz Bhf (Berlin) (within 5 km) with their next departures until 20:40:",
        "S+U Alexanderplatz Bhf (Berlin) (21 m) — stop_id 1:a:", "  19:42 S9 → Flughafen BER, platform 3, +2 min (expected 19:44)", "  19:42 S7 → Flughafen BER, platform 3, cancelled", "  19:42 S3 → Flughafen BER, platform 3, on time", "  19:42 tram M4 → destination not given, no forecast",
        "U Rotes Rathaus (Berlin) (0.4 km) — stop_id 1:b:", "  19:42 U5 → U Hönow (Berlin), platform 2, timetable",
        "More departures of one stop: get_departures with its stop_id.",
      ]);
      expect(textOf(r).split("\n").at(-1)).toBe("Timetable with delays and cancellations from the realtime data where held; \"timetable\" marks a planned time with no realtime figure. viafrei.de's place page shows the same stops and departures.");
    });
    it("the stop_id printed, passed back, goes straight to that stop's board with no lookup", async () => {
      world([], [], (path) => (path === "/v1/stations/1%3Ade%3A11000%3A900100024%3A%3A1/departures" ? [d({})] : []));
      const r = await call("get_departures", { stop_id: "1:de:11000:900100024::1", language: "en" });
      expect(ops()).toEqual(["listStationDepartures"]);
      expect(body(r)).toBe("Departures from Board of x — timetable, 19:40 to 20:40:\n19:42 S9 → Flughafen BER, platform 3");
    });
    it("a station id no board holds: today's unknown-stop refusal", async () => {
      mockServer.use(handlerFor("listStationDepartures", () => problem(404, "not-found")));
      for (const language of LANGS) {
        const r = await call("get_departures", { stop_id: "1:de:01002:1", language });
        expect(ops().at(-1)).toBe("listStationDepartures");
        expect(r).toEqual({ content: [{ type: "text", text: language === "de" ? 'Die Haltestelle "1:de:01002:1" kenne ich nicht. Bitte den Namen so nennen, wie er am Schild steht, am besten mit Ort (z. B. "Fulda Bahnhof", "München, Marienplatz").' : 'I do not know a stop called "1:de:01002:1". Please give the name as it appears on the sign, ideally with its town (e.g. "Fulda Bahnhof", "München, Marienplatz").' }], isError: true, _meta: { errorCode: "not_found" } });
      }
    });
    it("every board failing is the API's failure, an error; no list of unread stops", async () => {
      world([alex], [st("1:a", "de:1:a", alex.name, 21), st("1:b", "de:1:b", "U Rotes Rathaus (Berlin)", 400)], () => "fail");
      const r = await call("get_departures", { place: "Berlin Alexanderplatz", language: "en" });
      expect(r.isError).toBe(true);
      expect(textOf(r)).not.toMatch(/departures not read/u);
    });
    it("an empty board by name keeps the stop search's credit beside the board's", async () => {
      const station = { family: "zhv", domain: "transit", text: "Haltestellendaten: DELFI e.V. (zentrales Haltestellenverzeichnis), CC BY 4.0, bearbeitet", licence: "CC BY 4.0" };
      serve("listStations", undefined, { attribution: [station] });
      serve("listStationDepartures", { ...ex<object>("listStationDepartures"), departures: [] });
      const r = await call("get_departures", { stop: "Schömpingbach", language: "en" });
      expect(meta(r)["sources"]).toContain("zhv");
    });
    /** Prod 2026-12-01 (#296 Q90): trams asked at "Leipzig, Hauptbahnhof"; the DB station ranked first has none. */
    const at = (id: string, name: string, lat: number, lon: number) => ({ ...st(id, `de:${id}`, name, 0), location: { lat, lon } });
    const hbf = at("1:db", "Leipzig Hbf", 51.3455, 12.3821), tramStop = at("1:tram", "Leipzig, Hauptbahnhof (Tram/Bus)", 51.3437, 12.3810);
    const quiet = at("1:q", "Leipzig, Hauptbahnhof/Ostseite", 51.3459, 12.3850);
    // Beyond a kilometre: a stop of the same town across it, and one of another town sharing the name's first word.
    const across = at("1:far", "Leipzig, Hauptbahnhof Messe", 51.3970, 12.4030), otherTown = at("1:x", "Leipzig Hbf (Bad Dürrenberg)", 51.2930, 12.0650);
    it("modes asked by name: the first stop with none of them yields to the next stop beside it that has them", async () => {
      world([hbf, across, otherTown, quiet, tramStop], [], (path) => (path.includes("1%3Atram") ? [d({ mode: "tram", line: "15" })] : /1%3A(far|x)\//u.test(path) ? [d({ mode: "tram", line: "5" })] : []));
      const r = await call("get_departures", { stop: "Leipzig, Hauptbahnhof", modes: ["tram"], language: "en" });
      expect(query("listStations")).toEqual([{ q: "Leipzig, Hauptbahnhof", limit: "20", lang: "en" }, { q: "Leipzig, Hauptbahnhof", limit: "6", lang: "en" }]);
      // The stops beyond a kilometre are never read; the quiet one beside it is read and passed over.
      expect(calls.filter((c) => c.operationId === "listStationDepartures").map((c) => decodeURIComponent(c.url.pathname))).toEqual(["/v1/stations/1:db/departures", "/v1/stations/1:q/departures", "/v1/stations/1:tram/departures"]);
      expect(body(r)).toBe("Departures from Board of x — timetable, 19:40 to 20:40:\n19:42 tram 15 → Flughafen BER, platform 3");
    });
    it("no further stop has the modes, no modes asked, or a stop_id asked: the first board's own answer, no further read", async () => {
      world([hbf, quiet], [], () => []);
      expect(body(await call("get_departures", { stop: "Leipzig, Hauptbahnhof", modes: ["tram"], language: "en" }))).toBe("Nothing is scheduled to leave Board of x between 19:40 and 20:40.");
      expect(ops().filter((o) => o === "listStationDepartures")).toHaveLength(2);
      world([hbf, tramStop], [], (path) => (path.includes("1%3Atram") ? [d({})] : []));
      for (const args of [{ stop: "Leipzig, Hauptbahnhof" }, { stop: "Leipzig, Hauptbahnhof", modes: [] }, { stop_id: "1:db", modes: ["tram"] }]) {
        await call("get_departures", { ...args, language: "en" });
      }
      // Only the first call (modes asked by name, an empty board) searched further.
      expect(query("listStations").filter((q) => q["limit"] === "6")).toHaveLength(1);
    });
    it("a board's rejection that is no API failure is thrown, never said as an unread stop", async () => {
      const station = (id: string, d: number) => ({ id, name: `Stop ${id}`, location: { lat: 52.52, lon: 13.41 }, stopCode: `de:${id}`, eva: null, evaNumbers: [], distanceM: d, districtCode: "11000" });
      const fault = new TypeError("a fault in the server");
      const get = vi.fn(async (op: string, params: Record<string, unknown>) => {
        const meta = { attribution: [], freshness: [] };
        // An API without the proposed one-read board around a place (listStopBoards).
        if (op === "listStopBoards" || op === "listCoachDepartures") throw new ApiError("not_offered", "not offered", 404);
        if (op === "listStations") return { data: [station("1:a", 21), station("1:b", 400)], meta };
        if (op === "listStationDepartures") {
          if (params["stationId"] === "1:b") throw fault;
          return { data: { station: { id: "1:a", name: "Stop 1:a" }, window: { from: "2026-11-24T18:40:00Z", until: "2026-11-24T19:40:00Z" }, departures: [] }, meta };
        }
        throw new Error(`unexpected ${op}`);
      });
      const ctx = { tool: "get_departures", language: "en", api: { get, config: {}, within: () => ({ get }) } } as unknown as Parameters<(typeof HANDLERS)[string]>[1];
      await expect(HANDLERS["get_departures"]!({ lat: 52.52, lon: 13.41 }, ctx)).rejects.toBe(fault);
    });
    it("one board that fails is said for its stop; an empty board says until when; the others still answer", async () => {
      world([alex], [st("1:a", "de:1:a", alex.name, 21), st("1:b", "de:1:b", "U Rotes Rathaus (Berlin)", 400), st("1:c", "de:1:c", "U Klosterstr. (Berlin)", 500)], (path) => (path.includes("1%3Ab") ? "fail" : path.includes("1%3Ac") ? [] : [d({})]));
      for (const language of LANGS) {
        const lines = body(await call("get_departures", { place: "Berlin Alexanderplatz", language })).split("\n");
        expect(lines.slice(1, 7)).toEqual([
          "S+U Alexanderplatz Bhf (Berlin) (21 m) — stop_id 1:a:", language === "de" ? "  19:42 S9 → Flughafen BER, Gleis 3" : "  19:42 S9 → Flughafen BER, platform 3",
          `U Rotes Rathaus (Berlin) (${language === "de" ? "0,4" : "0.4"} km) — stop_id 1:b:`, language === "de" ? "  Abfahrten nicht gelesen." : "  departures not read.",
          `U Klosterstr. (Berlin) (${language === "de" ? "0,5" : "0.5"} km) — stop_id 1:c:`, language === "de" ? "  keine Abfahrt bis 20:40" : "  no departure until 20:40",
        ]);
        expect(textOf(await call("get_departures", { place: "Berlin Alexanderplatz", language })).split("\n").at(-1)).toBe(language === "de"
          ? "Fahrplanzeiten (Plandaten). Dieselben Haltestellen und Abfahrten zeigt die Ortsseite auf viafrei.de."
          : "Planned times (timetable). viafrei.de's place page shows the same stops and departures.");
      }
    });
    it("at most 8 stops, each board asked for 4 departures over 60 minutes", async () => {
      world([alex], Array.from({ length: 11 }, (_, i) => st(`1:s${i}`, `de:1:s${i}`, `Stop ${i} (Berlin)`, 10 * (i + 1))), () => [d({})]);
      await call("get_departures", { place: "Berlin Alexanderplatz", language: "en" });
      expect(paths("listStationDepartures")).toEqual(Array.from({ length: 8 }, (_, i) => `/v1/stations/1%3As${i}/departures`));
      expect(query("listStationDepartures")).toEqual(Array.from({ length: 8 }, () => ({ duration_min: "60", limit: "4", lang: "en" })));
    });
    it("one way in, as today's server refuses it: lat with lon, one of stop/stop_id/place/position, no board option around a place", async () => {
      const refusal = async (args: Record<string, unknown>) => { const r = await call("get_departures", args); expect(r.isError).toBe(true); return [textOf(r), (r._meta as { errorReason?: string } | undefined)?.errorReason]; };
      expect(await refusal({ place: "Berlin Alexanderplatz", limit: 5, language: "en" })).toEqual(["limit apply to one named stop. Around a place the answer is the nearest stops now with their next departures, as viafrei.de's place page shows them — leave limit out, or ask about one stop with stop or stop_id.", undefined]);
      expect((await refusal({ lat: 52.52, lon: 13.41, when: "2026-11-25T10:00:00+01:00", duration_min: 30, modes: ["bus"], language: "de" }))[0]).toMatch(/^when, duration_min, modes gelten für eine benannte Haltestelle\./u);
      expect(await refusal({ lat: 52.52, language: "en" })).toEqual(["lat and lon go together: give both, or give place instead.", "half_coordinate"]);
      expect((await refusal({ place: "Berlin", lat: 52.52, lon: 13.41, language: "en" }))[1]).toBe("place_and_coords");
      expect((await refusal({ place: "Berlin", stop: "Alexanderplatz", language: "en" }))[1]).toBe("two_ways_in");
      expect(await refusal({ stop: "Alexanderplatz", stop_id: "de:11000:900100003", language: "en" })).toEqual(["Give either stop or stop_id, not both — they can disagree.", "two_ways_in"]);
      expect(calls).toEqual([]);
      // The defaults a client fills in are not the caller's own.
      world([], [st("1:a", "de:1:a", alex.name, 21)], () => [d({})]);
      expect((await call("get_departures", { place: "Berlin Alexanderplatz", limit: 10, duration_min: 60, language: "en" })).isError).toBeFalsy();
    });
    it("a place the search misses and no stop holds: the town centre without a second search of the same words", async () => {
      world([], [st("1:a", "de:1:a", alex.name, 21)], () => [d({})]);
      const r = await call("get_departures", { place: "Berlin Nirgendwo", language: "en" });
      expect(query("resolvePlace").map((c) => c["q"])).toEqual(["Berlin Nirgendwo", "Berlin"]);
      expect(body(r).split("\n")[0]).toBe('The nearest stops around Berlin (measured from the town centre — I found no "Nirgendwo" there) (within 5 km) with their next departures until 20:40:');
    });
  });
});

/** The example's place as a town: it is a Land, which a weather watch does not take. */
const aTown = (): void => serve("listPlaces", exampleOf<{ data: object[] }>("listPlaces").data.map((p) => ({ ...p, kind: "municipality" })));
/** A point in Germany, which "no warning" is an answer for. */
const inGermany = (): void => serve("describeLocation", { ...ex<Record<string, unknown>>("describeLocation"), mayLieOutsideGermany: false });

describe("check_weather_warnings", () => {
  const w = () => legacyWarning(ex<{ warnings: Record<string, unknown>[] }>("getWeatherRisk").warnings[0]!);
  for (const language of LANGS) {
    it(`warnings (${language}): today's head with the count and the highest level, highest first; the level applied here, not asked of the API`, async () => {
      serve("getWeatherRisk", { warnings: [w(), { ...w(), headline: "Sturm", level: 3, levelName: "Stufe 3", validity: { from: null, until: null } }, { ...w(), headline: "Frost", level: 1 }] });
      const r = await call("check_weather_warnings", { ...at, min_level: 2, language });
      expect(query("getWeatherRisk")).toEqual([{ at: "52.52,13.405", lang: language }]);
      const lines = body(r).split("\n");
      expect(lines.slice(0, 3)).toEqual(language === "de"
        ? ["2 amtliche Meldungen für 52.520, 13.405, höchste Stufe 3 von 4:", "", expect.stringMatching(/^1\. Stufe 3 von 4 — Unwetterwarnung/u)]
        : ["2 official notices for 52.520, 13.405, highest level 3 of 4:", "", expect.stringMatching(/^1\. Level 3 of 4 — Unwetterwarnung/u)]);
      expect(lines.filter((l) => /^\d\. /u.test(l))).toEqual([expect.stringMatching(/^1\. .*3 /u), expect.stringMatching(/^2\. .*2 /u)]);
      expect(lines).toContain("   „Sturm“");
      expect(lines).not.toContain("   „Frost“");
    });
    it(`none (${language}): no all-clear, the look-ahead said`, async () => {
      serve("getWeatherRisk", { warnings: [] });
      inGermany();
      expect(body(await call("check_weather_warnings", { ...at, language }))).toBe(language === "de"
        ? "Für 52.520, 13.405 liegt derzeit keine amtliche Wetterwarnung des DWD vor (geprüft für jetzt und die nächsten 24 Stunden). Das ist keine Entwarnung für die weitere Strecke: Warnungen gelten je Gebiet und können kurzfristig neu herausgegeben werden."
        : "No official DWD weather warning is currently in force for 52.520, 13.405 (checked for now and the next 24 hours). That is not an all-clear for the rest of the route: warnings are issued per area and can be published at short notice.");
    });
    it(`below the level asked (${language}): how many it hid, never "none"`, async () => {
      serve("getWeatherRisk", { warnings: [{ ...w(), level: 1 }] });
      expect(body(await call("check_weather_warnings", { ...at, min_level: 3, language }))).toBe(language === "de"
        ? "Für 52.520, 13.405 liegen keine amtlichen Warnungen ab Stufe 3 vor. Es gilt aber 1 Warnung unterhalb dieser Stufe — ab Stufe 0 gefragt, wird sie angezeigt."
        : "No official warnings at level 3 or above are in force for 52.520, 13.405. 1 warning below that level is in force — asked from level 0, it is shown.");
    });
  }
  it("a DWD warnings credit is given in its summary form, once: the official text is never shown, so its Quellvermerk is not either", async () => {
    const dwd = (family: string) => ({ family, domain: "weather", text: "Quelle: Deutscher Wetterdienst", licence: "CC BY 4.0" });
    const other = { family: "dwd_road_forecast", domain: "weather", text: "Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder", licence: "CC BY 4.0" };
    inGermany();
    for (const warnings of [[w()], []]) {
      serve("getWeatherRisk", { warnings, roadForecast: [{ sourceFamily: "dwd_road_forecast", forecastFamily: "dwd_road_forecast", id: "s", name: "S", distanceM: 1, segmentType: null, positionSource: null, location: at, hours: [{ validAt: new Date(Date.now() + 3_600_000).toISOString(), runAt: new Date().toISOString(), roadCondition: 1, surfaceTempC: 3 }] }] }, { attribution: [dwd("dwd_warnings"), dwd("dwd_warnings_en"), other] });
      const r = await call("check_weather_warnings", { ...at, language: "de" });
      expect((r._meta as { attribution: string }).attribution).toBe("Datenbasis: Deutscher Wetterdienst, zusammengefasst · Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder");
      expect(textOf(r).match(/Deutscher Wetterdienst, zusammengefasst/gu)).toHaveLength(1);
    }
  });
  it("a warning that starts within the look-ahead says when it starts; one in force does not", async () => {
    // The clock pinned between the two warnings' starts (21:00 Berlin): one is in force, the other starts within
    // the look-ahead. On the real clock the answer depended on the day the suite ran.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-22T20:00:00Z"));
    onTestFinished(() => { vi.useRealTimers(); });
    for (const language of ["de", "en"] as const) {
      serve("getWeatherRisk", { warnings: [{ ...w(), inForce: false, validity: { from: "2026-11-22T21:16:00Z", until: "2026-11-23T05:16:00Z" } }, { ...w(), inForce: true, validity: { from: "2026-11-22T10:00:00Z", until: "2026-11-23T05:16:00Z" } }] });
      const valid = body(await call("check_weather_warnings", { ...at, language })).split("\n").filter((l) => /^ {3}(Gültig|Valid): /u.test(l));
      expect(valid).toEqual(language === "de"
        ? ["   Gültig: von 22.11. 22:16 bis 23.11. 06:16", "   Gültig: bis 23.11. 06:16 (seit 22.11. 11:00)"]
        : ["   Valid: from 2026-11-22 22:16 until 2026-11-23 06:16", "   Valid: until 2026-11-23 06:16 (since 2026-11-22 11:00)"]);
    }
  });
  it("a level-0 advance notice (the API's minimum is 0) is listed at min_level 0 and hidden, and counted, from level 1", async () => {
    for (const language of LANGS) {
      serve("getWeatherRisk", { warnings: [{ ...w(), level: 0, levelName: "Vorabinformation Unwetter", headline: "Vorabinformation UNWETTER vor STURM", event: "STURM" }] });
      const r = await call("check_weather_warnings", { ...at, min_level: 0, language });
      expect(query("getWeatherRisk").at(-1)).toEqual({ at: "52.52,13.405", lang: language });
      expect(body(r).split("\n").slice(0, 3)).toEqual([
        language === "de" ? "Eine amtliche Meldung für 52.520, 13.405, nur eine Vorabinformation:" : "One official notice for 52.520, 13.405, an advance notice only:",
        "",
        language === "de" ? "1. Vorabinformation Unwetter (noch keine Warnstufe) — STURM" : "1. Vorabinformation Unwetter — the DWD's own term for an advance notice; not yet a Warnstufe — Gale (STURM)",
      ]);
      expect(body(await call("check_weather_warnings", { ...at, min_level: 1, language }))).toBe(language === "de"
        ? "Für 52.520, 13.405 liegen keine amtlichen Warnungen ab Stufe 1 vor. Es gilt aber 1 Warnung unterhalb dieser Stufe — ab Stufe 0 gefragt, wird sie angezeigt."
        : "No official warnings at level 1 or above are in force for 52.520, 13.405. 1 warning below that level is in force — asked from level 0, it is shown.");
    }
  });
  it("a place is said by its name; a lone advance notice says so", async () => {
    serve("getWeatherRisk", { warnings: [{ ...w(), level: 0 }] });
    aTown();
    expect(body(await call("check_weather_warnings", { place: "Leipzig", language: "de" })).split("\n")[0]).toBe("Eine amtliche Meldung für Matfienland, nur eine Vorabinformation:");
  });
});

describe("check_weather_warnings with the next API release's text, English and road forecast", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-24T21:13:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const credit = (family: string, text: string) => ({ family, domain: "weather", publisher: text, text, licence: "GeoNutzV", licenceUrl: "https://licences.example/geonutzv", shareAlike: false, shareAlikeOffer: null, termsUrl: null });
  const credits = [credit("dwd_warnings", "Quelle: Deutscher Wetterdienst"), credit("dwd_warnings_en", "Source: Deutscher Wetterdienst (English)"), credit("dwd_road", "Glättemeldeanlagen: DWD"), credit("dwd_road_forecast", "Straßenwetter: DWD")];
  const frost = {
    ...ex<{ warnings: Record<string, unknown>[] }>("getWeatherRisk").warnings[0], headline: "Amtliche WARNUNG vor FROST", level: 1, levelName: "Stufe 1", event: "FROST", inForce: true,
    area: { name: "Stadt Hannover", cellId: "803241001" }, validity: { from: "2026-11-24T15:00:00Z", until: "2026-11-25T11:00:00Z" }, sourceFamily: "dwd_warnings",
    description: "Es tritt leichter Frost um -3 °C auf.", instruction: null, urgency: "Immediate", certainty: "Likely", unaltered: true,
    english: { headline: "Official WARNING of FROST", description: "There is a risk of frost (Level 1 of 4).", instruction: null, sourceFamily: "dwd_warnings_en", unaltered: true },
  };
  const hour = (validAt: string, roadCondition: number | null, surfaceTempC: number | null, runAt = "2026-11-24T18:00:00Z") => ({ validAt, validAtLocal: validAt, runAt, roadCondition, surfaceTempC });
  const station = (o: Record<string, unknown> = {}) => ({
    id: "10001", name: "Hannover-Süd", segmentType: 2, positionSource: null, location: { lat: 52.3, lon: 9.8 }, distanceM: 420, sourceFamily: "dwd_road", forecastFamily: "dwd_road_forecast",
    hours: [hour("2026-11-24T20:00:00Z", 2, 1.2), hour("2026-11-24T22:00:00Z", 2, 0.4), hour("2026-11-25T03:00:00Z", 4, -1.5)], ...o,
  });
  const notes = { condition: ["Die Daten der Glättemeldeanlagen stellen ungeprüfte Punktmessungen dar."], purpose: [] };
  const sources = (r: CallToolResult): unknown => meta(r)["sources"];

  it("English: the DWD's own English quoted, the CAP fields, the road forecast block, the winter-tyre line through the slippery forecast, every source credited", async () => {
    serve("getWeatherRisk", { lamp: "amber", warnings: [frost], truncated: false, roadWeather: [], roadForecast: [station()] }, { attribution: credits, notes });
    const r = await call("check_weather_warnings", { ...at, language: "en" });
    expect(body(r).split("\n")).toEqual([
      "Die Daten der Glättemeldeanlagen stellen ungeprüfte Punktmessungen dar.",
      "One official notice for 52.520, 13.405, highest level 1 of 4:",
      "",
      "1. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) — Frost (FROST)",
      "   Area: Stadt Hannover (warn cell 803241001)",
      "   Valid: until 2026-11-25 12:00 (since 2026-11-24 16:00)",
      "   The DWD's own CAP fields: urgency=Immediate, certainty=Likely",
      "   Official DWD wording in English (the DWD's own text), reproduced unaltered:",
      "   „Official WARNING of FROST“",
      "   „There is a risk of frost (Level 1 of 4).“",
      expect.stringMatching(/^ {3}For the drive: .*winter tyres|^ {3}For the drive: .*§ 2 /u),
      "",
      "DWD road-surface forecast for the nearest road-weather stations (SWSMOS/METRo model forecast, run 19:00 — not a measurement and not an official warning):",
      "- Station Hannover-Süd (bridge, 0.4 km) — forecast 23:00: damp, road surface 0.4 °C; forecast: slippery class from 2026-11-25 04:00 — hoar frost, road surface −1.5 °C.",
      "A forecast slippery class is a model forecast for that point, not an official DWD ice warning.",
      "Each line is for the station's own location, not for the whole road.",
    ]);
    expect(sources(r)).toEqual(["dwd_warnings", "dwd_warnings_en", "dwd_road", "dwd_road_forecast"]);
    expect(meta(r)["conditionNote"]).toBe("Die Daten der Glättemeldeanlagen stellen ungeprüfte Punktmessungen dar.");
    // The count, the level and the hazard are our words: the summary credit, although the official text is quoted below.
    expect(footer(r)).toMatch(/Datenbasis: Deutscher Wetterdienst, zusammengefasst \(Lizenz: GeoNutzV, /u);
    expect(footer(r)).not.toContain("Quelle: Deutscher Wetterdienst");
  });

  it("German: the official German text, the English source not credited; without a slippery forecast a FROST warning gets no winter-tyre line", async () => {
    const dry = station({ hours: [hour("2026-11-24T22:00:00Z", 1, 3.5)] });
    serve("getWeatherRisk", { lamp: "amber", warnings: [frost], truncated: false, roadWeather: [], roadForecast: [dry] }, { attribution: credits, notes });
    const r = await call("check_weather_warnings", { ...at, language: "de" });
    const lines = body(r).split("\n");
    expect(lines.slice(6, 11)).toEqual([
      "   CAP-Angaben des DWD: urgency=Immediate, certainty=Likely",
      "   Amtlicher Wortlaut des DWD, unverändert:",
      "   „Amtliche WARNUNG vor FROST“",
      "   „Es tritt leichter Frost um -3 °C auf.“",
      "   Für die Fahrt: Auf die amtlichen Hinweise achten und die Fahrweise den Verhältnissen anpassen.",
    ]);
    expect(lines).toContain("- Station Hannover-Süd (Brücke, 0,4 km) — Prognose 23:00: trocken, Fahrbahn 3,5 °C; bis 25.11. 22:13 keine Glätte-Klasse prognostiziert.");
    expect(lines.some((l) => l.startsWith("Eine prognostizierte Glätte-Klasse"))).toBe(false);
    expect(sources(r)).toEqual(["dwd_warnings", "dwd_road", "dwd_road_forecast"]);
  });

  it("English without the DWD's English: the German original under an English label, the English source not credited", async () => {
    serve("getWeatherRisk", { lamp: "amber", warnings: [{ ...frost, english: null }], truncated: false, roadWeather: [], roadForecast: [] }, { attribution: credits.filter((a) => a.family !== "dwd_warnings_en") });
    const r = await call("check_weather_warnings", { ...at, language: "en" });
    expect(body(r).split("\n").slice(6, 9)).toEqual(["   Official text of the DWD (German original, binding), reproduced unaltered:", "   „Amtliche WARNUNG vor FROST“", "   „Es tritt leichter Frost um -3 °C auf.“"]);
    expect(sources(r)).toEqual(["dwd_warnings", "dwd_road", "dwd_road_forecast"]);
  });

  it("quoted only as the API vouches for it: English not unaltered falls back to the German original; German not unaltered makes the list a summary with today's reason", async () => {
    serve("getWeatherRisk", { lamp: "amber", warnings: [{ ...frost, english: { ...frost.english, unaltered: false } }], truncated: false, roadWeather: [], roadForecast: [] }, { attribution: credits });
    expect(body(await call("check_weather_warnings", { ...at, language: "en" })).split("\n")[6]).toBe("   Official text of the DWD (German original, binding), reproduced unaltered:");
    for (const language of LANGS) {
      serve("getWeatherRisk", { lamp: "amber", warnings: [{ ...frost, unaltered: false, english: { ...frost.english, unaltered: false } }], truncated: false, roadWeather: [], roadForecast: [] }, { attribution: credits });
      const t = body(await call("check_weather_warnings", { ...at, language }));
      expect(t).not.toContain("„Amtliche WARNUNG vor FROST“");
      expect(t).toContain(language === "de" ? "Der amtliche Wortlaut wird hier nicht wiedergegeben (the stored wording no longer matches the text as published)." : "The official wording is not reproduced here (the stored wording no longer matches the text as published).");
    }
    // The English, vouched for, is quoted even when the German is not.
    serve("getWeatherRisk", { lamp: "amber", warnings: [{ ...frost, unaltered: false }], truncated: false, roadWeather: [], roadForecast: [] }, { attribution: credits });
    expect(body(await call("check_weather_warnings", { ...at, language: "en" }))).toContain("„Official WARNING of FROST“");
  });

  it("a list whose official text does not fit is a summary: no quotation, today's notice, the summary credit", async () => {
    // The German original is what a German answer quotes, so its length decides; the English one is short.
    const long = { ...frost, description: "x ".repeat(4000) };
    serve("getWeatherRisk", { lamp: "amber", warnings: [long], truncated: false, roadWeather: [], roadForecast: [] }, { attribution: credits });
    const en = await call("check_weather_warnings", { ...at, language: "en" });
    expect(body(en)).toContain("   „There is a risk of frost (Level 1 of 4).“");
    const r = await call("check_weather_warnings", { ...at, language: "de" });
    const t = body(r);
    expect(t).not.toContain("„");
    expect(t).toContain("   CAP-Angaben des DWD: urgency=Immediate, certainty=Likely");
    // Today's reason is its English phrase in both languages (renderWarnings), kept as today.
    expect(t.split("\n").at(-1)).toBe("Der amtliche Wortlaut wird hier nicht wiedergegeben (the official wording does not fit in one answer). Eine veränderte amtliche Warnung darf den Quellenvermerk des DWD nicht tragen — die Warnungen im Wortlaut stehen unter https://www.dwd.de/warnungen.");
    expect(footer(r)).toContain("Datenbasis: Deutscher Wetterdienst, zusammengefasst");
    expect(sources(r)).toEqual(["dwd_warnings", "dwd_road", "dwd_road_forecast"]);
  });

  it("a forecast run older than 24 h: one sentence, no value, and the road sources not credited; older than 4 h: the caution first", async () => {
    const old = station({ hours: [hour("2026-11-24T22:00:00Z", 1, 3.5, "2026-11-23T20:00:00Z")] });
    inGermany();
    serve("getWeatherRisk", { lamp: "green", warnings: [], truncated: false, roadWeather: [], roadForecast: [old] }, { attribution: credits.filter((a) => a.family !== "dwd_warnings_en") });
    const r = await call("check_weather_warnings", { ...at, language: "en" });
    expect(body(r).split("\n").at(-1)).toBe("DWD road-surface forecast currently unavailable: the latest forecast run held is more than 24 hours old.");
    // No warning shown: one summary credit for the DWD's warnings, none for the road forecast.
    expect(sources(r)).toEqual(["dwd_warnings"]);
    const stale = station({ hours: [hour("2026-11-24T22:00:00Z", 1, 3.5, "2026-11-24T16:00:00Z")] });
    serve("getWeatherRisk", { lamp: "green", warnings: [], truncated: false, roadWeather: [], roadForecast: [stale] }, { attribution: credits });
    const s2 = body(await call("check_weather_warnings", { ...at, language: "de" })).split("\n");
    expect(s2).toContain("Achtung, nicht aktuell: Dieser Prognoselauf (17:00) ist älter als 4 Stunden. Straßenwetter-Prognose des DWD für die nächsten Straßenwetterstationen (Modellvorhersage SWSMOS/METRo, Lauf 17:00 — keine Messung und keine amtliche Warnung):");
  });
});

describe("stations", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T00:30:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  const dep = (o: Record<string, unknown>) => ({ line: "S1", category: "S", mode: "rail", destination: "Flughafen", plannedAt: "2026-03-30T06:05:00Z", delayMin: null, cancelled: false, platform: "3", platformChanged: false, ...o });
  /** The example's board under a timetable that holds its window. */
  const board = (departures: unknown[]) => { const b = ex<{ window: object }>("listStationDepartures"); return { ...b, window: { ...b.window, timetableUntil: "2026-03-31T22:00:00Z" }, departures }; };
  const deps = [
    dep({}),
    dep({ delayMin: 4, platformChanged: true }),
    dep({ delayMin: 0, platform: null, line: null }),
    dep({ cancelled: true, delayMin: 7, line: null, category: null, destination: null }),
  ];

  for (const language of LANGS) {
    it(`get_departures by name (${language}): the station's board with delays, cancellations and platforms`, async () => {
      serve("listStationDepartures", board(deps));
      const r = await call("get_departures", { stop: "Schömpingbach", when: "2026-03-30T08:00:00+02:00", duration_min: 30, modes: ["rail", "bus"], limit: 4, language });
      expect(query("listStations")).toEqual([{ q: "Schömpingbach", limit: "20", lang: language }]);
      expect(calls.find((c) => c.operationId === "listStationDepartures")!.url.pathname).toBe("/v1/stations/1%3Ade%3A01002%3A9001/departures");
      expect(query("listStationDepartures")).toEqual([{ from: "2026-03-30T08:00:00+02:00", duration_min: "30", modes: "rail,bus", limit: "4", lang: language }]);
      await pinned("handlers", body(r));
      expect(meta(r)["sources"]).toEqual(["bkg_gvisys", "delfi_static"]);
    });
    it(`a board with more departures in its window than shown says how many more (${language})`, async () => {
      const b = ex<{ window: Record<string, unknown> }>("listStationDepartures");
      serve("listStationDepartures", { ...b, window: { ...b.window, matched: 6 }, departures: deps.slice(0, 2) });
      const lines = body(await call("get_departures", { stop: "Schömpingbach", limit: 2, language })).split("\n");
      expect(lines.at(-2)).toBe(language === "de" ? "… und 4 weitere im Fenster." : "… and 4 more in the window.");
    });
    it(`get_departures with an empty window (${language})`, async () => {
      const b = ex<{ window: Record<string, unknown> }>("listStationDepartures");
      serve("listStationDepartures", { ...b, window: { ...b.window, timetableUntil: "2026-03-31T22:00:00Z" } });
      const r = await call("get_departures", { stop: "Schömpingbach", language });
      // Today's noneInWindow, with the board's window.
      expect(body(r)).toBe(language === "de" ? "Ab Pienköckheim Nord fährt zwischen 02:00 und 03:00 planmäßig nichts ab." : "Nothing is scheduled to leave Pienköckheim Nord between 02:00 and 03:00.");
    });
    it(`get_departures, no such stop (${language})`, async () => {
      serve("listStations", []);
      expect(await call("get_departures", { stop: "Xy", language })).toEqual({ content: [{ type: "text", text: language === "de" ? 'Die Haltestelle "Xy" kenne ich nicht. Bitte den Namen so nennen, wie er am Schild steht, am besten mit Ort (z. B. "Fulda Bahnhof", "München, Marienplatz").' : 'I do not know a stop called "Xy". Please give the name as it appears on the sign, ideally with its town (e.g. "Fulda Bahnhof", "München, Marienplatz").' }], isError: true, _meta: { errorCode: "not_found" } });
    });
  }

  it("get_departures by stop id asks the code, not the name", async () => {
    await call("get_departures", { stop_id: "8001001", language: "en" });
    expect(query("listStations")).toEqual([{ code: "8001001", limit: "1", lang: "en" }]);
  });

  for (const tool of ["check_station_facilities", "describe_station"]) {
    it(`${tool} with no station asks which one, in today's words, and searches nothing`, async () => {
      const de = await call(tool, { language: "de" });
      expect(de).toEqual({ content: [{ type: "text", text: 'Bitte station (Bahnhofsname als Freitext) oder eva_no angeben. Hat die Person keinen Bahnhof genannt, bitte fragen, welchen. Zum Beispiel {"station": "Hannover Hbf"}.' }], isError: true, _meta: { errorCode: "invalid_input" } });
      const en = await call(tool, { language: "en" });
      expect(textOf(en)).toBe('Give a station name (free text) or an eva_no. If the person named no station, ask which one. For example {"station": "Hannover Hbf"}.');
      expect(query("listStations")).toEqual([]);
    });
  }

  it("get_departures with only a place or a position: no empty station search (the API refuses one), the stop nearest it", async () => {
    mockServer.use(handlerFor("listStopBoards", () => problem(404, "not-found")));
    const r = await call("get_departures", { place: "Leipzig", language: "de" });
    expect(r.isError).not.toBe(true);
    expect(query("listStations")).toEqual([{ at: expect.stringMatching(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/u) as string, radius_m: "5000", limit: "40", lang: "de" }]);
    await call("get_departures", { lat: 52.5, lon: 13.4, language: "en" });
    expect(query("listStations").slice(-1)).toEqual([{ at: "52.5,13.4", radius_m: "5000", limit: "40", lang: "en" }]);
  });

  for (const language of LANGS) {
    it(`check_station_facilities (${language}): counts, then what is not working`, async () => {
      const d = ex<{ facilities: Record<string, unknown>[] }>("listStationFacilities");
      serve("listStationFacilities", { ...d, counts: { active: 3, inactive: 1, unknown: 1 }, facilities: [{ ...d.facilities[0], state: "active" }, { ...d.facilities[0], kind: "elevator", state: "inactive" }, { ...d.facilities[1], position: null }] });
      const r = await call("check_station_facilities", { eva_no: "8001001", facility: "elevator", limit: 5, language });
      expect(query("listStations")).toEqual([{ code: "8001001", limit: "1", railway: "true", lang: language }]);
      expect(query("listStationFacilities")).toEqual([{ kind: "elevator", limit: "5", lang: language }]);
      await pinned("handlers", body(r));
    });
    it(`check_station_facilities and describe_station, no such station (${language})`, async () => {
      serve("listStations", []);
      expect(await call("check_station_facilities", { station: "Xy", language })).toEqual({ content: [{ type: "text", text: language === "de" ? 'Einen Bahnhof oder eine Haltestelle "Xy" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof oder an der Haltestelle steht, mit der Stadt (z. B. "Köln Hbf", "Stuttgart Charlottenplatz").' : 'I do not know a station or stop called "Xy". Please give the name as it appears at the station or stop, with the city (e.g. "Köln Hbf", "Stuttgart Charlottenplatz").' }], isError: true, _meta: { errorCode: "not_found" } });
      expect(await call("describe_station", { station: "Xy", language })).toEqual({ content: [{ type: "text", text: language === "de" ? 'Den Bahnhof "Xy" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof steht (z. B. "Köln Hbf").' : 'I do not know a station called "Xy". Please give the name as it appears at the station (e.g. "Köln Hbf").' }], isError: true, _meta: { errorCode: "not_found" } });
      expect(await call("describe_station", { eva_no: "8000207", language })).toEqual({ content: [{ type: "text", text: language === "de" ? "Zu EVA 8000207 halten wir keinen Bahnhofseintrag. Aufzüge: check_station_facilities; Abfahrten: get_train_departures." : "We hold no station record for EVA 8000207. Lifts: check_station_facilities; departures: get_train_departures." }], isError: true, _meta: { errorCode: "not_found" } });
    });
    it(`describe_station (${language}): position, lifts and escalators, the next departures`, async () => {
      mockServer.use(handlerFor("getStationPage", () => problem(404, "not-found"))); // no page: the facilities and the board are read
      serve("listStationDepartures", board(deps.slice(0, 2)));
      const r = await call("describe_station", { station: "Schömpingbach Hbf", language });
      expect(query("listStationDepartures")).toEqual([{ limit: "10", lang: language }]);
      await pinned("handlers", body(r));
    });
  }

  it("check_station_facilities with any facility asks every kind", async () => {
    await call("check_station_facilities", { station: "Schömpingbach Hbf", facility: "any", language: "en" });
    expect(query("listStationFacilities")).toEqual([{ limit: "20", lang: "en" }]);
  });

  describe("check_station_facilities in today's words", () => {
    const unit = (id: string, kind: string, position: string | null, state: string) => ({ id, kind, position, state, sourceFamily: "fasta" });
    const facilities = (list: ReturnType<typeof unit>[]) => ({ station: { name: "Schömpingbach Hbf" }, facilities: list,
      counts: { active: list.filter((f) => f.state === "active").length, inactive: list.filter((f) => f.state === "inactive").length, unknown: list.filter((f) => f.state !== "active" && f.state !== "inactive").length } });
    const text = async (args: Record<string, unknown>) => body(await call("check_station_facilities", { station: "Schömpingbach Hbf", ...args }));
    it("a stop that is no DB station (prod: Stuttgart Charlottenplatz): known as a stop, its lifts said where published, else out of coverage", async () => {
      // The railway search knows no DB station of that name; the stop search answers the urban rail stop.
      const stop = { ...ex<{ location: { lat: number; lon: number } }[]>("listStations")[0]!, id: "stop-charlottenplatz", name: "Charlottenplatz", eva: null, evaNumbers: [], modes: ["tram"] };
      mockServer.use(handlerFor("listStations", (u) => HttpResponse.json({ ...exampleOf<Body>("listStations"), data: u.searchParams.get("railway") === "true" ? [] : [stop] })));
      gazetteer([placeRow("Stuttgart Charlottenplatz", "station_area", stop.location.lat, stop.location.lon)]);
      serve("listStationFacilities", facilities([]));
      const en = await call("check_station_facilities", { station: "Stuttgart Charlottenplatz", language: "en" });
      expect(en.isError).toBe(true);
      // The name the person asked is echoed, as every refusal of a name does, not the register's shorter one.
      expect(body(en)).toBe('I know "Stuttgart Charlottenplatz" as a stop, but not as a DB station, and no lift or escalator status is published for this stop. Its step-free platforms, where surveyed: describe_station.');
      expect(en._meta).toMatchObject({ errorCode: "out_of_coverage" });
      expect(query("listStations")).toEqual([{ q: "Stuttgart Charlottenplatz", limit: "20", railway: "true", lang: "en" }, { q: "Stuttgart Charlottenplatz", at: `${stop.location.lat},${stop.location.lon}`, radius_m: "1000", limit: "10", railway: "true", lang: "en" }, { q: "Stuttgart Charlottenplatz", limit: "20", lang: "en" }]);
      // Both searches need what the text names; it is asked once.
      expect(query("resolvePlace")).toHaveLength(1);
      expect(query("listStationFacilities")).toEqual([{ limit: "20", lang: "en" }]);
      expect(calls.find((c) => c.operationId === "listStationFacilities")?.url.pathname).toContain(encodeURIComponent("stop-charlottenplatz"));
      mockServer.use(handlerFor("listStationFacilities", () => problem(404, "not-found")));
      expect(body(await call("check_station_facilities", { station: "Stuttgart Charlottenplatz", language: "de" }))).toBe("„Stuttgart Charlottenplatz“ kenne ich als Haltestelle, aber nicht als Bahnhof der DB, und für diese Haltestelle wird kein Zustand von Aufzügen und Fahrtreppen veröffentlicht. Ihre stufenfreien Steige, wo erhoben: describe_station.");
      // A stop whose lifts the API does publish: they are said as a station's are.
      serve("listStationFacilities", facilities([unit("7", "elevator", "zu Gleis 1", "inactive")]));
      const known = await call("check_station_facilities", { station: "Stuttgart Charlottenplatz", language: "en" });
      expect(known.isError).not.toBe(true);
      expect(body(known)).toMatch(/^1 of 1 reported facilities at Schömpingbach Hbf /u);
    });
    it("every unit in service, one name twice told apart by its number (the equipment number, without the API's id prefix), and a list cut at the limit", async () => {
      serve("listStationFacilities", facilities([unit("fasta:10", "elevator", "zu Gleis 1", "active"), unit("equipment:11", "elevator", "zu Gleis 1", "active"), unit("12", "escalator", "Westseite", "active")]));
      expect(await text({ limit: 2, language: "de" })).toBe([
        "In Schömpingbach Hbf sind alle 3 gemeldeten Anlagen in Betrieb. Gezählt sind die Anlagen, die die Bahn für diesen Bahnhof meldet. Aufzüge an Haltestellen städtischer Verkehrsbetriebe (Straßenbahn, Stadtbahn, U-Bahn) sind darin nicht enthalten — dazu liegen mir für diesen Bahnhof keine Live-Daten vor. Ebenen und Gleise laut diesen Einträgen: Gleis 1. Ob eine Ebene, die diese Einträge nicht nennen, etwa ein S-Bahn-Tunnel, Anlagen hat, geht daraus nicht hervor.",
        "Fahrtreppe Westseite: in Betrieb", "Aufzug zu Gleis 1 (Anlage 10): in Betrieb", "… und 1 weitere.",
      ].join("\n"));
    });
    it("none with a known status: not that they are out of service; DB's German names in English, or quoted", async () => {
      serve("listStationFacilities", facilities([unit("10", "elevator", "zu Gleis 3/4 - Südsteg", "unknown"), unit("11", "escalator", "neben dem Kiosk", "unknown")]));
      expect(await text({ language: "en" })).toBe([
        "I cannot say whether the 2 reported facilities at Schömpingbach Hbf are in service — that does not mean they are out of service. DB reports no status for 2 facilities. Counted are the facilities DB reports for this station. Lifts at stops of the city's transport operator (tram, light rail, underground) are not included — I hold no live data on them for this station. Levels and platforms these entries name: platform 3/4. Whether a level these entries do not name, such as an S-Bahn tunnel, has any is not known from them.",
        'Escalator Provider text (German): "neben dem Kiosk": status unknown', "Lift to platform 3/4 - south footbridge: status unknown",
      ].join("\n"));
    });
    it("some in service and the rest unknown: of the known ones", async () => {
      serve("listStationFacilities", facilities([unit("10", "elevator", null, "active"), unit("11", "elevator", null, "unknown")]));
      expect((await text({ language: "de" })).split("\n")[0]).toMatch(/^In Schömpingbach Hbf ist 1 von 1 gemeldeten Anlagen mit bekanntem Status in Betrieb\. Bei 1 Anlage meldet die Bahn keinen Status\. /u);
    });
    for (const language of LANGS) {
      it(`DB lists none (${language}): what the data lists, never what the station has; a kind asked names the others`, async () => {
        serve("listStationFacilities", facilities([]));
        expect(await text({ language })).toBe(language === "de"
          ? "In den Aufzugs- und Fahrtreppendaten der Bahn ist für Schömpingbach Hbf weder ein Aufzug noch eine Fahrtreppe verzeichnet. Ob es dort Anlagen gibt, die die Bahn nicht führt, kann ich daraus nicht sagen."
          : "DB's lift and escalator data lists neither a lift nor an escalator for Schömpingbach Hbf. Whether the station has equipment DB does not list, I cannot tell from this.");
        mockServer.use(handlerFor("listStationFacilities", (u) => HttpResponse.json({ ...exampleOf<Body>("listStationFacilities"),
          data: facilities(u.searchParams.get("kind") === null ? [unit("1", "escalator", null, "active"), unit("2", "escalator", null, "active")] : []) })));
        expect(await text({ facility: "elevator", language })).toBe(language === "de"
          ? "In den Aufzugs- und Fahrtreppendaten der Bahn ist für Schömpingbach Hbf kein Aufzug verzeichnet, nur 2 Fahrtreppen. Ob es dort einen Aufzug gibt, den die Bahn nicht führt, kann ich daraus nicht sagen."
          : "DB's lift and escalator data lists no lift for Schömpingbach Hbf, only 2 escalators. Whether the station has a lift DB does not list, I cannot tell from this.");
        expect(query("listStationFacilities").slice(-2)).toEqual([{ kind: "elevator", limit: "20", lang: language }, { limit: "50", lang: language }]);
      });
    }
  });

  it("describe_station lists the lifts out of service first, then by kind and track, a unit without a place said so", async () => {
    mockServer.use(handlerFor("getStationPage", () => problem(404, "not-found"))); // no page: the facilities and the board are read
    const f = (id: string, kind: string, position: string | null, state: string) => ({ id, kind, position, state, sourceFamily: "fasta" });
    serve("listStationFacilities", { station: { name: "Schömpingbach Hbf" }, counts: { active: 2, inactive: 1, unknown: 1 },
      facilities: [f("1", "elevator", "zu Gleis 2", "active"), f("2", "escalator", "Westseite", "unknown"), f("3", "elevator", "zu Gleis 1", "active"), f("4", "escalator", "zu Gleis 9", "inactive")] });
    const text = body(await call("describe_station", { station: "Schömpingbach Hbf", departures: 0, language: "en" })).split("\n");
    expect(text.slice(4, 8)).toEqual(["- Escalator (Platform 9): out of service", "- Escalator (no location given): state unknown", "- Lift (Platform 1): in service", "- Lift (Platform 2): in service"]);
  });

  it("describe_station with no departures asked reads no board", async () => {
    mockServer.use(handlerFor("getStationPage", () => problem(404, "not-found"))); // no page: the facilities and the board are read
    const r = await call("describe_station", { station: "Schömpingbach Hbf", departures: 0, language: "en" });
    expect(ops().sort()).toEqual(["getStationPage", "listStationFacilities", "listStations"]);
    expect(body(r)).toBe([
      "Schömpingbach Hbf", "Schleswig-Holstein · EVA 8001001", "",
      "Lifts and escalators (As of 01:52):", "- Escalator to platform 1: state unknown", "- Escalator to platform 2: state unknown", "",
      "Parking and charging:", "- Car parks and charging points nearby: find_parking or find_charging_station with lat 48.38815, lon 7.51821.",
    ].join("\n"));
    calls.length = 0;
    mockServer.use(handlerFor("getStationPage", () => problem(404, "not-found")));
    await call("describe_station", { station: "Schömpingbach Hbf", departures: 2, language: "en" });
    expect(query("listStationDepartures")).toEqual([{ limit: "2", lang: "en" }]);
  });
});

describe("watch_situation and stop_watch", () => {
  for (const language of LANGS) {
    it(`a watch (${language}): today's sentence, the condition sent as JSON and said back with its defaults, the watch service's credit`, async () => {
      atMoment("2026-04-01T10:00:00Z");
      const w = ex<Record<string, unknown>>("getWatch");
      serve("getWatch", { ...w, kind: "road", key: "A1", condition: { event: "any", events: ["restrictions", "jams"] }, note: null, situations: [situation({ road: "A1", headline: "Stau" })] });
      const r = await call("watch_situation", { kind: "road", key: "A1", request: "jams", hours: 2, until: "2026-03-30T05:00:00+02:00", condition: { event: "any" }, language });
      expect(query("getWatch")).toEqual([{ kind: "road", target: "A1", request: "jams", hours: "2", until: "2026-03-30T05:00:00+02:00", condition: '{"event":"any"}', lang: language }]);
      const [line, , credit] = textOf(r).split("\n");
      expect(line).toBe(language === "de"
        ? "Ich beobachte die Straße A1 und melde mich hier. Bedingung: wenn eine Sperrung oder Einschränkung oder ein Stau (gemeldet von der Autobahn GmbH oder der Polizei) neu auftritt, aufgehoben wird oder sich auflöst. Läuft bis 30.03. 05:00. 1 von 10 Beobachtungen dieser Sitzung belegt. Nur in diesem Chat: Ich kann keine E-Mail, keine Nachricht und keinen Alarm außerhalb dieses Gesprächs schicken. Wenn die Sitzung endet, endet die Beobachtung. Zum Beenden: stop_watch mit viafrei://watch/1."
        : "I am watching road A1 and will tell you here. Condition: when a closure or restriction or a jam (reported by the Autobahn GmbH or the police) appears, is lifted or clears. It runs until 2026-03-30 05:00. 1 of 10 watches in use for this session. In this chat only: I cannot send an e-mail, a message or any alert outside this conversation. When the session ends, the watch ends with it. To end it: stop_watch with viafrei://watch/1.");
      expect(credit).toMatch(new RegExp(`^${language === "de" ? "Quelle" : "Source"}: Beobachtung: ViaFrei, eigener Dienst`, "u"));
      expect(r.structuredContent).toMatchObject({ uri: "viafrei://watch/1", watchId: 1, kind: "road", key: "A1", condition: { event: "any", events: ["restrictions", "jams"] }, expiresAt: "2026-03-30T03:00:00.000Z", openWatches: 1, maxWatches: 10, scope: "session", externalChannels: false });
      expect((r._meta as Record<string, unknown>)["conditionNote"]).toBeUndefined();
    });
    it(`a road watch on a word with no digit, or a condition key the kind does not take, is refused before anything is read (${language})`, async () => {
      const r = await call("watch_situation", { kind: "road", key: "Leipzig", language });
      expect(r.isError).toBe(true);
      expect(textOf(r)).toBe(language === "de"
        ? "„Leipzig“ ist keine Straßennummer — eine road-Beobachtung braucht eine wie „A7“ oder „B5“. Für einen Ort: kind „place“ mit key „Leipzig“. Keine Beobachtung geöffnet."
        : '"Leipzig" is not a road number — a road watch needs one such as "A7" or "B5". For a town use kind "place" with key "Leipzig". No watch was opened.');
      const c = await call("watch_situation", { kind: "place", key: "Leipzig", condition: { delay_min: 5, radius_km: 3 }, language });
      expect(textOf(c)).toBe(language === "de"
        ? "condition „delay_min“ passt nicht zu einer Beobachtung der Art „place“ — diese Art nimmt: radius_km. Keine Beobachtung geöffnet."
        : 'condition "delay_min" does not fit a "place" watch — that kind takes: radius_km. No watch was opened.');
      expect(calls).toEqual([]);
      // A road number has a digit, and a key the kind takes is no error.
      serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "road", key: "B5" });
      expect((await call("watch_situation", { kind: "road", key: "B 5", condition: { event: "reopen" }, language })).isError).toBeFalsy();
    });
    it(`a watch without kind or key (${language}) is refused by the schema before the API is asked`, async () => {
      for (const [args, issue] of [
        [{ kind: "road" }, "Invalid input: expected string, received undefined at key"],
        [{ key: "A1" }, 'Invalid option: expected one of "road"|"station"|"region"|"place"|"weather"|"charger" at kind'],
      ] as const) {
        const r = await call("watch_situation", { ...args, language });
        expect(r.isError).toBe(true);
        expect(textOf(r)).toBe(`MCP error -32602: Input validation error: Invalid arguments for tool watch_situation: ${issue}`);
      }
      expect(calls).toHaveLength(0);
    });
  }

  it("the slots count the watches open now, not the id; the condition the platform applied is given with its defaults", async () => {
    const { client, close } = await connect();
    try {
      serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), condition: { event: "any" }, note: null });
      await client.callTool({ name: "watch_situation", arguments: { kind: "road", key: "A1", language: "de" } });
      await client.callTool({ name: "watch_situation", arguments: { kind: "road", key: "A2", language: "de" } });
      await client.callTool({ name: "stop_watch", arguments: { watch_id: 1, language: "de" } });
      const r = (await client.callTool({ name: "watch_situation", arguments: { kind: "road", key: "A3", language: "de" } })) as CallToolResult;
      expect(textOf(r)).toContain(" 2 von 10 Beobachtungen dieser Sitzung belegt. ");
      expect(textOf(r)).toContain("Zum Beenden: stop_watch mit viafrei://watch/3.");
      expect(r.structuredContent).toMatchObject({ watchId: 3, openWatches: 2, condition: { event: "any", events: ["restrictions"] } });
    } finally {
      await close();
    }
  });

  it("stop_watch finds a watch by uri or by kind and key; an unknown one is an error", async () => {
    const { client, close } = await connect();
    try {
      const uri = ex<{ uri: string }>("getWatch").uri;
      await client.callTool({ name: "watch_situation", arguments: { kind: "road", key: "A1", language: "en" } });
      await client.callTool({ name: "watch_situation", arguments: { kind: "road", key: "A2", language: "de" } });
      const byUri = (await client.callTool({ name: "stop_watch", arguments: { uri, language: "de" } })) as CallToolResult;
      expect(textOf(byUri).split("\n")[0]).toBe("Beobachtung beendet: viafrei://watch/1. Ich melde mich dazu nicht mehr.");
      expect(byUri.isError).toBeUndefined();
      const byKey = (await client.callTool({ name: "stop_watch", arguments: { kind: "road", key: "A103", language: "en" } })) as CallToolResult;
      expect(textOf(byKey).split("\n")[0]).toBe("Watch ended: road A103 (viafrei://watch/2). You will hear nothing further about it.");
      for (const language of LANGS) {
        const gone = (await client.callTool({ name: "stop_watch", arguments: { watch_id: 1, language } })) as CallToolResult;
        expect(gone.isError).toBeUndefined();
        expect(textOf(gone).split("\n")[0]).toBe(language === "de"
          ? "Zu viafrei://watch/1 läuft in dieser Sitzung keine Beobachtung — entweder ist sie schon beendet oder abgelaufen, oder diese Nummer gehört nicht zu diesem Gespräch. Die offenen Beobachtungen stehen in viafrei://watches."
          : "There is no watch at viafrei://watch/1 in this session — it has already been stopped or has expired, or that number belongs to a different conversation. viafrei://watches lists the open ones.");
      }
      const none = (await client.callTool({ name: "stop_watch", arguments: { kind: "road", key: "A9", language: "en" } })) as CallToolResult;
      expect(none.isError).toBeUndefined();
      expect(textOf(none).split("\n")[0]).toBe("No watch on that is running in this session — none is open at all, so there is nothing to stop. A watch belongs to the session it was opened in: if the connection has been re-opened since, it expired with the old session and reports nothing more.");
      expect(none.structuredContent).toMatchObject({ stopped: false, scope: "session", matched: 0, candidates: [] });
    } finally {
      await close();
    }
  });
});

describe("the credit footer and _meta of a tool answer", () => {
  it("names the sources, the licence and the data time in Berlin", async () => {
    atMoment("2026-04-01T10:00:00Z");
    const r = await call("find_cheapest_fuel", { ...at, language: "de" });
    // The data time is today's: the oldest price observation ranked (oldestObservedAt), not the feed's last write.
    expect(footer(r)).toBe("Quelle: Synthetic data from family gamma, licence CC BY 4.0. (https://gamma.example/terms/tankerkoenig_gamma; Lizenz: CC BY 4.0, https://licences.example/cc-by-4-0) · Stand 30.03. 02:00");
    expect(meta(r)).toEqual({
      attribution: "Synthetic data from family gamma, licence CC BY 4.0. (https://gamma.example/terms/tankerkoenig_gamma; Lizenz: CC BY 4.0, https://licences.example/cc-by-4-0)",
      license: "CC BY 4.0",
      licenses: { tankerkoenig_gamma: "CC BY 4.0" },
      asOf: "2026-03-30T00:00:00Z",
      asOfLocal: "30.03.2026, 02:00",
      sources: ["tankerkoenig_gamma"],
      // A Tankerkönig feed by the register's id, whatever the API calls it: the id a licence rule (viafrei.de's cards) refuses.
      registerSources: ["tankerkoenig"],
      purposeNote: "Nur zur Information von Verbraucherinnen und Verbrauchern (synthetisch).",
    });
  });

  it("a place found by name credits the place search's row after the answer's own, and never moves the data time; coordinates credit nothing more", async () => {
    atMoment("2026-04-01T10:00:00Z");
    const place = { family: "gazetteer_x", text: "Ortsdaten: Gazetteer X", licence: "CC BY 4.0", shareAlike: false };
    // Of the candidates' credits only the picked row's family is said: the other candidate's source is not.
    const other = { family: "gazetteer_y", text: "Ortsdaten: Gazetteer Y", licence: "CC BY 4.0", shareAlike: false };
    const rows = ex<{ sourceFamily: string }[]>("listPlaces");
    serve("listPlaces", [{ ...rows[0], sourceFamily: "gazetteer_x" }, { ...rows[0], name: "Kölnhausen", sourceFamily: "gazetteer_y" }], { attribution: [place, other], asOf: "2020-01-01T00:00:00Z" });
    const named = await call("find_cheapest_fuel", { place: "Köln", language: "de" });
    expect(footer(named)).toBe("Quelle: Synthetic data from family gamma, licence CC BY 4.0. (https://gamma.example/terms/tankerkoenig_gamma; Lizenz: CC BY 4.0, https://licences.example/cc-by-4-0) · Ortsdaten: Gazetteer X · Stand 30.03. 02:00");
    expect(meta(named)["sources"]).toEqual(["tankerkoenig_gamma", "gazetteer_x"]);
    expect(meta(named)["asOf"]).toBe("2026-03-30T00:00:00Z");
    expect(footer(await call("find_cheapest_fuel", { ...at, language: "de" }))).toBe("Quelle: Synthetic data from family gamma, licence CC BY 4.0. (https://gamma.example/terms/tankerkoenig_gamma; Lizenz: CC BY 4.0, https://licences.example/cc-by-4-0) · Stand 30.03. 02:00");
  });

  it("the gap list names a tool, a case and the operation it needs, for each gap", () => {
    expect(GAPS.map((g) => g.tool)).toEqual(["*", "find_roadworks_ahead", "watch_situation"]);
    for (const g of GAPS) expect(g.case.length * g.needs.length).toBeGreaterThan(0);
  });
});

describe("a missing or unknown place, in today's words per tool", () => {
  it("weather (de) without a place and the fuel search (en) with an unknown one", async () => {
    expect(await call("check_weather_warnings", { language: "de" })).toEqual({
      content: [{ type: "text", text: 'Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, "36037 Fulda") als place übergeben oder den Standort als lat+lon — zum Beispiel {"place": "Fulda"} oder {"lat": 50.55, "lon": 9.68}.' }],
      isError: true,
      _meta: { errorCode: "invalid_input", errorReason: "place_missing" },
    });
    serve("listPlaces", []);
    expect(await call("find_cheapest_fuel", { place: "Nirgendwo", language: "en" })).toEqual({
      content: [{ type: "text", text: 'I do not know "Nirgendwo". Name a town, a district or a stop — or pass lat/lon.' }],
      isError: true,
      _meta: { errorCode: "not_found" },
    });
  });

  it("a region-only tool takes no place: check_autobahn_traffic with a place is asked for a road, the API not at all", async () => {
    const r = await call("check_autobahn_traffic", { place: "Kassel", language: "en" });
    expect(r._meta).toEqual({ errorCode: "invalid_input", errorReason: "place_missing" });
    expect(calls).toHaveLength(0);
  });

  it("get_departures with nothing to go by asks for a stop, the API not at all", async () => {
    const r = await call("get_departures", { language: "en" });
    expect(textOf(r)).toBe('Give a stop name (free text) or a stop_id from an earlier result — or a place (or lat+lon) for the nearest stops around it. If the person named none, ask which stop, or where: a town or their position. For example {"stop": "Köln Hbf"} or {"place": "Fulda"}.');
    expect(calls).toHaveLength(0);
  });
});

describe("stop_watch in today's words: by number, uri or subject, among this session's watches only", () => {
  const first = (r: unknown): string => textOf(r as CallToolResult).split("\n")[0]!;
  const open = async (client: Awaited<ReturnType<typeof connect>>["client"], kind: string, key: string, stored: string) => {
    serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind, key: stored });
    await client.callTool({ name: "watch_situation", arguments: { kind, key, language: "de" } });
  };
  const stop = async (client: Awaited<ReturnType<typeof connect>>["client"], args: Record<string, unknown>) =>
    (await client.callTool({ name: "stop_watch", arguments: args })) as CallToolResult;

  it("names nothing, both an id and a subject, both an id and a uri, or no watch address: refused as before, nothing stopped", async () => {
    const { client, close } = await connect();
    try {
      await open(client, "road", "A1", "A1");
      for (const [args, text] of [
        [{ language: "de" }, "Bitte die Beobachtung nennen, die beendet werden soll: `watch_id` (die Nummer), `uri` (\"viafrei://watch/12\") oder ihren Gegenstand als `kind` und/oder `key` (\"A8\"). viafrei://watches listet die offenen Beobachtungen dieser Sitzung."],
        [{ watch_id: 1, key: "A1", language: "en" }, "Give either the watch's id (`watch_id` or `uri`) or its subject (`kind`/`key`), not both — if they disagree I would be stopping a watch nobody named."],
        [{ watch_id: 1, uri: "viafrei://watch/1", language: "en" }, "Give either `watch_id` or `uri`, not both — if they disagree I would be stopping a watch nobody named."],
        [{ uri: "https://alpha.example/1", language: "de" }, "Das ist keine Beobachtungs-Adresse. Erwartet wird \"viafrei://watch/12\" oder die Nummer in `watch_id`."],
      ] as const) {
        const r = await stop(client, args);
        expect(r.isError).toBe(true);
        expect(textOf(r)).toBe(text);
      }
      expect(JSON.parse(((await client.readResource({ uri: "viafrei://watches" })).contents[0] as { text: string }).text)).toHaveLength(1);
    } finally {
      await close();
    }
  });

  it("a road in another spelling is the same subject; nothing matching lists what is open, with its credit", async () => {
    const { client, close } = await connect();
    try {
      await open(client, "road", "A7", "A7");
      await open(client, "place", "Fulda", "48.24375,7.01625");
      const none = await stop(client, { kind: "road", key: "A9", language: "de" });
      expect(first(none)).toBe("Dazu läuft in dieser Sitzung keine Beobachtung. Offen sind: watch_id 1 (viafrei://watch/1) für die Straße A7; watch_id 2 (viafrei://watch/2) für den Ort 48.24375,7.01625. Zum Beenden einer davon: stop_watch mit ihrer watch_id.");
      expect(textOf(none)).toMatch(/\n\nQuelle: Beobachtung: ViaFrei, eigener Dienst — jede Meldung nennt die Quelle der Daten, die sie ausgelöst haben \/ Watch: ViaFrei, our own service — every report names the source of the data behind it \(https:\/\/viafrei\.de\) · Stand /u);
      expect(none.structuredContent).toMatchObject({ stopped: false, matched: 0, candidates: [{ watchId: 1, kind: "road", key: "A7" }, { watchId: 2, kind: "place" }], license: "ViaFrei service metadata (no provider data)" });
      const road = await stop(client, { key: "a 07", language: "de" });
      expect(first(road)).toBe("Beobachtung für die Straße A7 beendet (viafrei://watch/1). Ich melde mich dazu nicht mehr.");
      expect(road.structuredContent).toMatchObject({ watchId: 1, stopped: true, matched: 1, matchedBy: "subject" });
      const place = await stop(client, { key: "fulda", language: "en" });
      expect(first(place)).toBe("Watch ended: place 48.24375,7.01625 (viafrei://watch/2). You will hear nothing further about it.");
      aTown();
      await open(client, "weather", "Dresden", "805083000");
      expect(first(await stop(client, { key: "dresden", language: "de" }))).toBe("Beobachtung für die Wetterlage für 805083000 beendet (viafrei://watch/3). Ich melde mich dazu nicht mehr.");
    } finally {
      await close();
    }
  });

  it("a station named another way is resolved as watch_situation resolved it; an id-keyed kind alone stops the only one, never one of several", async () => {
    const { client, close } = await connect();
    try {
      await open(client, "station", "8001001", "1:de:01002:9001");
      const resolved = await stop(client, { kind: "station", key: "Schömpingbach Hauptbahnhof", language: "en" });
      expect(first(resolved)).toBe("Watch ended: stop 1:de:01002:9001 (viafrei://watch/1). You will hear nothing further about it.");
      expect(resolved.structuredContent).toMatchObject({ matchedBy: "resolved" });
      await open(client, "charger", "site-1", "site-1");
      serve("listStations", []);
      const kindOnly = await stop(client, { kind: "charger", key: "Regensburg", language: "de" });
      expect(first(kindOnly)).toBe('Keine offene Beobachtung trägt den Schlüssel "Regensburg"; die einzige offene dieser Art ist die Beobachtung für den Ladestandort site-1 (viafrei://watch/2), deshalb habe ich sie beendet. Ich melde mich dazu nicht mehr.');
      expect(kindOnly.structuredContent).toMatchObject({ matchedBy: "kind" });
      await open(client, "charger", "site-3", "site-3");
      await open(client, "charger", "site-4", "site-4");
      const several = await stop(client, { kind: "charger", key: "Ulm", language: "en" });
      expect(first(several)).toBe('No open watch has the key "Ulm", and several of that kind are open, so I have stopped none: watch_id 3 (viafrei://watch/3) on charging site site-3; watch_id 4 (viafrei://watch/4) on charging site site-4. Choose one and call stop_watch with its watch_id.');
      const both = await stop(client, { kind: "charger", language: "de" });
      expect(first(both)).toBe("Dazu passen mehrere Beobachtungen, deshalb habe ich keine beendet: watch_id 3 (viafrei://watch/3) für den Ladestandort site-3; watch_id 4 (viafrei://watch/4) für den Ladestandort site-4. Bitte eine wählen und stop_watch mit ihrer watch_id aufrufen.");
      await open(client, "road", "A8", "A8");
      expect(first(await stop(client, { kind: "road", key: "A9", language: "en" }))).toMatch(/^No watch on that is running in this session\. Open are: /u);
    } finally {
      await close();
    }
  });
});

describe("watch_situation's answer: the condition said back, what a name became, a note said first", () => {
  it("each kind's condition with its defaults filled in; a number in German with a comma", () => {
    const de = (kind: string, c?: Record<string, unknown>) => conditionSentence(kind, c, "de");
    expect([
      de("road"), de("road", { event: "reopen" }), de("road", { event: "reopen", events: ["jams"] }), de("station"), de("region", { late_share: 0.125 }), de("place", { radius_km: 2.5 }), de("weather", { min_level: 3 }), de("charger"), de("charger", { point_id: "7" }),
    ]).toEqual([
      "Bedingung: wenn eine Sperrung oder Einschränkung neu auftritt oder aufgehoben wird.",
      "Bedingung: nur wenn eine Sperrung oder Einschränkung aufgehoben wird.",
      "Bedingung: nur wenn ein Stau (gemeldet von der Autobahn GmbH oder der Polizei) aufgehoben wird oder sich auflöst.",
      "Bedingung: Abfahrten mit 10 Minuten Verspätung oder mehr.",
      "Bedingung: mindestens 12,5 % der beobachteten Fahrten mit 5 Minuten Verspätung oder mehr, bei mindestens 10 Fahrten.",
      "Bedingung: neue Sperrungen oder Einschränkungen im Umkreis von 2,5 km.",
      "Bedingung: amtliche DWD-Warnungen ab Warnstufe 3.",
      "Bedingung: wenn ein Ladepunkt des Standorts frei wird.",
      "Bedingung: wenn der Ladepunkt 7 frei wird.",
    ]);
    expect([conditionSentence("weather", { min_level: 0 }, "de"), conditionSentence("weather", { min_level: 0 }, "en")]).toEqual([
      "Bedingung: amtliche DWD-Warnungen ab Warnstufe 0.", "Condition: official DWD warnings of level 0 or higher.",
    ]);
    expect([conditionSentence("region", undefined, "en"), conditionSentence("weather", null, "en")]).toEqual([
      "Condition: at least 25 % of observed trips running 5 minutes late or more, over at least 10 trips.",
      "Condition: official DWD warnings of level 2 or higher.",
    ]);
  });

  it("a station named in words says what it became; a place is said by its name; the API's note is said first and carried as the condition note", async () => {
    const w = ex<Record<string, unknown>>("getWatch");
    serve("getWatch", { ...w, kind: "station", key: "1:de:01002:9001", condition: { delay_min: 10 }, note: null });
    const st = await call("watch_situation", { kind: "station", key: "Leipzig Hbf", language: "de" });
    expect(textOf(st).split("\n")[0]).toMatch(/^Ich beobachte die Haltestelle Schömpingbach Hbf und melde mich hier\. Aus "Leipzig Hbf" aufgelöst: Haltestelle Schömpingbach Hbf\. Bedingung: Abfahrten mit 10 Minuten/u);
    expect(st.structuredContent).toMatchObject({ key: "1:de:01002:9001", resolvedFrom: "Leipzig Hbf", resolvedLabel: "Schömpingbach Hbf" });
    expect(textOf(st)).not.toContain("DHID");
    const en = textOf(await call("watch_situation", { kind: "station", key: "Leipzig Hbf", language: "en" }));
    expect(en).toMatch(/^I am watching stop Schömpingbach Hbf and will tell you here\. Resolved from "Leipzig Hbf": the stop Schömpingbach Hbf\. /u);
    serve("getWatch", { ...w, kind: "place", key: "48.24375,7.01625", condition: { radius_km: 25 }, note: "Ein Stau wird bei einer Orts-Beobachtung nicht gemeldet." });
    const pl = await call("watch_situation", { kind: "place", key: "Fulda", request: "Stau", language: "de" });
    expect(textOf(pl).split("\n")[0]).toMatch(/^Ein Stau wird bei einer Orts-Beobachtung nicht gemeldet\. Ich beobachte den Ort Fulda und melde mich hier\. Bedingung: neue Sperrungen oder Einschränkungen im Umkreis von 25 km\./u);
    expect((pl._meta as Record<string, unknown>)["conditionNote"]).toBe("Ein Stau wird bei einer Orts-Beobachtung nicht gemeldet.");
    expect(st.structuredContent).not.toHaveProperty("conditionNote");
  });
});

describe("watch_situation on a charger named by a place: the nearest listed site that reports live", () => {
  const site = (id: string, availableNow: number | null, distanceM = 2985) => ({ ...ex<Record<string, unknown>[]>("listChargingOptions")[0], id, name: `Site ${id}`, distanceM, summary: { chargePoints: 2, availableNow, maxPowerKw: 50 } });
  it("skips a site with no live status, asks find_charging_station's defaults, says what the place became", async () => {
    serve("listChargingOptions", [site("a", null, 500), site("b", 0, 2985)]);
    serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "charger", key: "b", condition: {}, note: null });
    const r = await call("watch_situation", { kind: "charger", key: "Leipzig", language: "de" });
    expect(query("listChargingOptions")).toEqual([{ at: expect.any(String) as string, radius_m: "10000", group: "place", lang: "de" }]);
    expect(query("getWatch")[0]).toMatchObject({ kind: "charger", target: "b" });
    expect(textOf(r).split("\n")[0]).toContain('Aus "Leipzig" aufgelöst: nächster Ladestandort mit Live-Belegung, Site b (3,0 km entfernt), Standort-ID b. ');
  });
  for (const [sites, reason, words] of [
    [[], "no_site_near", "Im Umkreis von 10 km um "],
    [[site("a", null)], "no_live_site", "einen Ladestandort, er meldet keine Live-Belegung"],
  ] as const) {
    it(`opens nothing when ${reason}`, async () => {
      serve("listChargingOptions", [...sites]);
      const r = await call("watch_situation", { kind: "charger", key: "Leipzig", language: "de" });
      expect(textOf(r)).toContain(words);
      expect(r.structuredContent).toMatchObject({ watchOpened: false, reason });
      expect(r.isError).not.toBe(true);
      expect(query("getWatch")).toEqual([]);
    });
  }
  it("a nameless site is named by what it is and its operator, never by its id", async () => {
    for (const [operator, said] of [["Strom AG", "Charging station, Strom AG"], [null, "Charging station, operator unknown"]] as const) {
      serve("listChargingOptions", [{ ...site("bnetza_lsr:52.52,13.40:1a6a", 1, 500), name: null, operator }]);
      serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "charger", key: "x", condition: {}, note: null });
      const r = await call("watch_situation", { kind: "charger", key: "Leipzig", language: "en" });
      expect(textOf(r).split("\n")[0]).toContain(`the nearest charging site with live occupancy, ${said} (0.5 km away), site id bnetza_lsr:52.52,13.40:1a6a`);
    }
  });
  // #292 (round Q39 Würzburg): the finder's place grouping; a place is live by its status, its watch id is its id.
  const place = (siteId: string, status: unknown, distanceM: number, sourceEnded = false) => ({ ...site(`afir_x:${siteId}`, null, distanceM), name: `Platz ${siteId}`,
    place: { ...(ex<{ place?: Record<string, unknown> }[]>("listChargingOptions")[0]!.place ?? {}), siteId, siteIds: [siteId], status, sourceEnded } });
  const live = { free: 3, occupied: 2, outOfOrder: 0, total: 5, stale: false, observedAt: "2026-11-27T11:00:00Z" };
  it("a place the finder shows live is watched by its id, though no record summary is live", async () => {
    serve("listChargingOptions", [place("p1", null, 300), place("p2", live, 900, true), place("p3", live, 1500)]);
    serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "charger", key: "p3", condition: {}, note: null });
    const r = await call("watch_situation", { kind: "charger", key: "Würzburg", language: "en" });
    expect(query("getWatch")[0]).toMatchObject({ kind: "charger", target: "afir_x:p3" });
    expect(textOf(r).split("\n")[0]).toContain("Platz p3 (1.5 km away), site id afir_x:p3");
  });
  it("sites but none live: the refusal counts them (one, several, the API's count in radius)", async () => {
    serve("listChargingOptions", [place("p1", null, 300)]);
    let r = await call("watch_situation", { kind: "charger", key: "Würzburg", language: "de" });
    expect(textOf(r)).toContain("kenne ich einen Ladestandort, er meldet keine Live-Belegung");
    expect(r.structuredContent).toMatchObject({ watchOpened: false, reason: "no_live_site", sites: 1 });
    // Another record's counts beside an ended first one: the watch would read the ended one.
    serve("listChargingOptions", [place("p1", live, 300, true)]);
    expect((await call("watch_situation", { kind: "charger", key: "Würzburg", language: "en" })).structuredContent).toMatchObject({ watchOpened: false, reason: "no_live_site" });
    serve("listChargingOptions", [place("p1", null, 300), place("p2", null, 400)]);
    r = await call("watch_situation", { kind: "charger", key: "Würzburg", language: "en" });
    expect(textOf(r)).toContain("I know 2 charging sites within 10 km of");
    expect(textOf(r)).toContain("and none reports live occupancy");
    // More sites beyond the page: no total is known, so the answer says "the n nearest".
    serve("listChargingOptions", [place("p1", null, 300), place("p2", null, 400)], { page: { limit: 2, hasMore: true } });
    r = await call("watch_situation", { kind: "charger", key: "Würzburg", language: "de" });
    expect(textOf(r)).toContain("Unter den 2 nächsten Ladestandorten im Umkreis von 10 km um ");
    expect(textOf(r)).toContain("meldet keiner eine Live-Belegung");
    expect(r.structuredContent).toMatchObject({ sites: 2, more: true });
    r = await call("watch_situation", { kind: "charger", key: "Würzburg", language: "en" });
    expect(textOf(r)).toContain("Of the 2 nearest charging sites within 10 km of ");
  });
  it("reads the finder's whole page: a live site seventh in the list is watched", async () => {
    serve("listChargingOptions", [...[1, 2, 3, 4, 5, 6].map((i) => place(`d${i}`, null, i * 100)), place("p7", live, 900)]);
    serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "charger", key: "p7", condition: {}, note: null });
    await call("watch_situation", { kind: "charger", key: "Würzburg", language: "en" });
    expect(query("getWatch")[0]).toMatchObject({ kind: "charger", target: "afir_x:p7" });
  });
  it("a site id the API does not hold: search the station again, in every language", async () => {
    mockServer.use(handlerFor("getWatch", () => problem(404, "not-found")));
    const said = new Set<string>();
    for (const language of ["de", "en", "ru", "bg", "uk", "ro", "tr"]) {
      const r = await call("watch_situation", { kind: "charger", key: "828124aa-90f8", language });
      expect(r).toMatchObject({ isError: true, _meta: { errorCode: "not_found" } });
      expect(textOf(r)).toContain("find_charging_station");
      expect(textOf(r)).toContain("828124aa-90f8");
      said.add(textOf(r));
    }
    expect(said.size).toBe(7);
  });
  it("a site id is the key as given, with no search", async () => {
    serve("getWatch", { ...ex<Record<string, unknown>>("getWatch"), kind: "charger", key: "afir_alpha:cs-01-0001", condition: {}, note: null });
    await call("watch_situation", { kind: "charger", key: "afir_alpha:cs-01-0001", language: "en" });
    expect(query("listChargingOptions")).toEqual([]);
    expect(query("getWatch")[0]).toMatchObject({ target: "afir_alpha:cs-01-0001" });
  });
});

describe("watch_situation: the target is the platform's key, resolved from the person's words", () => {
  const target = async (kind: string, key: string): Promise<string | undefined> => {
    calls.length = 0;
    await call("watch_situation", { kind, key, language: "de" });
    return query("getWatch")[0]?.["target"];
  };
  it("a road as its number; a place and a weather watch on the place's position; a position as given", async () => {
    expect(await target("road", "a 8")).toBe("A8");
    expect(await target("place", "Leipzig")).toBe("48.24375,7.01625");
    expect(query("resolvePlace")).toEqual([{ q: "Leipzig", lang: "de" }]);
    aTown();
    expect(await target("weather", "Dresden")).toBe("48.24375,7.01625");
    expect(await target("place", "51.34, 12.37")).toBe("51.34,12.37");
    expect(query("listPlaces")).toEqual([]);
  });
  it("a station on the station the search finds, a station code on its station; a region on its official key, a key as given", async () => {
    expect(await target("station", "Leipzig Hbf")).toBe("1:de:01002:9001");
    expect(query("listStations")).toEqual([{ q: "Leipzig Hbf", limit: "20", lang: "de" }]);
    // Production, 2026-12-31: a DHID as the board gives it was no key of a watch, though the board itself names it for one.
    for (const code of ["8010205", "de:14612:28"]) {
      calls.length = 0;
      expect(await target("station", code)).toBe("1:de:01002:9001");
      expect(query("listStations")).toEqual([{ code, limit: "1", lang: "de" }]);
    }
    calls.length = 0;
    expect(await target("station", "1:de:14612:28")).toBe("1:de:14612:28");
    expect(query("listStations")).toEqual([]);
    expect(await target("region", "Sachsen")).toBe("14");
    expect(await target("region", "14")).toBe("14");
    expect(await target("charger", "site-7")).toBe("site-7");
  });
  it("a stop or a region not found opens nothing, and says so", async () => {
    serve("listStations", []);
    calls.length = 0;
    const r = await call("watch_situation", { kind: "station", key: "Nirgendwo", language: "de" });
    expect(r).toMatchObject({ isError: true, content: [{ type: "text", text: 'Die Haltestelle "Nirgendwo" kenne ich nicht. Bitte den Namen so nennen, wie er am Schild steht, am besten mit Ort (z. B. "Fulda Bahnhof", "München, Marienplatz"). Es wurde keine Beobachtung geöffnet.' }] });
    expect(query("getWatch")).toEqual([]);
    const code = await call("watch_situation", { kind: "station", key: "de:1:2", language: "en" });
    expect(textOf(code)).toContain('stop called "de:1:2"');
    expect(query("getWatch")).toEqual([]);
    // A name that carries a town (get_departures' rule): no such stop in that town.
    mockServer.use(handlerFor("listPlaces", (url) => Response.json({ ...exampleOf("listPlaces"), data: url.searchParams.get("q") === "Berlin" ? [{ ...exampleOf<{ data: object[] }>("listPlaces").data[0], name: "Berlin", kind: "municipality" }] : [] })));
    calls.length = 0;
    const town = await call("watch_situation", { kind: "station", key: "Berlin Alexanderplatz", language: "en" });
    expect(textOf(town)).toBe('I do not know a stop called "Berlin Alexanderplatz" in Berlin. Please give the name as it appears on the sign — I will not answer with a stop of that name in another town. No watch was opened.');
    expect(town.isError).toBe(true);
    const de = await call("watch_situation", { kind: "station", key: "Berlin Alexanderplatz", language: "de" });
    expect(textOf(de)).toBe('In Berlin finde ich keine Haltestelle "Berlin Alexanderplatz". Bitte den Namen so nennen, wie er am Schild steht — eine gleichnamige Haltestelle in einem anderen Ort nenne ich nicht. Es wurde keine Beobachtung geöffnet.');
    expect(query("getWatch")).toEqual([]);
    serve("listPlaces", []);
    const g = await call("watch_situation", { kind: "region", key: "Atlantis", language: "en" });
    expect(textOf(g)).toBe('I could not find the region "Atlantis". No watch was opened.');
    expect(query("getWatch")).toEqual([]);
  });
});

describe("watch_situation: at most ten open watches a session", () => {
  it("the eleventh is refused in today's words, the API not asked", async () => {
    const { client, close } = await connect();
    const watch = async (key: string) => (await client.callTool({ name: "watch_situation", arguments: { kind: "road", key, language: "en" } })) as CallToolResult;
    for (let i = 0; i < 10; i++) expect((await watch("A8")).isError).toBeFalsy();
    const before = calls.length;
    const eleventh = await watch("A9");
    await close();
    expect(eleventh).toEqual({ content: [{ type: "text", text: "This session already has 10 open watches — the limit is 10. End one with stop_watch (viafrei://watches lists them) and try again." }], isError: true, _meta: { errorCode: "limit_reached" } });
    expect(calls).toHaveLength(before);
  });
});

describe("a weather watch where the DWD holds no warn cell", () => {
  for (const language of LANGS) {
    it(`today's answer, no watch opened, not an error (${language})`, async () => {
      mockServer.use(handlerFor("getWatch", () => problem(404, "not-found")));
      const name = ex<{ name: string }[]>("listPlaces")[0]!.name;
      aTown();
      const r = await call("watch_situation", { kind: "weather", key: "Hamburg", language });
      expect(r.isError).toBeUndefined();
      expect(body(r)).toBe(language === "de"
        ? `Für ${name} kenne ich noch keine Warnzelle des DWD — dort wurde bisher keine Warnung geführt —, deshalb öffne ich keine Wetter-Beobachtung, die womöglich nie auslöst. Bitte einen größeren Ort in der Nähe nennen.`
        : `I know no DWD warn cell for ${name} yet — no warning has been held there so far — so I am not opening a weather watch that might never fire. Name a larger town nearby.`);
      expect(r.structuredContent).toMatchObject({ watchOpened: false, reason: "no_warn_cell" });
    });
  }
  it("a road the platform does not know stays the API's refusal", async () => {
    mockServer.use(handlerFor("getWatch", () => problem(404, "not-found")));
    const r = await call("watch_situation", { kind: "road", key: "A999", language: "en" });
    expect(r.isError).toBe(true);
  });
});

describe("motorway numbers no register knows, and the lamp in words", () => {
  const notFound = (road: string) =>
    mockServer.use(handlerFor("getMotorwayConditions", (url) => (url.pathname.endsWith(`/${road}/conditions`)
      ? problem(404, "not-found")
      : HttpResponse.json(exampleOf<Body>("getMotorwayConditions")))));
  const register = (roads: string[]) => serve("listMotorways", roads.map((road) => ({ ...(exampleOf<{ data: object[] }>("listMotorways").data[0] ?? {}), road })));

  it("every road asked unknown: today's refusal with the register's count and, for one road, the nearest numbers (de)", async () => {
    notFound("A8");
    register(["A3", "A9"]);
    expect(await call("check_autobahn_traffic", { roads: ["A8"], language: "de" })).toEqual({
      content: [{ type: "text", text: 'Für A8 liegen keine Daten vor — das ist keine mir bekannte Autobahnnummer, also keine Bundesautobahn, über die ich etwas sagen kann. 2 Autobahnen sind erfasst. Nächstliegende Nummern: A3, A9. Bitte prüfen Sie die Nummer (z. B. "A9", "A100").' }],
      isError: true, _meta: { errorCode: "not_found" },
    });
  });

  it("check_road_status on a number no register knows: today's road-status refusal, the nearest numbers, nothing else read", async () => {
    notFound("A8");
    register(["A3", "A9"]);
    expect(await call("check_road_status", { road: "a 8", language: "de" })).toEqual({
      content: [{ type: "text", text: "A8 ist keine Bundesautobahn, die ich kenne — weder die Autobahn GmbH noch unser Archiv führen diese Nummer, deshalb kann ich über sie nichts sagen. Nächstliegende Nummern: A3, A9. Bitte prüfen Sie die Nummer." }],
      isError: true, _meta: { errorCode: "not_found" },
    });
    notFound("A8");
    register(["A3", "A9"]);
    expect(textOf(await call("check_road_status", { road: "A8", language: "en" }))).toBe("A8 is not a German motorway (Bundesautobahn) I know — neither Autobahn GmbH nor our archive carries that number, so I cannot say anything about it. Nearest real numbers: A3, A9. Please check the number.");
    notFound("A8");
    register([]);
    expect(textOf(await call("check_road_status", { road: "A8", language: "de" }))).toBe("A8 ist keine Bundesautobahn, die ich kenne — weder die Autobahn GmbH noch unser Archiv führen diese Nummer, deshalb kann ich über sie nichts sagen. Bitte prüfen Sie die Nummer.");
  });

  it("one road unknown beside a known one: its own line, the known road answered (en)", async () => {
    notFound("A8");
    register(["A3", "A9"]);
    const r = await call("check_autobahn_traffic", { roads: ["A8", "A9"], language: "en" });
    expect(r.isError).toBeFalsy();
    expect(body(r).split("\n")[0]).toEqual("A8: not a known motorway number — not a German motorway I can say anything about. Nearest real numbers: A3, A9.");
    expect(body(r).split("\n")[1]).toMatch(/^A9 — .*\. traffic light /u);
  });

  it("the nearest numbers: the number without its last digit first, then the closest, in number order", () => {
    expect(nearestMotorways("A34", ["A3", "A33", "A36", "A7", "A340"])).toEqual(["A3", "A33", "A36"]);
    expect(nearestMotorways("A8", ["A8"])).toEqual([]);
  });

  it("limited sight and a green lamp are said in words, never as a code", () => {
    expect(lampText({ lamp: "amber", lampReason: "limited_sight" }, "de")).toEqual("Ampel Gelb: eingeschränkte Sicht — eine Quelle ist nicht aktuell oder nicht lesbar");
    expect(lampText({ lamp: "amber", lampReason: "limited_sight" }, "en")).toEqual("traffic light yellow: limited sight — a source is not current or could not be read");
    expect(lampText({ lamp: "green", lampReason: null }, "en")).toEqual("traffic light green: nothing reported by the Autobahn GmbH, the police/Länder or the DWD — no guarantee the road is clear");
    expect(lampText({ lamp: "red", lampReason: "road_closed" }, "de")).toEqual("Ampel Rot: Vollsperrung");
  });

  it("every lamp colour is said in its word, in both languages", () => {
    const said = (language: "de" | "en") => ["red", "amber", "green"].map((lamp) => lampText({ lamp, lampReason: "jam" } as never, language).split(":")[0]);
    expect(said("de")).toEqual(["Ampel Rot", "Ampel Gelb", "Ampel Grün"]);
    expect(said("en")).toEqual(["traffic light red", "traffic light yellow", "traffic light green"]);
  });
});

describe("a place given as a street and house number", () => {
  for (const language of LANGS) {
    it(`is refused in one sentence where no address is held, and searched where addresses are loaded (${language})`, async () => {
      serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [] });
      const refused = await call("find_parking", { place: "Hauptstraße 12, Fulda", language });
      expect(refused.isError).toBe(true);
      expect(textOf(refused)).toBe(language === "de"
        ? "Ich finde Orte, Haltestellen und Autobahnen — keine Hausnummern. Bitte den Ort oder die Haltestelle nennen."
        : "I can find places, stations and motorways, not house numbers. Please name the place or the station.");
      expect(ops()).toEqual(["getPlacesCoverage"]);
      calls.length = 0;
      serve("getPlacesCoverage", { kinds: [], lands: [], addresses: [{ land: "Hessen", dataAsOf: "2026-11-01" }] });
      serve("listPlaces", []);
      await call("find_parking", { place: "Hauptstraße 12, Fulda", language });
      expect(ops().slice(0, 3)).toEqual(["getPlacesCoverage", "resolvePlace", "resolvePlace"]);
    });
  }
});
