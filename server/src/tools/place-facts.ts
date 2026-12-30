/**
 * What a place states of itself, in words, one formatter for every kind of place (car parks, shops, restaurants, doctors,
 * hotels, filling and charging stations …). The words and which facts lead for which kind are data
 * (catalogue/fact-words.json): a new word or kind is a row there. In a list a place says whether one can go there now and
 * what helps to choose; one place alone says all it states. What is not stated is left out, and so is a name or a word not
 * known here: never read as the harmless one, never said as a code. The structured result holds everything (factsData).
 */
import { readFileSync } from "node:fs";
import type * as T from "../api/types.js";
import { addressLine, berlinDay, decimalMark, excerpt, groupedCount, localDay, localeOf, pick, roDe, type Language, type Words } from "../presentation.js";
import { ruleData, ruleText, vehiclesText } from "./car-park-words.js";
import { wordOf } from "./closed-list.js";
import { openingNow, openingSaid, publisherWords } from "./opening-words.js";
import { poiCategoryWord } from "./osm-words.js";

type Table = Readonly<Record<string, Words>>;
type Same = Readonly<Record<string, string>>;
type Group = { readonly now: readonly string[]; readonly choose: readonly string[]; readonly kinds?: readonly string[]; readonly categories?: readonly string[] };
const DATA = JSON.parse(readFileSync(new URL("../../catalogue/fact-words.json", import.meta.url), "utf8")) as {
  names: Table; values: Table; words: Readonly<Record<string, Table>>; phrases: Table; same: Readonly<Record<string, Same>>; countries: Same; fixed: { fuels: Same; payment: Same };
  vehicles: Same; numbers: readonly string[]; texts: readonly string[]; groups: Readonly<Record<string, Group>>;
};

const nameOf = (fact: string, language: Language): string | undefined => wordOf(DATA.names, fact)?.[language];
const phrase = (key: string, language: Language): string => DATA.phrases[key]![language];

/** The group of kinds a place belongs to: by OpenStreetMap's value ("amenity=pharmacy", or a category and a value), else by its category. */
export function groupOf(kind: string | null | undefined, category: string | null = null): string {
  const said = kind ?? "";
  const at = said.indexOf("=");
  const [tag, value] = at < 0 ? [category ?? "", said] : [said.slice(0, at), said.slice(at + 1)];
  const groups = Object.entries(DATA.groups);
  // A shop of any word is a shop.
  const byValue = tag === "shop" ? undefined : groups.find(([, g]) => g.kinds?.includes(value));
  return (byValue ?? groups.find(([, g]) => g.categories?.includes(tag)))?.[0] ?? "other";
}

/** "13 h", "1 h 30 min", "3 days": whole days from two on. */
function spanText(minutes: number, language: Language): string {
  const days = minutes / 1440;
  if (days >= 2 && Number.isInteger(days)) return pick(language, { de: `${days} Tage`, en: `${days} days`, ru: `${days} дн.`, bg: `${days} дни`, uk: `${days} дн.`, ro: `${days} ${roDe(days)}zile`, tr: `${days} gün` });
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  const [hour, minute] = pick(language, { de: ["h", "min"], en: ["h", "min"], ru: ["ч", "мин"], bg: ["ч", "мин"], uk: ["год", "хв"], ro: ["h", "min"], tr: ["sa", "dk"] });
  return [...(h === 0 ? [] : [`${h} ${hour}`]), ...(min === 0 ? [] : [`${min} ${minute}`])].join(" ");
}

const freeWord = (language: Language): string => pick(language, { de: "kostenlos", en: "free of charge", ru: "бесплатно", bg: "безплатно", uk: "безкоштовно", ro: "gratuit", tr: "ücretsiz" });
const paidWord = (language: Language): string => pick(language, { de: "gebührenpflichtig", en: "a fee is charged", ru: "платно", bg: "платено", uk: "платно", ro: "cu plată", tr: "ücretli" });

/** A stay as a condition names it: "for a stay under 2 h". */
function stayCondition(sign: string, span: string, language: Language): string {
  const how = wordOf<Words>({
    "<": { de: "unter", en: "under", ru: "меньше", bg: "под", uk: "менше", ro: "sub", tr: "altında" },
    "<=": { de: "bis", en: "up to", ru: "до", bg: "до", uk: "до", ro: "până la", tr: "en fazla" },
    ">": { de: "über", en: "over", ru: "больше", bg: "над", uk: "більше", ro: "peste", tr: "üzerinde" },
    ">=": { de: "ab", en: "from", ru: "от", bg: "от", uk: "від", ro: "de la", tr: "en az" },
  }, sign)![language];
  const text = language === "tr" && !sign.endsWith("=") ? `${span} ${how}` : `${how} ${span}`;
  return `${phrase("stay", language)} ${text}`;
}

/**
 * A condition in OpenStreetMap's notation, "no @ (stay < 2 hours)", with its word and a stated length of stay in ours:
 * "free of charge: length of stay under 2 h". Any other condition stands as stated; the whole does where a word is not known.
 */
export function conditionText(stated: string, word: (value: string) => string | undefined, language: Language): string | undefined {
  const text = stated.replace(/\s+/gu, " ").trim();
  const parts = [...text.matchAll(/([a-z_]+) ?@ ?(?:\(([^()]+)\)|([^;()]+))(?:; ?|$)/gu)];
  const said = parts.map(([, value = "", inside, plain]) => {
    const when = (inside ?? plain ?? "").trim();
    const [, sign = "", n = "", unit = ""] = /^stay ?([<>]=?) ?(\d{1,4}) ?([mhd])[a-z]*$/u.exec(when) ?? [];
    const name = word(value);
    return name === undefined ? undefined : `${name}: ${sign === "" ? publisherWords(when, language) ?? "" : stayCondition(sign, spanText(Number(n) * (unit === "m" ? 1 : unit === "h" ? 60 : 1440), language), language)}`;
  });
  const whole = parts.length > 0 && parts.map(([p]) => p).join("") === text && !said.includes(undefined);
  return whole ? said.join(", ") : publisherWords(text, language);
}

function feeText(fee: T.ParkingFee, language: Language): string | undefined {
  const condition = fee.condition == null ? undefined : conditionText(fee.condition, (v) => (v === "yes" ? paidWord(language) : v === "no" ? freeWord(language) : undefined), language);
  const beside = (said: string | undefined): string | undefined => (condition === undefined ? said : said === undefined ? condition : `${said}, ${condition}`);
  if (fee.charged === false) return beside(freeWord(language));
  const words = fee.text === (fee.condition ?? "") ? undefined : publisherWords(fee.text, language);
  const hours = publisherWords(fee.hours, language);
  const due = hours === undefined ? undefined : pick(language, { de: `gebührenpflichtig ${hours}`, en: `a fee is due ${hours}`, ru: `плата взимается ${hours}`, bg: `такса се дължи ${hours}`, uk: `плата стягується ${hours}`, ro: `taxa se plătește ${hours}`, tr: `ücretli saatler ${hours}` });
  if (words === undefined) return beside(due ?? (fee.charged === true ? paidWord(language) : undefined));
  return beside(`${pick(language, { de: "Gebühr", en: "fee", ru: "плата", bg: "такса", uk: "плата", ro: "taxă", tr: "ücret" })}: ${words}${due === undefined ? "" : ` (${due})`}`);
}

function stayText(stay: T.ParkingStay, language: Language): string | undefined {
  if (stay.unlimited) return pick(language, { de: "Parkdauer unbegrenzt", en: "no limit on the stay", ru: "время стоянки не ограничено", bg: "без ограничение на престоя", uk: "час стоянки не обмежено", ro: "durată de parcare nelimitată", tr: "park süresi sınırsız" });
  const most = stay.minutes === null || stay.minutes <= 0 ? publisherWords(stay.text, language) : spanText(stay.minutes, language);
  return most === undefined ? undefined : pick(language, { de: `Höchstparkdauer ${most}`, en: `longest stay ${most}`, ru: `стоянка не дольше ${most}`, bg: `най-дълъг престой ${most}`, uk: `стоянка не довше ${most}`, ro: `durata maximă ${most}`, tr: `en uzun park süresi ${most}` });
}

function disabledText(n: number, language: Language): string {
  if (n === 0) return pick(language, { de: "keine Behindertenstellplätze", en: "no spaces for disabled people", ru: "мест для людей с инвалидностью нет", bg: "няма места за хора с увреждания", uk: "місць для людей з інвалідністю немає", ro: "fără locuri pentru persoane cu dizabilități", tr: "engelliler için yer yok" });
  return pick(language, { de: `Behindertenstellplätze: ${n}`, en: `spaces for disabled people: ${n}`, ru: `мест для людей с инвалидностью: ${n}`, bg: `места за хора с увреждания: ${n}`, uk: `місць для людей з інвалідністю: ${n}`, ro: `locuri pentru persoane cu dizabilități: ${n}`, tr: `engelliler için yer: ${n}` });
}

const listed = (words: readonly string[]): string => [...new Set(words)].join(", ");
const same = (fact: string, word: string): string => wordOf(DATA.same[fact] ?? {}, word) ?? word;

/** The kitchen: a country's by the country's name, any other by its word. */
function cuisineText(values: readonly string[], language: Language): string | undefined {
  const words = values.flatMap((v) => {
    const country = wordOf(DATA.countries, v);
    return (country === undefined ? wordOf(DATA.words["cuisine"]!, same("cuisine", v))?.[language] : new Intl.DisplayNames([localeOf(language)], { type: "region" }).of(country)) ?? [];
  });
  return words.length === 0 ? undefined : listed(words);
}

/** The means of payment; one not known here is another one, as the contract asks. */
function meansText(means: readonly string[], language: Language): string {
  const words = DATA.words["payment"]!;
  return listed(means.map((m) => wordOf(DATA.fixed.payment, m) ?? wordOf(words, m)?.[language] ?? words["other"]![language]));
}
function paymentText(p: T.Payment, language: Language): string | undefined {
  const said = [...(p.accepted.length === 0 ? [] : [meansText(p.accepted, language)]), ...(p.refused.length === 0 ? [] : [phrase("refused", language).replace("{list}", () => meansText(p.refused, language))])];
  return said.length === 0 ? undefined : `${nameOf("payment", language)!}: ${said.join(", ")}`;
}

type Flag = "yes" | "only" | "limited" | "no";
type Said = { readonly flag: Flag } | { readonly text: string } | undefined;
const accessFlag = (word: string): Flag | undefined => (["yes", "designated", "permissive"].includes(word) ? "yes" : word === "no" ? "no" : undefined);

/** What one of the further facts says; undefined where there is no word for it. */
function moreSaid(fact: string, value: unknown, language: Language): Said {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const words = String(value).split(";").map((w) => w.trim()).filter((w) => w !== "");
  const first = words[0];
  if (first === undefined) return undefined;
  if (DATA.numbers.includes(fact)) return /^\d{1,5}$/u.test(first) ? { text: groupedCount(Number(first), language) } : undefined;
  if (DATA.texts.includes(fact)) {
    const text = fact === "access_condition" ? conditionText(String(value), (v) => { const flag = accessFlag(v); return flag === undefined ? undefined : DATA.values[flag]![language]; }, language)
      : fact === "kitchen_hours" ? publisherWords(String(value), language) : excerpt(String(value));
    return text === undefined ? undefined : { text };
  }
  if (fact === "motorcycle" || fact === "caravan" || wordOf(DATA.vehicles, fact) !== undefined) {
    const flag = accessFlag(first);
    return flag === undefined ? undefined : { flag };
  }
  const list = DATA.words[fact];
  if (list !== undefined) {
    const fixed = fact === "fuels" ? DATA.fixed.fuels : {};
    const known = words.flatMap((w) => wordOf(fixed, w) ?? wordOf(list, same(fact, w))?.[language] ?? []);
    return known.length === 0 ? undefined : { text: listed(known) };
  }
  // A shop in a place of another kind is one, whatever it sells.
  const said = fact === "shop" && first !== "no" ? "yes" : same(fact, first);
  if (said === "yes" || said === "only" || said === "limited" || said === "no") return { flag: said };
  // "Made for wheelchairs" is a word of the place's own access alone.
  const word = said === "designated" ? undefined : wordOf(DATA.values, said)?.[language];
  return word === undefined ? undefined : { text: word };
}

/** A fact in few words; undefined where it is not stated or there is no word for it. A plain "no" is said only where all is. */
function factText(p: T.PlaceFacts, fact: string, language: Language, now: Date): string | undefined {
  switch (fact) {
    case "open": return openingNow(p, language, now) ?? openingSaid(p, language, now);
    case "fee": return p.fee == null ? undefined : feeText(p.fee, language);
    case "maxStay": return p.maxStay == null ? undefined : stayText(p.maxStay, language);
    case "maxHeight": return p.maxHeight == null ? undefined
      : `${nameOf(fact, language)!}: ${p.maxHeight.centimetres === null ? phrase("unlimited", language) : `${(p.maxHeight.centimetres / 100).toFixed(2).replace(".", decimalMark(language))} m`}`;
    case "spaces": return p.capacityTotal == null ? undefined : `${phrase("spaces", language)}: ${groupedCount(p.capacityTotal, language)}`;
    case "bays": return p.capacityDisabled == null ? undefined : disabledText(p.capacityDisabled, language);
    case "payment": return p.payment == null ? undefined : paymentText(p.payment, language);
    case "wheelchair": {
      const word = ["yes", "limited", "no", "designated"].includes(p.wheelchair ?? "") ? DATA.values[p.wheelchair!]![language] : undefined;
      return word === undefined ? undefined : `${nameOf(fact, language)!}: ${word}`;
    }
    case "cuisine": {
      const kitchens = cuisineText(p.cuisine ?? [], language);
      return kitchens === undefined ? undefined : `${nameOf(fact, language)!}: ${kitchens}`;
    }
    case "brand": case "operator": case "phone": case "website": {
      const text = excerpt(p[fact] ?? "", 200);
      return text === "" ? undefined : `${nameOf(fact, language)!}: ${text}`;
    }
    default: {
      const name = nameOf(fact, language);
      const said = moreSaid(fact, p.moreFacts?.[fact], language);
      if (said === undefined || name === undefined) return undefined;
      if ("text" in said) return `${name}: ${said.text}`;
      return said.flag === "yes" ? name : said.flag === "no" ? undefined : `${name}: ${DATA.values[said.flag]![language]}`;
    }
  }
}

const OLD_YEARS = 3;
/** "Details as of 01.03.2015" for a statement older than three years; undefined for a younger one or one without a day. */
function oldText(statedOn: string | null | undefined, language: Language, now: Date): string | undefined {
  if (statedOn == null || !/^\d{4}-\d{2}-\d{2}/u.test(statedOn)) return undefined;
  const day = statedOn.slice(0, 10), today = berlinDay(now);
  if (day >= `${Number(today.slice(0, 4)) - OLD_YEARS}${today.slice(4)}`) return undefined;
  return `${phrase("updated", language)}: ${language === "en" ? day : localDay(`${day}T12:00:00Z`, language, true)}`;
}

/** The facts that stand after the ones of a kind's lines, where all is said. */
const REST = ["open", "fee", "maxStay", "maxHeight", "spaces", "bays", "wheelchair", "payment", "cuisine", "brand", "operator"];

/** Every further fact not said yet: those with a value of their own, those there are, the vehicles, then what there is not. */
function moreTexts(p: T.PlaceFacts, said: ReadonlySet<string>, language: Language, now: Date): string[] {
  const facts = Object.entries(p.moreFacts ?? {}).filter(([fact]) => !said.has(fact)).map(([fact, value]) => ({ fact, said: moreSaid(fact, value, language) }));
  const vehicles = (flag: Flag): string[] => facts.flatMap((f) => { const v = wordOf(DATA.vehicles, f.fact); return v !== undefined && f.said !== undefined && "flag" in f.said && f.said.flag === flag ? [v] : []; });
  const not = Object.entries(p.moreFacts ?? {}).flatMap(([fact, value]) => { const s = moreSaid(fact, value, language); return s !== undefined && "flag" in s && s.flag === "no" ? nameOf(fact, language) ?? [] : []; });
  return [
    ...facts.flatMap(({ fact }) => factText(p, fact, language, now) ?? []),
    ...(vehicles("yes").length === 0 ? [] : [vehiclesText("also", vehicles("yes"), language)]),
    ...(vehicles("no").length === 0 ? [] : [vehiclesText("not", vehicles("no"), language)]),
    ...(not.length === 0 ? [] : [`${DATA.values["no"]![language]}: ${listed(not)}`]),
  ];
}

export type Telling = {
  /** What the place is: "amenity=pharmacy", or OpenStreetMap's value with its category. */
  readonly kind: string | null; readonly category?: string | null;
  /** One place alone says all it states; one of a list what leads for its kind. */
  readonly whole: boolean;
  /** Facts the line says already. */
  readonly said?: readonly string[];
};

/** What the place states, a piece each, in the order one asks: can I go now and may I, what helps to choose, then the rest. */
export function placeFacts(p: T.PlaceFacts, how: Telling, language: Language, now: Date): string[] {
  const { now: first, choose } = DATA.groups[groupOf(how.kind, how.category ?? null)]!;
  const skip = new Set(how.said ?? []);
  const lead = [...new Set([...first, ...choose, ...(how.whole ? REST : [])])].filter((fact) => !skip.has(fact));
  const texts = lead.flatMap((fact) => (how.whole && fact === "open" ? openingSaid(p, language, now) : factText(p, fact, language, now)) ?? []);
  const rest = !how.whole ? [] : [...moreTexts(p, new Set([...lead, ...skip]), language, now), ...["phone", "website"].flatMap((fact) => factText(p, fact, language, now) ?? [])];
  const all = [...texts, ...rest];
  const old = all.length === 0 ? undefined : oldText(p.factsStatedOn, language, now);
  return old === undefined ? all : [...all, old];
}

/** What a line says of a place already, with what it states after it: "0.3 km; open until 20:00; cuisine: pizza". */
export const withFacts = (said: string, facts: readonly string[]): string => [said, ...facts].join("; ");

/** What the publisher of a car park states of it, in one line, with its address and note. Null where nothing. */
export function siteFacts(p: T.ParkingFacts, language: Language, now: Date, whole = false): string | null {
  const note = publisherWords(p.note, language);
  const lead = ["fee", "maxStay", "maxHeight", "bays", "wheelchair"];
  const facts = [
    openingSaid(p, language, now), ...lead.map((fact) => factText(p, fact, language, now)),
    addressLine(p.address) ?? excerpt(p.addressText ?? ""),
    note === undefined ? undefined : pick(language, { de: `Hinweis: ${note}`, en: `note: ${note}`, ru: `примечание: ${note}`, bg: `бележка: ${note}`, uk: `примітка: ${note}`, ro: `notă: ${note}`, tr: `not: ${note}` }),
    ...(whole ? [factText(p, "payment", language, now), ...moreTexts(p, new Set(), language, now), factText(p, "phone", language, now), factText(p, "website", language, now)] : []),
  ].filter((x): x is string => x !== undefined && x !== "");
  const old = facts.length === 0 ? undefined : oldText(p.factsStatedOn, language, now);
  return facts.length === 0 ? null : [...facts, ...(old === undefined ? [] : [old])].join("; ");
}

/** Every fact as the API states it (null: not stated); no key a release before states nothing of. */
export function factsData(p: T.ParkingFacts): Record<string, unknown> {
  const keys = [
    "openingState", "openUntil", "opensAt", "openingHours", "fee", "maxStay", "maxHeight", "note", "address", "addressText", "capacityTotal", "capacityDisabled", "wheelchair", "payment", "cuisine", "brand", "operator",
    "phone", "website", "moreFacts", "factsStatedOn", "factsUpdatedAt", "factsReadAt",
  ] as const;
  // An older API states the operator or the brand of a place too: they alone are no facts of this kind.
  if (p.openingState === undefined && p.moreFacts === undefined) return {};
  return Object.fromEntries(keys.flatMap((k) => (p[k] === undefined ? [] : [[k, p[k]]])));
}

/** "Car park near Marktweg" for one without a name whose street, or the next one, is known; undefined where neither is. */
export function nearStreetName(p: { readonly nearStreet?: string | null }, language: Language): string | undefined {
  const street = p.nearStreet?.trim() ?? "";
  return street === "" ? undefined : phrase("near", language).replace("{street}", () => street);
}

/** What a place of interest is, on a car park who may park there, and what it states: the pieces beside its name in a line of its own. */
export function poiSaid(p: T.Poi, whole: boolean, language: Language, now: Date): string[] {
  const rule = p.kind === "parking" ? ruleText(p, language) : null;
  return [poiCategoryWord(p.category, p.kind ?? "", language), ...(rule === null ? [] : [rule]), ...poiFacts(p, whole, language, now)];
}

/** What a place of interest states of itself; its brand is no news where it is its name. */
export const poiFacts = (p: T.Poi, whole: boolean, language: Language, now: Date): string[] =>
  placeFacts(p, { kind: p.kind, category: p.category, whole, said: ["brand"] }, language, now);

/** The same as data. */
export const poiData = (p: T.Poi): Record<string, unknown> => ({ ...(p.kind === "parking" ? ruleData(p) : {}), ...(p.nearStreet == null ? {} : { nearStreet: p.nearStreet }), ...factsData(p) });
