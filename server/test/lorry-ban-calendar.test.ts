/**
 * The lorry ban days computed from § 30 Abs. 3 and 4 StVO (and the Ferienreiseverordnung's summer Saturdays),
 * over fixed instants: the calendar, the Berlin clock at 22:00, the Land-only holidays, and the words
 * get_driving_rules says them in.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, banHolidays, berlinClock, berlinIso, easterSunday, holidayName, landByCode, landBySlug, lands, lorryBanOutlook, weekday } from "../src/rules/lorry-ban-calendar.js";
import { banDate, banDayJsonOf, banDayLine } from "../src/tools/driving-rules.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { inputCheck } from "../src/validate.js";
import { loadCatalogue } from "../src/catalogue.js";
import { LANGUAGES } from "../src/presentation.js";
import { pinned } from "./pinned.js";

const at = (iso: string): Date => new Date(iso);

describe("the calendar of § 30 Abs. 4 StVO", () => {
  it("Easter Sunday by the Gregorian algorithm, the earliest and latest dates included", () => {
    for (const easter of ["2019-04-21", "2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2038-04-25", "2285-03-22"]) {
      expect(easterSunday(Number(easter.slice(0, 4)))).toBe(easter);
    }
  });

  it("the twelve holidays' names in the seven languages, the German one beside each other", async () => {
    const keys = banHolidays(2026).map((h) => h.key);
    expect(new Set(keys).size).toBe(12);
    await pinned("holidays", LANGUAGES.map((l) => `${l}: ${keys.map((k) => holidayName(k, l)).join("; ")}`).join("\n"));
  });

  it("the twelve holidays of a year, in order, the Land-only three with exactly the Länder the law names", () => {
    expect(banHolidays(2026)).toEqual([
      { date: "2026-01-01", key: "neujahr", lands: null },
      { date: "2026-04-03", key: "karfreitag", lands: null },
      { date: "2026-04-06", key: "ostermontag", lands: null },
      { date: "2026-05-01", key: "tag_der_arbeit", lands: null },
      { date: "2026-05-14", key: "christi_himmelfahrt", lands: null },
      { date: "2026-05-25", key: "pfingstmontag", lands: null },
      // BW, BY, HE, NW, RP, SL
      { date: "2026-06-04", key: "fronleichnam", lands: ["05", "06", "07", "08", "09", "10"] },
      { date: "2026-10-03", key: "tag_der_deutschen_einheit", lands: null },
      // BB, HB, HH, MV, NI, SN, ST, SH, TH
      { date: "2026-10-31", key: "reformationstag", lands: ["01", "02", "03", "04", "12", "13", "14", "15", "16"] },
      // BW, BY, NW, RP, SL
      { date: "2026-11-01", key: "allerheiligen", lands: ["05", "07", "08", "09", "10"] },
      { date: "2026-12-25", key: "weihnachtstag_1", lands: null },
      { date: "2026-12-26", key: "weihnachtstag_2", lands: null },
    ]);
    // 24 and 31 December are not in the list.
    expect(banHolidays(2026).some((h) => h.date === "2026-12-24" || h.date === "2026-12-31")).toBe(false);
  });

  it("the sixteen Länder by code and slug", () => {
    expect(lands()).toHaveLength(16);
    expect(new Set(lands().map((l) => l.code)).size).toBe(16);
    expect(landBySlug("bayern")).toEqual({ code: "09", slug: "bayern", de: "Bayern", en: "Bavaria", ru: "Бавария", bg: "Бавария", uk: "Баварія", ro: "Bavaria", tr: "Bavyera" });
    expect(landBySlug("thueringen")?.code).toBe("16");
    expect(landBySlug("atlantis")).toBeUndefined();
    expect(landByCode("02")?.slug).toBe("hamburg");
    expect(landByCode("17")).toBeUndefined();
  });

  it("the date helpers: days, weekdays, Berlin's clock and offset across both clock changes", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect([weekday("2026-11-29"), weekday("2026-11-28")]).toEqual([0, 6]);
    expect(berlinClock(at("2026-11-28T22:59:00Z"))).toEqual({ date: "2026-11-28", minute: 23 * 60 + 59 });
    expect(berlinClock(at("2026-11-28T23:00:00Z"))).toEqual({ date: "2026-11-29", minute: 0 });
    expect(berlinClock(at("2026-07-03T22:30:00Z"))).toEqual({ date: "2026-07-04", minute: 30 });
    // Summer time starts on 28 March 2027 at 02:00 and ends on 25 October 2026 at 03:00.
    expect([berlinIso("2027-03-28", 0), berlinIso("2027-03-28", 22)]).toEqual(["2027-03-28T00:00:00+01:00", "2027-03-28T22:00:00+02:00"]);
    expect([berlinIso("2026-10-25", 0), berlinIso("2026-10-25", 22)]).toEqual(["2026-10-25T00:00:00+02:00", "2026-10-25T22:00:00+01:00"]);
    expect(berlinIso("2026-07-04", 7)).toBe("2026-07-04T07:00:00+02:00");
    // 01:00 on the day summer time ends is still summer time (the change is at 03:00).
    expect([berlinIso("2026-10-25", 1), berlinIso("2026-10-25", 3)]).toEqual(["2026-10-25T01:00:00+02:00", "2026-10-25T03:00:00+01:00"]);
  });

  it("a holiday's name: German alone in German, English with the German term in English", () => {
    expect(holidayName("fronleichnam", "de")).toBe("Fronleichnam");
    expect(holidayName("fronleichnam", "en")).toBe("Corpus Christi (Fronleichnam)");
    expect(holidayName("weihnachtstag_2", "en")).toBe("Boxing Day (2. Weihnachtstag)");
  });
});

describe("the next ban day", () => {
  const next = (iso: string, land?: string) => lorryBanOutlook(at(iso), land).next;

  it("asked on Saturday 28 November 2026: Sunday 29 November, 00:00–22:00 Berlin", () => {
    expect(lorryBanOutlook(at("2026-11-28T11:00:00Z"))).toEqual({
      land: null,
      next: { date: "2026-11-29", from: "2026-11-29T00:00:00+01:00", until: "2026-11-29T22:00:00+01:00", today: false, sunday: true, holidays: [], lands: null },
      landOnlyBefore: [],
      summerSaturday: null,
    });
    expect(next("2026-11-28T22:00:00Z")).toMatchObject({ date: "2026-11-29", today: false });
  });

  it("on the Sunday itself: today while before 22:00, the next Sunday from 22:00", () => {
    expect(next("2026-11-28T23:00:00Z")).toMatchObject({ date: "2026-11-29", today: true });
    expect(next("2026-11-29T20:59:00Z")).toMatchObject({ date: "2026-11-29", today: true });
    expect(next("2026-11-29T21:00:00Z")).toMatchObject({ date: "2026-12-06", today: false });
  });

  it("Easter 2027: Karfreitag, then Easter Sunday, then Ostermontag", () => {
    expect(next("2027-03-25T11:00:00Z")).toMatchObject({ date: "2027-03-26", sunday: false, holidays: [{ key: "karfreitag", lands: null }] });
    expect(next("2027-03-26T21:00:00Z")).toMatchObject({ date: "2027-03-28", sunday: true, holidays: [] });
    expect(next("2027-03-28T20:30:00Z")).toMatchObject({ date: "2027-03-29", holidays: [{ key: "ostermontag" }] });
  });

  it("Fronleichnam 2027: a ban day in Bayern, none in Hamburg; with no Land the next Sunday, Fronleichnam named before it", () => {
    expect(next("2027-05-26T10:00:00Z", "09")).toMatchObject({ date: "2027-05-27", holidays: [{ key: "fronleichnam" }], lands: null });
    expect(next("2027-05-26T10:00:00Z", "02")).toMatchObject({ date: "2027-05-30", sunday: true, holidays: [] });
    const all = lorryBanOutlook(at("2027-05-26T10:00:00Z"));
    expect(all.next.date).toBe("2027-05-30");
    expect(all.landOnlyBefore).toEqual([{ date: "2027-05-27", from: "2027-05-27T00:00:00+02:00", until: "2027-05-27T22:00:00+02:00", today: false, sunday: false,
      holidays: [{ date: "2027-05-27", key: "fronleichnam", lands: ["05", "06", "07", "08", "09", "10"] }], lands: ["05", "06", "07", "08", "09", "10"] }]);
    expect(lorryBanOutlook(at("2027-05-26T10:00:00Z"), "09").landOnlyBefore).toEqual([]);
  });

  it("Reformationstag and Allerheiligen in October 2025: each Land its own day, Berlin neither, the nationwide answer both", () => {
    expect(next("2025-10-30T10:00:00Z", "14").date).toBe("2025-10-31");
    expect(next("2025-10-30T10:00:00Z", "09").date).toBe("2025-11-01");
    expect(next("2025-10-30T10:00:00Z", "11").date).toBe("2025-11-02");
    const all = lorryBanOutlook(at("2025-10-30T10:00:00Z"));
    expect(all.next.date).toBe("2025-11-02");
    expect(all.landOnlyBefore.map((d) => [d.date, d.holidays.map((h) => h.key), d.lands])).toEqual([
      ["2025-10-31", ["reformationstag"], ["01", "02", "03", "04", "12", "13", "14", "15", "16"]],
      ["2025-11-01", ["allerheiligen"], ["05", "07", "08", "09", "10"]],
    ]);
    expect(lorryBanOutlook(at("2025-10-31T09:00:00Z")).landOnlyBefore[0]).toMatchObject({ date: "2025-10-31", today: true });
    expect(lorryBanOutlook(at("2025-10-31T21:00:00Z")).landOnlyBefore.map((d) => d.date)).toEqual(["2025-11-01"]);
  });

  it("Christmas: not on the 24th, the 25th and 26th, then the Sunday", () => {
    expect(next("2026-12-24T09:00:00Z")).toMatchObject({ date: "2026-12-25", holidays: [{ key: "weihnachtstag_1" }] });
    expect(next("2026-12-25T21:00:00Z")).toMatchObject({ date: "2026-12-26", holidays: [{ key: "weihnachtstag_2" }] });
    expect(next("2026-12-26T21:00:00Z")).toMatchObject({ date: "2026-12-27", sunday: true });
  });

  it("a holiday on a Sunday is both", () => {
    expect(next("2026-10-31T12:00:00Z", "09")).toMatchObject({ date: "2026-11-01", sunday: true, holidays: [{ key: "allerheiligen" }] });
  });

  it("over the turn of the year: Neujahr", () => {
    expect(next("2026-12-31T14:00:00Z")).toMatchObject({ date: "2027-01-01", from: "2027-01-01T00:00:00+01:00", holidays: [{ key: "neujahr" }] });
  });

  it("the summer Saturday ban: 1 July–31 August, until 20:00 on the day, none outside", () => {
    expect(lorryBanOutlook(at("2026-07-03T08:00:00Z")).summerSaturday).toEqual({ date: "2026-07-04", from: "2026-07-04T07:00:00+02:00", until: "2026-07-04T20:00:00+02:00", today: false });
    expect(lorryBanOutlook(at("2026-07-04T17:59:00Z")).summerSaturday).toMatchObject({ date: "2026-07-04", today: true });
    expect(lorryBanOutlook(at("2026-07-04T18:00:00Z")).summerSaturday).toBeNull();
    expect(lorryBanOutlook(at("2026-08-28T08:00:00Z")).summerSaturday?.date).toBe("2026-08-29");
    expect(lorryBanOutlook(at("2026-06-26T08:00:00Z")).summerSaturday).toBeNull();
    expect(lorryBanOutlook(at("2026-09-04T08:00:00Z")).summerSaturday).toBeNull();
    expect(lorryBanOutlook(at("2026-07-05T08:00:00Z")).summerSaturday).toBeNull();
  });
});

describe("the words of the computed line", () => {
  it("the date in each language", () => {
    expect(banDate("2026-11-29", "de")).toBe("Sonntag, 29. November 2026");
    expect(banDate("2026-11-29", "en")).toBe("Sunday, 29 November 2026");
  });

  it("the next day, today, a Land, a Land-only day before, the summer Saturday, the basis and the disclaimer", () => {
    expect(banDayLine(lorryBanOutlook(at("2026-11-28T11:00:00Z")), "en"))
      .toBe("• Next lorry ban day: Sunday, 29 November 2026, 00:00–22:00. (§ 30 Abs. 3 and 4 StVO, https://www.gesetze-im-internet.de/stvo_2013/__30.html; computed from the calendar, informational, not legal advice)");
    expect(banDayLine(lorryBanOutlook(at("2026-11-28T11:00:00Z")), "de"))
      .toBe("• Nächster Lkw-Fahrverbotstag: Sonntag, 29. November 2026, 00:00–22:00 Uhr. (§ 30 Abs. 3 und 4 StVO, https://www.gesetze-im-internet.de/stvo_2013/__30.html; aus dem Kalender berechnet, informativ, keine Rechtsberatung)");
    expect(banDayLine(lorryBanOutlook(at("2026-11-29T09:00:00Z")), "en")).toMatch(/^• Lorry ban today: Sunday, 29 November 2026, until 22:00\. \(/u);
    expect(banDayLine(lorryBanOutlook(at("2026-11-29T09:00:00Z")), "de")).toMatch(/^• Lkw-Fahrverbot heute: Sonntag, 29\. November 2026, bis 22:00 Uhr\. \(/u);
    expect(banDayLine(lorryBanOutlook(at("2027-05-26T10:00:00Z"), "09"), "en")).toMatch(/^• Next lorry ban day in Bavaria: Thursday, 27 May 2027 \(Corpus Christi \(Fronleichnam\)\), 00:00–22:00\. \(/u);
    expect(banDayLine(lorryBanOutlook(at("2027-05-26T10:00:00Z"), "09"), "de")).toMatch(/^• Nächster Lkw-Fahrverbotstag in Bayern: Donnerstag, 27\. Mai 2027 \(Fronleichnam\), 00:00–22:00 Uhr\. \(/u);
    expect(banDayLine(lorryBanOutlook(at("2025-10-30T10:00:00Z")), "en")).toBe("• Next lorry ban day: Sunday, 2 November 2025, 00:00–22:00."
      + " Before that, only in Schleswig-Holstein, Hamburg, Lower Saxony, Bremen, Brandenburg, Mecklenburg-Western Pomerania, Saxony, Saxony-Anhalt and Thuringia: Friday, 31 October 2025 (Reformation Day (Reformationstag)), 00:00–22:00"
      + "; and only in North Rhine-Westphalia, Rhineland-Palatinate, Baden-Württemberg, Bavaria and Saarland: Saturday, 1 November 2025 (All Saints' Day (Allerheiligen)), 00:00–22:00."
      + " (§ 30 Abs. 3 and 4 StVO, https://www.gesetze-im-internet.de/stvo_2013/__30.html; computed from the calendar, informational, not legal advice)");
    expect(banDayLine(lorryBanOutlook(at("2025-10-31T09:00:00Z")), "de")).toContain(" Heute schon, bis 22:00 Uhr, nur in Schleswig-Holstein, Hamburg, Niedersachsen, Bremen, Brandenburg, Mecklenburg-Vorpommern, Sachsen, Sachsen-Anhalt und Thüringen: Freitag, 31. Oktober ");
    expect(banDayLine(lorryBanOutlook(at("2025-10-31T09:00:00Z")), "de")).toContain(" (Reformationstag). Davor nur in Nordrhein-Westfalen,");
    expect(banDayLine(lorryBanOutlook(at("2025-10-31T09:00:00Z")), "en")).toContain(" Already today, until 22:00, only in Schleswig-Holstein,");
    expect(banDayLine(lorryBanOutlook(at("2025-10-30T10:00:00Z")), "de")).toContain(" Davor nur in Schleswig-Holstein, Hamburg, Niedersachsen, Bremen, Brandenburg, Mecklenburg-Vorpommern, Sachsen, Sachsen-Anhalt und Thüringen: Freitag, 31. Oktober ");
    expect(banDayLine(lorryBanOutlook(at("2025-10-30T10:00:00Z")), "de")).toContain(" (Reformationstag), 00:00–22:00 Uhr; und nur in Nordrhein-Westfalen, Rheinland-Pfalz, Baden-Württemberg, Bayern und Saarland: Samstag, 1. November 2025 (Allerheiligen), 00:00–22:00 Uhr. (§ 30");
    expect(banDayLine(lorryBanOutlook(at("2025-10-30T10:00:00Z")), "en").match(/Before that/gu)).toHaveLength(1);
    expect(banDayLine(lorryBanOutlook(at("2026-07-03T08:00:00Z")), "en")).toBe("• Next lorry ban day: Sunday, 5 July 2026, 00:00–22:00."
      + " Also Saturday, 4 July 2026, 07:00–20:00: the summer Saturday ban (Ferienreiseverordnung) on the motorway and federal-road sections it lists (https://www.gesetze-im-internet.de/ferreisev_1985/)."
      + " (§ 30 Abs. 3 and 4 StVO, https://www.gesetze-im-internet.de/stvo_2013/__30.html; computed from the calendar, informational, not legal advice)");
    expect(banDayLine(lorryBanOutlook(at("2026-07-04T08:00:00Z")), "de")).toContain(" Heute, Samstag, 4. Juli 2026, 07:00–20:00 Uhr: Samstagsfahrverbot der Ferienreiseverordnung auf den dort aufgeführten Autobahn- und Bundesstraßenabschnitten (https://www.gesetze-im-internet.de/ferreisev_1985/).");
    expect(banDayLine(lorryBanOutlook(at("2026-07-04T08:00:00Z")), "en")).toContain(" Today, Saturday, 4 July 2026, 07:00–20:00:");
  });

  it("the structured ban days: slugs for Länder, the legal basis and the law's page, the summer Saturday's scope", () => {
    expect(banDayJsonOf(lorryBanOutlook(at("2025-10-30T10:00:00Z"), "14"), "en")).toEqual({
      land: "sachsen",
      next: { date: "2025-10-31", from: "2025-10-31T00:00:00+01:00", until: "2025-10-31T22:00:00+01:00", today: false, sunday: false, holidays: [{ key: "reformationstag", name: "Reformation Day (Reformationstag)" }] },
      landOnlyBefore: [], summerSaturday: null, computed: true, legalBasis: "§ 30 Abs. 3 und 4 StVO", source: "https://www.gesetze-im-internet.de/stvo_2013/__30.html",
      summerSaturdayScope: "Searched only up to the next ban day: null means no Ferienreiseverordnung Saturday (1 July–31 August) falls before it — not that none applies later.",
    });
    expect(banDayJsonOf(lorryBanOutlook(at("2026-07-03T08:00:00Z")), "de")).toMatchObject({
      summerSaturday: { date: "2026-07-04", from: "2026-07-04T07:00:00+02:00", until: "2026-07-04T20:00:00+02:00", today: false, legalBasis: "§ 1 FerReiseV", source: "https://www.gesetze-im-internet.de/ferreisev_1985/" },
      summerSaturdayScope: "Nur bis zum nächsten Fahrverbotstag gesucht: null heißt, davor liegt kein Samstag der Ferienreiseverordnung (1. Juli–31. August) — nicht, dass später keiner gilt.",
    });
    expect(banDayJsonOf(lorryBanOutlook(at("2025-10-30T10:00:00Z")), "de")).toMatchObject({
      land: null,
      landOnlyBefore: [{ date: "2025-10-31", lands: ["schleswig-holstein", "hamburg", "niedersachsen", "bremen", "brandenburg", "mecklenburg-vorpommern", "sachsen", "sachsen-anhalt", "thueringen"] }, { date: "2025-11-01" }],
    });
  });
});

describe("get_driving_rules answers the next ban day", () => {
  afterEach(() => { vi.useRealTimers(); });
  const rules = { topic: "truck_ban", title: "Lkw-Fahrverbot", reviewedOn: "2026-09-01", disclaimer: "x",
    rules: Array.from({ length: 11 }, (_, i) => ({ id: `truck_ban.${i + 1}`, text: `Text ${i + 1}.`, legalBasis: "§ 30 StVO", sourceUrl: "https://alpha.example/r", reviewedOn: "2026-09-19", unconfirmed: null })) };
  async function run(args: Record<string, unknown>, language: "de" | "en", now: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at(now));
    const seen: [string, Record<string, unknown>][] = [];
    const get = async (op: string, q: Record<string, unknown>) => {
      seen.push([op, q]);
      return { data: rules, meta: { generatedAt: now, language, asOf: now, freshness: [], attribution: [] } };
    };
    const r = await HANDLERS["get_driving_rules"]!({ language, ...args }, { tool: "get_driving_rules", language, api: { get } } as never);
    return { lines: (r.content[0] as { text: string }).text.split("\n"), sc: r.structuredContent as Record<string, unknown>, seen };
  }

  it("topic truck_ban, asked on 28 November 2026: the computed line first, the curated rules after it, eleven body lines kept", async () => {
    const { lines, sc, seen } = await run({ topic: "truck_ban" }, "en", "2026-11-28T11:00:00Z");
    expect(seen).toEqual([["getDrivingRules", { topic: "truck_ban", city: undefined, at: undefined }]]);
    expect(lines[0]).toBe("Driving in Germany — Lkw-Fahrverbot:");
    expect(lines[1]).toBe("• Next lorry ban day: Sunday, 29 November 2026, 00:00–22:00. (§ 30 Abs. 3 and 4 StVO, https://www.gesetze-im-internet.de/stvo_2013/__30.html; computed from the calendar, informational, not legal advice)");
    expect(lines[2]).toBe("• Text 1. (§ 30 StVO)");
    expect(lines[12]).toBe("… and 1 more rule on this topic — ask again with city=\"…\" for the rest.");
    expect(sc["banDays"]).toMatchObject({ land: null, next: { date: "2026-11-29", today: false, sunday: true }, computed: true });
    expect((sc["lines"] as { key: string }[])[0]?.key).toBe("truck_ban.next_day");
    expect(sc["reviewedAt"]).toBe("2026-09-19");
  });

  it("on the Sunday in German: today, until 22:00", async () => {
    const { lines } = await run({ topic: "truck_ban" }, "de", "2026-11-29T09:00:00Z");
    expect(lines[1]).toMatch(/^• Lkw-Fahrverbot heute: Sonntag, 29\. November 2026, bis 22:00 Uhr\. /u);
  });

  it("a land with no topic is the lorry ban in that Land", async () => {
    const { lines, sc, seen } = await run({ land: "bayern" }, "de", "2027-05-26T10:00:00Z");
    expect(seen.map(([, q]) => q["topic"])).toEqual(["truck_ban"]);
    expect(lines[1]).toMatch(/^• Nächster Lkw-Fahrverbotstag in Bayern: Donnerstag, 27\. Mai 2027 \(Fronleichnam\)/u);
    expect(sc["banDays"]).toMatchObject({ land: "bayern" });
  });

  it("another topic carries no ban line", async () => {
    const { sc, lines } = await run({ topic: "speed", land: "bayern" }, "en", "2026-11-28T11:00:00Z");
    expect(sc["banDays"]).toBeUndefined();
    expect(lines.some((l) => l.includes("lorry ban day"))).toBe(false);
  });

  it("the catalogue takes the sixteen Länder slugs and refuses any other", () => {
    const check = inputCheck(loadCatalogue().tools);
    expect(check("get_driving_rules", { topic: "truck_ban", land: "sachsen" })).toBeNull();
    expect(lands().every((l) => check("get_driving_rules", { land: l.slug }) === null)).toBe(true);
    expect(check("get_driving_rules", { land: "Bavaria" })?.isError).toBe(true);
  });
});
