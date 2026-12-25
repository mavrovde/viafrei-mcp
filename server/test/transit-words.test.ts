import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as T from "../src/api/types.js";
import { alertLines, coverageOf, noAlertBlock, perLineNote, regionAnswer, skippedNote, thinOf, trendOf } from "../src/tools/transit-words.js";
import { LANGUAGES, type Language } from "../src/presentation.js";

// A Berlin window as API 2.1 gives it (DisruptionPunctuality), read at 04:20 Berlin: the window before at 23 % too.
const p = (o: Partial<T.DisruptionPunctuality> = {}): T.DisruptionPunctuality => ({
  code: "11", name: "Berlin", level: "state", windowMin: 60, observed: 4_437, late: 1_007, lateOverMin: 5, stopsReporting: 672, untimed: 0, tripsSkippingStops: 512,
  medianWorstDelaySeconds: 150, observedAt: "2026-11-27T03:20:00Z", sourceFamily: "delfi_rt_tu", previous: { observed: 4_400, late: 1_012 }, ...o,
});
const lands = (...seen: (string | null)[]) => seen.map((s, i) => ({ land: String(i + 1).padStart(2, "0"), alertsSeen: s === null ? 0 : 1, newestAlertSeenAt: s }));
const data = (o: Partial<T.DisruptionData> = {}): T.DisruptionData => ({
  alerts: [], alertsTotal: 0, alertsChecked: true, windowMin: 60, punctuality: p(), alertsCoverage: { covered: true, lookbackDays: 14, lands: lands("2026-11-26T10:00:00Z") }, line: null, ...o,
});
const alert = (o: Partial<T.DisruptionAlert> = {}): T.DisruptionAlert => ({ header: "Bauarbeiten", lines: ["RE 1"], inForceFrom: null, inForceUntil: null, ...o });

beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-11-27T03:21:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

describe("regionAnswer (check_transit_disruption) on API 2.1's figures", () => {
  it("the share of late trips with its counts, the source's window, the stops, the skipping trips, then the facts, notes and trend (en)", () => {
    const lines = regionAnswer("en", "Berlin", "Berlin", data({ windowMin: 30 })).split("\n");
    expect(lines[0]).toBe("Berlin: 23% of observed trips more than 5 minutes late (1,007 of 4,437 trips in the last 60 minutes, reports from 672 stops); in addition, 512 trips skip at least one stop (a detour, a closed stop or a trip ending early).");
    expect(lines[1]).toBe("Median of each trip's worst delay: 3 min; newest report counted 04:20.");
    expect(lines[2]).toBe("Trips are counted, not reports: a trip counts as late if it was reported more than 5 minutes late at least once during the window, even if it caught up afterwards.");
    expect(lines[3]).toBe("Trend: about the same as the 60 minutes before (23%).");
    expect(lines[4]).toContain("The source reports changes only");
    expect(lines[5]).toContain("its licence permits region-wide totals only");
    expect(lines[6]).toBe("");
    expect(lines[7]).toBe("Published service alerts for Berlin (diversions, closed stops): none in force now. That does not mean services there run without disruption: I do not know whether the local transport operators give their alerts to the sources I read. Check with the operator.");
    expect(lines).toHaveLength(8);
  });
  it("in German, with its own number and percent forms", () => {
    const lines = regionAnswer("de", "Berlin", "Berlin", data()).split("\n");
    expect(lines[0]).toBe("Berlin: 23 % der beobachteten Fahrten mehr als 5 Minuten zu spät (1.007 von 4.437 Fahrten in den letzten 60 Minuten, Meldungen von 672 Haltestellen); außerdem 512 Fahrten lassen mindestens einen Halt aus (Umleitung, gesperrte Haltestelle oder vorzeitiges Ende).");
    expect(lines[1]).toBe("Median der größten Verspätung je Fahrt: 3 min; neueste gezählte Meldung 04:20.");
    expect(lines[2]).toBe("Gezählt werden Fahrten, nicht Meldungen: eine Fahrt zählt als verspätet, wenn sie im Zeitfenster mindestens einmal mehr als 5 Minuten zu spät gemeldet wurde — auch wenn sie danach wieder aufgeholt hat.");
    expect(lines[3]).toBe("Trend: etwa wie in den 60 Minuten davor (23 %).");
    expect(lines[7]).toBe("Veröffentlichte Störungsmeldungen für Berlin (Umleitungen, gesperrte Haltestellen): derzeit keine in Kraft. Das heißt nicht, dass der Verkehr dort störungsfrei läuft: Ob die örtlichen Verkehrsbetriebe ihre Meldungen an die Quellen geben, die ich lese, weiß ich nicht. Bitte beim Betreiber nachsehen.");
  });
  it("one of each, no skip, no stop count, a sub-minute median, untimed trips, no time", () => {
    const lines = regionAnswer("en", "B", "B", data({ punctuality: p({ observed: 40, late: 40, stopsReporting: 0, tripsSkippingStops: 0, medianWorstDelaySeconds: 40, untimed: 1, observedAt: null }) })).split("\n");
    expect(lines[0]).toBe("B: 100% of observed trips more than 5 minutes late (40 of 40 trips in the last 60 minutes).");
    expect(lines[1]).toBe("Median of each trip's worst delay: less than a minute; 1 further trip reported without a delay to count.");
    expect(skippedNote("en", 1)).toBe("; in addition, 1 trip skips at least one stop (a detour, a closed stop or a trip ending early)");
    expect(skippedNote("de", 1)).toContain("1 Fahrt lässt");
  });
  it("no median, no untimed, no time: no facts line", () => {
    const lines = regionAnswer("en", "B", "B", data({ punctuality: p({ medianWorstDelaySeconds: null, observedAt: null }) })).split("\n");
    expect(lines[1]).toMatch(/^Trips are counted, not reports/u);
  });
  it("no counted trip: says no reports, in the source's own window where it counted one, never the asked one; never a share, and still the alerts", () => {
    // No punctuality read: the window asked (data.windowMin) was never counted, so no span is said, in any language.
    for (const language of ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const) {
      const line = regionAnswer(language, "B", "B", data({ punctuality: null, windowMin: 120 })).split("\n")[0]!;
      expect(line, language).not.toMatch(/120|  | \.$/u);
      expect(line.startsWith("B: "), language).toBe(true);
    }
    const none = regionAnswer("en", "B", "B", data({ punctuality: null, windowMin: 30 })).split("\n");
    expect(none[0]).toBe("B: no public-transport realtime reports from this region.");
    expect(regionAnswer("de", "B", "B", data({ punctuality: null, windowMin: 30 })).split("\n")[0]).toBe("B: keine Echtzeitmeldungen aus dem Nahverkehr dieser Region.");
    expect(none.at(-1)).toMatch(/^Published service alerts for B \(diversions, closed stops\): none in force now\. That does not mean services there run without disruption: /u);
    expect(regionAnswer("en", "B", "B", data({ alertsCoverage: null })).split("\n").at(-1)).toBe("Published service alerts for B (diversions, closed stops): none in force now.");
    // What "none" does not say is said in every language.
    const said = (l: Language, o: Partial<T.DisruptionData>) => regionAnswer(l, "B", "B", data(o)).split("\n").at(-1)!.length;
    for (const l of LANGUAGES) expect(said(l, {}) - said(l, { alertsCoverage: null }), l).toBeGreaterThan(100);
    // Nothing at all arrived, with a punctuality row: still "no realtime reports".
    expect(regionAnswer("en", "B", "B", data({ punctuality: p({ observed: 0, late: 0, untimed: 0, stopsReporting: 0 }) })).split("\n")[0]).toBe("B: no public-transport realtime reports from this region in the last 60 minutes.");
  });
  it("reports arrived but no trip with a delay to count: says so, never \"no realtime reports\"", () => {
    const untimed = regionAnswer("de", "B", "B", data({ punctuality: p({ observed: 0, late: 0, untimed: 2, stopsReporting: 0, windowMin: 45 }) })).split("\n");
    expect(untimed[0]).toBe("B: in den letzten 45 Minuten keine Fahrt mit einer Verspätungsmeldung, die sich zählen ließe. 2 Fahrten wurden ohne zählbare Verspätung gemeldet.");
    const one = regionAnswer("en", "B", "B", data({ punctuality: p({ observed: 0, late: 0, untimed: 1, stopsReporting: 0 }) })).split("\n")[0];
    expect(one).toBe("B: no trip with a delay report to count from this region in the last 60 minutes. 1 trip was reported without a delay to count.");
    const stops = regionAnswer("en", "B", "B", data({ punctuality: p({ observed: 0, late: 0, untimed: 0, stopsReporting: 3 }) })).split("\n")[0];
    expect(stops).toBe("B: no trip with a delay report to count from this region in the last 60 minutes (reports from 3 stops).");
    expect(regionAnswer("de", "B", "B", data({ punctuality: p({ observed: 0, late: 0, untimed: 0, stopsReporting: 1 }) }))).toContain(" (Meldungen von 1 Haltestelle).");
    for (const t of [untimed[0], one, stops]) expect(t).not.toMatch(/no public-transport realtime reports|keine Echtzeitmeldungen/u);
  });
});

describe("the alerts", () => {
  it("listed with lines, headline, end, and how many are in force when the list is cut", () => {
    expect(alertLines("en", "Köln", data({ alerts: [alert({ inForceUntil: "2026-11-27T17:00:00Z" }), alert({ header: null, lines: [] })], alertsTotal: 5 }))).toEqual([
      "5 service alerts in force for Köln, 2 of them here:", "- RE 1: Bauarbeiten (until 18:00)", "- (no headline published)",
    ]);
    expect(alertLines("de", "Köln", data({ alerts: [alert({ header: "  " })], alertsTotal: 1 }))).toEqual(["1 Störungsmeldung in Kraft für Köln:", "- RE 1: (ohne veröffentlichte Überschrift)"]);
    expect(alertLines("de", "Köln", data({ alerts: [alert(), alert()], alertsTotal: 3 }))[0]).toBe("3 Störungsmeldungen in Kraft für Köln, 2 davon hier:");
  });
  it("the licence half is DELFI's alone", () => {
    expect(perLineNote("en", "delfi_rt_tu")).toContain("its licence permits region-wide totals only");
    expect(perLineNote("en", "tripupdates")).toContain("its licence permits region-wide totals only");
    expect(perLineNote("en", "vbb_rt")).not.toContain("licence");
  });
  it("no alert in force: not current, not covered (with the newest Land's day), or none in force", () => {
    // An API that does not say whether an alert feed was alive is not read as a checked "none".
    expect(noAlertBlock("en", "B", (({ alertsChecked: _c, ...rest }) => rest)(data()))).toContain("not current right now");
    expect(noAlertBlock("en", "B", data({ alertsChecked: false }))).toBe("Service alerts for B: the alert feeds are not current right now, so I cannot say whether any diversions or closures are published.");
    expect(noAlertBlock("de", "B", data({ alertsCoverage: { covered: false, lookbackDays: 14, lands: lands(null, "2026-11-01T23:30:00Z", "2026-10-01T10:00:00Z") } }))).toContain("in den letzten 14 Tagen eine Meldung für dieses Gebiet veröffentlicht — die letzte kam am 02.11.2026. Dass keine");
    expect(noAlertBlock("en", "B", data({ alertsCoverage: { covered: false, lookbackDays: 7, lands: lands("2026-11-01T23:30:00Z") } }))).toContain("in the last 7 days — the last one arrived on 2026-11-02, so");
    expect(noAlertBlock("en", "B", data({ alertsCoverage: { covered: false, lookbackDays: 14, lands: lands(null) } }))).toContain("no alert source I read has ever reported a disruption for this area, so \"none in force\" means nothing here");
    expect(noAlertBlock("en", "B", data({ alertsCoverage: null }))).toBe("Published service alerts for B (diversions, closed stops): none in force now.");
    expect(noAlertBlock("en", "B", data({ alerts: [alert()] }))).toBeUndefined();
  });
});

describe("the late threshold and the trend (#270, API 2.1's lateOverMin and previous)", () => {
  const head = (o: Partial<T.DisruptionPunctuality>, language: Language = "en"): string[] => regionAnswer(language, "B", "B", data({ punctuality: p(o) })).split("\n");
  const trendLine = (o: Partial<T.DisruptionPunctuality>, language: Language = "en"): string | undefined => head(o, language).find((l) => /^(Trend|Тенденц|Tendin|Eğilim)/u.test(l));

  it("P5: the minutes are the API's lateOverMin, in the head and the counting note (a trip 5 minutes late is not late, 6 is: \"more than 5\")", () => {
    expect(head({})[0]).toMatch(/^B: 23% of observed trips more than 5 minutes late \(/u);
    expect(head({})[2]).toContain("reported more than 5 minutes late at least once");
    const seven = head({ lateOverMin: 7 });
    expect(seven[0]).toMatch(/more than 7 minutes late/u);
    expect(seven[2]).toContain("more than 7 minutes late at least once");
    expect(head({ lateOverMin: 7 }, "de")[0]).toMatch(/mehr als 7 Minuten zu spät/u);
  });

  it("P3: better, worse, about the same by the old 3-point band, the window before's share said", () => {
    // 23 % now: 30 % before is better, 15 % worse, 22 % about the same.
    expect(trendLine({ previous: { observed: 1_000, late: 300 } })).toBe("Trend: better than the 60 minutes before (30%).");
    expect(trendLine({ previous: { observed: 1_000, late: 150 } })).toBe("Trend: worse than the 60 minutes before (15%).");
    expect(trendLine({ previous: { observed: 1_000, late: 220 } })).toBe("Trend: about the same as the 60 minutes before (22%).");
    expect(trendLine({ previous: { observed: 1_000, late: 220 }, windowMin: 30 })).toBe("Trend: about the same as the 30 minutes before (22%).");
    // Exactly 3 points either way is still about the same; past it is not.
    expect(trendOf(p({ observed: 200, late: 40, previous: { observed: 200, late: 34 } }))?.trend).toBe("unchanged");
    expect(trendOf(p({ observed: 200, late: 34, previous: { observed: 200, late: 40 } }))?.trend).toBe("unchanged");
    expect(trendOf(p({ observed: 200, late: 41, previous: { observed: 200, late: 34 } }))?.trend).toBe("worse");
    expect(trendOf(p({ observed: 200, late: 33, previous: { observed: 200, late: 40 } }))?.trend).toBe("better");
  });

  it("P3: no sentence when the window before has no data; 'not comparable' when this window has no reliable share or the one before too few trips", () => {
    expect(trendLine({ previous: null })).toBeUndefined();
    // No trend: the head, the facts, the counting note, the two notes, the blank line and the alerts, nothing more.
    expect(head({ previous: null })).toHaveLength(7);
    expect(trendOf(p({ previous: null }))).toBeNull();
    expect(trendLine({ previous: { observed: 0, late: 0 } })).toBeUndefined();
    // This window under thirty trips, or under half the reported ones counted: no share now, so "unknown" (old trendOf).
    const thinNow = "Trend: not comparable — there is no reliable share for this window.";
    expect(trendOf(p({ observed: 29, late: 5, untimed: 0, previous: { observed: 1_000, late: 300 } }))).toEqual({ trend: "unknown", before: null });
    expect(trendLine({ observed: 29, late: 5, untimed: 0, previous: { observed: 1_000, late: 300 } })).toBe(thinNow);
    expect(trendOf(p({ observed: 30, late: 5, untimed: 0, previous: { observed: 1_000, late: 300 } }))?.trend).toBe("better");
    expect(trendLine({ observed: 1_000, late: 230, untimed: 1_001, previous: { observed: 1_000, late: 300 } })).toBe(thinNow);
    expect(trendOf(p({ observed: 1_000, late: 230, untimed: 1_000, previous: { observed: 1_000, late: 300 } }))?.trend).toBe("better");
    // The window before empty or absent wins over a thin window now: no sentence.
    expect(trendOf(p({ observed: 29, late: 5, untimed: 0, previous: { observed: 0, late: 0 } }))).toBeNull();
    expect(trendOf(p({ observed: 29, late: 5, untimed: 0, previous: null }))).toBeNull();
    expect(trendOf(null)).toBeNull();
    expect(trendLine({ previous: { observed: 29, late: 3 } })).toBe("Trend: not comparable — too few trips for the 60 minutes before.");
    expect(trendOf(p({ previous: { observed: 30, late: 3 } }))?.trend).toBe("worse");
    // No counted trip now: the no-reports head, no trend at all.
    expect(regionAnswer("en", "B", "B", data({ punctuality: p({ observed: 0, late: 0, previous: { observed: 1_000, late: 300 } }) }))).not.toContain("Trend");
  });

  // P8: every new sentence in all seven languages; de and en as the old platform said them.
  const WORDS = (): Record<Language, { head: string; counted: string; better: string; worse: string; same: string; unknown: string }> => ({
    de: { head: "B: 23 % der beobachteten Fahrten mehr als 5 Minuten zu spät (1.007 von 4.437 Fahrten in den letzten 60 Minuten, Meldungen von 672 Haltestellen); außerdem 512 Fahrten lassen mindestens einen Halt aus (Umleitung, gesperrte Haltestelle oder vorzeitiges Ende).", counted: "Gezählt werden Fahrten, nicht Meldungen: eine Fahrt zählt als verspätet, wenn sie im Zeitfenster mindestens einmal mehr als 5 Minuten zu spät gemeldet wurde — auch wenn sie danach wieder aufgeholt hat.", better: "Trend: besser als in den 60 Minuten davor (30 %).", worse: "Trend: schlechter als in den 60 Minuten davor (15 %).", same: "Trend: etwa wie in den 60 Minuten davor (22 %).", unknown: "Trend: nicht vergleichbar — für die 60 Minuten davor liegen zu wenige Fahrten vor." },
    en: { head: "B: 23% of observed trips more than 5 minutes late (1,007 of 4,437 trips in the last 60 minutes, reports from 672 stops); in addition, 512 trips skip at least one stop (a detour, a closed stop or a trip ending early).", counted: "Trips are counted, not reports: a trip counts as late if it was reported more than 5 minutes late at least once during the window, even if it caught up afterwards.", better: "Trend: better than the 60 minutes before (30%).", worse: "Trend: worse than the 60 minutes before (15%).", same: "Trend: about the same as the 60 minutes before (22%).", unknown: "Trend: not comparable — too few trips for the 60 minutes before." },
    ru: { head: "B: 23 % наблюдаемых поездок опаздывали более чем на 5 мин (1\u00a0007 из 4\u00a0437 поездок за последние 60 мин, сообщения от остановок: 672); кроме того, поездок, пропускающих хотя бы одну остановку (объезд, закрытая остановка или досрочное окончание): 512.", counted: "Считаются поездки, а не сообщения: поездка считается опоздавшей, если в течение интервала о ней хотя бы раз сообщили об опоздании более чем на 5 мин — даже если потом она нагнала.", better: "Тенденция: лучше, чем за предыдущие 60 мин (30 %).", worse: "Тенденция: хуже, чем за предыдущие 60 мин (15 %).", same: "Тенденция: примерно как за предыдущие 60 мин (22 %).", unknown: "Тенденция: сравнить нельзя — за предыдущие 60 мин слишком мало поездок." },
    bg: { head: "B: 23 % от наблюдаваните пътувания са закъснели с повече от 5 минути (1\u00a0007 от 4\u00a0437 пътувания през последните 60 минути, съобщения от 672 спирки); освен това 512 пътувания пропускат поне една спирка (обход, затворена спирка или по-ранен край).", counted: "Броят се пътувания, не съобщения: пътуване се счита за закъсняло, ако поне веднъж в интервала е съобщено закъснение с повече от 5 минути — дори да е наваксало след това.", better: "Тенденция: по-добре от предходните 60 минути (30 %).", worse: "Тенденция: по-зле от предходните 60 минути (15 %).", same: "Тенденция: приблизително като предходните 60 минути (22 %).", unknown: "Тенденция: не може да се сравни — за предходните 60 минути има твърде малко пътувания." },
    uk: { head: "B: 23 % спостережених поїздок запізнювалися більш ніж на 5 хв (1\u00a0007 з 4\u00a0437 поїздок за останні 60 хв, повідомлення від зупинок: 672); крім того, поїздок, що пропускають хоча б одну зупинку (об'їзд, закрита зупинка або дострокове завершення): 512.", counted: "Рахуються поїздки, а не повідомлення: поїздка вважається такою, що запізнилася, якщо протягом інтервалу про неї хоча б раз повідомили про запізнення більш ніж на 5 хв — навіть якщо потім вона надолужила.", better: "Тенденція: краще, ніж за попередні 60 хв (30 %).", worse: "Тенденція: гірше, ніж за попередні 60 хв (15 %).", same: "Тенденція: приблизно як за попередні 60 хв (22 %).", unknown: "Тенденція: порівняти не можна — за попередні 60 хв замало поїздок." },
    ro: { head: "B: 23 % din cursele observate au întârziat mai mult de 5 minute (1.007 din 4.437 curse în ultimele 60 minute, raportări de la 672 stații); în plus, 512 curse sar peste cel puțin o stație (ocolire, stație închisă sau cursă încheiată mai devreme).", counted: "Se numără cursele, nu raportările: o cursă contează ca întârziată dacă a fost raportată cu o întârziere de peste 5 minute cel puțin o dată în interval, chiar dacă a recuperat apoi.", better: "Tendință: mai bine decât în cele 60 minute dinainte (30 %).", worse: "Tendință: mai rău decât în cele 60 minute dinainte (15 %).", same: "Tendință: cam la fel ca în cele 60 minute dinainte (22 %).", unknown: "Tendință: nu se poate compara — prea puține curse în cele 60 minute dinainte." },
    tr: { head: "B: gözlenen seferlerin 23% kadarı 5 dakikadan fazla gecikti (son 60 dakikada 4.437 seferden 1.007 tanesi, 672 duraktan bildirim); ayrıca 512 sefer en az bir durağı atlıyor (güzergâh değişikliği, kapalı durak veya erken biten sefer).", counted: "Bildirimler değil seferler sayılır: bir sefer, aralık içinde en az bir kez 5 dakikadan fazla gecikmeli bildirildiyse, sonradan telafi etse bile gecikmiş sayılır.", better: "Eğilim: önceki 60 dakikadan daha iyi (30%).", worse: "Eğilim: önceki 60 dakikadan daha kötü (15%).", same: "Eğilim: önceki 60 dakikayla aşağı yukarı aynı (22%).", unknown: "Eğilim: karşılaştırılamaz — önceki 60 dakika için çok az sefer var." },
  });
  for (const language of LANGUAGES) {
    it(`P8: the head, the counting note and the four trend sentences in ${language}`, () => {
      const w = WORDS()[language];
      const lines = head({ previous: { observed: 1_000, late: 300 } }, language);
      expect(lines[0]).toBe(w.head);
      expect(lines[2]).toBe(w.counted);
      expect(lines[3]).toBe(w.better);
      expect(trendLine({ previous: { observed: 1_000, late: 150 } }, language)).toBe(w.worse);
      expect(trendLine({ previous: { observed: 1_000, late: 220 } }, language)).toBe(w.same);
      expect(trendLine({ previous: { observed: 29, late: 3 } }, language)).toBe(w.unknown);
    });
  }

  // The old platform's headlineSentence where the share is not the region's: coverage first, then thirty trips.
  const FEW = { observed: 20, late: 4, untimed: 0, tripsSkippingStops: 0, previous: { observed: 1_000, late: 300 } };
  const LOW = { observed: 342, late: 40, untimed: 2_380, tripsSkippingStops: 0, previous: { observed: 1_000, late: 300 } };
  const THIN = (): Record<Language, { few: string; low: string; thinNow: string }> => ({
    de: { few: "B: zu wenige Fahrten für eine belastbare Quote — 20 statt mindestens 30 in den letzten 60 Minuten, davon 4 mehr als 5 Minuten zu spät.", low: "B: keine belastbare Quote für die Region — gezählt werden können nur 342 von 2.722 gemeldeten Fahrten in den letzten 60 Minuten (13 %; nötig sind mindestens 50 %), davon 40 mehr als 5 Minuten zu spät.", thinNow: "Trend: nicht vergleichbar — für dieses Zeitfenster gibt es keine belastbare Quote." },
    en: { few: "B: too few trips for a reliable share — 20 instead of at least 30 in the last 60 minutes, of which 4 were more than 5 minutes late.", low: "B: no reliable share for the region — only 342 of 2,722 reported trips in the last 60 minutes can be counted (13%; at least 50% is needed), of which 40 were more than 5 minutes late.", thinNow: "Trend: not comparable — there is no reliable share for this window." },
    ru: { few: "B: слишком мало поездок для надёжной доли — 20 вместо минимум 30 за последние 60 мин, из них опаздывали более чем на 5 мин: 4.", low: "B: нет надёжной доли для региона — учесть можно только 342 из 2\u00a0722 поездок, о которых сообщено за последние 60 мин (13 %; нужно не менее 50 %), из них опаздывали более чем на 5 мин: 40.", thinNow: "Тенденция: сравнить нельзя — для этого интервала нет надёжной доли." },
    bg: { few: "B: твърде малко пътувания за надежден дял — 20 вместо поне 30 през последните 60 минути, от тях 4 са закъснели с повече от 5 минути.", low: "B: няма надежден дял за региона — могат да се преброят само 342 от 2\u00a0722 съобщени пътувания през последните 60 минути (13 %; нужни са поне 50 %), от тях 40 са закъснели с повече от 5 минути.", thinNow: "Тенденция: не може да се сравни — за този интервал няма надежден дял." },
    uk: { few: "B: замало поїздок для надійної частки — 20 замість щонайменше 30 за останні 60 хв, з них запізнювалися більш ніж на 5 хв: 4.", low: "B: немає надійної частки для регіону — врахувати можна лише 342 з 2\u00a0722 поїздок, про які повідомлено за останні 60 хв (13 %; потрібно щонайменше 50 %), з них запізнювалися більш ніж на 5 хв: 40.", thinNow: "Тенденція: порівняти не можна — для цього інтервалу немає надійної частки." },
    ro: { few: "B: prea puține curse pentru o pondere fiabilă — 20 în loc de cel puțin 30 în ultimele 60 minute, dintre care 4 au întârziat mai mult de 5 minute.", low: "B: nicio pondere fiabilă pentru regiune — pot fi numărate doar 342 din 2.722 curse raportate în ultimele 60 minute (13 %; este nevoie de cel puțin 50 %), dintre care 40 au întârziat mai mult de 5 minute.", thinNow: "Tendință: nu se poate compara — pentru acest interval nu există o pondere fiabilă." },
    tr: { few: "B: güvenilir bir oran için çok az sefer — son 60 dakikada en az 30 yerine 20, bunların 4 tanesi 5 dakikadan fazla gecikti.", low: "B: bölge için güvenilir bir oran yok — son 60 dakikada bildirilen 2.722 seferden yalnızca 342 tanesi sayılabiliyor (13%; en az 50% gerekli), bunların 40 tanesi 5 dakikadan fazla gecikti.", thinNow: "Eğilim: karşılaştırılamaz — bu aralık için güvenilir bir oran yok." },
  });
  for (const language of LANGUAGES) {
    it(`thin share: too few trips, too little coverage, and the trend that cannot compare, in ${language}`, () => {
      const w = THIN()[language];
      expect(head(FEW, language)[0]).toBe(w.few);
      expect(head(LOW, language)[0]).toBe(w.low);
      expect(trendLine(FEW, language)).toBe(w.thinNow);
      expect(trendLine(LOW, language)).toBe(w.thinNow);
    });
  }

  it("thin share: the old thresholds and order, coverage before the trip count, the skipping trips kept", () => {
    expect(thinOf(p({ observed: 29, untimed: 0 }))).toBe("few_trips");
    expect(thinOf(p({ observed: 30, untimed: 0 }))).toBeNull();
    expect(thinOf(p({ observed: 30, untimed: 30 }))).toBeNull(); // exactly half counted is enough
    expect(thinOf(p({ observed: 30, untimed: 31 }))).toBe("low_coverage");
    expect(thinOf(p({ observed: 10, untimed: 11 }))).toBe("low_coverage"); // coverage first, though also under thirty
    expect(thinOf(p({ observed: 0, untimed: 0 }))).toBe("few_trips");
    expect(coverageOf(p({ observed: 342, untimed: 2_380 }))).toBe(342 / 2_722);
    expect(coverageOf(p({ observed: 0, untimed: 0 }))).toBeNull();
    expect(head({ ...FEW, tripsSkippingStops: 2 })[0]).toBe(`B: too few trips for a reliable share — 20 instead of at least 30 in the last 60 minutes, of which 4 were more than 5 minutes late${skippedNote("en", 2)}.`);
    expect(head({ ...LOW, tripsSkippingStops: 2 })[0]).toMatch(new RegExp(`of which 40 were more than 5 minutes late${skippedNote("en", 2).replace(/[()]/gu, "\\$&")}\\.$`, "u"));
    // A thin window still says its counting note, and its late minutes are the API's.
    expect(head({ ...FEW, lateOverMin: 7 })[0]).toContain("more than 7 minutes late");
  });
});
