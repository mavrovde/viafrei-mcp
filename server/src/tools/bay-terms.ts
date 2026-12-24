/**
 * What a publisher states about a coach place, a loading bay or an on-street bay beyond its kind: its own words, and the
 * rules of a bay with their times. Said as published: never read against the clock, so never "free now" or "allowed now".
 */
import type * as T from "../api/types.js";
import { pick, type Language } from "../presentation.js";
import type { RoadContextWords } from "./road-context-words.js";

/** The publisher's words, on one line; null where it states none. */
export const publishedText = (detail: string | null): string | null => detail?.trim().replace(/\s+/gu, " ") || null;

/** The publisher's words quoted as its own, and outside German named as German: they bind, so they are not translated. */
export function quoted(detail: string | null, language: Language): string | null {
  const text = publishedText(detail);
  return text === null ? null : pick(language, {
    de: `laut Herausgeber: „${text}“`, en: `the publisher's words, in German: "${text}"`, ru: `текст источника на немецком: «${text}»`,
    bg: `текст на източника на немски: „${text}“`, uk: `текст джерела німецькою: «${text}»`, ro: `textul sursei, în germană: „${text}”`, tr: `kaynağın Almanca metni: "${text}"`,
  });
}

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

/** A bay's rules in the publisher's order, each with the code of its times; the first is the bay's variant. */
export function bayRules(x: Bay): { rule: string | null; publishedTimes: string | null }[] {
  const further = ["2", "3"].map((i) => ({ rule: stated(x.facts, `rule_${i}`), publishedTimes: stated(x.facts, `when_${i}`) }));
  return [{ rule: x.variant, publishedTimes: stated(x.facts, "when_1") }, ...further.filter((r) => r.rule !== null)];
}

/** Each rule in words with its times in brackets; times that do not read are said to exist. */
export const bayRulesText = (x: Bay, w: RoadContextWords, language: Language): string[] =>
  bayRules(x).map(({ rule, publishedTimes: code }) => `${w.rule[rule ?? ""] ?? w.rule.other}${code === null ? "" : ` (${windowsText(code, language) ?? w.times})`}`);

/** The vehicles a bay is kept for, as the publisher lists them; null where it names none. */
export const bayVehicles = (facts: T.ContextFacts): string[] | null => stated(facts, "vehicles")?.split(",") ?? null;

/** Those vehicles in words; a word not known here is left to the structured part. */
export function bayVehiclesText(facts: T.ContextFacts, language: Language): string | null {
  const names = pick<Readonly<Record<string, string>>>(language, {
    de: { cars: "Pkw", motorcycles: "Krafträder", buses: "Busse" }, en: { cars: "cars", motorcycles: "motorcycles", buses: "buses" },
    ru: { cars: "легковые", motorcycles: "мотоциклы", buses: "автобусы" }, bg: { cars: "леки автомобили", motorcycles: "мотоциклети", buses: "автобуси" },
    uk: { cars: "легкові", motorcycles: "мотоцикли", buses: "автобуси" }, ro: { cars: "autoturisme", motorcycles: "motociclete", buses: "autobuze" },
    tr: { cars: "otomobiller", motorcycles: "motosikletler", buses: "otobüsler" },
  });
  return bayVehicles(facts)?.map((v) => names[v]).filter((v) => v !== undefined).join(", ") || null;
}
