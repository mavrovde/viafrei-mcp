/**
 * What the tools say of the facts the coming API release states: who may park, opening hours, fees, a station's
 * services. Every answer here is held to that release's contract (next-contract.ts). That an API without them is
 * answered as before is held by the other files, whose answers are the pinned release's.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { ofTotal } from "../src/tools/nearby.js";
import { serviceLines } from "../src/tools/station-services.js";
import { answerOf, ask, listOf, NEXT, type Answer } from "./next-contract.js";
import { atMoment } from "./moment.js";
import { pinned } from "./pinned.js";

const NEW = "a_later_value";
type All<V extends string> = Record<V, true>;
const osmPark = (name: string, distanceM: number, o: object = {}) => ({ id: `way/${distanceM}`, name, operator: null, street: null, houseNo: null, zip: null, town: null, location: { lat: 50, lon: 10 }, distanceM, whoMayPark: null, forVehicles: null, ruleStatedBy: null, ...o });
const PARKS = [osmPark("Alexa", 100, { whoMayPark: ["public"], ruleStatedBy: ["access"] }), osmPark("Rewe", 200, { whoMayPark: ["customers"], ruleStatedBy: ["name"], street: "Marktweg", houseNo: "1" }), osmPark("Radhaus", 300, { forVehicles: ["bicycle"], ruleStatedBy: ["access"] }), osmPark("Hof", 400)];

describe("the values of the coming contract", () => {
  it("are those the server has words for", () => {
    const known = {
      whoMayPark: { public: true, visitors: true, customers: true, permit: true, residents: true, employees: true, disabled: true, delivery: true, emergency_services: true, private: true, not_public: true, other: true } satisfies All<T.WhoMayPark>,
      forVehicles: { car: true, electric_car: true, shared_car: true, taxi: true, service_vehicle: true, lorry: true, coach: true, motorhome: true, bicycle: true } satisfies All<T.ParkingVehicle>,
    };
    for (const schema of ["OSMCarPark", "Poi"]) for (const [field, values] of Object.entries(known)) expect(listOf(schema, field).sort(), `${schema}.${field}`).toEqual(Object.keys(values).sort());
    expect(listOf("OSMCarPark", "ruleStatedBy").sort()).toEqual(["access", "name"]);
    const facilities = { parking: true, bicycleParking: true, localPublicTransport: true, publicFacilities: true, lockerSystem: true, taxiRank: true, travelNecessities: true, wifi: true, travelCentre: true, railwayMission: true, dbLounge: true, lostAndFound: true, carRental: true } satisfies All<T.StationFacility>;
    expect(listOf("RegisterFacility", "facility").sort()).toEqual(Object.keys(facilities).sort());
    const desks = { information_desk: true, local_service: true, mobility_service: true } satisfies All<T.StationService>;
    expect(listOf("StationStaff", "service").sort()).toEqual(Object.keys(desks).sort());
  });
  it("are not in the server's lists yet: once these hold them, scripts/next-contract.mjs and this fixture have done their work", () => {
    const lists = JSON.parse(readFileSync(new URL("./fixtures/api-closed-lists.json", import.meta.url), "utf8")) as { lists: Record<string, string[]> };
    expect(Object.keys(lists.lists)).not.toContain("OSMCarPark.whoMayPark");
  });
});

describe("find_parking", () => {
  const AT = { lat: 50, lon: 10 };
  const answer = (parks: unknown[], page: object | null, sites: "sites" | "none" = "none"): Answer => answerOf("listParkingOptions", (a) => {
    if (sites === "none") a.data = [];
    a.meta.around = { ...a.meta.around, osmCarParks: parks, osmDataAsOf: "2026-12-28", ...(page === null ? {} : { osmPage: { limit: 25, ...page } }) };
  });
  const run = (parks: unknown[], page: object | null, args: object = {}, language: Language = "en", takes = ["listParkingOptions?osm_cursor"]) => ask("find_parking", { ...AT, ...args }, { listParkingOptions: answer(parks, page) }, language, takes);

  it("says what a car park's publisher states of it on a line of its own", async () => {
    atMoment("2026-03-29T20:00:00Z");
    const said: string[] = [];
    for (const language of ["de", "en"] as const) {
      const { text, r } = await ask("find_parking", AT, { listParkingOptions: answer([], null, "sites") }, language);
      said.push(text);
      const site = (r.structuredContent?.["facilities"] as Record<string, unknown>[])[0]!;
      expect(site).toMatchObject({ openingState: "closed", fee: { charged: true, text: "2 EUR", hours: null }, maxStay: { minutes: 780 }, capacityTotal: expect.any(Number) as number, capacityDisabled: 4, addressText: "Marktweg 1, 10001 Kansilkamp" });
    }
    await pinned("next", said.join("\n\n"));
  });
  it("names no car park without its rule, in the API's order, and says once that none is stated", async () => {
    const { lines, r } = await run(PARKS, { total: 4, nextCursor: null, hasMore: false });
    expect(lines.slice(1, 7)).toEqual([
      "1. Alexa, public — 0.1 km", "2. Rewe, only for customers, by its name — 0.2 km, Marktweg 1", "3. Radhaus, only for bicycles — 0.3 km", "4. Hof — 0.4 km",
      "Where it is not said beside a name who may park there, it is not stated.", "OpenStreetMap data as of 2026-12-28",
    ]);
    expect(r._meta?.["nextCursor"] ?? null).toBeNull();
    expect((r.structuredContent?.["osmFacilities"] as object[])[1]).toMatchObject({ name: "Rewe", whoMayPark: ["customers"], forVehicles: null, ruleStatedBy: ["name"] });
    expect((await run(PARKS, null, {}, "de")).lines[2]).toBe("2. Rewe, nur für Kunden, dem Namen nach — 0,2 km, Marktweg 1");
  });
  it("gives the first page and the way to the next one, and answers that one with the car parks alone", async () => {
    const first = await run(PARKS.slice(0, 2), { total: 57, nextCursor: "25", hasMore: true });
    expect(first.text).toContain('OpenStreetMap maps 57 there in all; the next ones with cursor "25".');
    expect(first.r._meta?.["nextCursor"]).toBe("25");
    expect(first.asked.find((a) => a.op === "listParkingOptions")!.params["osm_cursor"]).toBeUndefined();
    const next = await run(PARKS.slice(2), { total: 57, nextCursor: null, hasMore: false }, { cursor: "25" });
    expect(next.asked.find((a) => a.op === "listParkingOptions")!.params["osm_cursor"]).toBe("25");
    expect(next.text).toContain("26. Radhaus, only for bicycles");
    expect(next.text).not.toContain("cursor");
    expect(next.r.structuredContent).toMatchObject({ osmFacilities: [{ name: "Radhaus" }, { name: "Hof" }] });
    expect(next.r.structuredContent?.["facilities"]).toBeUndefined();
  });
  it("says the way to the next page in the seven languages", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(`${l}: ${(await run(PARKS.slice(0, 1), { total: 57, nextCursor: "25", hasMore: true }, {}, l)).lines.find((x) => x.includes('"25"')) ?? "-"}`);
    await pinned("next", said.join("\n"));
  });
  it("says that there is no further one, in the seven languages, and never that there is no car park", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) said.push(`${l}: ${(await run([], { total: 57, nextCursor: null, hasMore: false }, { cursor: "75" }, l)).lines[0]!}`);
    await pinned("next", said.join("\n"));
  });
  it("says that no further page can be read where the API takes no cursor or the search has none, never the first page again", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) {
      const { asked, text, r } = await run(PARKS, null, { cursor: "25" }, l, []);
      expect(asked).toEqual([]);
      expect(r).toMatchObject({ isError: true, _meta: { errorCode: "unavailable" } });
      said.push(`${l}: ${text}`);
    }
    await pinned("next", said.join("\n"));
    for (const args of [{ road: "A7" }, { kind: "disabled_badge" }, { kind: "motorhome" }, { kind: "bicycle" }]) expect((await run(PARKS, null, { cursor: "25", ...args })).r.isError, JSON.stringify(args)).toBe(true);
    expect((await run(PARKS, null, { cursor: "25", kind: "car_park" })).r.isError).not.toBe(true);
  });
  it("one sentence says that fees, hours and who may park are not known, only while the API states none of them", async () => {
    const old = structuredClone(answer(PARKS, null, "sites"));
    const strip = (o: Record<string, unknown>, keys: string[]) => { for (const k of keys) delete o[k]; };
    const facts = ["openingState", "openUntil", "opensAt", "openingHours", "fee", "maxStay", "note", "address", "addressText", "capacityTotal", "capacityDisabled", "factsUpdatedAt", "factsReadAt"], rule = ["whoMayPark", "forVehicles", "ruleStatedBy"];
    for (const p of old.data as Record<string, unknown>[]) strip(p, facts);
    const sitesOnly = structuredClone(old);
    for (const p of old.meta.around.osmCarParks as Record<string, unknown>[]) strip(p, rule);
    const said: string[] = [];
    for (const l of LANGUAGES) {
      const { lines } = await ask("find_parking", AT, { listParkingOptions: old }, l);
      said.push(`${l}: ${lines[lines.findLastIndex((x) => x.includes("OpenStreetMap")) + 1]!}`);
    }
    await pinned("next", said.join("\n"));
    const SAID = "Fees, opening hours and who may park there are not known here.";
    const on = async (a: Answer) => (await ask("find_parking", AT, { listParkingOptions: a })).text.split(SAID).length - 1;
    const mappedOnly = structuredClone(old);
    mappedOnly.data = [];
    expect([await on(old), await on(mappedOnly), await on(sitesOnly), await on(answer(PARKS, null, "sites")), await on(answer([], null, "sites")), await on(answer(PARKS, null))]).toEqual([1, 1, 0, 0, 0, 0]);
  });
});

describe("find_nearby", () => {
  const near = (change: (d: T.NearbyData) => void) => answerOf("listNearby", (a) => { a.data = {}; change(a.data as T.NearbyData); });
  const site = answerOf("listParkingOptions").data[0] as T.ParkingSite;
  const run = (change: (d: T.NearbyData) => void, language: "de" | "en" = "en") => ask("find_nearby", { lat: 50, lon: 10, categories: ["parking"] }, { listNearby: near(change) }, language);

  it("names OpenStreetMap's car parks in the API's order with who may park there, how many of how many, and the note", async () => {
    const { text, r } = await run((d) => { Object.assign(d, { osmParking: [PARKS[1], PARKS[0], PARKS[3]], osmParkingTotal: 57 }); });
    expect(text).toContain(", 3 of 57: Rewe (only for customers, by its name, 0.2 km); Alexa (public, 0.1 km); Hof (0.4 km)\n  Where it is not said beside a name who may park there, it is not stated.");
    expect(r.structuredContent).toMatchObject({ osmParkingTotal: 57, osmParking: [{ name: "Rewe", distanceKm: 0.2, whoMayPark: ["customers"] }, { name: "Alexa" }, { name: "Hof", whoMayPark: null }] });
    expect((await run((d) => { Object.assign(d, { osmParking: [PARKS[1]], osmParkingTotal: 1 }); }, "de")).text).toContain(": Rewe (nur für Kunden, dem Namen nach, 0,2 km)");
  });
  it("names one without a name by the word find_parking has for it", async () => {
    const { text, r } = await run((d) => { Object.assign(d, { osmParking: [{ ...PARKS[1], name: null }], osmParkingTotal: 1 }); });
    expect(text).toContain(": Car park (only for customers, by its name, 0.2 km)");
    expect(r.structuredContent).toMatchObject({ osmParking: [{ name: null, distanceKm: 0.2 }] });
  });
  it("says of a publisher's car park whether it is open now, where that is known", async () => {
    const at = (o: object) => run((d) => { Object.assign(d, { parking: [{ ...site, name: "Dom", distanceM: 300, ...o }] }); });
    const open = await at({ openingState: "open", openUntil: null, opensAt: null });
    expect(open.text).toContain("Dom (open, 0.3 km)");
    expect(open.r.structuredContent).toMatchObject({ parking: [{ name: "Dom", openingState: "open", openUntil: null, opensAt: null }] });
    expect((await at({ openingState: "unknown", openUntil: null, opensAt: null })).text).toContain("Dom (0.3 km)");
  });
  it("counts only where the API gives a greater total", () => {
    expect([ofTotal(3, undefined, "en"), ofTotal(3, 3, "en"), ofTotal(3, 2, "en"), ofTotal(3, 4, "en")]).toEqual(["", "", "", ", 3 of 4"]);
    expect(LANGUAGES.map((l) => ofTotal(3, 57, l))).toEqual([", 3 von 57", ", 3 of 57", ", 3 из 57", ", 3 от 57", ", 3 з 57", ", 3 din 57", ", 57 içinden 3"]);
  });
});

describe("find_poi", () => {
  const poi = (o: object) => answerOf("listPois", (a) => { Object.assign(a.data[0], o); });
  const run = (o: object, language: "de" | "en" = "en") => ask("find_poi", { query: "Parkplatz", lat: 47.6, lon: 7.9 }, { listPois: poi(o) }, language);
  it("names a car park with its rule, and says where none is stated", async () => {
    const { text, r } = await run({ kind: "parking", name: "Rewe", whoMayPark: ["customers"], ruleStatedBy: ["access"] });
    expect(text).toContain("1. Rewe, only for customers — ");
    expect(r.structuredContent).toMatchObject({ results: [{ name: "Rewe", whoMayPark: ["customers"], forVehicles: null, ruleStatedBy: ["access"] }] });
    expect((await run({ kind: "parking", name: "Rewe", forVehicles: ["coach"] }, "de")).text).toContain("1. Rewe, nur für Reisebusse — ");
    expect((await run({ kind: "parking", name: "Rewe" })).text).toContain("Where it is not said beside a name who may park there, it is not stated.");
  });
  it("says nothing of parking of anything else", async () => {
    const { text, r } = await run({});
    expect(text).not.toContain("who may park");
    expect(Object.keys((r.structuredContent?.["results"] as object[])[0]!)).not.toContain("whoMayPark");
  });
});

describe("a filling station's hours", () => {
  const run = (o: object, language: "de" | "en" = "en") => ask("find_fuel_station", { lat: 49.17, lon: 7.8, fuel: "e10" }, { listFuelOptions: answerOf("listFuelOptions", (a) => { a.data.length = 1; Object.assign(a.data[0], o); }) }, language);
  it("open until, and opens at, where the API gives the end of the state", async () => {
    atMoment("2026-12-29T12:00:00Z");
    const soon = "2026-12-29T21:00:00Z";
    expect((await run({ openingState: "open", openUntil: soon })).text).toMatch(/open until 22:00/u);
    expect((await run({ openingState: "open", openUntil: soon }, "de")).text).toMatch(/offen bis 22:00/u);
    expect((await run({ openingState: "closed", opensAt: soon })).text).toMatch(/closed, opens at 22:00/u);
    expect((await run({ openingState: "unknown", openUntil: null, opensAt: null })).text).not.toMatch(/open until|opens/u);
  });
});

describe("a station's services", () => {
  const NOW = new Date("2026-12-30T12:00:00Z");
  const staff = (o: Partial<T.StationStaff> = {}): T.StationStaff => ({ service: "information_desk", onSite: null, meetingPoint: null, openingState: "open", openUntil: "2026-12-30T21:00:00Z", opensAt: null, openingHours: null, ...o });
  const en = (flags: string[], s: T.StationServices) => serviceLines(flags, s, "en", NOW);
  it("every facility and every desk in the seven languages", async () => {
    const facilities = listOf("RegisterFacility", "facility"), desks = listOf("StationStaff", "service");
    const said = LANGUAGES.map((l) => serviceLines([], {
      facilities: facilities.flatMap((facility) => [{ facility, present: true }, { facility, present: false }]), servicePhone: "030/5550100", mobilityService: "Nur nach Voranmeldung",
      staff: [...desks.map((service) => staff({ service })), staff({ onSite: true, meetingPoint: "Bahnsteig 1" }), staff({ onSite: false, openingState: "unknown" })],
    }, l, NOW).join("\n"));
    await pinned("next", said.join("\n\n"));
    for (const text of said) for (const code of [...facilities.filter((f) => f !== "parking" && f !== "wifi"), ...desks]) expect(text).not.toContain(code);
  });
  it("from the flags alone, as an API before states them", () => {
    expect(en(["taxiRank", "wifi"], {})).toEqual(["according to Deutsche Bahn: taxi rank, Wi-Fi"]);
    expect(en([], {})).toEqual([]);
  });
  it("what is there, what is not, and nothing of what is not known here", () => {
    expect(en(["parking"], { facilities: [{ facility: "wifi", present: true }, { facility: "carRental", present: false }, { facility: NEW, present: true }, { facility: NEW, present: false }] })).toEqual(["according to Deutsche Bahn: Wi-Fi", "not available, according to Deutsche Bahn: car rental"]);
    expect(en([], { facilities: [], servicePhone: " ", mobilityService: null, staff: [staff({ service: NEW })] })).toEqual([]);
  });
  it("a desk: its hours, where its staff are, and its name alone where nothing is stated", () => {
    const desk = (o: Partial<T.StationStaff>) => en([], { staff: [staff(o)] });
    expect(desk({ onSite: true, meetingPoint: "Bahnsteig 1" })).toEqual(['DB information desk: open until 22:00; staff at the station; meeting point: "Bahnsteig 1"']);
    expect(desk({ openingState: "unknown", openUntil: null })).toEqual(["DB information desk"]);
    expect(desk({ openingState: "unknown", openUntil: null, onSite: false })).toEqual(["DB information desk: staff come to the station"]);
  });
  it("on the station's page, in describe_station", async () => {
    const page = answerOf("getStationPage");
    const { stationPageSectionsText, pageFromApi, stationData } = await import("../src/tools/station-sections.js");
    const read = pageFromApi(page.data, "X");
    for (const language of ["de", "en"] as const) {
      const text = stationPageSectionsText(read, language, NOW);
      expect(text).toContain(language === "de" ? "Servicetelefon: 030/5550100" : "service telephone: 030/5550100");
      expect(text).toContain(language === "de" ? "laut DB: Parkplatz, WLAN" : "according to Deutsche Bahn: car park, Wi-Fi");
    }
    expect(JSON.stringify(stationData(read, "en"))).toContain('"servicePhone":"030/5550100"');
  });
});
