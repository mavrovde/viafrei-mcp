/**
 * What a place is called (src/tools/place-name.ts), and each list and answer that shows one without a name of its own.
 * Every row is made up.
 */
import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { junctionName, nameData, placeName, saidInName, type Callable } from "../src/tools/place-name.js";
import { objectsAt } from "../src/tools/address-words.js";
import { ask, answerOf, type Answer } from "./released.js";

type Row = Record<string, unknown>;
const AT = { lat: 50, lon: 10 };
const WITHHELD = { operator_withheld: "yes" }, PRIVATE = { operator_private: "yes" };
/** The planted places: what the row holds beside its kind. */
const PLANTED: Readonly<Record<string, Callable & { street?: string }>> = {
  operatorOnly: { name: null, operator: "Sparkasse KölnBonn", brand: null, street: "Marktweg 5" },
  brandOnly: { name: null, operator: null, brand: "Kette" },
  alike: { name: null, operator: "Kette", brand: "kette", nearStreet: "Ringstraße" },
  street: { name: null, operator: null, brand: null, nearStreet: "Marktweg" },
  nothing: { name: null, operator: null, brand: null },
  withheld: { name: null, operator: null, brand: null, nearStreet: "Marktweg", moreFacts: WITHHELD },
  private: { name: null, operator: null, brand: null, moreFacts: PRIVATE },
  withheldBrand: { name: null, operator: null, brand: "Kette", moreFacts: WITHHELD },
  named: { name: "Bank am Tor", operator: null, brand: null, moreFacts: WITHHELD },
};
/** An answer of the coming API, which lists places without a name: no released schema knows an empty one. */
const coming = (op: string, change: (a: Answer) => void): Answer => answerOf(op, change, true);
const called = (key: string, language: Language): string => placeName(PLANTED[key]!, { kind: "amenity=atm", street: PLANTED[key]!.street ?? null }, language);

describe("what a place is called", () => {
  it("its kind, by whom, where, and what is not known, in German and English", () => {
    expect(Object.fromEntries(Object.keys(PLANTED).map((k) => [k, [called(k, "de"), called(k, "en")]]))).toEqual({
      operatorOnly: ["Geldautomat, Sparkasse KölnBonn, Marktweg 5", "Cash machine, Sparkasse KölnBonn, Marktweg 5"],
      brandOnly: ["Geldautomat, Kette", "Cash machine, Kette"],
      alike: ["Geldautomat, Kette, nahe Ringstraße", "Cash machine, Kette, near Ringstraße"],
      street: ["Geldautomat, nahe Marktweg, Betreiber unbekannt", "Cash machine, near Marktweg, operator unknown"],
      nothing: ["Geldautomat, nähere Angaben unbekannt", "Cash machine, details are unknown"],
      withheld: ["Geldautomat, nahe Marktweg, Betreiber wird nicht angezeigt", "Cash machine, near Marktweg, operator not shown"],
      private: ["Geldautomat, privat betrieben", "Cash machine, privately run"],
      withheldBrand: ["Geldautomat, Kette", "Cash machine, Kette"],
      named: ["Bank am Tor", "Bank am Tor"],
    });
  });
  it("in the five other languages", () => {
    const said = (l: Language) => ["street", "nothing", "withheld", "private"].map((k) => called(k, l));
    expect(Object.fromEntries(LANGUAGES.filter((l) => l !== "de" && l !== "en").map((l) => [l, said(l)]))).toEqual({
      ru: ["Банкомат, рядом с Marktweg, оператор неизвестен", "Банкомат, подробности неизвестны", "Банкомат, рядом с Marktweg, оператор не показан", "Банкомат, частное управление"],
      bg: ["Банкомат, близо до Marktweg, операторът е неизвестен", "Банкомат, подробностите са неизвестни", "Банкомат, близо до Marktweg, операторът не се показва", "Банкомат, частно управление"],
      uk: ["Банкомат, поблизу Marktweg, оператор невідомий", "Банкомат, подробиці невідомі", "Банкомат, поблизу Marktweg, оператора не показано", "Банкомат, приватне управління"],
      ro: ["Bancomat, lângă Marktweg, operator necunoscut", "Bancomat, detalii necunoscute", "Bancomat, lângă Marktweg, operatorul nu este afișat", "Bancomat, administrat privat"],
      tr: ["Para çekme makinesi, Marktweg yakınında, işletmeci bilinmiyor", "Para çekme makinesi, ayrıntılar bilinmiyor", "Para çekme makinesi, Marktweg yakınında, işletmeci gösterilmiyor", "Para çekme makinesi, özel işletme"],
    });
  });
  it("an empty text is no name, and the street the line says is not said twice yet is known", () => {
    expect(placeName({ name: " ", operator: "", brand: " " }, { kind: "atm", category: "amenity" }, "en")).toBe("Cash machine, details are unknown");
    expect(placeName({ name: null }, { kind: "amenity=atm", street: "Marktweg 5", streetSaid: true }, "en")).toBe("Cash machine, operator unknown");
    expect(nameData({ name: "" }, { kind: "amenity=atm" }, "en")).toEqual({ name: null, label: "Cash machine, details are unknown" });
    expect(nameData({ name: "Bank am Tor" }, { kind: "amenity=atm" }, "en")).toEqual({ name: "Bank am Tor" });
  });
  it("the details are unknown only where nothing else is stated: no fact, no rule, no price", () => {
    const said = (o: object) => placeName({ name: null, ...o }, { kind: "amenity=atm" }, "en").replace("Cash machine, ", "");
    const empty = { openingHours: null, openingState: "unknown", openUntil: null, fee: null, maxStay: null, payment: { accepted: [], refused: [] }, cuisine: [], phone: null, maxHeight: { centimetres: null, unlimited: false }, moreFacts: {}, prices: [], whoMayPark: null };
    expect([said({}), said(empty)]).toEqual(["details are unknown", "details are unknown"]);
    for (const o of [{ openingState: "open" }, { openingState: "closed" }, { openingHours: { alwaysOpen: null, times: null, publicHolidays: "not_stated", exceptions: [], text: null } }, { fee: { charged: false, text: null, hours: null } }, { payment: { accepted: ["cash"], refused: [] } },
      { phone: "1" }, { capacityDisabled: 0 }, { moreFacts: { lit: "yes" } }, { whoMayPark: ["customers"] }, { prices: [{ fuel: "e5" }] }]) expect(said({ ...empty, ...o }), JSON.stringify(o)).toBe("operator unknown");
    expect(placeName({ name: null }, { kind: "amenity=atm", told: true }, "en")).toBe("Cash machine, operator unknown");
  });
  it("which facts the name says already", () => {
    expect(Object.fromEntries(Object.keys(PLANTED).map((k) => [k, saidInName(PLANTED[k]!)]))).toEqual({
      operatorOnly: ["operator"], brandOnly: ["brand"], alike: ["operator", "brand"], street: ["operator"], nothing: ["operator"], withheld: ["operator"], private: ["operator"], withheldBrand: ["brand"], named: [],
    });
  });
  it("a junction by its number and road, else that its details are unknown", () => {
    const j = (o: object) => junctionName({ name: null, road: null, number: null, ...o }, "en");
    expect([j({ name: "Köln-Süd", road: "A4" }), j({ name: "A4 Köln-Süd", road: "A4" }), j({ name: "", road: "A4", number: "12" }), j({ road: "A4" }), j({ number: "12" }), j({})]).toEqual([
      "Köln-Süd (A4)", "A4 Köln-Süd", "Junction 12, A4", "Junction, A4", "Junction 12, road unknown", "Junction, details are unknown",
    ]);
  });
});

/** A place of an everyday need, of the released API's own shape. */
const need = (key: string, o: Row = {}): Row => {
  const { street, ...row } = PLANTED[key]!;
  return { openingState: "unknown", moreFacts: null, kind: "amenity=atm", street: street === undefined ? null : street.split(" ")[0], houseNo: street?.split(" ")[1] ?? null, distanceM: 300, ...row, ...o };
};
const nearby = (data: object): Answer => coming("listNearby", (a) => { a.data = data; });
const needs = (kind: string, places: Row[]): Answer => nearby({ needs: [{ need: kind, radiusM: 1000, widened: false, places }] });

describe("find_nearby", () => {
  it("lists every place of a need, the nearest first, whether it has a name or not", async () => {
    const places = [need("named", { distanceM: 400 }), need("operatorOnly", { distanceM: 100 }), need("street", { distanceM: 200 }), need("nothing", { distanceM: 500 })];
    const { text, r } = await ask("find_nearby", { ...AT, categories: ["cash_machine"] }, { listNearby: needs("cash_machine", places) }, "de");
    expect(text).toContain("Geldautomat, Sparkasse KölnBonn, Marktweg 5 (0,1 km); Geldautomat, nahe Marktweg, Betreiber unbekannt (0,2 km); Bank am Tor (0,4 km); Geldautomat, nähere Angaben unbekannt (0,5 km)");
    const listed = ((r.structuredContent!["needs"] as Row)["cash_machine"] as Row)["places"] as Row[];
    expect(listed.map((p) => [p["name"], p["label"]])).toEqual([[null, "Geldautomat, Sparkasse KölnBonn, Marktweg 5"], [null, "Geldautomat, nahe Marktweg, Betreiber unbekannt"], ["Bank am Tor", undefined], [null, "Geldautomat, nähere Angaben unbekannt"]]);
  });
  it("a post office without a name among places of several kinds says its kind once", async () => {
    const { text } = await ask("find_nearby", { ...AT, categories: ["money"] }, { listNearby: needs("money", [need("brandOnly", { kind: "amenity=post_office" }), need("named", { kind: "amenity=bank", name: "Tor", distanceM: 900 })]) });
    expect(text).toContain("Post office, Kette (0.3 km); Tor (bank, 0.9 km)");
  });
  it("the only place says that its operator is withheld, with a name of its own as without", async () => {
    const one = async (key: string) => (await ask("find_nearby", { ...AT, categories: ["cash_machine"] }, { listNearby: needs("cash_machine", [need(key)]) })).text;
    expect(await one("named")).toContain("Bank am Tor (0.3 km; operator not shown)");
    expect(await one("withheldBrand")).toContain("Cash machine, Kette (0.3 km; operator not shown)");
    expect((await one("withheld")).match(/operator not shown/gu)).toHaveLength(1);
  });
  it("a filling station without a price, a charging station and a junction", async () => {
    const osm = { ...need("operatorOnly"), address: { street: "Marktweg", number: "5", postcode: null, place: "Musterstadt" }, location: AT, sourceFamily: "osm" };
    const charging = { ...(answerOf("listChargingOptions").data as Row[])[0], name: null, operator: null, distanceM: 100 };
    const { text, r } = await ask("find_nearby", { ...AT, categories: ["fuel", "charging", "junction"] }, { listNearby: nearby({
      fuel: [{ name: null, brand: null, distanceM: 200, prices: [] }], osmFuel: [osm, { ...osm, ...PLANTED["nothing"], address: null }], charging: [charging],
      junctions: [{ name: null, road: "A4", number: "12", distanceM: 700, location: AT }, { name: null, road: null, number: null, distanceM: 800, location: AT }],
    }) });
    expect(text).toContain("Super E5: Filling station, details are unknown (0.2 km)");
    expect(text).toContain("1) Filling station, Sparkasse KölnBonn, Marktweg 5, Musterstadt (0.3 km); 2) Filling station, details are unknown (0.3 km)");
    expect(text).toContain("- charging: Charging station, details are unknown (0.1 km");
    expect(text).toContain("Junction 12, A4 (0.7 km)");
    expect(text).toContain("Junction, details are unknown (0.8 km)");
    expect(r.structuredContent).toMatchObject({
      fuel: [{ name: null, label: "Filling station, details are unknown" }], charging: [{ name: null, label: "Charging station, details are unknown" }],
      junction: [{ name: null, label: "Junction 12, A4", road: "A4" }, { name: null, label: "Junction, details are unknown" }],
    });
  });
});

describe("find_poi", () => {
  const poi = (key: string, o: Row = {}): Row => {
    const { street, ...row } = PLANTED[key]!;
    return { ...(answerOf("listPois").data as Row[])[0], nearStreet: null, category: "amenity", kind: "atm", street: street === undefined ? null : street.split(" ")[0], number: street?.split(" ")[1] ?? null, postcode: null, place: "Musterstadt", nearestAddress: null, landCode: null, distanceM: null, location: AT, openingState: "unknown", moreFacts: null, ...row, ...o };
  };
  it("one line each, the address beside the name and not in it; in the data its name stays empty", async () => {
    const rows = ["operatorOnly", "alike", "street", "nothing", "withheld", "named"].map((k) => poi(k));
    rows.push(poi("street", { nearestAddress: { street: "Marktweg", number: "7", postcode: null, place: "Musterstadt", distanceM: 20 } }));
    const { lines, r } = await ask("find_poi", { name: "Text", in: "Musterstadt" }, { listPois: coming("listPois", (a) => { a.data = rows; }) });
    expect(lines.filter((x) => /^\d\. /u.test(x))).toEqual([
      "1. Cash machine, Sparkasse KölnBonn — Marktweg 5, Musterstadt, 50.00000, 10.00000",
      "2. Cash machine, Kette, near Ringstraße — Musterstadt, 50.00000, 10.00000",
      "3. Cash machine, near Marktweg, operator unknown — Musterstadt, 50.00000, 10.00000",
      "4. Cash machine, details are unknown — Musterstadt, 50.00000, 10.00000",
      "5. Cash machine, near Marktweg, operator not shown — Musterstadt, 50.00000, 10.00000",
      "6. Bank am Tor — cash machine, Musterstadt, 50.00000, 10.00000",
      expect.stringMatching(/^7\. Cash machine, /u),
    ]);
    const results = r.structuredContent!["results"] as Row[];
    expect(results.map((x) => x["name"])).toEqual([null, null, null, null, null, "Bank am Tor", null]);
    expect(results[0]).toMatchObject({ label: "Cash machine, Sparkasse KölnBonn, Marktweg 5", operator: "Sparkasse KölnBonn" });
    expect(results[5]).not.toHaveProperty("label");
  });
  it("a street the nearest address says is not said twice", async () => {
    const row = poi("street", { place: null, nearestAddress: { street: "Marktweg", number: "7", postcode: null, place: "Musterstadt", distanceM: 20 } });
    const { text } = await ask("find_poi", { name: "Text", in: "Musterstadt" }, { listPois: coming("listPois", (a) => { a.data = [row]; }) });
    expect(text).toContain("1. Cash machine, operator unknown — nearest address Marktweg 7, Musterstadt (20 m)");
  });
});

describe("the resolver", () => {
  const poi = (key: string): T.Poi => ({ category: "amenity", kind: "atm", street: null, number: null, postcode: null, place: null, location: AT, distanceM: null, openingState: "unknown", moreFacts: null, ...PLANTED[key] }) as unknown as T.Poi;
  it("offers a place without a name by what it is, with its point to ask by", async () => {
    const answer = coming("resolvePlace", (a) => {
      a.data = null;
      a.meta.unresolved = "ambiguous";
      a.meta.suggestions = [{ name: null, kind: "poi", location: AT, districtCode: null, poi: poi("alike") }, { name: null, kind: "poi", location: AT, districtCode: null, poi: poi("withheld") }];
    });
    const { text, r } = await ask("find_nearby", { place: "Kette" }, { resolvePlace: answer });
    expect(text).toContain("1. Cash machine, Kette, near Ringstraße — 50.00000, 10.00000\n2. Cash machine, near Marktweg, operator not shown — 50.00000, 10.00000");
    expect(r.structuredContent!["candidates"]).toMatchObject([{ name: null, label: "Cash machine, Kette, near Ringstraße" }, { name: null, label: "Cash machine, near Marktweg, operator not shown" }]);
  });
  it("names the one it found so, in the text and in the data", async () => {
    const answer = coming("resolvePlace", (a) => { a.data = { ...a.data, name: null, label: null, kind: "poi", poi: poi("alike") }; });
    const { text, r } = await ask("find_place", { query: "Kette" }, { listPlaces: answerOf("listPlaces", (a) => { a.data = []; }), resolvePlace: answer });
    expect(text).toContain("1. Cash machine, Kette, near Ringstraße");
    expect((r.structuredContent!["results"] as Row[])[0]).toMatchObject({ name: null, label: "Cash machine, Kette, near Ringstraße" });
  });
});

describe("find_address", () => {
  const object = (key: string, o: Partial<T.AddressObject> = {}): T.AddressObject => ({ alsoNamed: [], kinds: ["amenity=atm"], distanceM: 0, ownAddress: true, openingState: "unknown", moreFacts: null, ...PLANTED[key], ...o }) as T.AddressObject;
  const at = (objects: T.AddressObject[]): T.Address => ({ street: "Marktweg", number: "5", postcode: null, place: "Musterstadt", land: null, location: AT, objects });
  it("two alike at one point are two, the same one at the next point is one", () => {
    const [first, second] = [object("nothing"), object("nothing", { distanceM: 9 })];
    expect(objectsAt([at([first, second])])).toEqual([first, second]);
    expect(objectsAt([at([first, second]), at([object("nothing", { distanceM: 12 })])])).toEqual([first, second]);
    expect(objectsAt([at([object("named")]), at([object("named")])])).toHaveLength(1);
  });
  it("what stands there by its kinds and by whom; its own address is not said again", async () => {
    const answer = coming("listAddresses", (a) => { a.data = { addresses: [at([object("operatorOnly"), object("nothing"), object("street", { ownAddress: false, distanceM: 12, kinds: ["amenity=atm", "amenity=bank"] })])] }; });
    const { text, r } = await ask("find_address", { query: "Marktweg 5, Musterstadt" }, { listAddresses: answer });
    expect(text).toContain("- Cash machine, Sparkasse KölnBonn\n- Cash machine, operator unknown\n- Cash machine / bank, near Marktweg, operator unknown (no address of its own, 12 m away)");
    expect((r.structuredContent!["objects"] as Row[]).map((o) => o["name"])).toEqual([null, null, null]);
  });
});

describe("describe_location", () => {
  const where = async (junction: object, language: Language = "en") => {
    const answer = coming("describeLocation", (a) => { a.data = { ...a.data, junction: { location: AT, from: "osm", ...junction } }; });
    return (await ask("describe_location", AT, { describeLocation: answer, getPlacesCoverage: answerOf("getPlacesCoverage") }, language)).lines.filter((l) => /junction|interchange|Anschlussstelle/iu.test(l));
  };
  it("a junction without a name, with and without its road and number, is said and loses no answer", async () => {
    for (const name of [null, "", " "]) {
      expect(await where({ name, road: "A4", number: "12" })).toEqual(["- Junction 12, A4 (0 m)"]);
      expect(await where({ name, road: "A4" })).toEqual(["- Junction, A4 (0 m)"]);
      expect(await where({ name, road: null, number: "12" })).toEqual(["- Junction 12, road unknown (0 m)"]);
      expect(await where({ name, road: null, number: null })).toEqual(["- Junction, details are unknown (0 m)"]);
    }
    expect(await where({ name: null, road: "A4", number: "12" }, "de")).toEqual(["- Anschlussstelle 12, A4 (0 m)"]);
  });
  it("one with a name as before", async () => {
    expect(await where({ name: "Köln-Süd", road: "A4", number: "12" })).toEqual(["- Junction: Köln-Süd (A4) (0 m)"]);
  });
});

describe("stops, stations and sites without a name", () => {
  const station = (name: string | null): Row => ({ ...(coming("listStations", () => undefined).data as Row[])[0], name, distanceM: 200 });
  it("find_nearby: a station, and a publisher's car park by its kind and operator", async () => {
    const site = { ...(answerOf("listParkingOptions").data as Row[])[0], name: null, operator: "Stadtwerke", kind: "garage", address: null, addressText: null, distanceM: 300 };
    const { text, r } = await ask("find_nearby", { ...AT, categories: ["station", "parking"] }, { listNearby: nearby({ stations: [station("")], parking: [site] }) });
    expect(text).toContain("Station, name unknown (0.2 km)");
    expect(text).toMatch(/: Car park \(Parkhaus\), Stadtwerke \(/u);
    expect(r.structuredContent).toMatchObject({ station: [{ name: null, label: "Station, name unknown" }], parking: [{ name: null, label: "Car park (Parkhaus), Stadtwerke" }] });
  });
  it("find_parking: the publisher's site in the line and in the data", async () => {
    const answer = coming("listParkingOptions", (a) => { a.data = [{ ...a.data[0], name: "", operator: null, kind: "garage" }]; });
    const { text, r } = await ask("find_parking", AT, { listParkingOptions: answer });
    expect(text).toMatch(/1\. Car park \(Parkhaus\), operator unknown — /u);
    expect((r.structuredContent!["facilities"] as Row[])[0]).toMatchObject({ name: null, label: expect.stringMatching(/^Car park \(Parkhaus\), /u) as string });
  });
  it("get_departures around a place, and the board of one stop", async () => {
    const boards = coming("listStopBoards", (a) => { a.data.stops = [{ ...a.data.stops[0], name: null, stopId: "1:de:7", departures: [] }]; });
    expect((await ask("get_departures", AT, { listStopBoards: boards })).text).toMatch(/^Stop, name unknown[^\n]* — stop_id 1:de:7:$/mu);
    const board = coming("listStationDepartures", (a) => { a.data.station.name = ""; a.data.departures = []; });
    expect((await ask("get_departures", { stop_id: "1:de:7" }, { listStationDepartures: board })).text).toContain("Stop, name unknown");
  });
  it("find_cheapest_fuel and find_fuel_station: in the reader's language, never the German word", async () => {
    const fuel = coming("listFuelOptions", (a) => { a.data = [{ ...a.data[0], name: null, brand: null }]; });
    for (const tool of ["find_cheapest_fuel", "find_fuel_station"]) expect((await ask(tool, AT, { listFuelOptions: fuel })).text, tool).toMatch(/1\. Filling station, operator unknown — /u);
  });
  it("find_sharing: by its system, never by its id", async () => {
    const bikes = coming("listSharingOptions", (a) => { const bike = { location: AT, distanceM: 100, sourceFamily: "x", system: "x", bikes: 2, electricBikes: 0, freeDocks: 1, available: true, current: true, renting: true, countedAt: null }; a.data.stations = [{ ...bike, id: "sys:77", name: null, systemLabel: "Stadtrad" }, { ...bike, id: "sys:78", name: "Markt", systemLabel: "Stadtrad" }]; });
    const { text, r } = await ask("find_sharing", AT, { listSharingOptions: bikes });
    expect(text).toContain("- Shared-bike station, Stadtrad — ");
    expect(text).toContain("- Markt (Stadtrad) — ");
    expect(text).not.toContain("sys:77");
    expect((r.structuredContent!["stations"] as Row[])[0]).toMatchObject({ name: null, label: "Shared-bike station, Stadtrad" });
  });
  it("a stop without a name is never the one a name asks for; offered, it has its stop_id", async () => {
    const offer = async (o: Row) => (await ask("describe_station", { station: "Musterstadt" }, { listStations: coming("listStations", (a) => { a.data = [{ ...station(null), ...o }]; }), resolvePlace: answerOf("resolvePlace", (a) => { a.data = null; a.meta.unresolved = "not_found"; a.meta.suggestions = []; }) })).text;
    const text = await offer({ eva: "8000105", evaNumbers: ["8000105"] });
    expect(text).toMatch(/1\. Station, name unknown — [^\n]* — stop_id /u);
    expect(await offer({ eva: null, evaNumbers: [] })).toMatch(/1\. Stop, name unknown — /u);
  });
});
