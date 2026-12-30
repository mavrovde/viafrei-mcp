/**
 * What charging costs beside the price per kWh (API 2.28.0's prices, viafrei-api #545): every fee in every language, the
 * moment its minutes count from only as the operator says it, and never a price per kWh alone where a fee is known.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { feesData, feesUnread, pricesOfPoints, pricesText } from "../src/tools/charging-fees.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-03-30T00:00:00Z");
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  mockServer.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => {
  mockServer.close();
  vi.useRealTimers();
});

const eur = (amount: number, tax = "included"): T.ChargingAmount => ({ amount, currency: "EUR", tax, taxRate: null });
const fee = (o: Partial<T.TimeFee> = {}): T.TimeFee => ({ perMinute: eur(0.1), capAmount: 20, fromMinute: 120, toMinute: null, countsFrom: "end_of_charging", hours: [], validFrom: "2026-01-01T00:00:00Z", validUntil: null, texts: [], ...o });
const prices = (o: Partial<T.ChargingPrices> = {}): T.ChargingPrices => ({ perKwh: eur(0.62), perMinute: null, perSession: null, timeFees: [], updatedAt: "2026-03-23T02:21:00Z", ...o });
const ONE = { from: false, feesDiffer: false };
const de = (o: Partial<T.ChargingPrices>, more = ONE): string | null => pricesText(prices(o), more, "de", NOW);
const oneFee = (o: Partial<T.TimeFee>): string => de({ updatedAt: null, timeFees: [fee(o)] })!.replace("0,62 €/kWh inkl. USt, dazu 0,10 € je Minute", "").replace(" (Preisstand nicht angegeben)", "").trim();

describe("the prices of a charge point", () => {
  it("every fee in every language", async () => {
    const texts = [{ language: "de", text: "Blockiergebühr „ab\n Minute“ 240" }];
    await pinned("charging-fees", LANGUAGES.map((l) => [l,
      pricesText(prices({ perSession: eur(1.99), perMinute: eur(0.1, "excluded"), timeFees: [fee()] }), { from: true, feesDiffer: true }, l, NOW),
      pricesText(prices({ updatedAt: null, timeFees: [fee({ countsFrom: "not_stated", fromMinute: 240, perMinute: eur(0.1, "not_stated"), texts })] }), ONE, l, NOW),
      ...[{ toMinute: 240 }, { fromMinute: null, toMinute: 240 }, { fromMinute: null }].flatMap((o) => ["end_of_charging", "start_of_charging", "not_stated"].map((countsFrom) => pricesText(prices({ perKwh: null, updatedAt: null, timeFees: [fee({ capAmount: null, countsFrom, ...o })] }), ONE, l, NOW))),
      pricesText(prices({ perKwh: null, updatedAt: null, timeFees: [fee({ validFrom: "2026-04-09T10:00:00Z", validUntil: "2026-05-09T10:00:00Z", hours: [{ from: "08:00", to: "20:00", days: ["monday", "sunday"], zone: "utc" }, { from: "20:00", to: "22:00", days: [], zone: "local" }] })] }), ONE, l, NOW),
      feesUnread(l),
    ].join("\n  ")).join("\n"));
  });
  it("the sentence of the blocking fee: amount, minutes, what they count from, and the cap", () => {
    expect(de({ timeFees: [fee()] })).toBe("0,62 €/kWh inkl. USt, dazu 0,10 € je Minute ab 120 Minuten nach Ladeende, höchstens 20 € (Preisstand 23.03.2026, 03:21)");
    expect(oneFee({ capAmount: null })).toBe("ab 120 Minuten nach Ladeende");
    // "after" is said only where the operator says so
    expect(oneFee({ countsFrom: "not_stated", fromMinute: 240 })).toBe("ab Minute 240, höchstens 20 €");
    expect(oneFee({ countsFrom: "not_stated", fromMinute: null, capAmount: null })).toBe("");
  });
  it.each(LANGUAGES)("%s: a fee known to exist and not named is said to exist beside the price per kWh; a named one is said itself", (l) => {
    const said = (o: Partial<T.ChargingPrices>, further?: boolean): string | null => pricesText(prices({ updatedAt: null, ...o }), { ...ONE, ...(further === undefined ? {} : { further }) }, l, NOW);
    expect(said({}, true)).toContain(`, ${feesUnread(l)} (`);
    expect(said({ timeFees: [fee({ validUntil: NOW.toISOString() })] }, true)).toContain(feesUnread(l));
    for (const x of [said({}, false), said({}), said({ perSession: eur(1) }, true), said({ timeFees: [fee()] }, true)]) expect(x).not.toContain(feesUnread(l));
    expect(said({ perKwh: null }, true)).toBeNull();
  });
  it("the weekdays a fee applies on, in the language's short form; the operator's sentence only where it alone says what counts", () => {
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "holiday"];
    expect(oneFee({ capAmount: null, hours: [{ from: "08:00", to: "20:00", days, zone: "local" }] })).toBe("ab 120 Minuten nach Ladeende, Mo, Di, Mi, Do, Fr, Sa, So, andere Tage 08:00–20:00");
    expect(oneFee({ texts: [{ language: "de", text: "Satz" }] })).not.toContain("Satz");
  });
  it("a fee whose time is over is not said", () => {
    const over = fee({ validUntil: NOW.toISOString() });
    expect(de({ timeFees: [over] })).toBe("0,62 €/kWh inkl. USt (Preisstand 23.03.2026, 03:21)");
    expect(de({ perKwh: null, timeFees: [over] })).toBeNull();
    expect(de({ timeFees: [over, fee({ validUntil: "2026-03-30T00:00:01Z", capAmount: null })] })).toContain("dazu 0,10 € je Minute ab 120 Minuten nach Ladeende, gilt bis");
  });
  it("amounts stand as published, to six decimals, and a fee not published is not said", () => {
    expect(de({ perKwh: eur(0.5) })).toBe("0,50 €/kWh inkl. USt (Preisstand 23.03.2026, 03:21)");
    for (const [n, said] of [[0.489, "0,489 €"], [0.1, "0,10 €"], [1, "1 €"], [0.083333, "0,083333 €"], [12.05, "12,05 €"], [0.001, "0,001 €"]] as const) expect(de({ perKwh: null, perSession: eur(n) }), String(n)).toContain(`Startgebühr ${said} inkl.`);
    expect(de({ perKwh: { ...eur(1.5), currency: "CHF" } })).toContain("1,50 CHF/kWh");
    expect(de({ perKwh: null })).toBeNull();
    expect(de({})).not.toMatch(/dazu|andere/u);
    expect(de({}, { from: true, feesDiffer: false })).toMatch(/^ab 0,62 €\/kWh/u);
    expect(de({}, { from: false, feesDiffer: true })).toContain("; an anderen Ladepunkten andere Gebühren (");
  });
  it("the tax is said with the first amount and where it changes", () => {
    expect(de({ perSession: eur(1), perMinute: eur(0.1, "excluded"), timeFees: [fee({ perMinute: eur(0.2, "excluded"), capAmount: null }), fee({ perMinute: eur(0.3), capAmount: null })], updatedAt: null }))
      .toBe("0,62 €/kWh inkl. USt, dazu Startgebühr 1 €; 0,10 € je Minute zzgl. USt; 0,20 € je Minute ab 120 Minuten nach Ladeende; 0,30 € je Minute inkl. USt ab 120 Minuten nach Ladeende (Preisstand nicht angegeben)");
  });
  it("a fee that already applies names no start; the operator's sentence in the language asked, else translated, else its German, else any", () => {
    expect(oneFee({ validFrom: NOW.toISOString() })).not.toContain("gilt");
    expect(oneFee({ validFrom: null })).not.toContain("gilt");
    const own = (texts: T.TimeFee["texts"], language: "en" | "de", textTranslation?: T.MessageTranslation): string | null => pricesText(prices({ timeFees: [fee({ countsFrom: "not_stated", texts, ...(textTranslation === undefined ? {} : { textTranslation }) })] }), ONE, language, NOW);
    const text = (language: string): T.TimeFee["texts"][number] => ({ language, text: `said ${language}` });
    const made = { state: "done", language: "en", text: "made", machine: true } as unknown as T.MessageTranslation;
    expect(own([text("fr"), text("de"), text("en")], "en", made)).toContain('the operator\'s words: "said en"');
    expect(own([text("fr"), text("de")], "en", made)).toContain('"made"');
    expect(own([text("fr"), text("de")], "en")).toContain('"said de"');
    expect(own([text("fr")], "en")).toContain('"said fr"');
    expect(own([], "en")).not.toContain("operator");
    expect(own([{ language: "de", text: " " }], "de")).not.toContain("Betreiber");
  });
  it("a record's points: the cheapest one's prices whole, and whether others differ", () => {
    const [a, b, noKwh] = [prices({ perKwh: eur(0.7) }), prices({ perSession: eur(1) }), prices({ perKwh: null, perMinute: eur(0.1) })];
    for (const none of [[], [{}], [{ prices: null }]]) expect(pricesOfPoints(none)).toBeNull();
    expect(pricesOfPoints([{ prices: a }, { prices: null }, { prices: a }])).toEqual({ prices: a, from: false, feesDiffer: false, otherKinds: false });
    expect(pricesOfPoints([{ prices: noKwh }, { prices: a }, { prices: b }])).toEqual({ prices: b, from: true, feesDiffer: true, otherKinds: false });
    expect(pricesOfPoints([{ prices: noKwh }, { prices: noKwh }, { prices: a }])).toEqual({ prices: a, from: false, feesDiffer: true, otherKinds: false });
    expect(pricesOfPoints([{ prices: noKwh }])).toEqual({ prices: noKwh, from: false, feesDiffer: false, otherKinds: false });
    for (const o of [{ perMinute: eur(1) }, { timeFees: [fee()] }]) expect(pricesOfPoints([{ prices: a }, { prices: { ...a, ...o } }])!.feesDiffer).toBe(true);
    expect(feesData(null)).toEqual({});
    const data = { prices: a, from: false, feesDiffer: false, otherKinds: false };
    expect([feesData(data), feesData({ ...data, from: true }), feesData({ ...data, otherKinds: true })].map((x) => x["pricesDiffer"])).toEqual([false, true, true]);
    expect(feesData(data)).toEqual({ prices: a, pricesDiffer: false, feesDiffer: false });
  });
  it("the lowest price of a record is the lowest of one kind: with the tax, else without it, else those that do not say; never across kinds", () => {
    const at = (amount: number, tax: string): { prices: T.ChargingPrices } => ({ prices: prices({ perKwh: eur(amount, tax) }) });
    const chosen = (...points: { prices: T.ChargingPrices }[]) => {
      for (const order of [points, [...points].reverse()]) {
        const p = pricesOfPoints(order)!;
        expect([p.prices.perKwh!.amount, p.prices.perKwh!.tax]).toEqual([points[0]!.prices.perKwh!.amount, points[0]!.prices.perKwh!.tax]);
      }
      const { from, otherKinds } = pricesOfPoints(points)!;
      return { from, otherKinds };
    };
    expect(chosen(at(0.6, "included"), at(0.4, "excluded"), at(0.3, "not_stated"))).toEqual({ from: false, otherKinds: true });
    expect(chosen(at(0.6, "included"), at(0.7, "included"), at(0.4, "excluded"))).toEqual({ from: true, otherKinds: true });
    expect(chosen(at(0.5, "excluded"), at(0.3, "not_stated"))).toEqual({ from: false, otherKinds: true });
    expect(chosen(at(0.3, "not_stated"), at(0.5, "a_later_word"))).toEqual({ from: true, otherKinds: false });
    const said = LANGUAGES.map((l) => pricesText(at(0.6, "included").prices, { from: false, feesDiffer: false, otherKinds: true }, l, NOW)!);
    expect(new Set(said).size).toBe(LANGUAGES.length);
    expect(said[0]).toMatch(/^0,60 €\/kWh inkl\. USt; an anderen Ladepunkten Preise mit anderer Steuerangabe, nicht direkt vergleichbar \(/u);
    expect(de({})).not.toContain("vergleichbar");
  });
});

type Body = { data: Record<string, unknown>[]; meta: Record<string, unknown> };
describe("find_charging_station", () => {
  const place = { siteId: "s1", siteIds: ["s1"], address: null, connectors: [], price: { amount: 0.62, basis: "gross", currency: "EUR" }, status: null, fromRegister: false, registerReleasedOn: null, sourceEnded: false };
  const ask = async (more: Record<string, unknown>, args: Record<string, unknown> = {}) => {
    const { data, meta } = exampleOf<Body>("listChargingOptions");
    mockServer.use(handlerFor("listChargingOptions", () => HttpResponse.json({ data: [{ ...data[0]!, ...more }], meta })));
    const { client, close } = await connect();
    try {
      const r = await client.callTool({ name: "find_charging_station", arguments: { lat: 52.52, lon: 13.405, language: "de", ...args } });
      return { line: textOf(r).split("\n").find((l) => l.startsWith("1. "))!, site: (r.structuredContent as { sites: Record<string, unknown>[] }).sites[0]! };
    } finally {
      await close();
    }
  };
  it("a place: all prices of one point in the line of its price; without them a known fee is still named", async () => {
    const p = prices({ timeFees: [fee()] });
    const a = await ask({ place: { ...place, furtherFee: true, priceWithFees: p, pricesDiffer: true, feesDiffer: false } });
    expect(a.line).toContain("ab 0,62 €/kWh inkl. USt, dazu 0,10 € je Minute ab 120 Minuten nach Ladeende, höchstens 20 €");
    expect(a.line).not.toContain("brutto");
    expect(a.site).toMatchObject({ furtherFee: true, prices: p, pricesDiffer: true, feesDiffer: false });
    expect((await ask({ place: { ...place, furtherFee: true, priceWithFees: null } })).line).toContain("0,62 €/kWh brutto, dazu weitere Gebühren des Betreibers");
    const bare = await ask({ place: { ...place, furtherFee: true, priceWithFees: prices() } });
    expect(bare.line).toContain("0,62 €/kWh inkl. USt, dazu weitere Gebühren des Betreibers (Preisstand");
    expect((await ask({ place: { ...place, furtherFee: false, priceWithFees: prices() } })).line).not.toContain("Gebühr");
    for (const furtherFee of [false, undefined]) {
      const b = await ask({ place: { ...place, ...(furtherFee === undefined ? {} : { furtherFee }) } });
      expect(b.line).toContain("0,62 €/kWh brutto");
      expect(b.line).not.toContain("Gebühr");
      expect(b.site).not.toHaveProperty("prices");
    }
    expect((await ask({ place: { ...place, price: null, furtherFee: true } })).line).not.toContain("Gebühr");
  });
  it("a record under a filter: the prices of its points", async () => {
    const point = { id: "p1", current: "DC", maxPowerKw: 150, availability: null };
    const p = prices({ perSession: eur(1.99) });
    const a = await ask({ place: undefined, chargePoints: [{ ...point, prices: p }] }, { max_power_kw: 200 });
    expect(a.line).toContain("0,62 €/kWh inkl. USt, dazu Startgebühr 1,99 €");
    expect(a.site).toMatchObject({ prices: p });
    const b = await ask({ place: undefined, chargePoints: [point] }, { max_power_kw: 200 });
    expect(b.line).not.toContain("kWh");
    expect(b.site).not.toHaveProperty("prices");
  });
});
