/**
 * The lorry ban days, computed from the law, not read from a feed: deterministic for a given "now".
 *
 * § 30 Abs. 3 StVO: on Sundays and public holidays, 00:00–22:00, lorries over 7.5 t permitted total mass and
 * trailers behind lorries may not be driven for commercial goods transport. § 30 Abs. 4 StVO names the
 * holidays — that list, and no Land's own holiday law, is the calendar here (gesetze-im-internet.de,
 * stvo_2013 § 30, read 2026-11-29): Neujahr; Karfreitag; Ostermontag; Tag der Arbeit (1 May); Christi
 * Himmelfahrt; Pfingstmontag; Fronleichnam, only in BW, BY, HE, NW, RP, SL; Tag der deutschen Einheit
 * (3 October); Reformationstag (31 October) in BB, HB, HH, MV, NI, SN, ST, SH, TH; Allerheiligen
 * (1 November), only in BW, BY, NW, RP, SL; the first and second day of Christmas. 24 and 31 December are
 * not in it; a Land holiday the list leaves out (Buß- und Bettag, Weltkindertag, Frauentag) bans nothing.
 *
 * The Ferienreiseverordnung adds Saturdays 1 July–31 August, 07:00–20:00, on the motorway and federal-road
 * sections its § 1 lists — only the dates are computed; the sections are not held here.
 *
 * Every table is built in a function (test/static-tables.test.ts): the Länder by their two-digit code.
 */
import type { Language, Words } from "../presentation.js";
import { dateFormat } from "../formatters.js";

const BERLIN = "Europe/Berlin";

export type LandRow = { code: string; slug: string } & Words;

/** The sixteen Länder: AGS code, the catalogue's slug (check_autobahn_traffic's `land`), and their names. */
export function lands(): readonly LandRow[] {
  return [
    { code: "01", slug: "schleswig-holstein", de: "Schleswig-Holstein", en: "Schleswig-Holstein", ru: `Шлезвиг-Гольштейн`, bg: `Шлезвиг-Холщайн`, uk: `Шлезвіг-Гольштейн`, ro: `Schleswig-Holstein`, tr: `Schleswig-Holstein` },
    { code: "02", slug: "hamburg", de: "Hamburg", en: "Hamburg", ru: `Гамбург`, bg: `Хамбург`, uk: `Гамбург`, ro: `Hamburg`, tr: `Hamburg` },
    { code: "03", slug: "niedersachsen", de: "Niedersachsen", en: "Lower Saxony", ru: `Нижняя Саксония`, bg: `Долна Саксония`, uk: `Нижня Саксонія`, ro: `Saxonia Inferioară`, tr: `Aşağı Saksonya` },
    { code: "04", slug: "bremen", de: "Bremen", en: "Bremen", ru: `Бремен`, bg: `Бремен`, uk: `Бремен`, ro: `Bremen`, tr: `Bremen` },
    { code: "05", slug: "nordrhein-westfalen", de: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", ru: `Северный Рейн — Вестфалия`, bg: `Северен Рейн-Вестфалия`, uk: `Північний Рейн — Вестфалія`, ro: `Renania de Nord-Westfalia`, tr: `Kuzey Ren-Vestfalya` },
    { code: "06", slug: "hessen", de: "Hessen", en: "Hesse", ru: `Гессен`, bg: `Хесен`, uk: `Гессен`, ro: `Hessa`, tr: `Hessen` },
    { code: "07", slug: "rheinland-pfalz", de: "Rheinland-Pfalz", en: "Rhineland-Palatinate", ru: `Рейнланд-Пфальц`, bg: `Рейнланд-Пфалц`, uk: `Рейнланд-Пфальц`, ro: `Renania-Palatinat`, tr: `Rheinland-Pfalz` },
    { code: "08", slug: "baden-wuerttemberg", de: "Baden-Württemberg", en: "Baden-Württemberg", ru: `Баден-Вюртемберг`, bg: `Баден-Вюртемберг`, uk: `Баден-Вюртемберг`, ro: `Baden-Württemberg`, tr: `Baden-Württemberg` },
    { code: "09", slug: "bayern", de: "Bayern", en: "Bavaria", ru: `Бавария`, bg: `Бавария`, uk: `Баварія`, ro: `Bavaria`, tr: `Bavyera` },
    { code: "10", slug: "saarland", de: "Saarland", en: "Saarland", ru: `Саар`, bg: `Саарланд`, uk: `Саар`, ro: `Saarland`, tr: `Saarland` },
    { code: "11", slug: "berlin", de: "Berlin", en: "Berlin", ru: `Берлин`, bg: `Берлин`, uk: `Берлін`, ro: `Berlin`, tr: `Berlin` },
    { code: "12", slug: "brandenburg", de: "Brandenburg", en: "Brandenburg", ru: `Бранденбург`, bg: `Бранденбург`, uk: `Бранденбург`, ro: `Brandenburg`, tr: `Brandenburg` },
    { code: "13", slug: "mecklenburg-vorpommern", de: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", ru: `Мекленбург — Передняя Померания`, bg: `Мекленбург-Предна Померания`, uk: `Мекленбург — Передня Померанія`, ro: `Mecklenburg-Pomerania Inferioară`, tr: `Mecklenburg-Ön Pomeranya` },
    { code: "14", slug: "sachsen", de: "Sachsen", en: "Saxony", ru: `Саксония`, bg: `Саксония`, uk: `Саксонія`, ro: `Saxonia`, tr: `Saksonya` },
    { code: "15", slug: "sachsen-anhalt", de: "Sachsen-Anhalt", en: "Saxony-Anhalt", ru: `Саксония-Анхальт`, bg: `Саксония-Анхалт`, uk: `Саксонія-Ангальт`, ro: `Saxonia-Anhalt`, tr: `Saksonya-Anhalt` },
    { code: "16", slug: "thueringen", de: "Thüringen", en: "Thuringia", ru: `Тюрингия`, bg: `Тюрингия`, uk: `Тюрингія`, ro: `Turingia`, tr: `Thüringen` },
  ];
}

export const landBySlug = (slug: string): LandRow | undefined => lands().find((l) => l.slug === slug);
export const landByCode = (code: string): LandRow | undefined => lands().find((l) => l.code === code);

export type HolidayKey =
  | "neujahr" | "karfreitag" | "ostermontag" | "tag_der_arbeit" | "christi_himmelfahrt" | "pfingstmontag"
  | "fronleichnam" | "tag_der_deutschen_einheit" | "reformationstag" | "allerheiligen" | "weihnachtstag_1" | "weihnachtstag_2";

/** One holiday of § 30 Abs. 4 StVO in one year; `lands` null where it holds everywhere, else its Länder codes. */
export type Holiday = { date: string; key: HolidayKey; lands: readonly string[] | null };

/** A holiday's name: the German term alone, else the language's name with the German term kept in parentheses. */
export function holidayName(key: HolidayKey, language: Language): string {
  const names: Record<HolidayKey, [string, string]> = {
    neujahr: ["Neujahr", "New Year's Day"],
    karfreitag: ["Karfreitag", "Good Friday"],
    ostermontag: ["Ostermontag", "Easter Monday"],
    tag_der_arbeit: ["Tag der Arbeit", "Labour Day"],
    christi_himmelfahrt: ["Christi Himmelfahrt", "Ascension Day"],
    pfingstmontag: ["Pfingstmontag", "Whit Monday"],
    fronleichnam: ["Fronleichnam", "Corpus Christi"],
    tag_der_deutschen_einheit: ["Tag der deutschen Einheit", "German Unity Day"],
    reformationstag: ["Reformationstag", "Reformation Day"],
    allerheiligen: ["Allerheiligen", "All Saints' Day"],
    weihnachtstag_1: ["1. Weihnachtstag", "Christmas Day"],
    weihnachtstag_2: ["2. Weihnachtstag", "Boxing Day"],
  };
  const [de, en] = names[key];
  if (language === "de") return de;
  return `${language === "en" ? en : holidayNamesIn(language)[key]} (${de})`;
}

/** The holidays' names in the five languages beside German and English, built per call (never a module-level table). */
function holidayNamesIn(language: Exclude<Language, "de" | "en">): Record<HolidayKey, string> {
  const t: Record<Exclude<Language, "de" | "en">, Record<HolidayKey, string>> = {
    ru: { neujahr: "Новый год", karfreitag: "Страстная пятница", ostermontag: "Пасхальный понедельник", tag_der_arbeit: "День труда", christi_himmelfahrt: "Вознесение", pfingstmontag: "Духов день", fronleichnam: "Праздник Тела и Крови Христовых", tag_der_deutschen_einheit: "День германского единства", reformationstag: "День Реформации", allerheiligen: "День всех святых", weihnachtstag_1: "Рождество", weihnachtstag_2: "Второй день Рождества" },
    bg: { neujahr: "Нова година", karfreitag: "Разпети петък", ostermontag: "Великденски понеделник", tag_der_arbeit: "Ден на труда", christi_himmelfahrt: "Възнесение Господне", pfingstmontag: "Петдесетница (понеделник)", fronleichnam: "Празник на Тялото и Кръвта Христови", tag_der_deutschen_einheit: "Ден на германското единство", reformationstag: "Ден на Реформацията", allerheiligen: "Ден на всички светии", weihnachtstag_1: "Коледа", weihnachtstag_2: "Втори ден на Коледа" },
    uk: { neujahr: "Новий рік", karfreitag: "Страсна п'ятниця", ostermontag: "Великодній понеділок", tag_der_arbeit: "День праці", christi_himmelfahrt: "Вознесіння", pfingstmontag: "Духів день", fronleichnam: "Свято Тіла і Крові Христових", tag_der_deutschen_einheit: "День німецької єдності", reformationstag: "День Реформації", allerheiligen: "День усіх святих", weihnachtstag_1: "Різдво", weihnachtstag_2: "Другий день Різдва" },
    ro: { neujahr: "Anul Nou", karfreitag: "Vinerea Mare", ostermontag: "A doua zi de Paști", tag_der_arbeit: "Ziua Muncii", christi_himmelfahrt: "Înălțarea Domnului", pfingstmontag: "A doua zi de Rusalii", fronleichnam: "Sărbătoarea Trupului și Sângelui Domnului", tag_der_deutschen_einheit: "Ziua Unității Germane", reformationstag: "Ziua Reformei", allerheiligen: "Ziua Tuturor Sfinților", weihnachtstag_1: "Crăciunul", weihnachtstag_2: "A doua zi de Crăciun" },
    tr: { neujahr: "Yılbaşı", karfreitag: "Kutsal Cuma", ostermontag: "Paskalya Pazartesisi", tag_der_arbeit: "Emek Günü", christi_himmelfahrt: "İsa'nın Göğe Yükselişi", pfingstmontag: "Pentekost Pazartesisi", fronleichnam: "Kutsal Beden Bayramı", tag_der_deutschen_einheit: "Alman Birliği Günü", reformationstag: "Reform Günü", allerheiligen: "Azizler Günü", weihnachtstag_1: "Noel", weihnachtstag_2: "Noel'in ikinci günü" },
  };
  return t[language];
}

const pad = (n: number): string => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number): string => `${y}-${pad(m)}-${pad(d)}`;
const dayMs = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const isoOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
/** The calendar day `n` days after `iso`. */
export const addDays = (iso: string, n: number): string => isoOf(dayMs(iso) + n * 86_400_000);
/** 0 = Sunday … 6 = Saturday. */
export const weekday = (iso: string): number => new Date(dayMs(iso)).getUTCDay();

/** Easter Sunday of a Gregorian year (the anonymous Gregorian algorithm, Meeus/Jones/Butcher). */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

/** The holidays of § 30 Abs. 4 StVO in one year, in date order. */
export function banHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const fronleichnam = ["08", "09", "06", "05", "07", "10"];
  const reformation = ["12", "04", "02", "13", "03", "14", "15", "01", "16"];
  const allerheiligen = ["08", "09", "05", "07", "10"];
  const all: Holiday[] = [
    { date: ymd(year, 1, 1), key: "neujahr", lands: null },
    { date: addDays(easter, -2), key: "karfreitag", lands: null },
    { date: addDays(easter, 1), key: "ostermontag", lands: null },
    { date: ymd(year, 5, 1), key: "tag_der_arbeit", lands: null },
    { date: addDays(easter, 39), key: "christi_himmelfahrt", lands: null },
    { date: addDays(easter, 50), key: "pfingstmontag", lands: null },
    { date: addDays(easter, 60), key: "fronleichnam", lands: [...fronleichnam].sort() },
    { date: ymd(year, 10, 3), key: "tag_der_deutschen_einheit", lands: null },
    { date: ymd(year, 10, 31), key: "reformationstag", lands: [...reformation].sort() },
    { date: ymd(year, 11, 1), key: "allerheiligen", lands: [...allerheiligen].sort() },
    { date: ymd(year, 12, 25), key: "weihnachtstag_1", lands: null },
    { date: ymd(year, 12, 26), key: "weihnachtstag_2", lands: null },
  ];
  return all.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}

/** The Berlin calendar day and minute of the day of an instant. */
export function berlinClock(now: Date): { date: string; minute: number } {
  const p = Object.fromEntries(dateFormat("en-CA", { timeZone: BERLIN, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p["year"]}-${p["month"]}-${p["day"]}`, minute: Number(p["hour"]) * 60 + Number(p["minute"]) };
}

/** Berlin's UTC offset at an instant, in whole hours (1 in winter, 2 in summer): its wall clock read as UTC, less the instant. */
function offsetHours(ms: number): number {
  const p = Object.fromEntries(dateFormat("en-CA", { timeZone: BERLIN, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Math.round((Date.UTC(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"])) - ms) / 3_600_000);
}

/**
 * A Berlin wall-clock time on a day as ISO-8601 with its offset: "2026-11-29T22:00:00+01:00". The offset is read an
 * hour before the wall time taken as UTC, which is the instant itself in winter and an hour after it in summer:
 * on both changeover days that names the right side of the change for every hour that exists once.
 */
export function berlinIso(date: string, hour: number): string {
  const off = offsetHours(dayMs(date) + (hour - 1) * 3_600_000);
  return `${date}T${pad(hour)}:00:00+${pad(off)}:00`;
}

/** One ban day: the date, from and until (Berlin, with offset), whether it is today, and why. */
export type BanDay = {
  date: string; from: string; until: string; today: boolean; sunday: boolean;
  /** The § 30 Abs. 4 holidays of that day that hold where asked (nationwide, or in the asked Land). */
  holidays: readonly Holiday[];
  /** Null where the day bans everywhere (or in the asked Land); else the Länder codes it bans in. */
  lands: readonly string[] | null;
};

export type SummerSaturday = { date: string; from: string; until: string; today: boolean };

export type BanOutlook = {
  /** The asked Land's code, null for the nationwide answer. */
  land: string | null;
  /** The next day the ban holds everywhere (no Land asked) or in the asked Land; today while before 22:00. */
  next: BanDay;
  /** No Land asked: the Land-only holidays before `next`, each with its Länder. Empty with a Land. */
  landOnlyBefore: readonly BanDay[];
  /** A Ferienreiseverordnung Saturday before `next` (or today before 20:00). Searched only up to `next`: null means
   * none falls before it, not that no Saturday ban applies later (outside 1 July–31 August there is none). No
   * § 30 Abs. 4 holiday falls in July or August, so such a Saturday is always the eve of `next`. */
  summerSaturday: SummerSaturday | null;
};

const BAN_UNTIL_H = 22;
const SUMMER_FROM_H = 7;
const SUMMER_UNTIL_H = 20;

/** The ban days from `now` on, for Germany as a whole or for one Land (its two-digit code). */
export function lorryBanOutlook(now: Date, land?: string): BanOutlook {
  const clock = berlinClock(now);
  const landOnlyBefore: BanDay[] = [];
  let summerSaturday: SummerSaturday | null = null;
  // A year and a day: a Sunday comes within seven, so the loop never runs out.
  for (let n = 0; n <= 366; n++) {
    const date = addDays(clock.date, n);
    const today = n === 0;
    const month = Number(date.slice(5, 7));
    if (summerSaturday === null && weekday(date) === 6 && (month === 7 || month === 8) && !(today && clock.minute >= SUMMER_UNTIL_H * 60)) {
      summerSaturday = { date, from: berlinIso(date, SUMMER_FROM_H), until: berlinIso(date, SUMMER_UNTIL_H), today };
    }
    if (today && clock.minute >= BAN_UNTIL_H * 60) continue;
    const sunday = weekday(date) === 0;
    const hols = banHolidays(Number(date.slice(0, 4))).filter((h) => h.date === date);
    const holds = hols.filter((h) => h.lands === null || (land !== undefined && h.lands.includes(land)));
    const day = (holidays: readonly Holiday[], where: readonly string[] | null): BanDay => ({
      date, from: berlinIso(date, 0), until: berlinIso(date, BAN_UNTIL_H), today, sunday, holidays, lands: where,
    });
    if (sunday || holds.length > 0) {
      return { land: land ?? null, next: day(holds, null), landOnlyBefore, summerSaturday };
    }
    const landOnly = land === undefined ? hols.filter((h) => h.lands !== null) : [];
    if (landOnly.length > 0) landOnlyBefore.push(day(landOnly, [...new Set(landOnly.flatMap((h) => h.lands ?? []))].sort()));
  }
  throw new Error("no Sunday within a year");
}
