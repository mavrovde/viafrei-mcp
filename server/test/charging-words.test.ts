/**
 * find_charging_station on the API's place grouping (listChargingOptions group=place): one line a place, named by
 * its name and address, never by a record id; its plugs, price per kWh, live counts and their age, the register flag
 * and release, the prices published, the hidden sites under only_available and the ids a charger watch takes.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ApiError } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { isCard, placeStatusText, priceText, publishedText } from "../src/tools/charging.js";

afterEach(() => vi.useRealTimers());

type Lang = "de" | "en" | "ru" | "bg" | "uk" | "ro" | "tr";
const NOW = new Date("2026-11-23T17:53:00Z");
const status = (o: Partial<NonNullable<T.ChargingPlace["status"]>> = {}): NonNullable<T.ChargingPlace["status"]> =>
  ({ free: 2, occupied: 1, outOfOrder: 0, total: 3, observedAt: "2026-11-23T17:48:00Z", stale: false, ...o });
const place = (o: Partial<T.ChargingPlace> = {}): T.ChargingPlace => ({
  siteId: "afir_alpha:cs-01-0001", siteIds: ["afir_alpha:cs-01-0001"], address: { street: "Herborner Str.", number: "52", postcode: "10117", city: "Berlin" },
  connectors: [{ type: "CCS2", count: 2, powerKw: 150 }, { type: "Type 2", count: 1, powerKw: 22 }], price: { amount: 0.57, basis: "net", currency: "EUR" },
  status: status(), fromRegister: false, registerReleasedOn: null, sourceEnded: false, ...o,
});
const site = (name: string | null, p: T.ChargingPlace | undefined, o: Partial<T.ChargingSite> = {}): T.ChargingSite => ({
  id: "bnetza_lsr:52.520007,13.404954:1a6a82f4cba3", name, operator: "Löckbrau Strom", location: { lat: 52.52, lon: 13.405 }, distanceM: 300, access: "public",
  summary: { chargePoints: 3, availableNow: 2, maxPowerKw: 150 }, ...(p === undefined ? {} : { place: p }), ...o,
});

async function run(data: T.ChargingSite[], meta: Record<string, unknown> = {}, args: Record<string, unknown> = {}, language: Lang = "en") {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  const seen: Record<string, unknown>[] = [];
  const get = async (op: string, q: Record<string, unknown>) => {
    if (op !== "listChargingOptions") throw new Error(op);
    seen.push(q);
    return { data, meta: { generatedAt: NOW.toISOString(), language, asOf: NOW.toISOString(), freshness: [], attribution: [], ...meta } };
  };
  const r = await HANDLERS["find_charging_station"]!({ lat: 52.52, lon: 13.405, language, ...args }, { tool: "find_charging_station", language, api: { get } } as never);
  return { text: (r.content[0] as { text: string }).text, lines: (r.content[0] as { text: string }).text.split("\n"), seen, r };
}

describe("find_charging_station asks for places, whatever else is asked", () => {
  const FILTERS = [{}, { connector: "ccs2", min_power_kw: 50, only_available: true }, { max_power_kw: 22 }, { operator: "EnBW" }, { conditions: ["free"] }];
  it("one item a place with every filter", async () => {
    for (const a of FILTERS) expect((await run([], {}, a)).seen[0], JSON.stringify(a)).toMatchObject({ group: "place" });
  });
  it("an API that refuses the grouping with a filter is asked again by record; any other refusal stands", async () => {
    const refusing = async (parameter: string, filter: Record<string, unknown>) => {
      const seen: unknown[] = [];
      const get = async (_: string, q: Record<string, unknown>) => {
        seen.push(q["group"]);
        if (q["group"] !== undefined) throw new ApiError("invalid", "m", 400, { errors: [{ parameter: `query.${parameter}`, detail: "not with group=place" }] } as never);
        return { data: [site("A", undefined)], meta: { generatedAt: NOW.toISOString(), language: "en", asOf: null, freshness: [], attribution: [] } };
      };
      const r = await HANDLERS["find_charging_station"]!({ lat: 52.52, lon: 13.405, language: "en", ...filter }, { tool: "find_charging_station", language: "en", api: { get } } as never);
      return { seen, text: (r.content[0] as { text: string }).text };
    };
    for (const [parameter, filter] of [["max_kw", { max_power_kw: 22 }], ["operator", { operator: "x" }], ["conditions", { conditions: ["free"] }], ["group", {}]] as const) {
      const { seen, text } = await refusing(parameter, filter);
      expect(seen, parameter).toEqual(["place", undefined]);
      expect(text, parameter).toContain("1. A (Löckbrau Strom)");
    }
    await expect(refusing("radius_m", {})).rejects.toThrow(ApiError);
  });
});

describe("a place's terms, with the points they are stated of", () => {
  const LANGS: readonly Lang[] = ["de", "en", "ru", "bg", "uk", "ro", "tr"];
  const terms = (t: Partial<T.ChargeTerms> = {}): T.ChargeTerms => ({ open247: null, card: null, free: null, public: null, ...t });
  type Points = NonNullable<T.ChargingSite["chargePoints"]>;
  const points = (...each: Partial<T.ChargeTerms>[]): Points => each.map((t, k) => ({ id: `p${k}`, current: null, maxPowerKw: null, availability: null, terms: terms(t) }));
  const line = async (o: Partial<T.ChargingSite>, language: Lang = "en", p: T.ChargingPlace | null = place({ price: null })) => (await run([site("A", p ?? undefined, o)], {}, {}, language)).lines[1]!;
  const YES = { open247: true, card: true, free: true, public: true }, NO = { open247: false, card: false, free: false, public: false };

  it("the plain word only where every point states the same", async () => {
    expect(await line({ terms: terms(YES), chargePoints: points(YES, YES) })).toContain(", open 24/7, card at the charger, free of charge, open to the public, 2 of 3 free");
    expect(await line({ terms: terms(NO), chargePoints: points(NO, NO) })).toContain(", not open 24/7, no card payment at the charger, not free of charge, for customers only, 2 of 3 free");
    expect(await line({ terms: terms({ public: false }), chargePoints: points({ public: false }) }, "en", null)).toContain("for customers only, no status data");
  });
  it("one point's word is said of that point: the others say nothing, or the contrary", async () => {
    for (const others of [[{}, {}], [NO, NO]]) {
      expect(await line({ terms: terms(YES), chargePoints: points(YES, ...others) })).toContain(", open 24/7 at 1 of 3 points, card at the charger at 1 of 3 points, free of charge at 1 of 3 points, open to the public at 1 of 3 points, ");
    }
    expect(await line({ terms: terms({ public: false }), chargePoints: points({ public: false }, {}, {}) })).toContain(", for customers only at 1 of 3 points, ");
  });
  it("a term no point holds is another record's: at one or more points", async () => {
    for (const chargePoints of [points({}, {}), points({}), undefined]) {
      const said = await line({ terms: terms({ free: true, public: false }), ...(chargePoints === undefined ? {} : { chargePoints }) });
      expect(said).toContain(", free of charge at one or more points, for customers only at one or more points, ");
    }
  });
  it("in the seven languages, each with the count and the plain word", async () => {
    const one = { terms: terms({ free: true }), chargePoints: points({ free: true }, {}, {}) }, none = { terms: terms({ free: true }) };
    expect(await Promise.all(LANGS.map(async (l) => (await line(one, l)).split(", ").find((x) => /1/u.test(x) && /3/u.test(x) && !/Stand|as of|18:/u.test(x) && !/km/u.test(x))))).toEqual([
      "kostenlos an 1 von 3 Ladepunkten", "free of charge at 1 of 3 points", "бесплатно на 1 из 3 точек", "безплатно на 1 от 3 точки", "безкоштовно на 1 з 3 точок", "gratuit la 1 din 3 puncte", "ücretsiz (3 şarj noktasından 1 tanesinde)"]);
    const said = ["kostenlos an mindestens einem Ladepunkt", "free of charge at one or more points", "бесплатно как минимум на одной точке", "безплатно на поне една точка", "безкоштовно щонайменше на одній точці", "gratuit la cel puțin un punct", "ücretsiz (en az bir şarj noktasında)"];
    for (const [k, l] of LANGS.entries()) expect(await line(none, l)).toContain(said[k]);
    expect(new Set(await Promise.all(LANGS.map((l) => line({ terms: terms(NO), chargePoints: points(NO) }, l)))).size).toBe(7);
  });
  it("nothing where none states it, and the site's terms as the API gives them as data", async () => {
    expect(await line({ terms: terms(), chargePoints: points({}) })).toBe(await line({ chargePoints: points({}) }));
    const { r } = await run([site("A", place(), { terms: terms(YES) })]);
    expect((r.structuredContent as { sites: unknown[] }).sites[0]).toMatchObject({ terms: YES });
  });
  it("not beside what says the same: a price for not free, the opening hours, a card among the means of payment", async () => {
    const hours = { alwaysOpen: true, times: null, publicHolidays: "unknown", exceptions: [], text: null };
    const paid = (payment: T.Payment): Partial<T.ChargingSite> => ({ terms: terms({ open247: true, card: true, free: false }), openingHours: hours, payment });
    const said = await line(paid({ accepted: ["visa"], refused: [] }), "en", place());
    for (const words of ["not free of charge", "card at the charger", "open 24/7 at"]) expect(said).not.toContain(words);
    // Cash says nothing of a card, and a price at one point nothing of another that is free.
    expect(await line(paid({ accepted: ["cash"], refused: [] }), "en", place())).toContain("card at the charger");
    expect(await line(paid({ accepted: ["fuel_cards"], refused: [] }), "en", place())).toContain("card at the charger");
    expect(await line(paid({ accepted: ["cash"], refused: ["cards"] }), "en", place())).not.toContain("card at the charger");
    expect(await line({ terms: terms({ free: true }), chargePoints: points({ free: true }, {}) }, "en", place())).toContain("free of charge at 1 of 2 points");
  });
  it("every means of payment the API names is a card or is known to be none", () => {
    const { lists } = JSON.parse(readFileSync(new URL("./fixtures/api-closed-lists.json", import.meta.url), "utf8")) as { lists: Record<string, string[]> };
    const none = ["account_cards", "app", "apple_pay", "cash", "coins", "contactless", "electronic_purses", "fuel_cards", "google_pay", "invoice", "notes", "other"];
    for (const means of ["accepted", "refused"]) expect(lists[`ChargingSite.payment.${means}`]!.filter((m) => !isCard(m)).sort()).toEqual(none);
  });
  it("a price published for some of the points alone says for how many", async () => {
    const amount = { amount: 0.5, currency: "EUR", tax: "included" } as never;
    const priced = { perKwh: amount, perMinute: null, perSession: null, timeFees: [], updatedAt: null };
    const of = (...n: boolean[]): Points => points(...n.map(() => ({}))).map((p, k) => ({ ...p, prices: n[k] === true ? priced : null }));
    for (const p of [place(), null]) {
      expect(await line({ chargePoints: of(true, false, false) }, "en", p)).toContain(", price published for 1 of 3 points, ");
      for (const all of [of(true, true), of(false, false)]) expect(await line({ chargePoints: all }, "en", p)).not.toContain("price published for");
    }
    expect(new Set(await Promise.all(LANGS.map((l) => line({ chargePoints: of(true, false) }, l, place())))).size).toBe(7);
  });
});

describe("N1/N2: a place is named by its name and address, its operator after it; never a raw id", () => {
  it("the API's label, then the operator, then the facts in today's order", async () => {
    const { lines } = await run([site("Laden am Markt, Herborner Str. 52, 10117 Berlin", place())]);
    expect(lines[1]).toBe("1. Laden am Markt, Herborner Str. 52, 10117 Berlin (Löckbrau Strom) — 0.3 km, CCS2/Type 2, up to 150 kW, 0.57 €/kWh net, 2 of 3 free (as of 18:48)");
  });
  it("a record without name and operator says what it is; no line carries the record id", async () => {
    const { text, lines } = await run([site(null, undefined, { operator: null })], {}, { operator: "x" });
    expect(lines[1]).toBe("1. Charging station, operator unknown — 0.3 km, up to 150 kW, no status data");
    expect(text).not.toContain("bnetza_lsr:");
    const de = await run([site(null, undefined, { operator: null })], {}, { operator: "x" }, "de");
    expect(de.lines[1]).toBe("1. Ladestation, Betreiber unbekannt — 0,3 km, bis 150 kW, keine Statusdaten");
    // A nameless record with an operator is named by it, not repeated after it.
    expect((await run([site(null, undefined)], {}, { operator: "x" })).lines[1]).toBe("1. Charging station, Löckbrau Strom — 0.3 km, up to 150 kW, no status data");
  });
  it("an operator the label already names is not said twice", async () => {
    expect((await run([site("Löckbrau Strom Laden, Hauptstr. 1", place({ connectors: [], price: null }))])).lines[1]).toBe("1. Löckbrau Strom Laden, Hauptstr. 1 — 0.3 km, up to 150 kW, 2 of 3 free (as of 18:48)");
  });
});

describe("N3: the price per kWh as published, and how many places publish one", () => {
  it("net or gross, in each language's decimal sign; no price, no price word (never 0)", () => {
    expect(priceText({ amount: 0.57, basis: "net", currency: "EUR" }, "en")).toBe("0.57 €/kWh net");
    expect(priceText({ amount: 0.489, basis: "gross", currency: "EUR" }, "de")).toBe("0,489 €/kWh brutto");
    expect(priceText({ amount: 0.489, basis: "net", currency: "EUR" }, "en")).toBe("0.489 €/kWh net");
    expect(priceText({ amount: 0.59, basis: "gross", currency: "EUR" }, "de")).toBe("0,59 €/kWh brutto");
    expect(priceText({ amount: 0.5, basis: "gross", currency: "EUR" }, "en")).toBe("0.5 €/kWh gross");
    expect(priceText({ amount: 1, basis: "gross", currency: "EUR" }, "en")).toBe("1 €/kWh gross");
    expect(priceText({ amount: 0.4894, basis: "gross", currency: "EUR" }, "en")).toBe("0.489 €/kWh gross");
    expect(priceText({ amount: 0.49, basis: "gross", currency: "EUR" }, "en")).toBe("0.49 €/kWh gross");
    expect(priceText({ amount: 0.49, basis: "net", currency: "EUR" }, "de")).toBe("0,49 €/kWh netto");
    expect(priceText(null, "en")).toBeNull();
  });
  it("'published for k of n only' where some publish one; 'for none' where none does; nothing where all do", async () => {
    const two = [site("A", place()), site("B", place({ price: null }))];
    expect((await run(two, { pricesPublished: { places: 2, priced: 1 } })).text).toContain("Price per kWh: published for 1 of 2 only; for the others we hold no price.");
    expect((await run(two, { pricesPublished: { places: 2, priced: 1 } }, {}, "de")).text).toContain("Preis pro kWh: nur für 1 von 2 veröffentlicht; für die übrigen liegt uns kein Preis vor.");
    const none = await run([site("B", place({ price: null }))], { pricesPublished: { places: 1, priced: 0 } });
    expect(none.text).toContain("Price per kWh: not published for any of these sites (in the data we hold).");
    expect(none.lines[1]).not.toMatch(/€/u);
    expect((await run([site("A", place())], { pricesPublished: { places: 1, priced: 1 } })).text).not.toContain("Price per kWh");
  });
});

describe("N4: every state the API counts, per place, and the age of a status no point confirms now", () => {
  it("free, occupied, out of order, unknown points; as of its time", () => {
    expect(placeStatusText(status(), "en", NOW)).toBe("2 of 3 free (as of 18:48)");
    expect(placeStatusText(status({ free: 1, occupied: 1, total: 4 }), "en", NOW)).toBe("1 of 2 free, 2 without status (as of 18:48)");
    expect(placeStatusText(status({ free: 0, occupied: 2, outOfOrder: 1 }), "de", NOW)).toBe("belegt, 1 außer Betrieb (Stand 18:48)");
    expect(placeStatusText(status({ free: 0, occupied: 2, outOfOrder: 0, total: 2 }), "en", NOW)).toBe("occupied (as of 18:48)");
    expect(placeStatusText(status({ free: 0, occupied: 0, outOfOrder: 3 }), "en", NOW)).toBe("out of order (as of 18:48)");
    expect(placeStatusText(status({ free: 0, occupied: 0, outOfOrder: 0 }), "en", NOW)).toBe("no status data");
    expect(placeStatusText(null, "de", NOW)).toBe("keine Statusdaten");
  });
  it("stale: the last counts, then 'status from HH:MM (n h m min ago) — possibly out of date'; a day or more: the date alone", () => {
    expect(placeStatusText(status({ free: 7, occupied: 1, total: 8, stale: true, observedAt: "2026-11-23T08:36:00Z" }), "en", NOW)).toBe("7 free, 1 occupied, status from 09:36 (9 h 17 min ago) — possibly out of date");
    expect(placeStatusText(status({ free: 7, occupied: 1, total: 8, stale: true, observedAt: "2026-11-23T08:36:00Z" }), "de", NOW)).toBe("7 frei, 1 belegt, Status von 09:36 (vor 9 h 17 min) — möglicherweise veraltet");
    expect(placeStatusText(status({ free: 0, occupied: 0, outOfOrder: 2, total: 3, stale: true, observedAt: "2026-11-23T17:11:00Z" }), "en", NOW)).toBe("2 out of order, status from 18:11 (42 min ago) — possibly out of date, 1 without status");
    expect(placeStatusText(status({ free: 0, occupied: 0, stale: true, observedAt: "2026-11-23T17:00:00Z" }), "en", NOW)).toBe("status from 18:00 (53 min ago) — possibly out of date, 3 without status");
    expect(placeStatusText(status({ stale: true, observedAt: "2026-11-23T16:53:00Z" }), "en", NOW)).toBe("2 free, 1 occupied, status from 17:53 (1 h ago) — possibly out of date");
    expect(placeStatusText(status({ stale: true, observedAt: "2026-11-23T17:52:30Z" }), "en", NOW)).toBe("2 free, 1 occupied, status from 18:52 (under 1 min ago) — possibly out of date");
    expect(placeStatusText(status({ stale: true, observedAt: "2026-11-20T08:36:00Z" }), "en", NOW)).toBe("2 free, 1 occupied, status from 2026-11-20 09:36 — possibly out of date");
  });
  it("a place wholly out of order goes last; an ended source says so where no record reports a status, and gives no watch id", async () => {
    const { lines } = await run([site("Kaputt", place({ status: status({ free: 0, occupied: 0, outOfOrder: 3 }) })), site("Gut", place({ siteId: "s-2" }))]);
    expect(lines[1]).toMatch(/^1\. Gut /u);
    expect(lines[2]).toMatch(/^2\. Kaputt .*out of order \(as of 18:48\)$/u);
    const ended = await run([site("Alt", place({ sourceEnded: true, status: null }))]);
    expect(ended.lines[1]).toContain("source ended by its publisher, no status");
    expect(ended.text).not.toContain("watch_situation");
    // The first record's source ended, another record of the place reports: its counts are said; a watch reads the first record alone and would stay silent.
    const other = await run([site("Alt", place({ sourceEnded: true }))]);
    expect(other.lines[1]).toContain("2 of 3 free (as of 18:48)");
    expect(other.text).not.toContain("source ended");
    expect(other.text).not.toContain("watch_situation");
    const both = await run([site("Alt", place({ sourceEnded: true })), site("Neu", place(), { id: "afir_x:live" })]);
    expect(both.lines.find((l) => l.includes("watch_situation"))).toMatch(/: 2 = afir_x:live$/u);
  });
  it("the unknown-is-not-free note where a place has points without status", async () => {
    expect((await run([site("A", place({ status: null }))])).text).toContain('"no status data" means unknown, not free.');
    expect((await run([site("A", place())])).text).not.toContain("means unknown");
  });
});

describe("N5: the register's places say so, and its release once", () => {
  it("'per charging point register' per place, the release-date sentence exactly once", async () => {
    const reg = place({ fromRegister: true, registerReleasedOn: "2026-11-01", price: null, status: null });
    const { text, lines } = await run([site("Reg 1", reg), site("Reg 2", { ...reg, siteId: "r2" }), site("Live", place({ fromRegister: false }))]);
    expect(lines[1]).toContain(", no status data, per charging point register");
    expect(lines[3]).not.toContain("per charging point register");
    expect(text.split("Charging point register as of 2026-11-01").length - 1).toBe(1);
    expect((await run([site("Reg", reg)], {}, {}, "de")).text).toContain("laut Ladesäulenregister");
    expect((await run([site("Live", place())])).text).not.toContain("Charging point register");
  });
  it("a place located by its address says so", async () => {
    expect((await run([site("A", place({ reportedLocation: { lat: 50, lon: 8 } }))])).lines[1]).toMatch(/, located by its address$/u);
  });
});

describe("N6: the site ids a charger watch takes, for the numbered places that report a status", () => {
  it("one line, by line number; a place with no status is not offered", async () => {
    // Production, 2026-12-31: a place's own key has no family, and the API finds no site to watch by it.
    const named = (name: string, id: string, p: object): object => ({ ...(site(name, place(p)) as object), id });
    const { text } = await run([named("A", "afir_alpha:cs-1", { siteId: "cs-1" }), named("B", "x", { status: null }), named("C", "afir_beta:cs-3", { siteId: "cs-3" })] as never);
    expect(text).toContain('Site id for watch_situation (kind "charger"): 1 = afir_alpha:cs-1; 3 = afir_beta:cs-3');
    expect((await run([named("A", "s", {})] as never, {}, {}, "de")).text).toContain('Standort-ID für watch_situation (kind "charger"): 1 = s');
    expect((await run([site("B", place({ status: null }))])).text).not.toContain("watch_situation");
  });
  it("structuredContent gives no id a watch does not take", async () => {
    const { r } = await run([{ ...(site("A", place({ siteId: "cs-1", siteIds: ["cs-1", "cs-2"] })) as object), id: "afir_alpha:cs-1" } as never]);
    const row = (r.structuredContent as { sites: Record<string, unknown>[] }).sites[0]!;
    expect(row["siteId"]).toBe("afir_alpha:cs-1");
    expect(row).not.toHaveProperty("siteIds");
  });
  it("structuredContent gives each place its id, address, plugs, price and status", async () => {
    const { r } = await run([{ ...(site("A", place()) as object), id: "afir_alpha:cs-01-0001" } as never]);
    expect((r.structuredContent as { sites: Record<string, unknown>[] }).sites[0]).toMatchObject({ name: "A", siteId: "afir_alpha:cs-01-0001", address: { street: "Herborner Str." }, price: { amount: 0.57 }, status: { free: 2 }, fromRegister: false });
  });
});

describe("only_available: the examined sites left out, by reason", () => {
  it("said under the list, never silent", async () => {
    const { text } = await run([site("A", place())], { dropped: { noStatus: 4, notFree: 2, stale: 1 } }, { only_available: true });
    expect(text).toContain("Of the nearest sites, 2 were hidden as occupied or out of order, 1 for an out-of-date status and 4 for having no status data — the last two may well be free.");
    expect((await run([site("A", place())], { dropped: { noStatus: 0, notFree: 0, stale: 0 } }, { only_available: true })).text).not.toContain("were hidden");
    expect((await run([site("A", place())], { dropped: { noStatus: 1, notFree: 0, stale: 0 } })).text).not.toContain("were hidden");
  });
});

describe("N7: the empty answers", () => {
  it("nothing in the circle: today's sentence; a filter with the API's own count (meta.inRadius): no second read", async () => {
    expect((await run([])).text).toMatch(/^I hold no charging sites within 10 km of 52\.520, 13\.405\./u);
    const counted = await run([], { inRadius: 12 }, { connector: "ccs2" });
    expect(counted.text).toMatch(/^Within 10 km of 52\.520, 13\.405 I know 12 charging sites, but none \(CCS2\)\./u);
    expect(counted.seen).toHaveLength(1);
    expect((await run([], { inRadius: 0 }, { connector: "ccs2" })).text).toMatch(/^I hold no charging sites/u);
  });
});

describe("when the site's own data was published (ChargingSite.sourceVersion)", () => {
  const AT = "2026-11-22T13:00:43+00:00";
  const record = async (sourceVersion: unknown, language: "de" | "en" = "en") => {
    const x = await run([site("A", undefined, { sourceVersion } as Partial<T.ChargingSite>)], {}, { operator: "x" }, language);
    return { line: x.lines[1], first: (x.r.structuredContent as { sites: Record<string, unknown>[] }).sites[0]! };
  };

  it("a record and a place say it after their status, which keeps its own time; structuredContent gives it as stated", async () => {
    const r = await record(AT);
    expect(r.line).toBe("1. A (Löckbrau Strom) — 0.3 km, up to 150 kW, no status data, address and charge points published on 2026-11-22 14:00");
    expect(r.first["dataPublished"]).toBe(AT);
    const p = await run([site("A", place(), { sourceVersion: AT })]);
    expect(p.lines[1]).toMatch(/2 of 3 free \(as of 18:48\), address and charge points published on 2026-11-22 14:00$/u);
    expect((p.r.structuredContent as { sites: unknown[] }).sites[0]).toMatchObject({ dataPublished: AT, status: { observedAt: "2026-11-23T17:48:00Z" } });
  });

  it("a date alone stays a date", async () => {
    const r = await record("2026-11-08", "de");
    expect(r.line).toMatch(/, keine Statusdaten, Standortdaten veröffentlicht am 08\.11\.2026$/u);
    expect(r.first["dataPublished"]).toBe("2026-11-08");
  });

  it("a time late in the UTC day is the next Berlin day, in summer time too; an offset and nine decimals are read", () => {
    expect(publishedText("2026-12-21T23:01:09.8406739Z", "en")).toEqual(["address and charge points published on 2026-12-22 00:01"]);
    expect(publishedText("2026-07-01T22:30:00Z", "de")).toEqual(["Standortdaten veröffentlicht am 02.07.2026 00:30"]);
    expect(publishedText("2026-12-09T10:12:30.663610491+01:00", "en")).toEqual(["address and charge points published on 2026-12-09 10:12"]);
  });

  it.each([null, undefined, "", " ", "v7", "2026-13-01", "2026-02-30", "2026-02-30T10:00:00Z", "2026-12-22T13:00:43", "2026-12-22T99:00:00Z", "2026-12-22 13:00", "<b>2026</b>"])("nothing said and no field for %j", async (v) => {
    const r = await record(v);
    expect(r.line).toBe("1. A (Löckbrau Strom) — 0.3 km, up to 150 kW, no status data");
    expect(r.first).not.toHaveProperty("dataPublished");
  });

  it("a register place's release is said once, under the list, not in its line", async () => {
    const { text } = await run([site("Reg", place({ fromRegister: true, registerReleasedOn: "2026-11-01", status: null }), { sourceVersion: "2026-11-01" })]);
    expect(text).not.toContain("address and charge points published");
    expect(text.split("2026-11-01").length - 1).toBe(1);
  });

  it("each of the seven languages in its own words", () => {
    expect((["de", "en", "ru", "bg", "uk", "ro", "tr"] as const).map((l) => publishedText(AT, l)[0])).toEqual([
      "Standortdaten veröffentlicht am 22.11.2026 14:00",
      "address and charge points published on 2026-11-22 14:00",
      "адрес и зарядные точки опубликованы: 22.11.2026 14:00",
      "адрес и зарядни точки, публикувани: 22.11.2026 г. 14:00",
      "адресу й зарядні точки опубліковано: 22.11.2026 14:00",
      "adresa și punctele de încărcare publicate: 22.11.2026 14:00",
      "adres ve şarj noktalarının yayım tarihi: 22.11.2026 14:00",
    ]);
  });

  // The records' form (an upper power, an operator or conditions asked): the status and the publication each say their own time.
  const POINTS = (...p: [string, string][]): NonNullable<T.ChargingSite["chargePoints"]> => [
    ...p.map(([state, observedAt], i) => ({ id: `p${i}`, current: "dc", maxPowerKw: 150, availability: { state, observedAt } })),
    { id: "none", current: "dc", maxPowerKw: 150, availability: null },
  ];
  const LIVE = POINTS(["occupied", "2026-11-23T17:40:00Z"], ["available", "2026-11-23T17:48:00Z"], ["stale", "2026-11-23T17:52:00Z"]);
  it.each([
    ["de", "1 von 2 frei, 2 ohne Status (Stand 18:48), Standortdaten veröffentlicht am 22.11.2026 14:00"],
    ["en", "1 of 2 free, 2 without status (as of 18:48), address and charge points published on 2026-11-22 14:00"],
    ["ru", "свободно 1 из 2, 2 без статуса (по состоянию на 18:48), адрес и зарядные точки опубликованы: 22.11.2026 14:00"],
    ["bg", "свободни 1 от 2, 2 без статус (към 18:48), адрес и зарядни точки, публикувани: 22.11.2026 г. 14:00"],
    ["uk", "вільно 1 з 2, 2 без статусу (станом на 18:48), адресу й зарядні точки опубліковано: 22.11.2026 14:00"],
    ["ro", "1 din 2 libere, 2 fără stare (situația la 18:48), adresa și punctele de încărcare publicate: 22.11.2026 14:00"],
    ["tr", "2 noktadan 1 boş, 2 durumu bilinmiyor (veri zamanı 18:48), adres ve şarj noktalarının yayım tarihi: 22.11.2026 14:00"],
  ] as const)("a record's live status has its newest counted report's time beside the publication (%s)", async (language, tail) => {
    for (const args of [{ operator: "x" }, { max_power_kw: 150 }, { conditions: ["free"] }]) {
      const { lines } = await run([site("A", undefined, { sourceVersion: AT, chargePoints: LIVE })], {}, args, language);
      expect(lines[1]!.endsWith(`, ${tail}`), lines[1]).toBe(true);
    }
  });

  it("a record with only stale reports says how old they are, not that it has no status", async () => {
    const chargePoints = POINTS(["stale", "2026-11-23T09:36:00Z"], ["stale", "2026-11-23T08:00:00Z"]);
    const { lines } = await run([site("A", undefined, { sourceVersion: AT, chargePoints })], {}, { operator: "x" });
    expect(lines[1]).toBe("1. A (Löckbrau Strom) — 0.3 km, up to 150 kW, status from 10:36 (8 h 17 min ago) — possibly out of date, 1 without status, address and charge points published on 2026-11-22 14:00");
  });
});
