/**
 * What a station's lift answer covers, from the API's rows alone: whose lists it is counted from, and the levels and
 * platforms the units' own names say ("von UG zu Gleis 1/2"). The API states no level of a platform and no operator
 * asked in vain, so a level nobody names (an S-Bahn tunnel) is said to be not known, never "not there".
 */
import type { Attribution } from "../api/client.js";
import type * as T from "../api/types.js";
import { pick, type Language } from "../presentation.js";

type Facility = T.StationFacilitiesData["facilities"][number];

/** The operators beside DB whose units are listed, by their credit's publisher; empty where every unit is DB's. */
export function otherOperators(facilities: readonly Facility[], credits: readonly Attribution[]): string[] {
  const own = facilities.map((f) => f.sourceFamily).filter((x): x is string => x !== undefined && !/^(?:db_|openstation|fasta)/u.test(x));
  const named = own.map((family) => credits.find((a) => a.family === family)).map((a) => a?.publisher?.trim() || a?.text.trim());
  return [...new Set(named.filter((x): x is string => x !== undefined && x !== ""))];
}

/** The scope where another operator's units are listed: whose they are, DB's among them where it has any. */
export function operatorsLine(language: Language, facilities: readonly Facility[], others: readonly string[], credits: readonly Attribution[]): string {
  const db = facilities.some((f) => otherOperators([f], credits).length === 0);
  const who = [...(db ? ["DB"] : []), ...others].join(", ");
  return pick(language, {
    de: `Gezählt sind die Anlagen, die diese Betreiber für diesen Bahnhof melden: ${who}.`,
    en: `Counted are the facilities these operators report for this station: ${who}.`,
    ru: `Учтено оборудование, о котором для этого вокзала сообщают: ${who}.`,
    bg: `Преброени са съоръженията, които за тази гара съобщават: ${who}.`,
    uk: `Враховано обладнання, про яке для цього вокзалу повідомляють: ${who}.`,
    ro: `Sunt numărate echipamentele raportate pentru această gară de: ${who}.`,
    tr: `Bu istasyon için şu işletmecilerin bildirdiği donanımlar sayıldı: ${who}.`,
  });
}

/**
 * The levels and platforms the units' names say, each once: DB's abbreviations ("1. UG"), its words for a level, a
 * tunnel or a platform as they stand ("City-Tunnel", "Verteilerebene", "Querbahnsteig"), and the tracks ("1/2").
 */
export function levelsNamed(facilities: readonly Facility[]): { levels: string[]; words: string[]; platforms: string[] } {
  const text = facilities.map((f) => f.position ?? "");
  const all = (re: RegExp): RegExpMatchArray[] => text.flatMap((t) => [...t.matchAll(re)]);
  const levels = all(/(?<!\p{L})(?:(\d)\.\s?)?([UEO]G)(?!\p{L})/gu).map((m) => (m[1] === undefined ? m[2]! : `${m[1]}. ${m[2]!}`));
  const words = all(/(?<![\p{L}-])(?:\d\.\s?)?[\p{L}-]*(?:tunnel|ebene|geschoss)(?:\s-?\d+)?(?![\p{L}\d])|(?<![\p{L}-])[\p{L}-]*bahnsteig(?:\s\d+\p{Ll}?)?(?![\p{L}\d])(?!\s+Gl)/giu).map((m) => m[0]);
  const platforms = all(/(?<!\p{L})Gl(?:eise?|\.)\s*(\d+\p{Ll}?(?:\s*(?:[/,+–-]|und)\s*\d+\p{Ll}?)*)/giu).map((m) => m[1]!.replace(/\s+/gu, " "));
  return { levels: [...new Set(levels)].sort(), words: [...new Set(words)], platforms: [...new Set(platforms)].sort((a, b) => parseInt(a, 10) - parseInt(b, 10)) };
}

/** "Untergeschoss (UG)", "basement (1. UG)": DB's abbreviation beside the word. */
function levelWord(language: Language, level: string): string {
  const word = level.endsWith("UG")
    ? pick(language, { de: "Untergeschoss", en: "basement", ru: "подземный этаж", bg: "подземен етаж", uk: "підземний поверх", ro: "subsol", tr: "bodrum kat" })
    : level.endsWith("EG")
      ? pick(language, { de: "Erdgeschoss", en: "ground floor", ru: "уровень земли", bg: "приземен етаж", uk: "наземний поверх", ro: "parter", tr: "zemin kat" })
      : pick(language, { de: "Obergeschoss", en: "upper floor", ru: "верхний этаж", bg: "горен етаж", uk: "верхній поверх", ro: "etaj superior", tr: "üst kat" });
  return `${word} (${level})`;
}

/**
 * The levels sentence: what the names say, and nothing where none is recognised, since a name in free text may still
 * mean one. A list cut at the limit speaks for its own entries only; a whole one adds that a level its entries do not
 * name is not known (the S-Bahn tunnel as the example, unless they name a tunnel).
 */
export function levelsLine(language: Language, facilities: readonly Facility[], whole: boolean): string {
  const { levels, words, platforms } = levelsNamed(facilities);
  const tracks = platforms.length === 0 ? [] : [pick(language, { de: "Gleis", en: "platform", ru: "путь (Gleis)", bg: "коловоз (Gleis)", uk: "колія (Gleis)", ro: "linia (Gleis)", tr: "peron (Gleis)" }) + ` ${platforms.join(", ")}`];
  const named = [...levels.map((l) => levelWord(language, l)), ...words, ...tracks].join(", ");
  const said = named === "" ? [] : [pick(language, {
    de: `Ebenen und Gleise laut diesen Einträgen: ${named}.`, en: `Levels and platforms these entries name: ${named}.`, ru: `Уровни и пути по этим записям: ${named}.`,
    bg: `Нива и коловози според тези записи: ${named}.`, uk: `Рівні та колії за цими записами: ${named}.`, ro: `Niveluri și linii conform acestor înregistrări: ${named}.`, tr: `Bu kayıtlara göre katlar ve peronlar: ${named}.`,
  })];
  if (!whole) return said.join("");
  const example = words.some((w) => /tunnel/iu.test(w)) ? "" : pick(language, {
    de: ", etwa ein S-Bahn-Tunnel,", en: ", such as an S-Bahn tunnel,", ru: ", например в туннеле S-Bahn,", bg: ", например в тунел на S-Bahn,", uk: ", наприклад у тунелі S-Bahn,", ro: ", de exemplu un tunel S-Bahn,", tr: ", örneğin bir S-Bahn tünelinde,",
  });
  return [...said, pick(language, {
    de: `Ob eine Ebene, die diese Einträge nicht nennen${example === "" ? "," : example} Anlagen hat, geht daraus nicht hervor.`,
    en: `Whether a level these entries do not name${example} has any is not known from them.`,
    ru: `Есть ли оборудование на уровне, который эти записи не называют${example === "" ? "," : example} из них не видно.`,
    bg: `Дали има съоръжения на ниво, което тези записи не посочват${example === "" ? "," : example} от тях не личи.`,
    uk: `Чи є обладнання на рівні, якого ці записи не називають${example === "" ? "," : example} з них не видно.`,
    ro: `Dacă un nivel pe care aceste înregistrări nu îl numesc${example} are echipamente nu reiese din ele.`,
    tr: `Bu kayıtların belirtmediği bir katta${example} donanım olup olmadığı bunlardan anlaşılmıyor.`,
  })].join(" ");
}
