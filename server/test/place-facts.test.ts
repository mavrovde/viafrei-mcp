/**
 * What every kind of place states of itself (src/tools/place-facts.ts), and each tool that says it, over answers of the
 * contract that states it (next-contract.ts, `later`). Every row is made up.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { conditionText, factsData, groupOf, nearStreetName, placeFacts, poiSaid, siteFacts } from "../src/tools/place-facts.js";
import { severalRules, vehiclesText } from "../src/tools/car-park-words.js";
import { withCapacity } from "../src/tools/parking-words.js";
import { railReasonLine } from "../src/tools/station-sections.js";
import { ask, laterAnswerOf, LATER, type Answer } from "./next-contract.js";
import { atMoment } from "./moment.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-12-30T12:00:00Z");
beforeEach(() => { atMoment("2026-12-30T12:00:00Z"); });
const DATA = JSON.parse(readFileSync(new URL("../catalogue/fact-words.json", import.meta.url), "utf8")) as { names: object; values: object; words: Record<string, object>; phrases: object; groups: Record<string, { kinds?: string[] }> };

type Row = Record<string, unknown>;
const HOURS = { alwaysOpen: false, times: [{ weekdays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], publicHolidays: false, from: "08:00", to: "20:00" }], publicHolidays: "closed", exceptions: [], text: "Mo-Sa 08:00-20:00" };
const NOTHING: Row = {
  openingState: "unknown", openUntil: null, opensAt: null, openingHours: null, fee: null, maxStay: null, capacityTotal: null, capacityDisabled: null, cuisine: null, website: null, phone: null, wheelchair: null,
  payment: null, maxHeight: null, moreFacts: null, factsStatedOn: null, brand: null, operator: null,
};
const OPEN: Row = { ...NOTHING, openingState: "open", openUntil: "2026-12-30T19:00:00Z", openingHours: HOURS };
/** One place of each group of kinds, with all it states. */
const PLACES: Record<string, { category: string; kind: string; name: string | null; row: Row }> = {
  carPark: { category: "amenity", kind: "parking", name: null, row: {
    ...OPEN, nearStreet: "Marktweg", whoMayPark: ["customers"], ruleStatedBy: ["access"], fee: { charged: true, text: null, hours: null, condition: "no @ (stay < 2 hours)" }, maxStay: { minutes: 180, unlimited: false, text: "3 h" }, maxHeight: { centimetres: 210, unlimited: false },
    capacityTotal: 40, capacityDisabled: 2, moreFacts: { parking: "multi-storey", lit: "yes", hgv: "no", supervised: "no", capacity_women: 3 },
  } },
  shop: { category: "shop", kind: "supermarket", name: "Markt am Tor", row: { ...OPEN, brand: "Kette", operator: "Markt GmbH", wheelchair: "yes", payment: { accepted: ["cash", "girocard", "visa"], refused: ["credit_cards"] }, phone: "+49 30 5550100", website: "https://alpha.example", moreFacts: { organic: "only", self_service: "yes" } } },
  food: { category: "amenity", kind: "restaurant", name: "Zum Anker", row: { ...OPEN, cuisine: ["italian", "pizza", "a_later_kitchen"], moreFacts: { outdoor_seating: "yes", takeaway: "no", vegetarian: "limited", kitchen_hours: "Mo-Sa 12:00-19:00", smoking: "outside" }, wheelchair: "limited" } },
  health: { category: "amenity", kind: "doctors", name: "Praxis am Markt", row: { ...OPEN, wheelchair: "no", phone: "+49 30 5550111", moreFacts: { speciality: "general;stomatology", level: "2" } } },
  office: { category: "amenity", kind: "bank", name: "Bank am Ring", row: { ...OPEN, operator: "Ring eG", moreFacts: { cash_machine: "yes" } } },
  leisure: { category: "tourism", kind: "museum", name: "Haus der Kunst", row: { ...OPEN, fee: { charged: false, text: null, hours: null, condition: null }, moreFacts: { toilets: "yes", toilets_wheelchair: "yes" }, factsStatedOn: "2015-03-01" } },
  lodging: { category: "tourism", kind: "hotel", name: "Hotel am See", row: { ...NOTHING, moreFacts: { stars: 4, internet_access: "wlan", rooms: "32", dogs: "leashed" }, website: "https://gamma.example" } },
  fuel: { category: "amenity", kind: "fuel", name: "Tank am Ring", row: { ...OPEN, moreFacts: { shop: "convenience", compressed_air: "yes", car_wash: "no", fuels: "diesel;e10;octane_98" } } },
  charging: { category: "amenity", kind: "charging_station", name: "Ladepark", row: { ...OPEN, openingHours: { ...HOURS, alwaysOpen: true, times: null }, openUntil: null, maxHeight: { centimetres: null, unlimited: true }, payment: { accepted: ["app", "fuel_cards"], refused: [] }, moreFacts: { covered: "yes" } } },
  toilets: { category: "amenity", kind: "toilets", name: null, row: { ...OPEN, fee: { charged: true, text: "0,50 EUR", hours: null, condition: null }, wheelchair: "designated", moreFacts: { changing_table: "yes" } } },
  other: { category: "man_made", kind: "tower", name: "Aussichtsturm", row: { ...OPEN, wheelchair: "no" } },
};
const factsOf = (p: { category: string; kind: string; row: Row }, whole: boolean, l: Language): string[] => placeFacts(p.row as T.PlaceFacts, { kind: p.kind, category: p.category, whole }, l, NOW);
const say = (row: Row, l: Language = "en", kind = "amenity=parking"): string[] => placeFacts({ ...NOTHING, ...row } as T.PlaceFacts, { kind, whole: true }, l, NOW);
const more = (moreFacts: Row, l: Language = "en"): string[] => say({ moreFacts }, l, "x=y");

describe("the words", () => {
  it("are whole: every name, value and word in the seven languages, as they were reviewed", async () => {
    const tables = { names: DATA.names, values: DATA.values, phrases: DATA.phrases, ...DATA.words };
    for (const [name, table] of Object.entries(tables)) for (const [key, words] of Object.entries(table as Record<string, Record<string, string>>)) {
      expect(Object.keys(words), `${name}.${key}`).toEqual(["de", "en", "ru", "bg", "uk", "ro", "tr"]);
      for (const w of Object.values(words)) expect(w.trim(), `${name}.${key}`).not.toBe("");
    }
    await pinned("place-facts", readFileSync(new URL("../catalogue/fact-words.json", import.meta.url), "utf8"));
  });
  it("hold every means of payment and every word for wheelchairs of the contract", () => {
    const place = LATER.components.schemas["NeedPlace"] as { properties: Record<string, unknown> };
    const lists = (node: unknown): string[][] => {
      if (typeof node !== "object" || node === null) return [];
      const n = node as { enum?: unknown[]; $ref?: string };
      if (n.$ref !== undefined) return lists(LATER.components.schemas[n.$ref.split("/").pop()!]);
      return [...(n.enum === undefined ? [] : [n.enum.filter((v): v is string => typeof v === "string")]), ...Object.values(n).flatMap(lists)];
    };
    const means = lists(place.properties["payment"])[0]!, chairs = lists(place.properties["wheelchair"])[0]!;
    expect([means.length, chairs.sort()]).toEqual([20, ["designated", "limited", "no", "yes"]]);
    for (const l of LANGUAGES) {
      expect(new Set(means.map((m) => say({ payment: { accepted: [m], refused: [] } }, l)[0])).size, l).toBe(means.length);
      expect(new Set(chairs.map((w) => say({ wheelchair: w }, l)[0])).size, l).toBe(4);
    }
  });
});

describe("one place of each group of kinds", () => {
  it.each(Object.keys(PLACES))("%s", async (group) => {
    const p = PLACES[group]!;
    expect(groupOf(p.kind, p.category)).toBe(group);
    expect(groupOf(`${p.category}=${p.kind}`)).toBe(group);
    const said = LANGUAGES.map((l) => `${l}\nin a list: ${factsOf(p, false, l).join("; ")}\nalone: ${factsOf(p, true, l).join("; ")}`);
    expect(new Set(said).size).toBe(LANGUAGES.length);
    for (const s of said) expect(s).not.toMatch(/undefined|null|a_later|_/u);
    await pinned("place-facts", said.join("\n\n"));
  });
  it("every kind of the table is of its group, a shop of any word a shop, any other by its family", () => {
    for (const [group, g] of Object.entries(DATA.groups)) for (const kind of g.kinds ?? []) expect(groupOf(kind, "amenity"), kind).toBe(group);
    expect([groupOf("shop=fuel"), groupOf("shop=yes"), groupOf("healthcare=x"), groupOf("office=x"), groupOf("leisure=x"), groupOf("historic=x"), groupOf("x", "x"), groupOf(null, null), groupOf(undefined), groupOf("toString", "toString")])
      .toEqual(["shop", "shop", "health", "office", "leisure", "leisure", "other", "other", "other", "other"]);
  });
  it("in a list only what leads, alone all; in German and English as they are read aloud", () => {
    const shop = PLACES["shop"]!;
    expect(factsOf(shop, false, "en")).toEqual(["open until 20:00", "wheelchair access: yes", expect.stringMatching(/: Kette$/u), "organic: only"]);
    expect(factsOf(shop, true, "de").at(0)).toBe("offen bis 20:00 (Mo–Sa 08:00–20:00, an Feiertagen geschlossen)");
    expect(factsOf(shop, true, "de").slice(-2)).toEqual([expect.stringContaining("+49 30 5550100"), expect.stringContaining("https://alpha.example")]);
  });
});

describe("a fact", () => {
  it("not stated, or of a name or a word not known here, is left out: no code, no guess", () => {
    expect(say({})).toEqual([]);
    expect(placeFacts({}, { kind: "amenity=parking", whole: true }, "en", NOW)).toEqual([]);
    for (const l of LANGUAGES) {
      expect(more({ a_later_fact: "yes", toString: "yes", lit: "a_later_word", surface: "a_later_word", organic: null, level: " ", vegan: ";", dogs: { a: 1 }, hgv: "a_later_word", bus: "customers", toilets: "designated" }, l), l).toEqual([]);
      expect(say({ wheelchair: "a_later_word", cuisine: ["a_later_kitchen"], payment: { accepted: [], refused: [] }, phone: " ", website: "", operator: " ", factsStatedOn: "2010-01-01" }, l), l).toEqual([]);
    }
    expect(say({ cuisine: [] })).toEqual([]);
  });
  it("a number only as one: never invented from a word", () => {
    expect(more({ stars: 4, rooms: "12", beds: "viele", capacity_women: "2-3", capacity_parent: -1, capacity_charging: 1.5, capacity_motorcycle: "123456" })).toEqual(["Stars: 4", "Rooms: 12"]);
    expect(say({ capacityTotal: 0, capacityDisabled: 0 })).toEqual(["Spaces: 0", "no spaces for disabled people"]);
  });
  it("what there is by its name, what is limited or alone with its word, what there is not once at the end", () => {
    expect(more({ covered: "yes", lit: "no", vegan: "only", vegetarian: "limited", attended: "no", reservation: "required" })).toEqual(["covered", "vegan: only", "vegetarian: limited", "booking: required", "no: lit, staff on site"]);
    expect(factsOf({ category: "amenity", kind: "restaurant", row: { ...NOTHING, moreFacts: { takeaway: "no" } } }, false, "en")).toEqual([]);
  });
  it("vehicles by the words of the rule; one with a condition or a group of its own is not said as free to all", async () => {
    expect(more({ hgv: "yes", bus: "designated", motorcar: "no", motorhome: "permissive" })).toEqual([vehiclesText("also", ["lorry", "coach", "motorhome"], "en"), vehiclesText("not", ["car"], "en")]);
    expect(more({ hgv: "customers", bus: "permit" })).toEqual([]);
    await pinned("place-facts", LANGUAGES.map((l) => `${vehiclesText("also", ["lorry", "coach"], l)} | ${vehiclesText("not", ["lorry", "coach"], l)}`).join("\n"));
  });
  it("words that mean one thing are one word; a kitchen of a country by the country's name", () => {
    expect(more({ surface: "sett;cobblestone" })).toHaveLength(1);
    expect(more({ surface: "sett;cobblestone" })).toEqual(more({ surface: "paving_stones" }));
    expect(say({ cuisine: ["iranian", "persian", "coffee_shop", "coffee"] })[0]).toMatch(/: Iran, [^,]+$/u);
    expect(say({ cuisine: ["turkish"] }, "de")[0]).toMatch(/: Türkei$/u);
    expect(more({ fuels: "octane_95;e10;diesel;zzz" })[0]).toMatch(/: 95, E10, [^,]+$/u);
    expect(more({ shop: "kiosk" })).toEqual(more({ shop: "yes" }));
    expect(more({ shop: "no" })).toEqual([expect.stringMatching(/^no: /u)]);
  });
  it("a means of payment not known here is another one; one said twice is said once", () => {
    const [text] = say({ payment: { accepted: ["cash", "a_later_means", "other"], refused: ["visa"] } });
    expect(text).toMatch(/^[^:]+: [^,]+, [^,]+, not: Visa$/u);
    expect(say({ payment: { accepted: [], refused: ["visa"] } })[0]).toMatch(/: not: Visa$/u);
  });
  it("the greatest height in metres, or that there is none", () => {
    expect([say({ maxHeight: { centimetres: 210, unlimited: false } }, "de")[0], say({ maxHeight: { centimetres: 210, unlimited: false } })[0], say({ maxHeight: { centimetres: null, unlimited: true } })[0]])
      .toEqual([expect.stringMatching(/: 2,10 m$/u), expect.stringMatching(/: 2\.10 m$/u), expect.stringMatching(/: unlimited$/u)]);
  });
  it("with its date where it was stated more than three years ago, and only then", () => {
    const old = (factsStatedOn: string | null, l: Language = "en") => say({ wheelchair: "yes", factsStatedOn }, l).slice(1);
    expect([old("2023-12-29"), old("2023-12-30"), old("2024-05-11"), old(null), old("unknown")]).toEqual([["Details as of: 2023-12-29"], [], [], [], []]);
    expect(old("2015-03-01", "de")).toEqual(["Stand der Angaben: 01.03.2015"]);
  });
});

describe("a condition", () => {
  const word = (v: string) => (v === "yes" ? "paid" : v === "no" ? "free" : undefined);
  it("a stated length of stay in our words, any other as stated, one with a word not known here whole as stated", async () => {
    const said = (c: string) => conditionText(c, word, "en");
    expect([said("no @ (stay < 2 hours)"), said("no @ stay<=90 minutes; yes @ (stay > 1 h)"), said("yes @ (stay >= 3 days)"), said("yes @ (Mo-Fr 08:00-18:00)"), said("maybe @ (stay < 2 h)"), said("yes"), said("no @ (stay < 2 h) sonst"), said("  ")]).toEqual([
      "free: length of stay under 2 h", "free: length of stay up to 1 h 30 min, paid: length of stay over 1 h", "paid: length of stay from 3 days", 'paid: "Mo-Fr 08:00-18:00"', '"maybe @ (stay < 2 h)"', '"yes"', '"no @ (stay < 2 h) sonst"', undefined,
    ]);
    await pinned("place-facts", LANGUAGES.map((l) => ["<", "<=", ">", ">="].map((sign) => conditionText(`no @ (stay ${sign} 2 h)`, word, l)).join(" | ")).join("\n"));
  });
  it("beside the fee, whether or not one is stated to be charged, and who may use it", () => {
    const fee = (charged: boolean | null, text: string | null = null) => say({ fee: { charged, text, hours: null, condition: "no @ (stay < 2 h)" } });
    const free = "free of charge: length of stay under 2 h";
    expect([fee(true), fee(false), fee(null), fee(true, "2 EUR"), fee(null, "no @ (stay < 2 h)")]).toEqual([[`a fee is charged, ${free}`], [`free of charge, ${free}`], [free], [`fee: "2 EUR", ${free}`], [free]]);
    expect(more({ access_condition: "no @ (Mo-Fr)" })).toEqual([expect.stringMatching(/: no: "Mo-Fr"$/u)]);
    expect(more({ access_condition: "customers @ (Mo-Fr)" })).toEqual([expect.stringMatching(/: "customers @ \(Mo-Fr\)"$/u)]);
  });
});

describe("the same facts in the structured result", () => {
  it("every one as the API states it, null where it is not stated, and none of an API that states none", () => {
    expect(factsData({ ...NOTHING } as T.PlaceFacts)).toEqual(NOTHING);
    expect(factsData({ brand: "Kette", operator: "Markt GmbH" })).toEqual({});
    expect(factsData({ moreFacts: null, brand: "Kette" })).toEqual({ moreFacts: null, brand: "Kette" });
  });
  it("a car park's publisher: the line of old, and with it alone all the rest", () => {
    const site = { ...NOTHING, wheelchair: "yes", maxHeight: { centimetres: 200, unlimited: false }, phone: "+49 30 5550100", payment: { accepted: ["cash"], refused: [] }, moreFacts: { lit: "yes" }, factsStatedOn: "2015-03-01" } as T.ParkingFacts;
    expect(siteFacts(site, "en", NOW)).toBe("Height limit: 2.00 m; wheelchair access: yes; Details as of: 2015-03-01");
    expect(siteFacts(site, "en", NOW, true)).toMatch(/^Height limit: 2\.00 m; wheelchair access: yes; [^;:]+: cash; lit; [^;:]+: \+49 30 5550100; Details as of: 2015-03-01$/iu);
  });
});

const AT = { lat: 50, lon: 10 };
const NO_ADDRESS = { street: null, number: null, postcode: null, place: null };
const point = (row: Row): Row => ({ ...row, location: AT });
const poi = (group: string, o: Row = {}): Row => {
  const { category, kind, name, row } = PLACES[group]!;
  return { ...(laterAnswerOf("listPois").data as Row[])[0], nearStreet: null, whoMayPark: null, forVehicles: null, ruleStatedBy: null, ...point(row), name, category, kind, ...o };
};
const pois = (rows: Row[]): Answer => laterAnswerOf("listPois", (a) => { a.data = rows; });
const osmPark = (o: Row = {}): Row => {
  const { brand: _, ...row } = { id: "way/1", name: null, nearStreet: null, street: null, houseNo: null, zip: null, town: null, distanceM: 210, whoMayPark: null, forVehicles: null, ruleStatedBy: null, ...point(NOTHING), ...o } as Row;
  return row;
};
const parks = (rows: Row[], sites = 0, page: { osm?: string | null; sites?: string | null } = {}): Answer => laterAnswerOf("listParkingOptions", (a) => {
  a.data = Array.from({ length: sites }, (_, i) => ({ ...a.data[0], id: `s${String(i)}`, name: `Haus ${String.fromCharCode(65 + i)}` }));
  a.meta.around = { ...a.meta.around, osmCarParks: rows, osmPage: { limit: 25, total: 60, hasMore: page.osm != null, nextCursor: page.osm ?? null } };
  a.meta.page = { limit: 10, hasMore: page.sites != null, nextCursor: page.sites ?? null };
});

describe("golden prompts, a place of each group of kinds", () => {
  const ODBL = "ODbL";
  for (const group of Object.keys(PLACES)) {
    it(`find_poi: ${group}`, async () => {
      const said: string[] = [];
      for (const language of LANGUAGES) {
        const { text, r } = await ask("find_poi", { name: "Text", in: "Musterstadt" }, { listPois: pois([poi(group)]) }, language);
        expect(text, language).toContain(ODBL);
        const result = (r.structuredContent!["results"] as Row[])[0]!;
        for (const [key, value] of Object.entries(PLACES[group]!.row)) if (!["ruleStatedBy"].includes(key)) expect(result[key], key).toEqual(value);
        said.push(text);
      }
      expect(new Set(said).size).toBe(LANGUAGES.length);
      await pinned("place-facts", said.slice(0, 2).join("\n\n"));
    });
  }
  it("find_poi: of several, each says what leads for its kind, and an older API as before", async () => {
    const two = [poi("shop"), poi("food")];
    const { text } = await ask("find_poi", { name: "Text" }, { listPois: pois(two) });
    expect(text).toContain("\n   open until 20:00; wheelchair access: yes; organic: only");
    expect(text).not.toContain("5550100");
    const old = two.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !(k in NOTHING) || k === "brand")));
    const before = await ask("find_poi", { name: "Text" }, { listPois: { ...pois([]), data: old } });
    expect(before.text).not.toMatch(/open until|wheelchair/u);
    expect((before.r.structuredContent!["results"] as Row[])[0]).not.toHaveProperty("openingState");
  });
  const nearby = (change: (d: Row) => void): Answer => laterAnswerOf("listNearby", (a) => { a.data = {}; change(a.data as Row); });
  const need = (group: string, o: Row = {}): Row => { const { category, kind, name, row } = PLACES[group]!; return { street: null, houseNo: null, distanceM: 320, sourceFamily: "osm", ...point(row), kind: `${category}=${kind}`, name: name ?? "Ort", ...o }; };
  it("find_nearby: everyday places, car parks without a name, filling and charging stations", async () => {
    const answer = nearby((d) => {
      d["needs"] = [{ need: "groceries", radiusM: 1000, widened: false, places: [need("shop")], total: 1 }, { need: "food", radiusM: 1000, widened: false, places: [need("food"), need("food", { name: "Zur Post", ...NOTHING })], total: 2 }];
      d["osmParking"] = [osmPark({ ...PLACES["carPark"]!.row, whoMayPark: ["public"] })];
      d["osmParkingTotal"] = 1;
      d["osmFuel"] = [{ ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS }];
      d["charging"] = [{ ...(laterAnswerOf("listChargingOptions").data as Row[])[0], ...Object.fromEntries(Object.entries(PLACES["charging"]!.row).filter(([k]) => !["fee", "maxStay", "capacityTotal", "capacityDisabled", "cuisine", "brand", "operator"].includes(k))) }];
    });
    const said: string[] = [];
    for (const language of ["de", "en"] as const) {
      const { text, r } = await ask("find_nearby", { ...AT, categories: ["groceries", "food", "parking", "fuel", "charging"] }, { listNearby: answer, listFuelOptions: laterAnswerOf("listFuelOptions", (a) => { a.data = []; }) }, language);
      said.push(text);
      expect(JSON.stringify(r.structuredContent)).toContain('"nearStreet":"Marktweg"');
      expect(JSON.stringify(r.structuredContent)).toContain('"organic":"only"');
      expect((r.structuredContent!["osmFuel"] as Row[])[0]).toMatchObject({ name: "Tank am Ring", moreFacts: { car_wash: "no" } });
    }
    await pinned("place-facts", said.join("\n\n"));
    expect(said[1]).not.toContain("5550100");
  });
  it("find_nearby: asked for one kind and holding one of it, all it states", async () => {
    const one = async (d: Row, categories: string[]) => (await ask("find_nearby", { ...AT, categories }, { listNearby: nearby((x) => { Object.assign(x, d); }) })).text;
    const shops = { needs: [{ need: "groceries", radiusM: 1000, widened: false, places: [need("shop")], total: 1 }] };
    expect(await one(shops, ["groceries"])).toContain("+49 30 5550100");
    expect(await one(shops, ["groceries", "parking"])).not.toContain("5550100");
    expect(await one({ osmParking: [osmPark({ moreFacts: { lit: "yes" } })] }, ["parking"])).toContain("0.2 km; lit)");
    expect(await one({ osmParking: [osmPark({ moreFacts: { lit: "yes" } }), osmPark({ id: "way/2" })] }, ["parking"])).not.toContain("lit)");
  });
  it("find_charging_station: what the site states of itself", async () => {
    const own = Object.fromEntries(Object.entries(PLACES["charging"]!.row).filter(([k]) => !["fee", "maxStay", "capacityTotal", "capacityDisabled", "cuisine", "brand", "operator"].includes(k)));
    const answer = laterAnswerOf("listChargingOptions", (a) => { a.data = [{ ...a.data[0], ...own }]; });
    const { text, r } = await ask("find_charging_station", AT, { listChargingOptions: answer });
    expect(text).toMatch(/open around the clock|open 24/u);
    expect(text).toMatch(/Height limit: unlimited/u);
    expect((r.structuredContent!["sites"] as Row[])[0]).toMatchObject({ payment: { accepted: ["app", "fuel_cards"] }, moreFacts: { covered: "yes" } });
  });
  it("find_fuel_station and find_cheapest_fuel: the mapped stations without a price", async () => {
    const station = { ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS };
    const answer = laterAnswerOf("listFuelOptions", (a) => { (a as unknown as Row)["osmWithoutPrice"] = [station]; });
    for (const [tool, args] of [["find_fuel_station", AT], ["find_cheapest_fuel", { ...AT, fuel: "e10" }]] as const) {
      const { text, r } = await ask(tool, args, { listFuelOptions: answer });
      expect(text, tool).toMatch(/1\. Tank am Ring — 0\.9 km; open until 20:00 \(.+\); shop; compressed air; /u);
      expect((r.structuredContent!["osmStations"] as Row[])[0], tool).toMatchObject({ name: "Tank am Ring", moreFacts: { fuels: "diesel;e10;octane_98" } });
    }
  });
  it("no station has a price: the mapped ones are said all the same", async () => {
    const station = { ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS };
    const answer = laterAnswerOf("listFuelOptions", (a) => { a.data = []; (a as unknown as Row)["osmWithoutPrice"] = [station]; });
    for (const [tool, args] of [["find_fuel_station", AT], ["find_cheapest_fuel", { ...AT, fuel: "e10" }]] as const) {
      const { text, r } = await ask(tool, args, { listFuelOptions: answer });
      expect(text, tool).toContain("\n1. Tank am Ring — 0.9 km; open until 20:00");
      expect(r.structuredContent, tool).toMatchObject({ stations: [], osmStations: [{ name: "Tank am Ring" }] });
    }
  });
  it("find_parking: the only site says all, one of two or beside mapped car parks its line alone", async () => {
    const said = async (sites: number, mapped: Row[]) => {
      const answer = parks(mapped, sites);
      for (const p of answer.data as Row[]) Object.assign(p, { payment: { accepted: ["cash"], refused: [] }, wheelchair: "yes" });
      return (await ask("find_parking", AT, { listParkingOptions: answer })).text;
    };
    expect(await said(1, [])).toContain("Payment: cash");
    for (const text of [await said(2, []), await said(1, [osmPark()])]) {
      expect(text).toContain("wheelchair access: yes");
      expect(text).not.toContain("Payment");
    }
    const one = osmPark({ moreFacts: { lit: "yes" } });
    expect(await said(0, [one])).toContain("\n   lit");
    for (const text of [await said(1, [one]), await said(0, [one, osmPark({ id: "way/2" })])]) expect(text).not.toContain("lit");
  });
  const object = (group: string, o: Row = {}): Row => {
    const { category, kind, name, row } = PLACES[group]!;
    const { nearStreet: _, brand: __, operator: ___, ...facts } = row;
    return { name: name ?? "Parkhaus Mitte", alsoNamed: [], kinds: [`${category}=${kind}`], distanceM: 0, ownAddress: true, sourceFamily: "osm", location: AT, whoMayPark: null, forVehicles: null, ruleStatedBy: null, hasSeveralRules: false, ...facts, ...o };
  };
  const address = (objects: Row[]): Answer => laterAnswerOf("listAddresses", (a) => { a.data.addresses = [{ ...a.data.addresses[0], objects }]; });
  it("find_address: what stands there, a car park with its rule, several rules said as such", async () => {
    const run = (objects: Row[], l: Language = "en") => ask("find_address", { query: "Marktweg 1, Kansilkamp" }, { listAddresses: address(objects) }, l);
    const { text, r } = await run([object("shop"), object("carPark")]);
    expect(text).toMatch(/Markt am Tor.*open until 20:00; wheelchair access: yes/u);
    expect(text).toMatch(/Parkhaus Mitte.*only for customers/u);
    expect((r.structuredContent!["objects"] as Row[]).map((o) => [o["name"], "whoMayPark" in o, o["openUntil"]])).toEqual([["Markt am Tor", false, "2026-12-30T19:00:00Z"], ["Parkhaus Mitte", true, "2026-12-30T19:00:00Z"]]);
    const several = await run([object("carPark", { whoMayPark: null, ruleStatedBy: null, hasSeveralRules: true })]);
    expect(several.text).toContain(severalRules("en"));
    expect(several.text).not.toContain("it is not stated");
    expect((several.r.structuredContent!["objects"] as Row[])[0]).toMatchObject({ hasSeveralRules: true, whoMayPark: null });
    const unstated = await run([object("carPark", { whoMayPark: null, ruleStatedBy: null })]);
    expect(unstated.text).toContain("Where it is not said beside a name who may park there, it is not stated.");
    expect(unstated.text).not.toContain("not known here");
    await pinned("place-facts", LANGUAGES.map((l) => severalRules(l)).join("\n"));
  });
});

describe("a car park without a name", () => {
  it("is said near its street, in the seven languages, and never in it", async () => {
    expect(nearStreetName({ nearStreet: "Am $& Tor" }, "en")).toBe("Car park near Am $& Tor");
    expect([nearStreetName({ nearStreet: " " }, "en"), nearStreetName({ nearStreet: null }, "en"), nearStreetName({}, "en")]).toEqual([undefined, undefined, undefined]);
    await pinned("place-facts", LANGUAGES.map((l) => nearStreetName({ nearStreet: "Marktweg" }, l)).join("\n"));
    const { text, r } = await ask("find_parking", AT, { listParkingOptions: parks([osmPark({ nearStreet: "Marktweg", capacityTotal: 40 }), osmPark({ id: "way/2" })]) });
    expect(text).toMatch(/1\. Car park near Marktweg — 0\.2 km\n {3}Spaces: 40\n2\. Car park — 0\.2 km/u);
    expect((r.structuredContent!["osmFacilities"] as Row[])[0]).toMatchObject({ name: null, nearStreet: "Marktweg", capacityTotal: 40 });
  });
  it("no capacity is said to be missing only of an API that states none", () => {
    for (const l of LANGUAGES) expect(withCapacity("x", [{}], l)).toBe("x");
    expect(withCapacity("with no capacity and no occupancy:", [{ capacityTotal: null }], "en")).toBe("with no occupancy:");
    expect(withCapacity("with no capacity and no occupancy:", [{}], "en")).toBe("with no capacity and no occupancy:");
  });
  it("the head of the list names the occupancy alone, in the seven languages, here and in find_nearby", async () => {
    const heads: string[] = [];
    for (const l of LANGUAGES) for (const sites of [0, 1]) {
      heads.push((await ask("find_parking", AT, { listParkingOptions: parks([osmPark()], sites) }, l)).lines.find((x) => x.includes("ODbL") && x.endsWith(":"))!);
      const near = laterAnswerOf("listNearby", (a) => { a.data = { osmParking: [osmPark()], ...(sites === 0 ? {} : { parking: laterAnswerOf("listParkingOptions").data }) }; });
      heads.push((await ask("find_nearby", { ...AT, categories: ["parking"] }, { listNearby: near }, l)).lines.find((x) => x.includes("ODbL") && x.startsWith("- "))!.split("): ")[0]!);
    }
    await pinned("place-facts", heads.join("\n"));
  });
});

describe("a place of interest the resolver names or offers", () => {
  const resolved = (group: string | null): Answer => laterAnswerOf("resolvePlace", (a) => { a.data = { ...a.data, name: "Rathausgarage", label: "Rathausgarage, Musterstadt", kind: "poi", poi: group === null ? null : poi(group, { name: "Rathausgarage" }) }; });
  const none = laterAnswerOf("listPlaces", (a) => { a.data = []; });
  it("find_place: what it is, its rule and what it states", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) said.push((await ask("find_place", { query: "Rathausgarage" }, { listPlaces: none, resolvePlace: resolved("carPark") }, l)).lines.slice(0, 3).join("\n"));
    await pinned("place-facts", said.join("\n"));
    const { r } = await ask("find_place", { query: "Rathausgarage" }, { listPlaces: none, resolvePlace: resolved("carPark") });
    expect((r.structuredContent!["results"] as Row[])[0]).toMatchObject({ kind: "parking", whoMayPark: ["customers"], capacityTotal: 40 });
    const bare = await ask("find_place", { query: "Rathausgarage" }, { listPlaces: none, resolvePlace: resolved(null) });
    expect(bare.lines[2]).toBe("");
    expect(bare.r.structuredContent ?? {}).not.toHaveProperty("results");
  });
  it("the names offered: a car park with its rule, a shop with its hours", async () => {
    const answer = laterAnswerOf("resolvePlace", (a) => {
      a.data = null;
      a.meta.unresolved = "ambiguous";
      a.meta.suggestions = (["carPark", "shop"] as const).map((g) => ({ name: g, kind: "poi", location: AT, districtCode: null, poi: poi(g) }));
    });
    const { text, r } = await ask("find_nearby", { place: "Markt" }, { resolvePlace: answer });
    expect(text).toMatch(/1\. carPark — [^\n]*only for customers, open until 20:00/u);
    expect(text).toMatch(/2\. shop — [^\n]*open until 20:00, wheelchair access: yes/u);
    expect((r.structuredContent!["candidates"] as Row[])[0]).toMatchObject({ osmKind: "parking", whoMayPark: ["customers"] });
  });
  it("a rule stands beside a car park alone", () => {
    expect(poiSaid(poi("shop", { whoMayPark: ["customers"] }) as unknown as T.Poi, false, "en", NOW).join()).not.toContain("only for");
  });
});

describe("the pages of find_parking", () => {
  const TAKES = ["listParkingOptions?osm_cursor", "listParkingOptions?cursor"];
  const run = (answer: Answer, args: Row = {}, l: Language = "en", takes = TAKES) => ask("find_parking", { ...AT, ...args }, { listParkingOptions: answer }, l, takes);
  const next = (r: { _meta?: Record<string, unknown> | undefined }) => r._meta?.["nextCursor"] ?? null;
  it("the first: one cursor says where each of its two lists goes on", async () => {
    const both = await run(parks([osmPark()], 2, { osm: "25", sites: "10" }));
    expect(next(both.r)).toBe("25-10");
    expect(both.text).toContain('Operators and cities publish more car parks there; the next ones with cursor "25-10".');
    expect(both.text).toContain('the next ones with cursor "25-10".');
    expect(next((await run(parks([osmPark()], 2, { osm: "25" }))).r)).toBe("25");
    expect(next((await run(parks([osmPark()], 2, { sites: "10" }))).r)).toBe("-10");
    expect(next((await run(parks([osmPark()], 2))).r)).toBeNull();
    const said: string[] = [];
    for (const l of LANGUAGES) said.push((await run(parks([], 2, { sites: "10" }), {}, l)).lines.find((x) => x.includes('"-10"'))!);
    await pinned("place-facts", said.join("\n"));
  });
  it("a next one: only the lists its cursor goes on with, numbered on", async () => {
    const answer = parks([osmPark({ name: "Alexa" })], 2, { osm: "50", sites: "20" });
    const both = await run(answer, { cursor: "25-10" });
    expect(both.asked[0]!.params).toMatchObject({ osm_cursor: "25", cursor: "10" });
    expect(both.text).toContain("\n11. Haus A");
    expect(both.text).toContain("\n26. Alexa");
    expect(next(both.r)).toBe("50-20");
    expect((both.r.structuredContent!["facilities"] as Row[]).length + (both.r.structuredContent!["osmFacilities"] as Row[]).length).toBe(3);
    const mapped = await run(answer, { cursor: "25" });
    expect([mapped.text.includes("Haus A"), mapped.text.includes("26. Alexa"), next(mapped.r)]).toEqual([false, true, "50"]);
    expect(mapped.asked[0]!.params["cursor"]).toBeUndefined();
    const sites = await run(answer, { cursor: "-10" });
    expect([sites.text.includes("11. Haus A"), sites.text.includes("Alexa"), next(sites.r)]).toEqual([true, false, "-20"]);
    expect(sites.r.structuredContent).not.toHaveProperty("osmFacilities");
    expect((await run(parks([], 0), { cursor: "-10" })).text).toMatch(/^No further car parks\./u);
  });
  it("an API that takes no such cursor is not asked: that is said, for now", async () => {
    for (const [cursor, takes] of [["-10", [TAKES[0]!]], ["25-10", [TAKES[0]!]], ["25", []]] as const) {
      const { r, asked } = await run(parks([]), { cursor }, "en", [...takes]);
      expect([r.isError, asked.length], cursor).toEqual([true, 0]);
      expect((r.content[0] as { text: string }).text).toContain("at present");
    }
  });
  it("a search that has no pages says so for good, in the seven languages", async () => {
    const said: string[] = [];
    for (const l of LANGUAGES) for (const args of [{ road: "A1" }, { kind: "disabled_badge" }, { kind: "motorhome" }, { kind: "bicycle" }]) {
      const { text, r, asked } = await run(parks([]), { ...args, cursor: "25" }, l);
      expect([r.isError, asked.length]).toEqual([true, 0]);
      expect(JSON.stringify(r)).toContain("invalid_input");
      said.push(text);
    }
    expect(new Set(said).size).toBe(LANGUAGES.length);
    expect(said.join()).not.toMatch(/derzeit|at present/u);
    await pinned("place-facts", [...new Set(said)].join("\n"));
  });
});

describe("the rail lamp's reasons", () => {
  it("departures, arrivals, or trains where the side is not said or not known here", () => {
    const line = (side?: string) => railReasonLine({ kind: "late", n: 2, of: 9, ...(side === undefined ? {} : { side }) } as T.RailReason, "en");
    expect(line("dep")).not.toBe(line("arr"));
    expect(line("dep")).toMatch(/\(.+\)$/u);
    expect([line("both"), line("a_later_side")]).toEqual([line(), line()]);
    expect(line()).not.toContain("(");
  });
});
