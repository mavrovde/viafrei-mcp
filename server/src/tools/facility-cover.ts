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

/** The levels ("1. UG", "EG") and the platforms ("1/2") the units' names say, each once, in their order. */
export function levelsNamed(facilities: readonly Facility[]): { levels: string[]; platforms: string[] } {
  const text = facilities.map((f) => f.position ?? "");
  const levels = text.flatMap((t) => [...t.matchAll(/(?<!\p{L})(?:(\d)\.\s?)?([UEO]G)(?!\p{L})/gu)].map((m) => (m[1] === undefined ? m[2]! : `${m[1]}. ${m[2]!}`)));
  const platforms = text.flatMap((t) => [...t.matchAll(/(?<!\p{L})Gl(?:eise?|\.)\s*(\d+\p{Ll}?(?:\s*(?:[/,+–-]|und)\s*\d+\p{Ll}?)*)/giu)].map((m) => m[1]!.replace(/\s+/gu, " ")));
  return { levels: [...new Set(levels)].sort(), platforms: [...new Set(platforms)].sort((a, b) => parseInt(a, 10) - parseInt(b, 10)) };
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
 * The levels sentence. A list cut at the limit speaks for its own entries only; a whole one adds that a level it does
 * not name is not known.
 */
export function levelsLine(language: Language, facilities: readonly Facility[], whole: boolean): string {
  const { levels, platforms } = levelsNamed(facilities);
  const tracks = platforms.length === 0 ? [] : [pick(language, { de: "Gleis", en: "platform", ru: "путь (Gleis)", bg: "коловоз (Gleis)", uk: "колія (Gleis)", ro: "linia (Gleis)", tr: "peron (Gleis)" }) + ` ${platforms.join(", ")}`];
  const named = [...levels.map((l) => levelWord(language, l)), ...tracks].join(", ");
  const said = named === ""
    ? pick(language, {
      de: "Ebene und Gleis nennen diese Einträge nicht.", en: "These entries name no level and no platform.", ru: "Уровень и путь в этих записях не указаны.",
      bg: "Тези записи не посочват ниво и коловоз.", uk: "Рівень і колію в цих записах не вказано.", ro: "Aceste înregistrări nu indică nivelul și linia.", tr: "Bu kayıtlar kat ve peron belirtmiyor.",
    })
    : pick(language, {
      de: `Ebenen und Gleise laut diesen Einträgen: ${named}.`, en: `Levels and platforms these entries name: ${named}.`, ru: `Уровни и пути по этим записям: ${named}.`,
      bg: `Нива и коловози според тези записи: ${named}.`, uk: `Рівні та колії за цими записами: ${named}.`, ro: `Niveluri și linii conform acestor înregistrări: ${named}.`, tr: `Bu kayıtlara göre katlar ve peronlar: ${named}.`,
    });
  if (!whole) return said;
  return `${said} ${pick(language, {
    de: "Ob eine hier nicht genannte Ebene, etwa ein S-Bahn-Tunnel, Anlagen hat, geht daraus nicht hervor.",
    en: "Whether a level not named here, such as an S-Bahn tunnel, has any is not known from them.",
    ru: "Есть ли оборудование на не названном здесь уровне, например в туннеле S-Bahn, из них не видно.",
    bg: "Дали има съоръжения на непосочено тук ниво, например в тунел на S-Bahn, от тях не личи.",
    uk: "Чи є обладнання на не названому тут рівні, наприклад у тунелі S-Bahn, з них не видно.",
    ro: "Dacă un nivel nenumit aici, de exemplu un tunel S-Bahn, are echipamente nu reiese din ele.",
    tr: "Burada belirtilmeyen bir katta, örneğin bir S-Bahn tünelinde, donanım olup olmadığı bunlardan anlaşılmıyor.",
  })}`;
}
