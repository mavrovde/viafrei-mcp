/** Who may park on a car park, and what its publisher states of it, in words (src/tools/car-park-words.ts). */
import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { addressLine, LANGUAGES, type Language } from "../src/presentation.js";
import { objectsLines } from "../src/tools/address-words.js";
import { ruleData, rulesNote, ruleText, withRule } from "../src/tools/car-park-words.js";
import { factsData, siteFacts } from "../src/tools/place-facts.js";
import { listOf } from "./next-contract.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-12-30T12:00:00Z");
const NEW = "a_later_value";
const who = (...whoMayPark: string[]): T.CarParkRule => ({ whoMayPark, forVehicles: null, ruleStatedBy: ["access"] });
const vehicles = (...forVehicles: string[]): T.CarParkRule => ({ whoMayPark: null, forVehicles, ruleStatedBy: ["access"] });
const GROUPS = listOf("OSMCarPark", "whoMayPark");
const VEHICLES = listOf("OSMCarPark", "forVehicles");
const inEach = (say: (l: Language) => string | null | undefined): string => LANGUAGES.map((l) => `${l}: ${say(l) ?? "-"}`).join("\n");

describe("who may park on a car park, and with what", () => {
  it("every value of the coming contract has its words in the seven languages", async () => {
    await pinned("car-parks", [...GROUPS.map((v) => `${v}\n${inEach((l) => ruleText(who(v), l))}`), ...VEHICLES.map((v) => `${v}\n${inEach((l) => ruleText(vehicles(v), l))}`)].join("\n\n"));
    expect(GROUPS).toHaveLength(12);
    expect(VEHICLES).toHaveLength(9);
    for (const l of LANGUAGES) {
      const said = [...GROUPS.map((v) => ruleText(who(v), l)), ...VEHICLES.map((v) => ruleText(vehicles(v), l))];
      expect(new Set(said).size, l).toBe(said.length);
      expect(said, l).not.toContain(ruleText(who(NEW), l));
      expect(said, l).not.toContain(ruleText(vehicles(NEW), l));
    }
  });
  it("several values, a rule beside public, values not known here and a rule read from the name", async () => {
    const cases: Record<string, T.CarParkRule> = {
      "two groups": who("customers", "employees"), "a group on private ground": who("visitors", "private"), "public and a group": who("public", "visitors"),
      "group and vehicle": { whoMayPark: ["customers"], forVehicles: ["bicycle"], ruleStatedBy: ["access", "name"] }, "two vehicles": vehicles("lorry", "coach"),
      "not known": who(NEW), "public and not known": who("public", NEW), "a group and not known": who("residents", NEW), "a vehicle not known": vehicles(NEW), "a vehicle and one not known": vehicles("taxi", NEW),
      "by its name": { whoMayPark: ["employees"], forVehicles: null, ruleStatedBy: ["name"] },
    };
    await pinned("car-parks", Object.entries(cases).map(([name, rule]) => `${name}\n${inEach((l) => ruleText(rule, l))}`).join("\n\n"));
  });
  it("in German and English, as they are read aloud", () => {
    expect(ruleText(who("customers", "employees"), "de")).toBe("nur für Kunden und Beschäftigte");
    expect(ruleText(who("customers", "employees"), "en")).toBe("only for customers and staff");
    expect(ruleText(who("visitors", "private"), "en")).toBe("only for residents, visitors and deliveries of the place, on private ground");
    expect(ruleText(who("public", "private"), "en")).toBe("public, private, only with the owner's permission");
    expect(ruleText(who("public", "visitors"), "en")).toBe("public, also for residents, visitors and deliveries of the place");
    expect(ruleText({ whoMayPark: ["customers"], forVehicles: ["bicycle"], ruleStatedBy: ["name"] }, "de")).toBe("nur für Kunden, nur für Fahrräder, dem Namen nach");
  });
  it("who has business there only where the access alone states it; visitors where a name has a part in it or nobody is named for it", async () => {
    const by = (ruleStatedBy: string[] | null | undefined, l: Language = "de", ...more: string[]) => ruleText({ whoMayPark: ["visitors", ...more], forVehicles: null, ...(ruleStatedBy === undefined ? {} : { ruleStatedBy }) }, l);
    expect(by(["access"])).toBe("nur für Anlieger");
    expect(by(["name"])).toBe("nur für Besucher, dem Namen nach");
    for (const source of [["access", "name"], ["name", "access"], [], null, undefined, [NEW], ["access", NEW]]) expect(by(source), String(source)).toBe("nur für Besucher");
    expect([by(["access", "name"], "de", "customers"), by(["access", "name"], "de", "private"), by(["access", "name"], "de", "public")]).toEqual(["nur für Besucher und Kunden", "nur für Besucher, auf Privatgrund", "öffentlich, auch für Besucher"]);
    expect(ruleText({ whoMayPark: ["customers"], ruleStatedBy: ["access"] }, "de")).toBe("nur für Kunden");
    await pinned("car-parks", [["access"], ["name"], ["access", "name"]].map((source) => inEach((l) => by(source, l))).join("\n\n"));
  });
  it("a value not known here is never said as public, nor by its code", () => {
    for (const l of LANGUAGES) {
      const publicWord = ruleText(who("public"), l)!;
      for (const rule of [who(NEW), who("public", NEW), who("toString"), vehicles(NEW)]) {
        expect(ruleText(rule, l), l).not.toBeNull();
        expect(ruleText(rule, l), l).not.toContain(publicWord);
        expect(ruleText(rule, l), l).not.toContain(NEW);
      }
    }
  });
  it("from the name alone is said; from the access tag, from both or from a source not known here is not", () => {
    const by = (ruleStatedBy: string[] | null) => ruleText({ whoMayPark: ["customers"], ruleStatedBy }, "en");
    expect([by(["name"]), by(["access"]), by(["access", "name"]), by(["name", NEW]), by([]), by(null)]).toEqual(["only for customers, by its name", ...Array<string>(5).fill("only for customers")]);
  });
  it("nothing stated is nothing said, by an API that states no rules yet too", () => {
    for (const rule of [{}, { whoMayPark: null, forVehicles: null, ruleStatedBy: null }, { whoMayPark: [], forVehicles: [] }, { whoMayPark: null, ruleStatedBy: ["name"] }]) {
      expect(ruleText(rule, "en")).toBeNull();
      expect(withRule("Alexa", rule, "en")).toBe("Alexa");
    }
    expect(withRule("Alexa", who("customers"), "en")).toBe("Alexa, only for customers");
  });
  it("the note that a rule is not stated: only where the API says so of one", async () => {
    await pinned("car-parks", inEach((l) => rulesNote([who("public"), { whoMayPark: null }], l)));
    expect(rulesNote([{ whoMayPark: [] }], "en")).toBe("Where it is not said beside a name who may park there, it is not stated.");
    for (const parks of [[], [{}], [who("customers")], [{}, who(NEW)]]) expect(rulesNote(parks, "en")).toBeUndefined();
  });
  it("as data: the API's own values, and no key before it states them", () => {
    expect(ruleData({})).toEqual({});
    expect(ruleData({ whoMayPark: null })).toEqual({ whoMayPark: null, forVehicles: null, ruleStatedBy: null });
    expect(ruleData({ whoMayPark: [NEW], forVehicles: ["taxi"], ruleStatedBy: ["name"] })).toEqual({ whoMayPark: [NEW], forVehicles: ["taxi"], ruleStatedBy: ["name"] });
  });
});

describe("what a car park's publisher states of it", () => {
  const fee = (charged: boolean | null, text: string | null = null, hours: string | null = null): T.ParkingFacts => ({ fee: { charged, text, hours } });
  const stay = (minutes: number | null, unlimited = false, text = "3 Std."): T.ParkingFacts => ({ maxStay: { minutes, unlimited, text } });
  const FULL: T.ParkingFacts = {
    openingState: "open", openUntil: "2026-12-30T21:00:00Z", opensAt: null,
    openingHours: { alwaysOpen: false, times: [{ weekdays: ["monday", "tuesday", "wednesday", "thursday", "friday"], publicHolidays: false, from: "06:00", to: "22:00" }], publicHolidays: "closed", exceptions: [], text: "Mo-Fr 6-22" },
    fee: { charged: true, text: "2 EUR", hours: "8-18 Uhr" }, maxStay: { minutes: 780, unlimited: false, text: "13:00" }, note: "Einfahrt über Hof", address: { street: "Marktweg", number: "1", postcode: "10001", place: "Kansilkamp" }, addressText: "am Markt",
    capacityTotal: 120, capacityDisabled: 4, factsUpdatedAt: "2026-12-01T00:00:00Z", factsReadAt: "2026-12-30T00:00:00Z",
  };
  it("all of it, in the seven languages", async () => {
    await pinned("car-parks", inEach((l) => siteFacts(FULL, l, NOW)));
    expect(siteFacts(FULL, "de", NOW)).toBe("offen bis 22:00 (Mo–Fr 06:00–22:00, an Feiertagen geschlossen); Gebühr: 2 EUR (gebührenpflichtig 8-18 Uhr); Höchstparkdauer 13 h; Behindertenstellplätze: 4; Marktweg 1, 10001 Kansilkamp; Hinweis: Einfahrt über Hof");
    expect(siteFacts(FULL, "en", NOW)).toBe('open until 22:00 (Mon–Fri 06:00–22:00, closed on public holidays); fee: "2 EUR" (a fee is due "8-18 Uhr"); longest stay 13 h; spaces for disabled people: 4; Marktweg 1, 10001 Kansilkamp; note: "Einfahrt über Hof"');
  });
  it("each other way a fact can be stated, in the seven languages", async () => {
    const cases: Record<string, T.ParkingFacts> = {
      free: fee(false, "kostenlos"), charged: fee(true), "charged at hours": fee(true, null, "8-18 Uhr"), "words alone": fee(null, "siehe Aushang"),
      unlimited: stay(null, true), days: stay(1440 * 3), "many days": stay(1440 * 21), words: stay(null), "no space for disabled people": { capacityDisabled: 0 },
    };
    await pinned("car-parks", Object.entries(cases).map(([name, facts]) => `${name}\n${inEach((l) => siteFacts(facts, l, NOW))}`).join("\n\n"));
  });
  it("a fee: free only where that is stated", () => {
    const say = (p: T.ParkingFacts) => siteFacts(p, "en", NOW);
    expect([say(fee(false)), say(fee(true)), say(fee(null)), say(fee(null, " ", " ")), say(fee(null, null, "8-18")), say({ fee: null }), say({})])
      .toEqual(["free of charge", "a fee is charged", null, null, 'a fee is due "8-18"', null, null]);
  });
  it("the longest stay: hours and minutes, whole days from two on, else the publisher's words", () => {
    const say = (p: T.ParkingFacts) => siteFacts(p, "en", NOW);
    expect([say(stay(30)), say(stay(90)), say(stay(1440)), say(stay(1440 * 2)), say(stay(60 * 50)), say(stay(0)), say(stay(null)), say(stay(null, false, " ")), say(stay(60, true))]).toEqual([
      "longest stay 30 min", "longest stay 1 h 30 min", "longest stay 24 h", "longest stay 2 days", "longest stay 50 h", 'longest stay "3 Std."', 'longest stay "3 Std."', null, "no limit on the stay",
    ]);
  });
  it("where it lies: its address in parts, else as its publisher writes it", () => {
    const parts = (o: Partial<T.FuelAddress>): T.FuelAddress => ({ street: null, number: null, postcode: null, place: null, ...o });
    expect(siteFacts({ address: null, addressText: " hinter dem\nBahnhof " }, "en", NOW)).toBe("hinter dem Bahnhof");
    expect(siteFacts({ address: parts({}), addressText: "Hof" }, "en", NOW)).toBe("Hof");
    expect(siteFacts({ address: null, addressText: null, note: "  " }, "en", NOW)).toBeNull();
    expect([addressLine(null), addressLine(undefined), addressLine(parts({ number: "5" })), addressLine(parts({ number: "5", postcode: "10001" })), addressLine(parts({ number: "5", postcode: "10001", place: "Hooge" })), addressLine(parts({ number: "0", place: "Hooge" })), addressLine(parts({ street: " Weg ", number: "0" })), addressLine(parts({ street: "Weg", number: " 5a ", place: "Ulm" })), addressLine(parts({ postcode: "10001" }))])
      .toEqual([null, null, null, "10001", "5, 10001 Hooge", "Hooge", "Weg", "Weg 5a, Ulm", "10001"]);
  });
  it("as data: every fact as the API states it, and none before it states them", () => {
    expect(factsData({})).toEqual({});
    expect(factsData(FULL)).toEqual(FULL);
  });
});

describe("a car park at an address, which the API names without any rule", () => {
  const object = (categoryValue: string, category = "amenity"): T.AddressObject => ({ name: "Rewe Parkplatz", alsoNamed: [], kinds: [`${category}=${categoryValue}`], distanceM: 0, ownAddress: true });
  it("says beside it that who may park there is not known, in the seven languages", async () => {
    await pinned("car-parks", inEach((l) => objectsLines([object("parking")], l)[1]));
    expect(objectsLines([{ ...object("parking"), ownAddress: false, distanceM: 12 }], "en")[1]).toMatch(/\(no address of its own, .*12 m.*; who may park there is not known here\)$/u);
  });
  it("and says it of nothing else", () => {
    for (const o of [object("pharmacy"), object("parking", "shop")]) expect(objectsLines([o], "en")[1]).not.toContain("who may park");
  });
});
