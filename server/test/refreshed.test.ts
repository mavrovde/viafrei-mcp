/** refreshedText: when we last checked a value, in every language, at every border of its forms. Berlin's clock. */
import { describe, expect, it } from "vitest";
import { LANGUAGES, refreshedText, type Language } from "../src/presentation.js";

const en = (at: string | null | undefined, now: string): string => refreshedText(at, "en", new Date(now));
const NOW = "2026-12-29T12:33:00Z"; // 13:33 in Berlin

describe("refreshedText, the form by age", () => {
  it.each([
    ["the same second", "2026-12-29T12:33:00Z", "refreshed just now (13:33)"],
    ["1 s", "2026-12-29T12:32:59Z", "refreshed 1 second ago (13:32)"],
    ["59 s", "2026-12-29T12:32:01Z", "refreshed 59 seconds ago (13:32)"],
    ["60 s", "2026-12-29T12:32:00Z", "refreshed 1 minute ago (13:32)"],
    ["12 min", "2026-12-29T12:21:00Z", "refreshed 12 minutes ago (13:21)"],
    ["59 min 59 s", "2026-12-29T11:33:01Z", "refreshed 59 minutes ago (12:33)"],
    ["60 min", "2026-12-29T11:33:00Z", "refreshed today at 12:33"],
    ["the first minute of today", "2026-12-28T23:00:00Z", "refreshed today at 00:00"],
    ["the last minute of yesterday", "2026-12-28T22:59:59Z", "refreshed yesterday at 23:59"],
    ["the first minute of yesterday", "2026-12-27T23:00:00Z", "refreshed yesterday at 00:00"],
    ["the day before", "2026-12-27T22:59:59Z", "refreshed on 27 December at 23:59"],
    ["another year", "2025-11-19T10:23:00Z", "refreshed on 19 November 2025 at 11:23"],
    ["a time in the future", "2026-12-29T12:35:00Z", "refreshed just now (13:33)"],
  ])("%s", (_, at, text) => expect(en(at, NOW)).toBe(text));

  it("no time, or none that can be read, says nothing", () => {
    for (const x of [null, undefined, "", "soon"]) expect(en(x, NOW)).toBe("");
  });

  it("under an hour stays relative across Berlin's midnight; past it, it is yesterday, across the year too", () => {
    expect(en("2026-12-31T22:50:00Z", "2026-12-31T23:10:00Z")).toBe("refreshed 20 minutes ago (23:50)");
    expect(en("2026-12-31T22:50:00Z", "2027-01-01T00:10:00Z")).toBe("refreshed yesterday at 23:50");
    expect(en("2026-12-30T22:50:00Z", "2027-01-01T00:10:00Z")).toBe("refreshed on 30 December 2026 at 23:50");
  });

  it("the nights of the clock change: the day before is yesterday, the age is the time that passed", () => {
    // 2026-03-29, 23 h long: 02:00 becomes 03:00 at 01:00Z.
    expect(en("2026-03-29T00:50:00Z", "2026-03-29T01:10:00Z")).toBe("refreshed 20 minutes ago (01:50)");
    expect(en("2026-03-28T23:30:00Z", "2026-03-29T21:30:00Z")).toBe("refreshed today at 00:30");
    expect(en("2026-03-28T22:30:00Z", "2026-03-29T21:30:00Z")).toBe("refreshed yesterday at 23:30");
    expect(en("2026-03-28T23:30:00Z", "2026-03-29T22:30:00Z")).toBe("refreshed yesterday at 00:30");
    // 2026-10-25, 25 h long: 03:00 becomes 02:00 at 01:00Z.
    expect(en("2026-10-25T00:50:00Z", "2026-10-25T01:10:00Z")).toBe("refreshed 20 minutes ago (02:50 (UTC+2))");
    expect(en("2026-10-25T01:50:00Z", "2026-10-25T21:10:00Z")).toBe("refreshed today at 02:50 (UTC+1)");
    expect(en("2026-10-24T22:30:00Z", "2026-10-25T22:30:00Z")).toBe("refreshed today at 00:30");
    expect(en("2026-10-24T21:30:00Z", "2026-10-25T22:30:00Z")).toBe("refreshed yesterday at 23:30");
    expect(en("2026-10-24T22:30:00Z", "2026-10-25T23:30:00Z")).toBe("refreshed yesterday at 00:30");
  });
});

describe("refreshedText, in every language", () => {
  const all = (at: string): Record<Language, string> => Object.fromEntries(LANGUAGES.map((l) => [l, refreshedText(at, l, new Date(NOW))])) as Record<Language, string>;

  it("minutes and seconds in the plural form the number asks for", () => {
    const minutes = (l: Language, n: number): string => refreshedText(new Date(Date.parse(NOW) - n * 60_000).toISOString(), l, new Date(NOW)).replace(/ \(.*$/u, "");
    expect([1, 2, 5, 21, 22].map((n) => minutes("ru", n))).toEqual(["обновлено 1 минуту назад", "обновлено 2 минуты назад", "обновлено 5 минут назад", "обновлено 21 минуту назад", "обновлено 22 минуты назад"]);
    expect([1, 2, 5, 21, 22].map((n) => minutes("uk", n))).toEqual(["оновлено 1 хвилину тому", "оновлено 2 хвилини тому", "оновлено 5 хвилин тому", "оновлено 21 хвилину тому", "оновлено 22 хвилини тому"]);
    expect([1, 2, 19, 20, 21].map((n) => minutes("ro", n))).toEqual(["actualizat acum 1 minut", "actualizat acum 2 minute", "actualizat acum 19 minute", "actualizat acum 20 de minute", "actualizat acum 21 de minute"]);
    expect([1, 2, 21].map((n) => minutes("bg", n))).toEqual(["обновено преди 1 минута", "обновено преди 2 минути", "обновено преди 21 минути"]);
    // Ukrainian "at": об before eleven, о before every other hour
    const uk = (iso: string): string => refreshedText(iso, "uk", new Date("2026-12-29T12:33:00Z"));
    expect(["2026-12-29T10:00:00Z", "2026-12-28T10:59:00Z", "2026-12-29T09:59:00Z", "2026-12-28T11:11:00Z", "2026-11-19T09:11:00Z"].map(uk)).toEqual([
      "оновлено сьогодні об 11:00", "оновлено учора об 11:59", "оновлено сьогодні о 10:59", "оновлено учора о 12:11", "оновлено 19 листопада о 10:11",
    ]);
    expect(all("2026-12-29T12:32:20Z")).toEqual({
      de: "aktualisiert vor 40 Sekunden (13:32)", en: "refreshed 40 seconds ago (13:32)", ru: "обновлено 40 секунд назад (13:32)", bg: "обновено преди 40 секунди (13:32)",
      uk: "оновлено 40 секунд тому (13:32)", ro: "actualizat acum 40 de secunde (13:32)", tr: "güncelleme: 40 saniye önce (13:32)",
    });
    expect(all("2026-12-29T12:33:00Z")).toEqual({
      de: "aktualisiert gerade eben (13:33)", en: "refreshed just now (13:33)", ru: "обновлено только что (13:33)", bg: "обновено току-що (13:33)",
      uk: "оновлено щойно (13:33)", ro: "actualizat chiar acum (13:33)", tr: "güncelleme: az önce (13:33)",
    });
  });

  it("New Year's Eve read on New Year's Day is yesterday, with no trace of the year", () => {
    expect(LANGUAGES.map((l) => refreshedText("2026-12-31T22:50:00Z", l, new Date("2027-01-01T00:10:00Z")))).toEqual([
      "aktualisiert gestern um 23:50", "refreshed yesterday at 23:50", "обновлено вчера в 23:50", "обновено вчера в 23:50", "оновлено учора о 23:50", "actualizat ieri la 23:50", "güncelleme: dün 23:50",
    ]);
  });

  it("today, yesterday and a date", () => {
    expect(all("2026-12-29T08:15:00Z")).toEqual({
      de: "aktualisiert heute um 09:15", en: "refreshed today at 09:15", ru: "обновлено сегодня в 09:15", bg: "обновено днес в 09:15",
      uk: "оновлено сьогодні о 09:15", ro: "actualizat azi la 09:15", tr: "güncelleme: bugün 09:15",
    });
    expect(all("2026-12-28T17:40:00Z")).toEqual({
      de: "aktualisiert gestern um 18:40", en: "refreshed yesterday at 18:40", ru: "обновлено вчера в 18:40", bg: "обновено вчера в 18:40",
      uk: "оновлено учора о 18:40", ro: "actualizat ieri la 18:40", tr: "güncelleme: dün 18:40",
    });
    expect(all("2026-11-19T10:23:00Z")).toEqual({
      de: "aktualisiert am 19. November um 11:23", en: "refreshed on 19 November at 11:23", ru: "обновлено 19 ноября в 11:23", bg: "обновено на 19 ноември в 11:23",
      uk: "оновлено 19 листопада об 11:23", ro: "actualizat pe 19 noiembrie la 11:23", tr: "güncelleme: 19 Kasım 11:23",
    });
    expect(all("2025-11-19T10:23:00Z")).toEqual({
      de: "aktualisiert am 19. November 2025 um 11:23", en: "refreshed on 19 November 2025 at 11:23", ru: "обновлено 19 ноября 2025 г. в 11:23", bg: "обновено на 19 ноември 2025 г. в 11:23",
      uk: "оновлено 19 листопада 2025 р. об 11:23", ro: "actualizat pe 19 noiembrie 2025 la 11:23", tr: "güncelleme: 19 Kasım 2025 11:23",
    });
  });
});
