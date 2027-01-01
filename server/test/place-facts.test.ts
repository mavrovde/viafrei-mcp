/**
 * What every kind of place states of itself (src/tools/place-facts.ts), and each tool that says it, over answers of the
 * contract that states it (released.ts). Every row is made up.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { ApiError, type TermsOffer } from "../src/api/client.js";
import { LANGUAGES, withPlaceCredits, type Language } from "../src/presentation.js";
import { conditionText, factsData, groupOf, placeFacts, poiSaid, siteFacts } from "../src/tools/place-facts.js";
import { severalRules, vehiclesText } from "../src/tools/car-park-words.js";
import { osmParkName, withCapacity } from "../src/tools/parking-words.js";
import { railReasonLine } from "../src/tools/station-sections.js";
import { HANDLERS, parkingBehindTerms } from "../src/tools/handlers.js";
import { termsAvailable } from "../src/sid-consent.js";
import { ask, answerOf, RELEASED, type Answer } from "./released.js";
import { atMoment } from "./moment.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-12-30T12:00:00Z");
beforeEach(() => { atMoment("2026-12-30T12:00:00Z"); });
const DATA = JSON.parse(readFileSync(new URL("../catalogue/fact-words.json", import.meta.url), "utf8")) as { names: object; values: object; words: Record<string, object>; phrases: object; kinds: object; groups: Record<string, { kinds?: string[] }> };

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
      // The one word three languages leave out: theirs says something narrower.
      if (`${name}.${key}` === "cuisine.oriental") expect(Object.entries(words).flatMap(([l, w]) => (w === "" ? [l] : []))).toEqual(["en", "bg", "tr"]);
      else for (const w of Object.values(words)) expect(w.trim(), `${name}.${key}`).not.toBe("");
    }
    await pinned("place-facts", readFileSync(new URL("../catalogue/fact-words.json", import.meta.url), "utf8"));
  });
  it("hold every means of payment and every word for wheelchairs of the contract", () => {
    const place = RELEASED.components.schemas["NeedPlace"] as { properties: Record<string, unknown> };
    const lists = (node: unknown): string[][] => {
      if (typeof node !== "object" || node === null) return [];
      const n = node as { enum?: unknown[]; $ref?: string };
      if (n.$ref !== undefined) return lists(RELEASED.components.schemas[n.$ref.split("/").pop()!]);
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
      expect(more({ a_later_fact: "yes", toString: "yes", lit: "a_later_word", surface: "a_later_word", organic: null, level: " ", vegan: ";", dogs: { a: 1 }, toilets: "designated", internet_access: "a_later_word" }, l), l).toEqual([]);
      expect(say({ wheelchair: "a_later_word", cuisine: ["a_later_kitchen"], payment: { accepted: [], refused: [] }, phone: " ", website: "", operator: " ", factsStatedOn: "2010-01-01" }, l), l).toEqual([]);
    }
    expect(say({ cuisine: [] })).toEqual([]);
  });
  it("a number only as one: never invented from a word", () => {
    expect(more({ stars: 4, rooms: "12", beds: "viele", capacity_women: "2-3", capacity_parent: -1, capacity_charging: 1.5, capacity_motorcycle: "123456" })).toEqual(["Stars: 4", "Rooms: 12"]);
    expect(say({ capacityTotal: 0, capacityDisabled: 0 })).toEqual(["Spaces: 0", "no spaces for disabled people"]);
  });
  it("what there is by its name, what is limited or alone with its word, what there is not by its name", () => {
    expect(more({ covered: "yes", lit: "no", vegan: "only", vegetarian: "limited", attended: "no", reservation: "required" })).toEqual(["covered", "vegan: only", "vegetarian: limited", "booking: required", "lit: no", "staff on site: no"]);
    expect(more({ dogs: "no", dispensing: "no", hgv: "no", caravan: "no" })).toEqual(["not for lorries", "caravans: no", "dogs allowed: no", "dispenses medicines: no"]);
    expect(more({ caravan: "yes", motorcycle: "yes" })).toEqual(["caravans", "motorcycles"]);
    expect(factsOf({ category: "amenity", kind: "restaurant", row: { ...NOTHING, moreFacts: { takeaway: "no" } } }, false, "en")).toEqual([]);
  });
  it("vehicles by the words of the rule; one with a group of its own by that rule, one with a word not known here as a rule we do not know", async () => {
    expect(more({ hgv: "yes", bus: "designated", motorcar: "no", motorhome: "permissive" })).toEqual([vehiclesText("not", ["car"], "en"), vehiclesText("also", ["lorry", "coach", "motorhome"], "en")]);
    expect(more({ hgv: "customers", bus: "permit", motorhome: "private", motorcar: "destination", caravan: "employees;residents" })).toEqual([
      "lorries: only for customers", "coaches: only for permit holders", "motorhomes: private, only with the owner's permission", "cars: only for residents, visitors and deliveries of the place", "caravans: only for staff and residents",
    ]);
    expect(more({ hgv: "a_later_word", bus: "customers;a_later_word", motorcycle: "yes;no", caravan: "official" })).toEqual([
      "lorries: has a rule we do not know", "coaches: only for customers, has a rule we do not know", "motorcycles: has a rule we do not know", "caravans: only for another group",
    ]);
    expect([more({ hgv: "unknown", caravan: "unknown" }), more({ hgv: "unknown;customers" })]).toEqual([[], ["lorries: only for customers, has a rule we do not know"]]);
    expect(more({ toilets: "customers", internet_access: "customers" })).toEqual(["toilets: only for customers", "internet: only for customers"]);
    expect(more({ motorcar: "destination", toilets: "destination", access_condition: "destination @ (Su)" }, "de")).toEqual(["Zugang: nur für Anlieger: Su", "Pkw: nur für Anlieger", "Toiletten: nur für Anlieger"]);
    await pinned("place-facts", LANGUAGES.map((l) => more({ hgv: "customers", bus: "a_later_word", motorcar: "private", motorhome: "permit", toilets: "customers", dogs: "no" }, l).join("; ")).join("\n"));
  });
  it("a list of car parks says first who and what may not go there", () => {
    const inList = (moreFacts: Row) => factsOf({ category: "amenity", kind: "parking", row: { ...OPEN, moreFacts } }, false, "en");
    expect(inList({ hgv: "no", motorhome: "permit", bus: "yes", lit: "yes", access_condition: "no @ (Sa)" })).toEqual(['Access: no: "Sa"', "not for lorries", "motorhomes: only for permit holders", "open until 20:00"]);
    expect(siteFacts({ ...OPEN, moreFacts: { hgv: "no", access_condition: "customers @ (Mo-Fr)" } } as T.ParkingFacts, "en", NOW)).toMatch(/^Access: only for customers: "Mo-Fr"; not for lorries; open until 20:00/u);
  });
  it("internet by its kind: Wi-Fi only where that is stated", async () => {
    const net = (v: string, l: Language = "en") => more({ internet_access: v }, l);
    // Whom it is for is never lost beside what there is.
    expect([net("wlan;customers"), net("customers;wlan"), net("wlan;permit")]).toEqual([["internet: Wi-Fi, only for customers"], ["internet: Wi-Fi, only for customers"], ["internet: Wi-Fi, with a permit only"]]);
    expect([net("wlan"), net("yes"), net("service"), net("no"), net("terminal"), net("wired"), net("wlan;terminal")]).toEqual([["internet: Wi-Fi"], ["internet"], ["internet"], ["internet: no"], ["internet: computer on site"], ["internet: by cable"], ["internet: Wi-Fi, computer on site"]]);
    await pinned("place-facts", LANGUAGES.map((l) => ["yes", "wlan", "terminal", "wired", "wlan;customers"].map((v) => net(v, l)[0]).join(" | ")).join("\n"));
  });
  it("all of a place whose kind leads with other facts, each once, may I go there first", () => {
    const row = { ...OPEN, fee: { charged: true, text: null, hours: null, condition: null }, maxStay: { minutes: 60, unlimited: false, text: "1 h" }, maxHeight: { centimetres: 200, unlimited: false }, capacityTotal: 9, capacityDisabled: 1, brand: "Kette", moreFacts: { access_condition: "no @ (Su)", hgv: "no", fuels: "diesel", lit: "yes" } };
    expect(factsOf({ category: "tourism", kind: "hotel", row }, true, "en")).toEqual([
      'Access: no: "Su"', "not for lorries", expect.stringMatching(/^open until 20:00/u), "a fee is charged", "longest stay 1 h", "Height limit: 2.00 m", "Spaces: 9", "spaces for disabled people: 1", "Brand: Kette", "Fuels: diesel", "lit",
    ]);
    const site = { ...NOTHING, website: "https://alpha.example", moreFacts: { access_condition: "no @ (Su)", lit: "yes" } } as T.ParkingFacts;
    expect(siteFacts(site, "en", NOW, true)).toBe('Access: no: "Su"; lit; Website: https://alpha.example');
    expect(siteFacts({ ...NOTHING, factsStatedOn: "2010-01-01" } as T.ParkingFacts, "en", NOW)).toBeNull();
    expect(more({ surface: "e10", a_later_fact: "no" })).toEqual([]);
    expect(more({ vegan: "only;yes", halal: "limited" })).toEqual(["vegan: only", "halal: limited"]);
  });
  it("a meeting point of car pools is said as that, never as P+R", async () => {
    expect(more({ park_ride: "hov;bus;train" })).toEqual(["P+R", "spaces for car sharing trips"]);
    expect([more({ park_ride: "hov" }), more({ park_ride: "bus; hov" }), more({ park_ride: "bus" }), more({ park_ride: "no" })]).toEqual([["spaces for car sharing trips"], ["P+R", "spaces for car sharing trips"], ["P+R"], ["P+R: no"]]);
    expect(siteFacts({ ...NOTHING, moreFacts: { park_ride: "hov" } } as T.ParkingFacts, "en", NOW, true)).toBe("spaces for car sharing trips");
    expect(more({ toilets_wheelchair: "designated" })).toEqual(more({ toilets_wheelchair: "yes" }));
    await pinned("place-facts", LANGUAGES.map((l) => more({ park_ride: "hov" }, l)[0]).join("\n"));
  });
  it("a narrower thing is not said as the wider one where that would be untrue", () => {
    const pairs: [string, string, string][] = [["speciality", "child_psychiatry", "psychiatry"], ["speciality", "plastic_surgery", "surgery"], ["speciality", "dental_oral_maxillo_facial_surgery", "dentist"]];
    for (const l of LANGUAGES) for (const [fact, narrow, wide] of pairs) expect(more({ [fact]: narrow }, l), `${l} ${narrow}`).not.toEqual(more({ [fact]: wide }, l));
    for (const [a, b] of [["brunch", "breakfast"], ["dessert", "cake"], ["pastry", "cake"], ["fried_food", "fries"]]) expect(say({ cuisine: [a] }), a).not.toEqual(say({ cuisine: [b] }));
    expect(more({ speciality: "child_psychiatry" }, "de")).toEqual(["Fachgebiet: Kinder- und Jugendpsychiatrie"]);
  });
  it("a permit of toilets or a shower is none for parking; one of vehicles is", () => {
    expect([more({ toilets: "permit" }, "de"), more({ shower: "permit" }, "de"), more({ shower: "permit;customers" }), more({ toilets: "customers;permit" }), more({ toilets: "permit;a_later_word" }), more({ toilets: "customers;yes" }), more({ toilets: "yes;customers" }), more({ breakfast: "customers;a_later_word" }), more({ shop: "customers" })])
      .toEqual([["Toiletten: nur mit Berechtigung"], ["Dusche: nur mit Berechtigung"], ["shower: only for customers, with a permit only"], ["toilets: only for customers, with a permit only"], ["toilets: has a rule we do not know, with a permit only"],
        ...["toilets", "toilets", "breakfast"].map((x) => [`${x}: only for customers, has a rule we do not know`]), ["shop"]]);
    expect(more({ hgv: "permit" }, "de")).toEqual(["Lkw: nur für Inhaber einer Parkberechtigung"]);
  });
  it("a word never says more, or something else, than is stated", () => {
    const de = (fact: string, v: string) => more({ [fact]: v }, "de")[0]?.replace(/^[^:]+: /u, "");
    const kitchen = (v: string, l: Language = "de") => say({ cuisine: [v] }, l)[0]?.replace(/^[^:]+: /u, "");
    expect(["catholic", "roman_catholic"].map((v) => de("denomination", v))).toEqual(["katholisch", "römisch-katholisch"]);
    expect(["9pin", "10pin", "bowling"].map((v) => de("sport", v))).toEqual(["Kegeln", "Bowling", "Bowling"]);
    expect([de("parking", "sheds"), de("parking", "garage_boxes"), de("surface", "grass_paver"), de("surface", "sett")]).toEqual(["Unterstände", "Garagen", "Rasengittersteine", "Pflaster"]);
    expect([de("social_facility_for", "migrant"), de("social_facility_for", "refugee"), de("social_facility_for", "refugees"), de("social_facility", "food_bank")]).toEqual(["Migranten", "Geflüchtete", "Geflüchtete", "Lebensmittelausgabe"]);
    expect(["pancake", "crepe", "bubble_tea", "arab", "middle_eastern", "oriental", "kebab", "doner"].map((v) => kitchen(v))).toEqual(["Pfannkuchen", "Crêpes", "Bubble Tea", "arabisch", "aus dem Nahen Osten", "orientalisch", "Kebab", "Döner"]);
    expect(kitchen("friture")).toBe(kitchen("fried_food"));
    expect(kitchen("friture")).not.toBe(kitchen("fries"));
    for (const l of LANGUAGES) expect(new Set(["tea", "bubble_tea", "kebab", "doner", "arab", "middle_eastern"].map((v) => kitchen(v, l))).size, l).toBe(6);
  });
  it("a kitchen a language has no true word for is left out, and what stands beside it is said", () => {
    for (const l of ["en", "bg", "tr"] as const) expect(say({ cuisine: ["oriental"] }, l), l).toEqual([]);
    expect(say({ cuisine: ["oriental", "pizza"] })).toEqual([expect.stringMatching(/: pizza$/u)]);
  });
  it("web pages: each that is one, and the first of a pair that is no address as a whole", () => {
    const page = (website: string) => say({ website })[0];
    expect(["https://alpha.example;gamma.example", "https://alpha.example; https://gamma.example/x", "alpha.example; gamma.example", "https://alpha.example/x;y=1", "https://alpha.example/;https://alpha.example/", "alpha.example"].map(page)).toEqual([
      "Website: https://alpha.example", "Website: https://alpha.example, https://gamma.example/x", "Website: alpha.example", "Website: https://alpha.example/x;y=1", "Website: https://alpha.example/", "Website: alpha.example",
    ]);
    expect(page(" ; ")).toBeUndefined();
    expect(page(" https://alpha.example ;http://gamma.example ")).toBe("Website: https://alpha.example, http://gamma.example");
    expect(say({ operator: "Alpha; Gamma" })).toEqual(["Operator: Alpha; Gamma"]);
  });
  it("vehicles, open and closed, in the seven languages", async () => {
    await pinned("place-facts", LANGUAGES.map((l) => `${vehiclesText("also", ["lorry", "coach"], l)} | ${vehiclesText("not", ["lorry", "coach"], l)}`).join("\n"));
  });
  it("words that mean one thing are one word; a kitchen of a country by the country's name", () => {
    expect(more({ surface: "sett;cobblestone" })).toHaveLength(1);
    expect(more({ surface: "sett;cobblestone" })).toEqual(more({ surface: "paving_stones" }));
    expect(say({ cuisine: ["iranian", "persian", "coffee_shop", "coffee"] })[0]).toMatch(/: Iran, [^,]+$/u);
    expect(say({ cuisine: ["turkish"] }, "de")[0]).toMatch(/: Türkei$/u);
    expect(more({ fuels: "octane_95;e10;diesel;zzz" })[0]).toMatch(/: 95, E10, [^,]+$/u);
    expect(more({ shop: "kiosk" })).toEqual(more({ shop: "yes" }));
    expect(more({ shop: "no" })).toEqual(["shop: no"]);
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
      "free: length of stay under 2 h", "free: length of stay up to 1 h 30 min, paid: length of stay over 1 h", "paid: length of stay from 3 days", 'paid: "Mo-Fr 08:00-18:00"', '"maybe @ (stay < 2 h)"', "paid", '"no @ (stay < 2 h) sonst"', undefined,
    ]);
    await pinned("place-facts", LANGUAGES.map((l) => ["<", "<=", ">", ">="].map((sign) => conditionText(`no @ (stay ${sign} 2 h)`, word, l)).join(" | ")).join("\n"));
  });
  it("beside the fee, whether or not one is stated to be charged, and who may use it", () => {
    const fee = (charged: boolean | null, text: string | null = null) => say({ fee: { charged, text, hours: null, condition: "no @ (stay < 2 h)" } });
    const free = "free of charge: length of stay under 2 h";
    expect([fee(true), fee(false), fee(null), fee(true, "2 EUR"), fee(null, "no @ (stay < 2 h)")]).toEqual([[`a fee is charged, but ${free}`], [free], [free], [`fee: "2 EUR", ${free}`], [free]]);
    expect(more({ access_condition: "no @ (Mo-Fr)" })).toEqual([expect.stringMatching(/: no: "Mo-Fr"$/u)]);
    expect(more({ access_condition: "customers @ (Mo-Fr)" })).toEqual(['Access: only for customers: "Mo-Fr"']);
    expect(more({ access_condition: "customers @ (Mo-Fr); yes" })).toEqual(['Access: yes, but only for customers: "Mo-Fr"']);
    expect(more({ access_condition: "a_later_word @ (Mo-Fr)" })).toEqual(['Access: "a_later_word @ (Mo-Fr)"']);
  });
  it("a length by its unit: a month is no minute, and a unit not known here stays as stated", async () => {
    const stay = (length: string, l: Language = "en") => conditionText(`no @ (stay < ${length})`, word, l);
    const under = (x: string) => `free: length of stay under ${x}`;
    expect(["1 month", "3 months", "1 week", "2 weeks", "5 min", "1 minute", "20 minutes", "1 h", "1 hour", "1 day", "2 days"].map((x) => stay(x)))
      .toEqual(["1 month", "3 months", "7 days", "14 days", "5 min", "1 min", "20 min", "1 h", "1 h", "24 h", "2 days"].map(under));
    for (const x of ["1 m", "1 mon", "1 year", "2 d", "2 hrs", "0 h", "1.5 hours", "toString"]) expect(stay(x), x).toBe(`free: "stay < ${x}"`);
    await pinned("place-facts", LANGUAGES.map((l) => `${stay("1 month", l)!} | ${stay("6 months", l)!}`).join("\n"));
  });
  it("however it is spaced; a length with more beside it stands as stated", () => {
    const said = (c: string) => conditionText(c, word, "en");
    for (const c of ["no@(stay<2h)", "no @(stay < 2h)", " no  @  ( stay  <  2 h ) ", "no@ (stay <2 h);"]) expect(said(c), c).toBe("free: length of stay under 2 h");
    expect(said("no @ (Su);yes")).toBe('paid, but free: "Su"');
    expect(said("yes @ (Su); no @ (Mo); yes")).toBe('paid, but free: "Mo"');
    for (const when of ["Su AND stay < 2 h", "stay < 2 h AND Su", "stay < 2 h 30"]) expect(said(`no @ (${when})`), when).toBe(`free: "${when}"`);
    for (const c of ["? no @ (Su)", "no @ (Su", "No", "1"]) expect(said(c), c).toBe(`"${c}"`);
  });
  it("what holds else, on either side, in the seven languages; what cannot be read is said to be the fee", async () => {
    const fee = (condition: string | null, o: Row = {}, l: Language = "en") => say({ fee: { charged: null, text: null, hours: null, condition, ...o } }, l);
    const both = 'free of charge, but a fee is charged: "Mo-Fr 08:00-18:00"';
    expect([fee("no; yes @ (Mo-Fr 08:00-18:00)"), fee("yes @ (Mo-Fr 08:00-18:00); no"), fee("yes @ Mo-Fr 08:00-18:00; no")]).toEqual([[both], [both], [both]]);
    expect([fee("yes"), fee("no"), fee("yes; no @ (stay < 1 h); no @ (Su)")]).toEqual([["a fee is charged"], ["free of charge"], ['a fee is charged, but free of charge: length of stay under 1 h, free of charge: "Su"']]);
    for (const odd of ["yes; no", "siehe Aushang", "maybe; yes @ (Su)", "no;; yes"]) expect(fee(odd), odd).toEqual([`fee: "${odd}"`]);
    expect(fee("siehe Aushang", { charged: true })).toEqual(['a fee is charged, fee: "siehe Aushang"']);
    expect(fee("siehe Aushang", { charged: false })).toEqual(['free of charge, fee: "siehe Aushang"']);
    expect(fee("siehe Aushang", { text: "2 EUR" })).toEqual(['fee: "2 EUR", "siehe Aushang"']);
    expect(fee("no @ (Su)", { charged: true, hours: "8-18" })).toEqual(['a fee is due "8-18", but free of charge: "Su"']);
    expect(fee("no", { hours: "8-18" })).toEqual(['free of charge, a fee is due "8-18"']);
    expect([fee(" "), fee(null)]).toEqual([[], []]);
    await pinned("place-facts", LANGUAGES.map((l) => `${fee("no; yes @ (Mo-Fr 08:00-18:00)", {}, l)[0]!} | ${fee("siehe Aushang", {}, l)[0]!}`).join("\n"));
  });
  it("a fee at days and times, one under conditions, and one of the whole week", async () => {
    const fee = (o: Row, l: Language = "en") => say({ fee: { charged: null, text: null, hours: null, condition: null, ...o } }, l)[0];
    const due = (when: string) => fee({ condition: `yes @ (${when})` });
    for (const when of ["Mo-Fr 08:00-18:00", "PH", "Sa,Su 10:00-12:00, PH", "Apr-Oct", "Mo-Fr 8-18"]) expect(due(when), when).toBe(`a fee is charged: "${when}"`);
    for (const when of ["customers", "Mo-Fr AND weight > 3.5", "sunset-sunrise", "Mon"]) expect(due(when), when).toBe(`a fee is charged under conditions: "${when}"`);
    expect(fee({ condition: "no; yes @ (stay > 2 h)" }, "de")).toBe("kostenlos, aber unter Bedingungen gebührenpflichtig: Parkdauer über 2 h");
    expect(fee({ condition: "no @ (customers)" })).toBe('free of charge: "customers"');
    for (const whole of ["24/7", "00:00-24:00", "Mo-Su 00:00-24:00", "Mo-Su,PH 00:00 - 24:00"]) {
      expect([due(whole), fee({ condition: `no; yes @ (${whole})` }), fee({ hours: whole }), fee({ hours: whole, charged: true })], whole).toEqual(Array<string>(4).fill("a fee is charged"));
      expect([fee({ condition: `no @ (${whole})` }), fee({ hours: whole, charged: false })], whole).toEqual(["free of charge", "free of charge"]);
    }
    expect(fee({ hours: "24/7", condition: "no @ (stay < 2 h)" })).toBe("a fee is charged, but free of charge: length of stay under 2 h");
    expect(fee({ hours: "24/7", text: "2 EUR" })).toBe('fee: "2 EUR"');
    expect(fee({ condition: "yes @ (24/7); no @ (00:00-24:00)" })).toBe('fee: "yes @ (24/7); no @ (00:00-24:00)"');
    expect(fee({ hours: " 24/7 " })).toBe("a fee is charged");
    expect(fee({ hours: "24/7 ab Mai" })).toBe('a fee is due "24/7 ab Mai"');
    expect(fee({ hours: "Mo-Fr 00:00-24:00" })).toBe('a fee is due "Mo-Fr 00:00-24:00"');
    await pinned("place-facts", LANGUAGES.map((l) => fee({ condition: "no; yes @ (stay > 2 h)" }, l)).join("\n"));
  });
  it("what holds else is never lost, whatever a condition says again", async () => {
    const fee = (condition: string, o: Row = {}, l: Language = "en") => say({ fee: { charged: null, text: null, hours: null, condition, ...o } }, l)[0]!;
    const access = (condition: string, l: Language = "en") => more({ access_condition: condition }, l)[0]!.replace(/^[^:]+: /u, "");
    const time = "Mo-Fr 08:00-18:00";
    expect([fee(`yes @ (${time})`, { charged: true }), fee(`yes; yes @ (${time})`), fee("no; no @ (customers)"), fee("no @ (customers)", { charged: false })]).toEqual([`a fee is charged: "${time}"`, "a fee is charged", "free of charge", 'free of charge: "customers"']);
    expect([access(`yes; yes @ (${time})`), access("no; no @ (customers)"), access("customers; customers @ (Su)")]).toEqual(["yes", "no", "only for customers"]);
    expect(access("no; customers @ (Mo-Fr); no @ (Sa)")).toBe('no, but only for customers: "Mo-Fr", no: "Sa"');
    expect(access("no @ (Sa); customers @ (Mo-Fr); no")).toBe('no, but only for customers: "Mo-Fr"');
    expect(fee("no; yes @ (Mo-Fr); no @ (PH)")).toBe('free of charge, but a fee is charged: "Mo-Fr", free of charge: "PH"');
    expect(fee("yes @ (Mo-Fr); no @ (PH)", { charged: true })).toBe('a fee is charged, but free of charge: "PH"');
    // The hours a fee is due in are not all that holds: another time beside them is said.
    expect(fee("yes @ (Su)", { charged: true, hours: "8-18" })).toBe('a fee is due "8-18", a fee is charged: "Su"');
    expect(fee("yes @ (Mo-Fr)")).toBe('a fee is charged: "Mo-Fr"');
    await pinned("place-facts", LANGUAGES.map((l) => `${access("no; customers @ (Mo-Fr); no @ (Sa)", l)} | ${fee(`yes; yes @ (${time})`, {}, l)}`).join("\n"));
  });
  it("free, with what the price text says beside it; free is said once", () => {
    const free = (text: string | null, o: Row = {}) => say({ fee: { charged: false, text, hours: null, condition: null, ...o } });
    expect(free("kostenlos nur bis 1 h")).toEqual(['free of charge ("kostenlos nur bis 1 h")']);
    for (const text of ["Sonntag kostenlos", "no fee on Sunday"]) expect(free(text)).toEqual([`free of charge ("${text}")`]);
    for (const text of ["kostenlos", "Gebührenfrei.", " no ", null, " "]) expect(free(text)).toEqual(["free of charge"]);
    expect(free(null, { hours: "Sa 8-14" })).toEqual(['free of charge (a fee is due "Sa 8-14")']);
    expect([free(null, { condition: "no" }), free("no", { condition: "no" }), free(null, { condition: "no @ (Su)" })]).toEqual([["free of charge"], ["free of charge"], ['free of charge: "Su"']]);
    expect(say({ fee: { charged: true, text: "kostenlos", hours: null, condition: null } })).toEqual(['fee: "kostenlos"']);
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
  return { ...(answerOf("listPois").data as Row[])[0], nearStreet: null, whoMayPark: null, forVehicles: null, ruleStatedBy: null, ...point(row), name, category, kind, ...o };
};
const pois = (rows: Row[]): Answer => answerOf("listPois", (a) => { a.data = rows; });
const osmPark = (o: Row = {}): Row => {
  const { brand: _, ...row } = { id: "way/1", name: null, nearStreet: null, street: null, houseNo: null, zip: null, town: null, distanceM: 210, whoMayPark: null, forVehicles: null, ruleStatedBy: null, ...point(NOTHING), ...o } as Row;
  return row;
};
const parks = (rows: Row[], sites = 0, page: { osm?: string | null; sites?: string | null } = {}): Answer => answerOf("listParkingOptions", (a) => {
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
  const nearby = (change: (d: Row) => void): Answer => answerOf("listNearby", (a) => { a.data = {}; change(a.data as Row); });
  const need = (group: string, o: Row = {}): Row => { const { category, kind, name, row } = PLACES[group]!; return { nearStreet: null, street: null, houseNo: null, distanceM: 320, sourceFamily: "osm", ...point(row), kind: `${category}=${kind}`, name: name ?? "Ort", ...o }; };
  it("find_nearby: everyday places, car parks without a name, filling and charging stations", async () => {
    const answer = nearby((d) => {
      d["needs"] = [{ need: "groceries", radiusM: 1000, widened: false, places: [need("shop")], total: 1 }, { need: "food", radiusM: 1000, widened: false, places: [need("food"), need("food", { name: "Zur Post", ...NOTHING })], total: 2 }];
      d["osmParking"] = [osmPark({ ...PLACES["carPark"]!.row, whoMayPark: ["public"] })];
      d["osmParkingTotal"] = 1;
      d["osmFuel"] = [{ nearStreet: null, ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS }];
      d["charging"] = [{ ...(answerOf("listChargingOptions").data as Row[])[0], ...Object.fromEntries(Object.entries(PLACES["charging"]!.row).filter(([k]) => !["fee", "maxStay", "capacityTotal", "capacityDisabled", "cuisine", "brand", "operator"].includes(k))) }];
    });
    const said: string[] = [];
    for (const language of ["de", "en"] as const) {
      const { text, r } = await ask("find_nearby", { ...AT, categories: ["groceries", "food", "parking", "fuel", "charging"] }, { listNearby: answer, listFuelOptions: answerOf("listFuelOptions", (a) => { a.data = []; }) }, language);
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
    const answer = answerOf("listChargingOptions", (a) => { a.data = [{ ...a.data[0], ...own }]; });
    const { text, r } = await ask("find_charging_station", AT, { listChargingOptions: answer });
    expect(text).toMatch(/open around the clock|open 24/u);
    expect(text).toMatch(/Height limit: unlimited/u);
    expect((r.structuredContent!["sites"] as Row[])[0]).toMatchObject({ payment: { accepted: ["app", "fuel_cards"] }, moreFacts: { covered: "yes" } });
  });
  it("find_fuel_station and find_cheapest_fuel: the mapped stations without a price", async () => {
    const station = { nearStreet: null, ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS };
    const answer = answerOf("listFuelOptions", (a) => { (a as unknown as Row)["osmWithoutPrice"] = [station]; });
    for (const [tool, args] of [["find_fuel_station", AT], ["find_cheapest_fuel", { ...AT, fuel: "e10" }]] as const) {
      const { text, r } = await ask(tool, args, { listFuelOptions: answer });
      expect(text, tool).toMatch(/1\. Tank am Ring — 0\.9 km; open until 20:00 \(.+\); shop; compressed air; /u);
      expect((r.structuredContent!["osmStations"] as Row[])[0], tool).toMatchObject({ name: "Tank am Ring", moreFacts: { fuels: "diesel;e10;octane_98" } });
    }
  });
  it("no station has a price: the mapped ones are said all the same", async () => {
    const station = { nearStreet: null, ...point(PLACES["fuel"]!.row), name: "Tank am Ring", distanceM: 900, sourceFamily: "osm", address: NO_ADDRESS };
    const answer = answerOf("listFuelOptions", (a) => { a.data = []; (a as unknown as Row)["osmWithoutPrice"] = [station]; });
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
    return { nearStreet: null, brand: null, operator: null, name: name ?? "Parkhaus Mitte", alsoNamed: [], kinds: [`${category}=${kind}`], distanceM: 0, ownAddress: true, sourceFamily: "osm", location: AT, whoMayPark: null, forVehicles: null, ruleStatedBy: null, hasSeveralRules: false, ...row, ...o };
  };
  const address = (objects: Row[]): Answer => answerOf("listAddresses", (a) => { a.data.addresses = [{ ...a.data.addresses[0], objects }]; });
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
    expect(osmParkName({ nearStreet: "Am $& Tor" }, "en")).toBe("Car park, near Am $& Tor, operator unknown");
    expect([{ nearStreet: " " }, { nearStreet: null }, {}].map((c) => osmParkName(c, "en"))).toEqual(Array(3).fill("Car park, details are unknown"));
    await pinned("place-facts", LANGUAGES.map((l) => osmParkName({ nearStreet: "Marktweg" }, l)).join("\n"));
    const { text, r } = await ask("find_parking", AT, { listParkingOptions: parks([osmPark({ nearStreet: "Marktweg", capacityTotal: 40 }), osmPark({ id: "way/2" })]) });
    expect(text).toMatch(/1\. Car park, near Marktweg, operator unknown — 0\.2 km\n {3}Spaces: 40\n2\. Car park, details are unknown — 0\.2 km/u);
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
      const near = answerOf("listNearby", (a) => { a.data = { osmParking: [osmPark()], ...(sites === 0 ? {} : { parking: answerOf("listParkingOptions").data }) }; });
      heads.push((await ask("find_nearby", { ...AT, categories: ["parking"] }, { listNearby: near }, l)).lines.find((x) => x.includes("ODbL") && x.startsWith("- "))!.split("): ")[0]!);
    }
    await pinned("place-facts", heads.join("\n"));
  });
});

describe("a place of interest the resolver names or offers", () => {
  const resolved = (group: string | null): Answer => answerOf("resolvePlace", (a) => { a.data = { ...a.data, name: "Rathausgarage", label: "Rathausgarage, Musterstadt", kind: "poi", poi: group === null ? null : poi(group, { name: "Rathausgarage" }) }; });
  const none = answerOf("listPlaces", (a) => { a.data = []; });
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
    const answer = answerOf("resolvePlace", (a) => {
      a.data = null;
      a.meta.unresolved = "ambiguous";
      a.meta.suggestions = (["carPark", "shop"] as const).map((g) => ({ name: g, kind: "poi", location: AT, districtCode: null, poi: poi(g) }));
    });
    const { text, r } = await ask("find_nearby", { place: "Markt" }, { resolvePlace: answer });
    expect(text).toMatch(/1\. carPark — car park, only for customers, [^\n]*open until 20:00/u);
    expect(text).toMatch(/2\. shop — [^\n]*open until 20:00, wheelchair access: yes/u);
    expect((r.structuredContent!["candidates"] as Row[])[0]).toMatchObject({ osmKind: "parking", whoMayPark: ["customers"] });
  });
  it("its facts are credited to OpenStreetMap under ODbL", async () => {
    const credit = (answerOf("listPois").meta.attribution as Row[])[0]!;
    const answer = resolved("carPark");
    answer.meta.attribution = [...answer.meta.attribution, credit];
    for (const l of LANGUAGES) {
      const { text } = await withPlaceCredits(() => ask("find_place", { query: "Rathausgarage" }, { listPlaces: none, resolvePlace: answer }, l));
      expect(text, l).toContain("© OpenStreetMap-Mitwirkende, ODbL 1.0");
    }
  });
  it("what it is by the kind's own word, in every language", () => {
    for (const g of Object.values(DATA.groups)) for (const kind of g.kinds ?? []) {
      const category = Object.keys(DATA.kinds).find((k) => k.endsWith(`=${kind}`))!.split("=")[0]!;
      for (const l of LANGUAGES) {
        const [word] = poiSaid(poi("shop", { category, kind }) as unknown as T.Poi, false, l, NOW);
        expect(word, `${l} ${kind}`).not.toMatch(/[()_]|undefined/u);
      }
    }
    expect(poiSaid(poi("shop", { category: "amenity", kind: "parking" }) as unknown as T.Poi, false, "ru", NOW)[0]).toBe("парковка");
    expect(poiSaid(poi("shop", { category: "amenity", kind: "toString" }) as unknown as T.Poi, false, "ru", NOW)[0]).toBe("учреждение");
  });
  it("a rule stands beside a car park alone", () => {
    expect(poiSaid(poi("shop", { whoMayPark: ["customers"] }) as unknown as T.Poi, false, "en", NOW).join()).not.toContain("only for");
  });
});

describe("the pages of find_parking", () => {
  const run = (answer: Answer, args: Row = {}, l: Language = "en") => ask("find_parking", { ...AT, ...args }, { listParkingOptions: answer }, l);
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

describe("the car parks at a motorway's exits", () => {
  const exit = (o: Row = {}): Row => {
    const { operator: _, brand: __, ...facts } = NOTHING;
    return { ...(answerOf("listMotorwayCarParks").data.carParks as Row[])[0], ...facts, name: "Rasthof Nord", street: "Ring", houseNumber: "2", distanceM: 400, whoMayPark: ["customers"], ruleStatedBy: ["access"], location: AT, ...o };
  };
  const exits = (rows: Row[], o: { hasMore?: boolean; notListed?: number } = {}): Answer => answerOf("listMotorwayCarParks", (a) => { a.data.carParks = rows; a.data.notListed = o.notListed ?? 0; a.meta.page = { ...a.meta.page, hasMore: o.hasMore ?? false }; });
  const sites = (n: number, o: Row = {}): Answer => answerOf("listMotorwayParking", (a) => { a.data = Array.from({ length: n }, (_, i) => ({ ...a.data[0], id: `s${String(i)}`, name: "Rasthof Nord", location: { lat: 51, lon: 10 }, ...o })); });
  const run = (read: Answer | undefined, held = sites(1), args: Row = {}, l: Language = "en") => ask("find_parking", { road: "a 3", ...args }, { listMotorwayParking: held, ...(read === undefined ? {} : { listMotorwayCarParks: read }) }, l);

  it("beside the sites of the road: rule, exit, distance and what is stated, in the seven languages", async () => {
    const rows = [exit({ moreFacts: { hgv: "no" }, maxStay: { minutes: 120, unlimited: false, text: "2 h" } }), exit({ id: "way/2", name: null, nearStreet: "Marktweg", street: null, houseNumber: null, whoMayPark: null, ruleStatedBy: null })];
    const said: string[] = [];
    for (const l of LANGUAGES) {
      const { lines, r, asked } = await run(exits(rows, { hasMore: true }), sites(1), {}, l);
      said.push(lines.slice(lines.findIndex((x) => x.includes("ODbL")), lines.findIndex((x) => x.includes("(place)")) + 1).join("\n"));
      expect(asked.find((a) => a.op === "listMotorwayCarParks")!.params).toEqual({ road: "A3", limit: 100 });
      expect(r.structuredContent!["facilities"]).toHaveLength(1);
      expect(r.structuredContent!["exitCarParks"]).toMatchObject([{ name: "Rasthof Nord", exitName: "Sausneskamp", distanceFromExitM: 400, whoMayPark: ["customers"] }, { name: null, nearStreet: "Marktweg", whoMayPark: null }]);
      expect(lines.join()).toContain("© OpenStreetMap-Mitwirkende, ODbL 1.0");
    }
    expect(said[1]).toContain("1. Rasthof Nord, only for customers — exit 1 Sausneskamp, 0.4 km, Ring 2; not for lorries; longest stay 2 h\n2. Car park, near Marktweg, operator unknown — exit 1 Sausneskamp, 0.4 km\nWhere it is not said");
    expect(new Set(said).size).toBe(LANGUAGES.length);
    await pinned("place-facts", said.join("\n\n"));
  });
  it("alone where the road has no site, and that is said", async () => {
    const { text, r } = await run(exits([exit({ moreFacts: { lit: "yes" } })]), sites(0));
    expect(text).toMatch(/^On the A3 itself we hold no such car park\.\n\nCar parks at the exits of the A3.*\n1\. Rasthof Nord, only for customers — .*; lit\n/u);
    expect(text).not.toContain("(place)");
    expect(r.structuredContent).toMatchObject({ road: "A3", kind: "any", facilities: [], exitCarParks: [{ id: "way/690001" }] });
  });
  it("sites that wait behind terms are not none: that is said first, then the exits", async () => {
    const TERMS = { parameter: "accept_terms", accept: "sid-terms-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] } as TermsOffer;
    const waiting = answerOf("listMotorwayParking", (a) => { a.data = []; a.meta.terms = [TERMS]; a.meta.page = { ...a.meta.page, hasMore: false }; });
    for (const l of LANGUAGES) {
      const { lines, r } = await run(exits([exit()]), waiting, {}, l);
      expect(lines.slice(0, 2), l).toEqual([parkingBehindTerms(l, { road: "A3" }), termsAvailable(TERMS, l)]);
      expect(lines.findIndex((x) => x.startsWith("1. Rasthof Nord")), l).toBeGreaterThan(2);
      expect(r.structuredContent, l).toMatchObject({ road: "A3", kind: "any", facilities: [], occupancyWithheld: true, occupancyNote: termsAvailable(TERMS, l), exitCarParks: [{ id: "way/690001" }] });
    }
    // The same fields as without the exits, but OpenStreetMap's licence.
    const [beside, alone] = [await run(exits([exit()]), waiting), await run(undefined, waiting)];
    const { exitCarParks: _, shareAlike: __, ...rest } = beside.r.structuredContent!;
    expect(Object.keys(rest).sort()).toEqual(Object.keys(alone.r.structuredContent!).sort());
  });
  it("read beside the sites, never after them", async () => {
    const { asked } = await run(exits([exit()]));
    expect(asked.map((a) => a.op)).toEqual(["listMotorwayParking", "listMotorwayCarParks"]);
    const order: string[] = [], within: number[] = [];
    const answers: Record<string, Answer> = { listMotorwayParking: sites(1), listMotorwayCarParks: exits([exit()]) };
    let release = (): void => undefined;
    const both = new Promise<void>((done) => { release = done; });
    const get = async (op: string) => { order.push(op); if (order.length === 2) release(); await both; return answers[op]; };
    const client = { get, config: {} };
    const r = await HANDLERS["find_parking"]!({ road: "A3", language: "en" }, { tool: "find_parking", language: "en", api: { ...client, within: (ms: number) => { within.push(Math.round(ms / 100)); return client; } } } as never);
    expect((r.content[0] as { text: string }).text).toContain("at the exits");
    expect(within).toEqual([25]);
  });
  /** The pages of the exits' list, one after the other; a page that is undefined cannot be read. */
  const paged = async (pages: (Answer | undefined)[], args: Row = {}, { limitMs, takesMs = 0 }: { limitMs?: number; takesMs?: number } = {}) => {
    const cursors: unknown[] = [], limits: number[] = [];
    const get = async (op: string, params: Row) => {
      if (op === "listMotorwayParking") return sites(1);
      const page = pages[cursors.length];
      cursors.push(params["cursor"]);
      if (takesMs > 0) await new Promise((done) => { setTimeout(done, takesMs); });
      if (page === undefined) throw new ApiError("unavailable", op, 503);
      return page;
    };
    const client: Row = { get, config: limitMs === undefined ? {} : { optionalReadMs: limitMs }, within: (ms: number) => { limits.push(ms); return client; } };
    const r = await HANDLERS["find_parking"]!({ road: "A3", language: "en", ...args }, { tool: "find_parking", language: "en", api: client } as never);
    return { cursors, limits, text: (r.content[0] as { text: string }).text, ids: ((r.structuredContent!["exitCarParks"] ?? []) as Row[]).map((c) => c["id"]) };
  };
  const page = (ids: string[], nextCursor: string | null): Answer => answerOf("listMotorwayCarParks", (a) => {
    a.data.carParks = ids.map((id) => exit({ id, name: `Hof ${id}` }));
    a.data.notListed = 0;
    a.meta.page = { ...a.meta.page, hasMore: nextCursor !== null, nextCursor };
  });
  it("a page with fewer entries or none is not the end while the list goes on", async () => {
    const read = await paged([page([], "b"), page(["1"], "c"), page(["2"], null)]);
    expect(read).toMatchObject({ cursors: [undefined, "b", "c"], ids: ["1", "2"] });
    expect(read.text).not.toContain("More are mapped");
    // Enough of them: no further page is read. Never more than four.
    const many = Array.from({ length: 20 }, (_, i) => String(i));
    expect(await paged([page(many, "b"), page(["x"], null)])).toMatchObject({ cursors: [undefined], ids: many.slice(0, 10) });
    const long = await paged([page(["1"], "b"), page([], "c"), page([], "d"), page([], "e"), page(["2"], null)]);
    expect(long).toMatchObject({ cursors: [undefined, "b", "c", "d"], ids: ["1"] });
    expect(long.text).toContain("More are mapped");
  });
  it("the pages share one time limit: each is given what is left of it, and none is asked for after it", async () => {
    const { cursors, limits, ids } = await paged([page(["1"], "b"), page(["2"], "c"), page(["3"], null)], {}, { limitMs: 400, takesMs: 250 });
    expect([cursors, ids]).toEqual([[undefined, "b"], ["1", "2"]]);
    expect(limits[1]!).toBeLessThanOrEqual(155);
  });
  it("none but the sites already listed on every page read, and more to come: that there are more is said, and no car park", async () => {
    const same = (next: string | null): Answer => answerOf("listMotorwayCarParks", (a) => {
      a.data.carParks = [exit({ location: { lat: 51, lon: 10 } })];
      a.data.notListed = 0;
      a.meta.page = { ...a.meta.page, hasMore: next !== null, nextCursor: next };
    });
    const read = await paged([same("b"), same("c"), same("d"), same("e")]);
    expect(read).toMatchObject({ cursors: [undefined, "b", "c", "d"], ids: [] });
    expect(read.text).toContain("\n\nMore are mapped at the exits; for one exit please ask with its town (place).");
    expect(read.text).not.toContain("Car parks at the exits");
    // The list ends there: nothing is said of it.
    expect((await paged([same("b"), same(null)])).text).not.toContain("at the exits");
  });
  it("a later page that cannot be read leaves those before it, and says that there are more", async () => {
    const read = await paged([page(["1"], "b"), undefined]);
    expect(read).toMatchObject({ cursors: [undefined, "b"], ids: ["1"] });
    expect(read.text).toContain("More are mapped");
    expect((await paged([undefined])).ids).toEqual([]);
  });
  it("a filter that leaves nothing where all sites wait behind terms: none found, and that they wait", async () => {
    const TERMS = { parameter: "accept_terms", accept: "sid-terms-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] } as TermsOffer;
    for (const [op, where, filters] of [["listMotorwayParking", { road: "A3" }, [{ facilities: ["toilet"] }]], ["listParkingOptions", AT, [{ facilities: ["toilet"] }, { only_with_free_spaces: true }]]] as const) {
      for (const filter of filters) {
        const client: Row = { config: {}, get: async (asked: string, params: Row) => {
          if (asked !== op) throw new ApiError("not_offered", asked, 404);
          return answerOf(op, (a) => {
            a.data = [];
            if (op === "listParkingOptions") a.meta.around = null;
            if (params["limit"] === 1) a.meta.terms = [TERMS]; else delete a.meta.terms;
          });
        }, within: () => client };
        const answer = async (args: Row = {}) => HANDLERS["find_parking"]!({ ...where, ...filter, ...args, language: "en" }, { tool: "find_parking", language: "en", api: client } as never);
        const r = await answer();
        const text = (r.content[0] as { text: string }).text;
        expect(text, JSON.stringify([where, filter])).toMatch(/^No car parks found\./u);
        expect(text).toContain(termsAvailable(TERMS, "en"));
        expect(r.structuredContent).toMatchObject({ occupancyNote: termsAvailable(TERMS, "en") });
        // Accepted in the call, they wait no more.
        expect(((await answer({ accept_terms: TERMS.accept })).content[0] as { text: string }).text).not.toContain(termsAvailable(TERMS, "en"));
        if (filter === filters[0]) expect(((await answer({ kind: "truck" })).content[0] as { text: string }).text).toContain(termsAvailable(TERMS, "en"));
        // Lorry parks are what waits: a question for car parks is not answered with them.
        if (filter === filters[0]) expect(((await answer({ kind: "car_park" })).content[0] as { text: string }).text).not.toContain(termsAvailable(TERMS, "en"));
      }
    }
  });
  it("one of the sites again is left out: within 75 m, or within 200 m under its name", async () => {
    const at = (m: number) => ({ location: { lat: 50 + m / 111_195, lon: 10 } });
    const listed = async (c: Row, s: Row) => (await run(exits([exit(c)]), sites(1, s))).text.includes("at the exits");
    expect([await listed({ name: "Hof" }, at(70)), await listed({ name: "Hof" }, at(80)), await listed({ name: "rasthof  nord" }, at(190)), await listed({}, at(210)), await listed({ name: null }, at(190)), await listed({}, { ...at(190), name: null })])
      .toEqual([false, true, false, true, true, true]);
  });
  it("as many as asked for, ten else; that there are more is said", async () => {
    const many = Array.from({ length: 12 }, (_, i) => exit({ id: `way/${String(i)}`, name: `Hof ${String.fromCharCode(65 + i)}`, moreFacts: { lit: "yes" } }));
    const count = async (rows: Row[], args: Row = {}, o = {}) => { const { r, text } = await run(exits(rows, o), sites(1), args); return [(r.structuredContent!["exitCarParks"] as Row[]).length, text.includes("More are mapped")]; };
    expect([await count(many), await count(many, { limit: 3 }), await count(many.slice(0, 10)), await count(many.slice(0, 2), {}, { notListed: 4 })]).toEqual([[10, true], [3, true], [10, false], [2, true]]);
    expect((await run(exits(many.slice(0, 1), { notListed: 1 }))).text).not.toContain("; lit");
    expect((await run(exits(many.slice(0, 2)))).text).not.toContain("; lit");
    const { lines } = await run(exits(many.slice(0, 1)));
    const from = lines.findIndex((x) => x.startsWith("Car parks at the exits"));
    expect(lines.slice(from + 1, from + 3)).toEqual([expect.stringMatching(/^1\. Hof A, only for customers — .*; lit$/u), ""]);
  });
  it("an exit by what is known of it", async () => {
    const at = async (number: string | null, name: string) => {
      const { r, lines } = await run(exits([exit({ junction: { ...(exit()["junction"] as Row), number, name } })]));
      expect((r.structuredContent!["exitCarParks"] as Row[])[0]).not.toHaveProperty("nearStreet");
      return /— (.*?), 0\.4 km/u.exec(lines.find((x) => x.startsWith("1. Rasthof Nord,"))!)![1];
    };
    expect([await at("5", "Aachen"), await at(null, "Aachen"), await at("5", ""), await at("", "")]).toEqual(["exit 5 Aachen", "exit Aachen", "exit 5", "exit"]);
  });
  it("of an API that states no rule of them, that it is not known; none where none is offered, answered or asked for", async () => {
    const { whoMayPark: _, forVehicles: __, ruleStatedBy: ___, ...old } = exit();
    const before = answerOf("listMotorwayCarParks", (a) => { a.data.carParks = [old]; }, true);
    expect((await run(before)).text).toContain("who may park there are not known here");
    for (const { text, r } of [await run(undefined), await run(exits([])), await run(exits([exit()]), sites(1), { kind: "truck" }), await run(exits([exit()]), sites(1), { only_with_free_spaces: true }), await run(exits([exit()]), sites(1), { facilities: ["wc"] })]) {
      expect(text).not.toContain("at the exits");
      expect(r.structuredContent).not.toHaveProperty("exitCarParks");
    }
    expect((await run(exits([exit()]), sites(1), { kind: "car_park" })).text).toContain("at the exits");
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
