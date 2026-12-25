/**
 * What a publisher states about a coach place, a loading bay or an on-street bay beyond its kind: its own words, and the
 * rules of a bay with their times. Said as published: never read against the clock, so never "free now" or "allowed now".
 */
import type * as T from "../api/types.js";
import { pick, type Language } from "../presentation.js";
import type { RoadContextWords } from "./road-context-words.js";

/** The most characters of a publisher's words an answer quotes. */
const QUOTED_CHARS = 300;

/** The publisher's words, on one line and of a bounded length, with whether they were cut; null where it states none. */
function published(detail: string | null): { text: string; cut: boolean } | null {
  const text = detail?.trim().replace(/\s+/gu, " ") || null;
  if (text === null) return null;
  const chars = [...text];
  return chars.length <= QUOTED_CHARS ? { text, cut: false } : { text: `${chars.slice(0, QUOTED_CHARS).join("")} …`, cut: true };
}

/** Those words as data, and whether they were cut. */
export function publisherText(detail: string | null): { publisherText: string | null; publisherTextCut: boolean } {
  const p = published(detail);
  return { publisherText: p?.text ?? null, publisherTextCut: p?.cut ?? false };
}

/**
 * The publisher's words quoted as its own, and outside German named as German: they bind, so they are not translated. A
 * quote mark inside them is an apostrophe, so the quote ends where the words do; where they were cut, that is said.
 */
export function quoted(detail: string | null, language: Language): string | null {
  const p = published(detail);
  if (p === null) return null;
  const text = p.text.replace(/["„“”‟«»]/gu, "'");
  const cut = !p.cut ? "" : pick(language, {
    de: " (gekürzt; der Rest kann weitere Einschränkungen nennen)", en: " (cut; the rest may state further restrictions)", ru: " (сокращено; дальше могут быть другие ограничения)",
    bg: " (съкратено; в останалата част може да има още ограничения)", uk: " (скорочено; далі можуть бути інші обмеження)", ro: " (prescurtat; restul poate conține alte restricții)",
    tr: " (kısaltıldı; devamında başka kısıtlamalar olabilir)",
  });
  return pick(language, {
    de: `laut Herausgeber: „${text}“`, en: `the publisher's words, in German: "${text}"`, ru: `текст источника на немецком: «${text}»`,
    bg: `текст на източника на немски: „${text}“`, uk: `текст джерела німецькою: «${text}»`, ro: `textul sursei, în germană: „${text}”`, tr: `kaynağın Almanca metni: "${text}"`,
  }) + cut;
}

/** A loading bay's length, and that it is kept for vehicles without emissions (API 2.26.0's length_m, emission_free_only). */
export const loadingBayWords = (language: Language): { length: string; emissionFree: string } => pick(language, {
  de: { length: "{m} m lang", emissionFree: "nur für emissionsfreie Fahrzeuge" }, en: { length: "{m} m long", emissionFree: "only for zero-emission vehicles" },
  ru: { length: "длина {m} м", emissionFree: "только для автомобилей без выбросов" }, bg: { length: "дължина {m} м", emissionFree: "само за превозни средства без емисии" },
  uk: { length: "довжина {m} м", emissionFree: "лише для автомобілів без викидів" }, ro: { length: "lungime {m} m", emissionFree: "numai pentru vehicule fără emisii" },
  tr: { length: "{m} m uzunluğunda", emissionFree: "yalnızca emisyonsuz araçlar için" },
});

/**
 * What a list of on-street bays leaves out: a line names some bays of its street, and the API answers no bay whose first
 * rule bans or restricts stopping, is reserved for one person or is unclear. It does not say in which street it held one back.
 */
export const bayCoverage = (language: Language): string => pick(language, {
  de: "Jede Zeile gilt nur für einen Teil der Stellplätze ihrer Straße; für andere dort können strengere Regeln gelten. Stellplätze, deren erste Regel das Halten verbietet oder einschränkt, die einer bestimmten Person vorbehalten sind oder deren Regel ungeklärt ist, sind hier weder aufgeführt noch gezählt.",
  en: "Each line covers only some of the bays in its street; others there may have stricter rules. Bays whose first rule bans or restricts stopping, that are reserved for one person or whose rule is unresolved are neither listed nor counted here.",
  ru: "Каждая строка относится лишь к части мест на своей улице; для других мест там могут действовать более строгие правила. Места, где первое правило запрещает или ограничивает остановку, места, закреплённые за одним человеком, и места с неясным правилом здесь не указаны и не посчитаны.",
  bg: "Всеки ред важи само за част от местата на своята улица; за други места там може да важат по-строги правила. Места, чието първо правило забранява или ограничава спирането, места, запазени за един човек, и места с неизяснено правило не са посочени и не са преброени тук.",
  uk: "Кожен рядок стосується лише частини місць на своїй вулиці; для інших місць там можуть діяти суворіші правила. Місця, де перше правило забороняє або обмежує зупинку, місця, закріплені за однією людиною, та місця з нез'ясованим правилом тут не вказані й не пораховані.",
  ro: "Fiecare rând se referă doar la o parte din locurile de pe strada sa; pentru altele de acolo pot exista reguli mai stricte. Locurile a căror primă regulă interzice sau restricționează oprirea, cele rezervate unei singure persoane și cele cu regulă neclarificată nu sunt nici enumerate, nici numărate aici.",
  tr: "Her satır, caddesindeki park yerlerinin yalnızca bir kısmı için geçerlidir; oradaki diğerleri için daha sıkı kurallar olabilir. İlk kuralı durmayı yasaklayan veya kısıtlayan, tek bir kişiye ayrılmış ya da kuralı netleşmemiş yerler burada ne listelenir ne de sayılır.",
});

/** The days of the publisher's day codes, in the order of `DAY_CODES` below. */
const dayNames = (language: Language): readonly string[] => pick(language, {
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So", "Mo–Fr", "Mo–Sa", "täglich"], en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon–Fri", "Mon–Sat", "daily"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс", "Пн–Пт", "Пн–Сб", "ежедневно"], bg: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд", "Пн–Пт", "Пн–Сб", "всеки ден"],
  uk: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд", "Пн–Пт", "Пн–Сб", "щодня"], ro: ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du", "Lu–Vi", "Lu–Sâ", "zilnic"],
  tr: ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz", "Pzt–Cum", "Pzt–Cmt", "her gün"],
});

/** An hour of the code ("8", "12.30") as "08:00", "12:30"; null where it is none. */
function hour(s: string): string | null {
  const m = /^(\d{1,2})(?:[.:]([0-5]\d))?$/u.exec(s);
  const minutes = m?.[2] ?? "00";
  return m === null || Number(`${m[1]}.${minutes}`) > 24 ? null : `${m[1]!.padStart(2, "0")}:${minutes}`;
}

/** The windows of a code ("15:8_18;6:8_12") in words; null for a code that does not read as a whole, so no part of it is said alone. */
function windowsText(code: string, language: Language): string | null {
  const names = dayNames(language);
  // 1 to 7 one weekday, 15 Monday to Friday, 16 Monday to Saturday, 17 every day
  const DAY_CODES = ["1", "2", "3", "4", "5", "6", "7", "15", "16", "17"];
  const said = code.split(";").filter((part) => part.trim() !== "").map((part) => {
    const [, day = "", from = "", to = ""] = /^(\d+):([^_]+)_([^_]+)$/u.exec(part.trim()) ?? [];
    const name = names[DAY_CODES.indexOf(day)];
    const [a, b] = [hour(from), hour(to)];
    return name === undefined || a === null || b === null ? null : `${name} ${a}–${b}`;
  });
  return said.length === 0 || said.includes(null) ? null : said.join(", ");
}

const stated = (facts: T.ContextFacts, key: string): string | null => (typeof facts?.[key] === "string" && facts[key] !== "" ? facts[key] : null);

type Bay = { readonly variant: string | null; readonly facts: T.ContextFacts };

/** A bay's rule: its code of the times, those times to read, and whether there is a code that does not read. */
export type BayRule = { rule: string | null; publishedTimes: string | null; times: string | null; timesUnreadable: boolean };

/** A bay's rules in the publisher's order; the first is the bay's variant. Times stated without a rule are kept, their rule null. */
export function bayRules(x: Bay, language: Language): BayRule[] {
  const of = (rule: string | null, i: number): BayRule => {
    const publishedTimes = stated(x.facts, `when_${i}`);
    const times = publishedTimes === null ? null : windowsText(publishedTimes, language);
    return { rule, publishedTimes, times, timesUnreadable: publishedTimes !== null && times === null };
  };
  return [of(x.variant, 1), ...[2, 3].map((i) => of(stated(x.facts, `rule_${i}`), i)).filter((r) => r.rule !== null || r.publishedTimes !== null)];
}

/** Each rule in words with its times in brackets; times that do not read are said to exist. */
export const bayRulesText = (x: Bay, w: RoadContextWords, language: Language): string[] =>
  bayRules(x, language).map((r) => `${w.rule[r.rule ?? ""] ?? w.rule.other}${r.publishedTimes === null ? "" : ` (${r.times ?? w.times})`}`);

/** The vehicles a bay is kept for, as the publisher lists them; null where it names none. */
export const bayVehicles = (facts: T.ContextFacts): string[] | null => stated(facts, "vehicles")?.split(",") ?? null;

/** "only for …": those vehicles in words, one not known here as another vehicle, so the bay never reads as open to all. */
export function bayVehiclesText(facts: T.ContextFacts, language: Language): string | null {
  const vehicles = bayVehicles(facts);
  if (vehicles === null) return null;
  const { only, other, ...names } = pick<Readonly<Record<string, string>> & { only: string; other: string }>(language, {
    de: { only: "nur für {v}", cars: "Pkw", motorcycles: "Krafträder", buses: "Busse", other: "andere Fahrzeuge" },
    en: { only: "only for {v}", cars: "cars", motorcycles: "motorcycles", buses: "buses", other: "other vehicles" },
    ru: { only: "только для {v}", cars: "легковых автомобилей", motorcycles: "мотоциклов", buses: "автобусов", other: "других транспортных средств" },
    bg: { only: "само за {v}", cars: "леки автомобили", motorcycles: "мотоциклети", buses: "автобуси", other: "други превозни средства" },
    uk: { only: "лише для {v}", cars: "легкових автомобілів", motorcycles: "мотоциклів", buses: "автобусів", other: "інших транспортних засобів" },
    ro: { only: "doar pentru {v}", cars: "autoturisme", motorcycles: "motociclete", buses: "autobuze", other: "alte vehicule" },
    tr: { only: "yalnızca {v} için", cars: "otomobiller", motorcycles: "motosikletler", buses: "otobüsler", other: "diğer araçlar" },
  });
  return only.replace("{v}", [...new Set(vehicles.map((v) => names[v] ?? other))].join(", "));
}
