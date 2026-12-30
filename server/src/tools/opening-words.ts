/**
 * Opening hours in words, one place for every tool that says them (car parks, filling and hydrogen stations, a station's
 * desks): the state now with its end ("open until 22:00", "closed, opens at 06:00"), the week ("Mo–Fr 06:00–22:00"), the
 * exceptions. The state is the API's; one it does not know, or whose end has passed since, is never said as open.
 */
import type * as T from "../api/types.js";
import { excerpt, pick, sameBerlinDay, standTime, type Language } from "../presentation.js";
import { wordOf } from "./closed-list.js";

/** The hours of one day of the week, or of "publicholidays". */
export type DayHours = { readonly day: string; readonly from: string; readonly to: string };

const DAY_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "publicholidays"] as const;
function DAY_WORDS(): Readonly<Record<Language, Readonly<Record<string, string>>>> {
  return {
    de: { monday: "Mo", tuesday: "Di", wednesday: "Mi", thursday: "Do", friday: "Fr", saturday: "Sa", sunday: "So", publicholidays: "Feiertage" },
    en: { monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat", sunday: "Sun", publicholidays: "public holidays" },
    ru: { monday: "Пн", tuesday: "Вт", wednesday: "Ср", thursday: "Чт", friday: "Пт", saturday: "Сб", sunday: "Вс", publicholidays: "праздники" },
    bg: { monday: "Пн", tuesday: "Вт", wednesday: "Ср", thursday: "Чт", friday: "Пт", saturday: "Сб", sunday: "Нд", publicholidays: "празници" },
    uk: { monday: "Пн", tuesday: "Вт", wednesday: "Ср", thursday: "Чт", friday: "Пт", saturday: "Сб", sunday: "Нд", publicholidays: "святкові дні" },
    ro: { monday: "Lu", tuesday: "Ma", wednesday: "Mi", thursday: "Jo", friday: "Vi", saturday: "Sâ", sunday: "Du", publicholidays: "sărbători legale" },
    tr: { monday: "Pzt", tuesday: "Sal", wednesday: "Çar", thursday: "Per", friday: "Cum", saturday: "Cmt", sunday: "Paz", publicholidays: "resmî tatiller" },
  };
}

/** The periods of a week as one line, consecutive weekdays with the same hours folded ("Mo–Fr 06:00–22:00"). */
export function weekText(opening: readonly DayHours[], language: Language): string {
  const order = DAY_ORDER as readonly string[];
  const byDay = new Map<string, string[]>();
  for (const p of opening) byDay.set(p.day, [...(byDay.get(p.day) ?? []), `${p.from}–${p.to}`]);
  const days = [...DAY_ORDER.filter((d) => byDay.has(d)), ...[...byDay.keys()].filter((d) => !order.includes(d))];
  const word = (d: string): string => DAY_WORDS()[language][d] ?? d;
  const groups: { first: string; last: string; hours: string }[] = [];
  for (const d of days) {
    const hours = (byDay.get(d) ?? []).sort().join(", ");
    const prev = groups[groups.length - 1];
    const idx = order.indexOf(d);
    if (prev !== undefined && idx > 0 && idx < 7 && order.indexOf(prev.last) === idx - 1 && prev.hours === hours) prev.last = d;
    else groups.push({ first: d, last: d, hours });
  }
  return groups.map((g) => `${g.first === g.last ? word(g.first) : `${word(g.first)}–${word(g.last)}`} ${g.hours}`).join(", ");
}

const openWord = (language: Language): string => pick(language, { de: "offen", en: "open", ru: "открыто", bg: "отворено", uk: "відчинено", ro: "deschis", tr: "açık" });
const closedWord = (language: Language): string => pick(language, { de: "geschlossen", en: "closed", ru: "закрыто", bg: "затворено", uk: "зачинено", ro: "închis", tr: "kapalı" });
export const openAllDay = (language: Language): string => pick(language, { de: "durchgehend offen", en: "open 24 h", ru: "круглосуточно", bg: "денонощно", uk: "цілодобово", ro: "deschis non-stop", tr: "24 saat açık" });

/** The state now: "open until 22:00", "closed, opens at 06:00", "open 24 h"; undefined where it is not known. */
export function openingNow(o: T.OpeningFacts, language: Language, now: Date): string | undefined {
  const state = o.openingState;
  if (state !== "open" && state !== "closed") return undefined;
  const until = (state === "open" ? o.openUntil : o.opensAt) ?? null;
  if (until === null) return state === "closed" ? closedWord(language) : o.openingHours?.alwaysOpen === true ? openAllDay(language) : openWord(language);
  // The state held up to that moment only: said later, it would tell a closed place as open.
  if (Date.parse(until) <= now.getTime()) return undefined;
  const t = standTime(until, language, now);
  if (state === "open") return pick(language, { de: `offen bis ${t}`, en: `open until ${t}`, ru: `открыто до ${t}`, bg: `отворено до ${t}`, uk: `відчинено до ${t}`, ro: `deschis până la ${t}`, tr: `${t} saatine kadar açık` });
  const opens = sameBerlinDay(new Date(until), now)
    ? pick(language, { de: `öffnet um ${t}`, en: `opens at ${t}`, ru: `откроется в ${t}`, bg: `отваря в ${t}`, uk: `відчиниться о ${t}`, ro: `se deschide la ${t}`, tr: `açılış ${t}` })
    : pick(language, { de: `öffnet am ${t}`, en: `opens ${t}`, ru: `откроется ${t}`, bg: `отваря на ${t}`, uk: `відчиниться ${t}`, ro: `se deschide pe ${t}`, tr: `açılış ${t}` });
  return `${closedWord(language)}, ${opens}`;
}

/** A publisher's own words, mostly German, in one line: quoted where the answer is in another language. Undefined for none. */
export function publisherWords(text: string | null | undefined, language: Language): string | undefined {
  const said = excerpt(text ?? "");
  return said === "" ? undefined : language === "de" ? said : `"${said}"`;
}

/** The hours of the week, whatever holds now; undefined where none are stated. */
function weekOf(h: T.OpeningHours, language: Language): string | undefined {
  if (h.alwaysOpen === true) return pick(language, { de: "rund um die Uhr", en: "around the clock", ru: "круглосуточно", bg: "денонощно", uk: "цілодобово", ro: "non-stop", tr: "24 saat" });
  const days = (h.times ?? []).flatMap((t) => [...t.weekdays, ...(t.publicHolidays ? ["publicholidays"] : [])].map((day) => ({ day, from: t.from, to: t.to })));
  const week = days.length > 0 ? weekText(days, language) : publisherWords(h.text, language);
  if (week === undefined || h.publicHolidays !== "closed") return week;
  return `${week}, ${pick(language, { de: "an Feiertagen geschlossen", en: "closed on public holidays", ru: "в праздники закрыто", bg: "затворено на празници", uk: "у святкові дні зачинено", ro: "închis de sărbătorile legale", tr: "resmî tatillerde kapalı" })}`;
}

/** The published exceptions said in a line; the rest are in the structured result. */
const EXCEPTIONS_SAID = 2;

/** "exception: closed 2026-12-31 14:00 – 2027-01-01 06:00"; one that could not be read in its publisher's words. */
function exceptionsText(h: T.OpeningHours, language: Language, now: Date): string | undefined {
  const said = h.exceptions.slice(0, EXCEPTIONS_SAID).flatMap((e) => {
    const word = wordOf({ true: openWord(language), false: closedWord(language) }, String(e.open));
    if (word !== undefined && e.from !== null && e.to !== null) return [`${word} ${standTime(e.from, language, now)} – ${standTime(e.to, language, now)}`];
    return publisherWords(e.text, language) ?? [];
  });
  return said.length === 0 ? undefined : `${pick(language, { de: "Ausnahme", en: "exception", ru: "исключение", bg: "изключение", uk: "виняток", ro: "excepție", tr: "istisna" })}: ${said.join(", ")}`;
}

/**
 * The state now with the week beside it: "open until 22:00 (Mon–Fri 06:00–22:00)". Hours whose state now is not known
 * are said with that; where nothing is stated, nothing is said (undefined).
 */
export function openingSaid(o: T.OpeningFacts, language: Language, now: Date): string | undefined {
  const state = openingNow(o, language, now);
  const hours = o.openingHours ?? null;
  const week = hours === null ? undefined : weekOf(hours, language);
  if (hours === null || week === undefined) return state;
  const exceptions = exceptionsText(hours, language, now);
  const beside = hours.alwaysOpen === true ? pick(language, { de: `sonst ${week}`, en: `otherwise ${week}`, ru: `в остальное время ${week}`, bg: `иначе ${week}`, uk: `в інший час ${week}`, ro: `în rest ${week}`, tr: `diğer zamanlarda ${week}` }) : week;
  const main = state === undefined
    ? pick(language, { de: `Öffnungszeiten ${week}, ob jetzt offen ist, ist nicht bekannt`, en: `opening hours ${week}, whether it is open now is not known`, ru: `часы работы ${week}, открыто ли сейчас, неизвестно`, bg: `работно време ${week}, дали е отворено сега, не е известно`, uk: `години роботи ${week}, чи відчинено зараз, невідомо`, ro: `program ${week}, nu se știe dacă este deschis acum`, tr: `çalışma saatleri ${week}, şu anda açık olup olmadığı bilinmiyor` })
    : state === openAllDay(language) ? state : `${state} (${beside})`;
  return exceptions === undefined ? main : `${main}; ${exceptions}`;
}
