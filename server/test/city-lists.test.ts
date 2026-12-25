/**
 * The lists cities publish of their own places and rules (listRoadContext's kinds a source brings with it): each named in
 * the seven languages, answered by the tool a person's question goes to, credited and dated; and a publisher's route
 * recommendation, which is never a restriction.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetDiscovery } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { oneWayHere } from "../src/tools/city-lists.js";
import { cityListName, cityListWords } from "../src/tools/city-list-words.js";
import { headlineWords, KIND, rowsLamp, situationLine } from "../src/tools/handlers.js";
import { kindLines, parkingContextLines } from "../src/tools/road-context.js";
import { calls, exampleOf, handlerFor, mockServer, offering, problem } from "./api-mock.js";
import { connect } from "./harness.js";

const NOW = new Date("2026-03-30T08:20:00Z");
beforeAll(() => { mockServer.listen({ onUnhandledRequest: "error" }); });
afterAll(() => { mockServer.close(); });
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); calls.length = 0; });
afterEach(() => { mockServer.resetHandlers(); forgetDiscovery(); vi.useRealTimers(); });

type Envelope = { data: Record<string, unknown>; meta: Record<string, unknown> };
const at = { lat: 53.55, lon: 9.99 };
const textOf = (r: CallToolResult): string => r.content.map((c) => (c.type === "text" ? c.text : "")).join("\n");
const structured = (r: CallToolResult): Record<string, unknown> => r.structuredContent as Record<string, unknown>;
const queries = (op: string): Record<string, string>[] => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
async function ask(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try { return (await client.callTool({ name, arguments: args })) as CallToolResult; } finally { await close(); }
}

const entry = (o: Partial<T.RoadContextItem> = {}): T.RoadContextItem => ({
  id: "x", variant: null, name: "Musterplatz", ref: null, detail: null, detourState: null, validTo: null, facts: null, distanceM: 120, sourceFamily: "list_a", publishedSeenAt: "2026-03-28T04:00:00Z", ...o,
});
const kind = (k: string, items: T.RoadContextItem[] = [entry()], o: Partial<T.RoadContextKind> = {}): T.RoadContextKind => ({ kind: k, name: "ein Eintrag", radiusM: 500, total: items.length, items, ...o });
const credits = ["list_a", "list_b"].map((family) => ({ family, text: `Credit ${family}`, licence: "CC0-1.0", licenceUrl: null }));
const cameras: T.RoadContextData["cameras"] = { radiusM: 5000, total: 0, items: [] };
/** The API's answer: of the kinds asked, those it holds here. */
const serve = (...kinds: T.RoadContextKind[]): void => { serveWith({}, ...kinds); };
/** The API's warning of the kinds it had no room to read, as it words it. */
const leftOut = (...kinds: string[]) => ({ warnings: [{ code: "kinds_left_out", detail: `Not read, because one answer reads no more kinds: ${kinds.join(", ")}. Ask for them by name with kinds.` }] });
const serveWith = (o: { warnings?: { code: string; detail?: string }[]; cameras?: typeof cameras }, ...kinds: T.RoadContextKind[]): void => {
  const ex = exampleOf<Envelope>("listRoadContext");
  mockServer.use(offering(["listRoadContext"]), handlerFor("listRoadContext", (url) => {
    const asked = url.searchParams.get("kinds")?.split(",");
    return HttpResponse.json({ ...ex, data: { location: at, kinds: kinds.filter((k) => asked?.includes(k.kind) ?? true), cameras: o.cameras ?? cameras }, meta: { ...ex.meta, asOf: "2026-03-30T08:15:00Z", attribution: credits, ...(o.warnings === undefined ? {} : { warnings: o.warnings }) } });
  }));
};
const refuse = (): void => { mockServer.use(offering(["listRoadContext"]), handlerFor("listRoadContext", () => problem(503, "unavailable"))); };

const KINDS = ["residents_parking", "parking_zone", "parking_ticket", "motorhome_parking", "bike_parking", "bike_service", "taxi_rank", "mobility_station", "one_way_street", "traffic_sign", "cycle_route", "cycle_junction", "cycle_path", "ticket_machine", "ticket_office"];

describe("each kind by its name", () => {
  it.each(LANGUAGES)("%s: every kind has one, in this language's own words, with no raw code or placeholder", (l) => {
    for (const k of KINDS) {
      const name = cityListName(k, l)!;
      expect(kindLines(kind(k), l)[0], k).toContain(name);
      expect(kindLines(kind(k), l).join("\n"), k).not.toMatch(/\{\w+\}|undefined|null|_/u);
      if (l !== "de") expect(name, k).not.toBe(cityListName(k, "de"));
    }
    expect(Object.keys(cityListWords(l).names).sort()).toEqual([...KINDS].sort());
  });
  it("a kind not known here is said by its source's name, and only without one as another entry", () => {
    expect(kindLines(kind("air_pump", [entry()], { name: "öffentliche Luftpumpe" }), "de")[0]).toBe("Öffentliche Luftpumpe im Umkreis von 500 m (1) (gelesen am 28.03.2026):");
    for (const name of [null, "", undefined]) expect(kindLines(kind("air_pump", [entry()], { name: name as null }), "de")[0]).toContain("1 weiterer Eintrag im Umkreis von 500 m");
    expect(kindLines(kind("constructor"), "de")[0]).toContain("Ein Eintrag im");
  });
  it("the publisher's own words are quoted; its date and the day we read the list are told apart", () => {
    const dated = entry({ detail: "Stellplätze: 9", providerUpdatedAt: "2024-04-28T22:00:00Z", lastReadAt: "2026-03-30T04:00:00Z" });
    expect(kindLines(kind("motorhome_parking", [dated]), "de")).toEqual([
      "Wohnmobilstellplätze im Umkreis von 500 m (1) (Stand laut Herausgeber 29.04.2024, gelesen am 30.03.2026):", expect.stringMatching(/^- Musterplatz — .*Stellplätze: 9.*, 120 m$/u), expect.stringContaining("Belegung"), "Es gilt die Beschilderung vor Ort.",
    ]);
    // Of two dates each stands behind its entry.
    const lines = kindLines(kind("taxi_rank", [dated, entry({ name: "Bahnhof", publishedSeenAt: undefined as never })]), "en");
    expect(lines[0]).toBe("Taxi ranks within 500 m (2):");
    expect(lines[1]).toMatch(/\(publisher's date 29\/04\/2024, read on 30\/03\/2026\)$/u);
    expect(lines[2]).toBe("- Bahnhof — 120 m");
  });
  it("a zone the place lies in says so, and that the signs decide; a machine at nought metres does not", () => {
    const inside = kindLines(kind("residents_parking", [entry({ name: "Zone K", distanceM: 0 }), entry({ name: "Zone L", distanceM: 40 })]), "en");
    expect(inside.slice(1)).toEqual(["- Zone K — the place lies inside it", "- Zone L — 40 m", "Whether you may park there without a resident's permit is on the signs on site."]);
    expect(kindLines(kind("parking_zone", [entry({ distanceM: 0 })]), "en")[1]).toContain("inside");
    expect(kindLines(kind("parking_ticket", [entry({ distanceM: 0 })]), "en")[1]).toBe("- Musterplatz — 0 m");
  });
});

describe("find_parking", () => {
  const park = (roadContext: T.ParkingContextItem[] | null) => {
    const ex = exampleOf<Envelope>("listParkingOptions");
    mockServer.use(handlerFor("listParkingOptions", () => HttpResponse.json({ ...ex, meta: { ...ex.meta, around: { osmCarParks: null, osmDataAsOf: null, roadContext } } })));
  };
  const three = [entry({ name: "Eins" }), entry({ name: "Zwei" }), entry({ name: "Drei" })];
  it("beside the car parks: the zones and machines in full, of motorhome places and bicycle parking the nearest", async () => {
    serve(kind("residents_parking", [entry({ name: "Zone K", distanceM: 0 })]), kind("parking_ticket", three), kind("motorhome_parking", [entry({ name: "Hafen", sourceFamily: "list_b" }), entry({ name: "Wiese" })]), kind("bike_parking", three));
    park(null);
    const r = await ask("find_parking", { ...at, language: "de" });
    const text = textOf(r);
    for (const x of ["Zone K — der Ort liegt darin", "Drei — 120 m", "Hafen", "Credit list_a", "Credit list_b"]) expect(text).toContain(x);
    expect(text).not.toContain("Wiese");
    expect(text.split("Fahrradabstellplätze")[1]).not.toContain("Zwei");
    expect(structured(r)["cityLists"]).toMatchObject({ residents_parking: { radiusM: 500, total: 1, entries: [{ name: "Zone K", distanceM: 0, source: "list_a", providerUpdatedAt: null, lastReadAt: "2026-03-28T04:00:00Z" }] }, parking_ticket: { entries: [{}, {}, {}] }, bike_parking: { total: 3, entries: [{}] } });
    expect(structured(r)).not.toHaveProperty("loadingBays");
  });
  const beside = (k: string, o: Partial<T.RoadContextItem> = {}, kindTotal = 2) => ({ ...entry(o), kind: k, kindTotal, kindVariants: null }) as unknown as T.ParkingContextItem;
  it.each(LANGUAGES)("%s: the motorhome places and bicycle parking of the parking read are said where the lists' read fails", async (language) => {
    refuse();
    park([beside("motorhome_parking", { name: "Hafen", detail: "Stellplätze: 9" }), beside("motorhome_parking", { name: "Wiese" }), beside("bike_parking", { name: "Bügel" }, 7)]);
    const r = await ask("find_parking", { ...at, language });
    for (const x of [`${cityListName("motorhome_parking", language)!} (2)`, "Hafen", "Stellplätze: 9", `${cityListName("bike_parking", language)!} (7)`, "Bügel"]) expect(textOf(r)).toContain(x);
    expect(textOf(r)).not.toContain("Wiese");
    expect(structured(r)["cityLists"]).toMatchObject({ motorhome_parking: { radiusM: null, total: 2, entries: [{ name: "Hafen" }] }, bike_parking: { radiusM: null, total: 7, entries: [{ name: "Bügel" }] } });
    expect(structured(r)).not.toHaveProperty("streetBays");
  });
  it("where the lists' own read has them they are said once, with its radius", () => {
    const lists = { kinds: [kind("motorhome_parking", [entry({ name: "Hafen" })])], cameras };
    const lines = parkingContextLines([beside("motorhome_parking", { name: "Hafen" }), beside("bike_parking", { name: "Bügel" })], lists, "de");
    expect(lines.filter((l) => l.startsWith("Wohnmobilstellplätze"))).toEqual(["Wohnmobilstellplätze im Umkreis von 500 m (1) (gelesen am 28.03.2026):"]);
    expect(lines).toContain("Fahrradabstellplätze (2) (gelesen am 28.03.2026):");
  });
  it.each([["motorhome", "motorhome_parking"], ["bicycle", "bike_parking"]] as const)("kind %s answers from the cities' lists alone", async (asked, listed) => {
    serve(kind(listed, three));
    for (const language of LANGUAGES) {
      const r = await ask("find_parking", { ...at, kind: asked, language });
      for (const x of [cityListName(listed, language)!, "Eins", "Zwei", "Drei", "Credit list_a", "53.550, 9.990"]) expect(textOf(r)).toContain(x);
      expect(textOf(r)).not.toContain("Credit list_b");
      expect(structured(r)).toMatchObject({ kind: asked, facilities: [], cityLists: { [listed]: { total: 3 } } });
    }
    expect(queries("listParkingOptions")).toEqual([]);
    expect(queries("listRoadContext")[0]).toMatchObject({ at: "53.55,9.99", kinds: listed });
  });
  it("none listed near is not none there; a failed read is not none listed; a motorway has none of them", async () => {
    serve();
    const none = await ask("find_parking", { ...at, kind: "motorhome", language: "en" });
    expect(textOf(none)).toContain("Motorhome places: the city lists we hold have no such entry near here. Only some cities publish such lists");
    expect(textOf(none)).not.toContain("Credit");
    expect(structured(none)["cityLists"]).toEqual({ motorhome_parking: { radiusM: null, usualRadiusM: 500, total: 0, entries: [], radiusKmUsed: false } });
    refuse();
    const failed = await ask("find_parking", { ...at, kind: "motorhome", language: "en" });
    expect(textOf(failed)).toContain("Motorhome places: not available right now.");
    expect(structured(failed)["cityLists"]).toEqual({ motorhome_parking: null });
    const road = await ask("find_parking", { road: "A7", kind: "bicycle", language: "en" });
    expect(road.isError).toBe(true);
    expect(textOf(road)).toContain("not along a motorway");
  });
});

describe("a radius_km the lists do not take", () => {
  it.each(LANGUAGES)("%s: an empty list says how far it was searched, that radius_km does not widen it, and to ask nearer", async (language) => {
    serve();
    mockServer.use(handlerFor("listNearby", () => HttpResponse.json({ ...exampleOf<Envelope>("listNearby"), data: { stations: [] } })));
    const { searched } = cityListWords(language);
    expect(searched).toMatch(/500 (?:m|м)[^.]*radius_km[^.]*\. \S.*\.$/u);
    const empty = { radiusM: null, usualRadiusM: 500, total: 0, entries: [], radiusKmUsed: false };
    for (const [name, args, kinds] of [
      ["find_parking", { kind: "motorhome", radius_km: 25 }, ["motorhome_parking"]],
      ["find_parking", { kind: "bicycle", radius_km: 25 }, ["bike_parking"]],
      ["find_nearby", { categories: ["taxi", "bike_parking"], radius_km: 15 }, ["taxi_rank", "bike_parking"]],
      ["find_nearby", { categories: ["station", "taxi", "bike_service"], radius_km: 15 }, ["taxi_rank", "bike_service"]],
    ] as const) {
      const r = await ask(name, { ...at, ...args, language });
      // Once, however many lists are empty.
      expect(textOf(r).split(searched), `${name} ${kinds.join()}`).toHaveLength(2);
      for (const k of kinds) expect(textOf(r)).toContain(cityListName(k, language)!);
      expect(structured(r)["cityLists"]).toEqual(Object.fromEntries(kinds.map((k) => [k, empty])));
    }
    for (const q of queries("listRoadContext")) expect(q).not.toHaveProperty("radius_m");
  });
  it("a list with entries states its own distance, and no usual one is said", async () => {
    serve(kind("motorhome_parking", [entry()], { radiusM: 10_000 }));
    const r = await ask("find_parking", { ...at, kind: "motorhome", radius_km: 25, language: "en" });
    expect(textOf(r)).toContain("Motorhome places within 10 km (1)");
    expect(textOf(r)).not.toContain("radius_km");
    expect(structured(r)["cityLists"]).toMatchObject({ motorhome_parking: { radiusM: 10_000, total: 1, radiusKmUsed: false } });
  });
  it("a list the API had no room to read is not called empty", async () => {
    serveWith(leftOut("taxi_rank"));
    const r = await ask("find_nearby", { ...at, categories: ["taxi"], language: "en" });
    expect(textOf(r)).toContain("Taxi ranks: not available right now.");
    expect(textOf(r)).not.toContain("radius_km");
    expect(structured(r)["cityLists"]).toEqual({ taxi_rank: null });
  });
  it.each([["find_parking", "kind"], ["find_parking", "radius_km"], ["find_nearby", "categories"], ["find_nearby", "radius_km"]])("%s's %s says so before the call", async (tool, arg) => {
    const { client, close } = await connect();
    try {
      const said = (await client.listTools()).tools.find((t) => t.name === tool)!.inputSchema.properties![arg] as { description: string };
      expect(said.description).toMatch(/short distance[^.]*usually 500 m/u);
    } finally { await close(); }
  });
});

describe("find_nearby", () => {
  const nearby = () => mockServer.use(handlerFor("listNearby", () => HttpResponse.json({ ...exampleOf<Envelope>("listNearby"), data: { stations: [] } })));
  it("a city's list alone asks nothing else of the API", async () => {
    serve(kind("taxi_rank", [entry({ name: "Hbf Nord" })]), kind("bike_service"));
    const r = await ask("find_nearby", { ...at, categories: ["taxi", "bike_service", "bike_parking"], language: "de" });
    expect(queries("listNearby")).toEqual([]);
    expect(queries("listRoadContext")[0]).toMatchObject({ kinds: "taxi_rank,bike_service,bike_parking" });
    expect(textOf(r)).toMatch(/^In der Nähe von 53\.550, 9\.990:\nTaxistände im Umkreis von 500 m \(1\) \(gelesen am 28\.03\.2026\):\n- Hbf Nord — 120 m\nFahrradservice/u);
    expect(textOf(r)).toContain("Fahrradabstellplätze: In den Listen der Städte");
    expect(textOf(r)).toContain("Credit list_a");
    expect(structured(r)).toMatchObject({ categories: ["taxi", "bike_service", "bike_parking"], cityLists: { taxi_rank: { total: 1 }, bike_parking: { total: 0 } } });
  });
  it("beside other categories they follow them, and the API is asked the others alone", async () => {
    serve(kind("mobility_station", [entry({ sourceFamily: "list_b" })]));
    nearby();
    const r = await ask("find_nearby", { ...at, categories: ["station", "mobility_station"], language: "en" });
    expect(queries("listNearby")[0]).toMatchObject({ categories: "station" });
    expect(textOf(r)).toMatch(/- stations: nothing nearby[\s\S]*\n\nMobility stations within 500 m/u);
    expect(textOf(r)).toContain("Credit list_b");
    expect(structured(r)).toMatchObject({ categories: ["station", "mobility_station"], cityLists: { mobility_station: { total: 1 } } });
  });
  it("not named, they are not read; failed, that is said", async () => {
    serve(kind("taxi_rank"));
    nearby();
    const r = await ask("find_nearby", { ...at, language: "en" });
    expect(queries("listRoadContext")).toEqual([]);
    expect(structured(r)).not.toHaveProperty("cityLists");
    refuse();
    expect(textOf(await ask("find_nearby", { ...at, categories: ["taxi"], language: "en" }))).toContain("Taxi ranks: not available right now.");
    expect(textOf(await ask("find_nearby", { ...at, categories: ["station", "taxi"], language: "en" }))).toContain("Taxi ranks: not available right now.");
  });
});

describe("find_sharing", () => {
  it("names the city's mobility station with its offers, also where no system has a bike there", async () => {
    const ex = exampleOf<Envelope>("listSharingOptions");
    serve(kind("mobility_station", [entry({ name: "Musterbahnhof", detail: "Carsharing; Leihräder" })]));
    const beside = await ask("find_sharing", { ...at, language: "de" });
    expect(textOf(beside)).toContain("Mobilitätsstationen im Umkreis von 500 m (1)");
    expect(textOf(beside)).toContain("Carsharing; Leihräder");
    expect(textOf(beside)).toContain("Credit list_a");
    expect(structured(beside)["cityLists"]).toMatchObject({ mobility_station: { total: 1, entries: [{ name: "Musterbahnhof", publisherText: "Carsharing; Leihräder" }] } });
    mockServer.use(handlerFor("listSharingOptions", () => HttpResponse.json({ ...ex, data: { stations: [], stationsInRadius: 0, vehicles: { count: 0, atLeast: false, electric: 0, nearest: [] } } })));
    const alone = textOf(await ask("find_sharing", { ...at, language: "de" }));
    expect(alone).toContain("Musterbahnhof");
    expect(alone).toContain("Credit list_a");
  });
  it("where none is listed, nothing is said of them", async () => {
    serve();
    const r = await ask("find_sharing", { ...at, language: "de" });
    expect(textOf(r)).not.toContain("Mobilitätsstation");
    expect(structured(r)).not.toHaveProperty("cityLists");
  });
});

describe("one-way streets", () => {
  const streets = (n: number, total = n) => kind("one_way_street", Array.from({ length: n }, (_, i) => entry({ name: `Gasse ${String(i + 1)}`, detail: i === n - 1 ? "Radfahrer frei" : null })), { total });
  const place = (name: string) => {
    const ex = exampleOf<Envelope>("resolvePlace");
    mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ ...ex, data: { ...ex.data, name, label: name, kind: "street", location: at } })));
  };
  it("check_road_status: the street asked comes first; one not listed is not said to be two-way", async () => {
    serve(kind("one_way_street", [entry({ name: "Erste Gasse" }), entry({ name: "Zweite Gasse" }), entry({ name: "Dritte Gasse" }), entry({ name: "Musterstr.", detail: "Radfahrer frei" })], { total: 9 }));
    place("Musterstraße, Musterstadt");
    const r = await ask("check_road_status", { place: "Musterstraße, Musterstadt", language: "de" });
    expect(textOf(r)).toMatch(/Einbahnstraßen im Umkreis von 500 m \(9\) \(gelesen am 28\.03\.2026\):\n- Musterstr\. — .*Radfahrer frei.*\n- Erste Gasse — 120 m\n- Zweite Gasse — 120 m\n/u);
    expect(textOf(r)).not.toContain("nicht unter den 4 von 9 Einbahnstraßen");
    expect(structured(r)["roadContext"]).toMatchObject({ askedOneWay: { name: "Musterstr.", listed: true, streetsRead: 4, streetsHeld: 9 } });
    place("Allee, Musterstadt");
    const other = await ask("check_road_status", { place: "Lindenallee, Musterstadt", language: "de" });
    expect(textOf(other)).toContain("„Lindenallee“ ist nicht unter den 4 von 9 Einbahnstraßen, die hier gelesen wurden. Ob sie eine ist, wissen wir nicht.");
    expect(structured(other)["roadContext"]).toMatchObject({ askedOneWay: { name: "Lindenallee", listed: null } });
  });
  it("check_road_status: the kinds other tools answer are named with their nearest entry", async () => {
    serve(streets(3), kind("taxi_rank", [entry({ name: "Hbf Nord", sourceFamily: "list_b" }), entry({ name: "Hbf Süd" })]));
    const text = textOf(await ask("check_road_status", { ...at, language: "en" }));
    for (const x of ["One-way streets within 500 m (3)", "Gasse 3", "Taxi ranks within 500 m (2)", "Hbf Nord"]) expect(text).toContain(x);
    for (const x of ["Hbf Süd", "other entries", "is not among the 3 of 3 one-way"]) expect(text).not.toContain(x);
  });
  it("check_road_status: what other tools answer stands last, so a cut answer keeps the cameras", async () => {
    const long = (k: string) => kind(k, [entry({ name: `Eintrag ${"lang ".repeat(28)}`, detail: "Angaben ".repeat(90) })]);
    const aside = ["residents_parking", "parking_zone", "parking_ticket", "motorhome_parking", "bike_parking", "bike_service", "taxi_rank", "mobility_station", "ticket_machine", "ticket_office"];
    serveWith({ ...leftOut("cycle_path"), cameras: { radiusM: 5000, total: 1, items: [{ id: "c", label: "Blick Musterbrücke", distanceM: 300, sourceFamily: "list_b" } as unknown as T.RoadContextData["cameras"]["items"][number]] } }, ...aside.map(long), streets(1));
    const text = textOf(await ask("check_road_status", { ...at, language: "en" }));
    const place = (x: string): number => { expect(text).toContain(x); return text.indexOf(x); };
    const order = ["One-way streets within", "Blick Musterbrücke", "Not read for this answer: Cycle paths.", "Residents' parking zones"].map(place);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it.each(LANGUAGES)("%s: one-way streets the API had no room to read are named as not read", async (language) => {
    // A kind without a name of ours is told as data alone; another warning is none of these.
    const w = leftOut("one_way_street", "parking_zone", "some_new_kind");
    serveWith({ warnings: [...w.warnings, { code: "unknown_kind", detail: "taxi_rank" }, { code: "kinds_left_out" }] });
    const r = await ask("check_road_status", { ...at, language });
    const own = textOf(r).split("\n").find((l) => l.includes(cityListName("one_way_street", language)!))!;
    expect(own).toBe(cityListWords(language).leftOut.replace("{kinds}", `${cityListName("one_way_street", language)!}; ${cityListName("parking_zone", language)!}`));
    expect(textOf(r)).not.toMatch(/some_new_kind|one_way_street/u);
    expect(structured(r)["roadContext"]).toMatchObject({ kindsNotRead: ["one_way_street", "parking_zone"], kinds: [] });
  });
  it("where every kind was read, nothing is said to be left out", async () => {
    serve(streets(1));
    const r = await ask("check_road_status", { ...at, language: "en" });
    expect(textOf(r)).not.toContain("Not read for this answer");
    expect(structured(r)["roadContext"]).not.toHaveProperty("kindsNotRead");
  });
  it("describe_location: the street of the nearest address, where the city lists it as one-way", async () => {
    const ex = exampleOf<{ data: T.LocationData; meta: Record<string, unknown> }>("describeLocation");
    const address = { street: "Musterstraße", number: "5", postcode: "20000", place: "Musterstadt", distanceM: 8, dataAsOf: null };
    mockServer.use(handlerFor("describeLocation", () => HttpResponse.json({ ...ex, data: { ...ex.data, address: { ...ex.data.address, ...address } } })));
    serve(kind("one_way_street", [entry({ name: "Nebenstraße", distanceM: 0, sourceFamily: "list_b" }), entry({ name: "Musterstr.", distanceM: 4, detail: "Radfahrer frei" })]));
    const heads = new Set<string>();
    for (const language of LANGUAGES) {
      const r = await ask("describe_location", { ...at, language });
      const own = textOf(r).split("\n").find((l) => l.includes("Musterstr."))!;
      expect(own).toContain("Radfahrer frei");
      expect(textOf(r)).toContain("Credit list_a");
      expect(textOf(r)).not.toMatch(/Nebenstraße|Credit list_b/u);
      expect(structured(r)).toMatchObject({ oneWayStreet: { name: "Musterstr.", distanceM: 4 } });
      heads.add(own.split(":")[0]!);
    }
    expect(heads.size).toBe(LANGUAGES.length);
    refuse();
    expect(textOf(await ask("describe_location", { ...at, language: "en" }))).not.toContain("One-way");
  });
  it("another street's entry, one too far off or a point without a street says nothing", () => {
    const lists = (o: Partial<T.RoadContextItem>) => ({ data: { kinds: [kind("one_way_street", [entry({ name: "Musterstraße", ...o })])], cameras }, meta: { attribution: credits } }) as unknown as Parameters<typeof oneWayHere>[0];
    const said = (o: Partial<T.RoadContextItem>, street: string | null | undefined = "Musterstr.") => oneWayHere(lists(o), street, "en")?.line;
    expect(said({ distanceM: 100 })).toBe("- One-way street according to the city: Musterstraße (read on 28/03/2026)");
    expect([said({ distanceM: 101 }), said({ name: null }), said({}, "Allee"), said({}, null), oneWayHere(undefined, "Musterstr.", "en")]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("a publisher's route recommendation", () => {
  const row = (o: Partial<T.RoadSituation>): T.RoadSituation => ({ ...exampleOf<{ data: T.RoadConditionsData }>("listRoadConditions").data.situations[0]!, headline: "", kind: "recommendation", severity: "unknown", delayMin: null, ...o }) as T.RoadSituation;
  it.each(LANGUAGES)("%s: said as one, also without a headline and beside one", (l: Language) => {
    const word = KIND()[l]["recommendation"]!;
    expect(headlineWords(row({}), l)).toBe(word);
    expect(situationLine(row({}), l).split(word)).toHaveLength(2);
    expect(situationLine(row({ headline: "Umfahrung über die Ringstraße" }), l)).toContain(`${word} · Umfahrung über die Ringstraße`);
    expect(word).not.toBe(KIND()[l]["restriction"]);
  });
  it("gives the lamp no signal and counts as no restriction and no closure, whatever its severity and words", async () => {
    const rows = [row({ id: "r1", severity: "road_closed", description: "Vollsperrung nach Unfall" }), row({ id: "r2" })];
    expect(rowsLamp(rows, NOW)).toEqual({ lamp: null, lampReason: null });
    const ex = exampleOf<Envelope>("listRoadConditions");
    mockServer.use(handlerFor("listRoadConditions", () => HttpResponse.json({ ...ex, data: { ...ex.data, lampReasons: [], situations: [...rows, row({ id: "r3", kind: "restriction" })] }, meta: { ...ex.meta, page: { hasMore: false, nextCursor: null } } })));
    const r = await ask("check_road_status", { ...at, language: "de" });
    expect(structured(r)["counts"]).toEqual({ jams: 0, closed: 0, restricted: 1, recommended: 2, entries: 3 });
    expect(textOf(r)).toContain("Empfehlung des Herausgebers");
  });
});
