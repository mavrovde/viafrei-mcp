/**
 * What a place states of itself, in words, one formatter for every kind of place (car parks, shops, restaurants, doctors,
 * hotels, filling and charging stations …). The words and which facts lead for which kind are data
 * (catalogue/fact-words.json): a new word or kind is a row there. In a list a place says whether one can go there now and
 * what helps to choose; one place alone says all it states. What is not stated is left out, and so is a name or a word not
 * known here: never read as the harmless one, never said as a code. The structured result holds everything (factsData).
 */
import type * as T from "../api/types.js";
import { addressLine, berlinDay, decimalMark, excerpt, groupedCount, localDay, localeOf, pick, roDe, type Language, type Words } from "../presentation.js";
import { ruleData, ruleText, vehiclesText } from "./car-park-words.js";
import { wordOf } from "./closed-list.js";
import { FACT_WORDS } from "./fact-words.js";
import { openingNow, openingSaid, publisherWords } from "./opening-words.js";
import { operatorMark, ownName, saidInName } from "./place-name.js";
import { poiCategoryWord } from "./osm-words.js";
import { displayNames, numberFormat } from "../formatters.js";

const DATA = FACT_WORDS;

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

/** A stated length of stay, "2 hours", "1 month"; undefined for a unit not known here or none at all. */
function lengthText(n: number, unit: string, language: Language): string | undefined {
  if (n === 0) return undefined;
  if (["month", "months"].includes(unit)) return numberFormat(localeOf(language), { style: "unit", unit: "month", unitDisplay: ["ru", "bg", "uk"].includes(language) ? "short" : "long" }).format(n);
  const minutes = wordOf({ min: 1, minute: 1, minutes: 1, h: 60, hour: 60, hours: 60, day: 1440, days: 1440, week: 10_080, weeks: 10_080 }, unit);
  return minutes === undefined ? undefined : spanText(n * minutes, language);
}

/** Whether a time is all the time: "24/7", every day from midnight to midnight. */
const isAlways = (when: string | null | undefined): boolean => /^(?:24\/7|(?:Mo-Su(?:, ?PH)? ?)?00:00 ?- ?24:00)$/u.test(when?.trim() ?? "");
/** Whether a condition is made of days and times alone: "Mo-Fr 08:00-18:00", "PH". */
const isTimes = (when: string): boolean => /^(?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{1,2}(?::\d{2})?)(?:[ ,-]+|$))+$/u.test(when);

/** What holds else (`base`), and what holds when; `times`: at days and times alone. */
type Conditions = { readonly base: string | undefined; readonly when: readonly { readonly value: string; readonly text: string; readonly times: boolean }[] };
type ValueWord = (value: string, underConditions?: boolean) => string;

/**
 * A condition in OpenStreetMap's notation, "no; yes @ (Mo-Fr 08:00-18:00)": the value that holds else, on either side, and
 * each other with when it holds, a length of stay in our words and anything else as stated; what holds all the time holds
 * else. Undefined where any of it cannot be read, or two values hold else.
 */
function conditionsOf(stated: string, knows: (value: string) => boolean, language: Language): Conditions | undefined {
  const text = stated.replace(/\s+/gu, " ").trim();
  const parts = [...text.matchAll(/([a-z_]+)(?: ?@ ?(?:\(([^()]+)\)|([^;()]+)))? ?(?:; ?|$)/gu)];
  if (parts.length === 0 || parts.map(([p]) => p).join("") !== text || !parts.every(([, value]) => knows(value!))) return undefined;
  const read = parts.map(([, value, inside, bare]) => ({ value: value!, when: (inside ?? bare)?.trim() }));
  const always = read.filter((p) => isAlways(p.when));
  const base = always.length > 0 ? always : read.filter((p) => p.when === undefined);
  if (base.length > 1) return undefined;
  return {
    base: base[0]?.value,
    when: read.flatMap(({ value, when }) => {
      if (when === undefined || isAlways(when)) return [];
      const [, sign = "", n = "", unit = ""] = /^stay ?([<>]=?) ?(\d{1,4}) ?([a-z]+)$/u.exec(when) ?? [];
      const length = lengthText(Number(n), unit, language);
      return [{ value, times: isTimes(when), text: length === undefined ? publisherWords(when, language) ?? "" : stayCondition(sign, length, language) }];
    }),
  };
}

/**
 * "free of charge, but a fee is charged: …": what holds else always, then each condition. One that says what holds else
 * again is left out until another one differs: after that it may be an exception to it. `baseSaid`: more than the plain word.
 */
function conditionsText({ base, when }: Conditions, word: ValueWord, language: Language, baseSaid?: string): string | undefined {
  const differs = when.findIndex((w) => w.value !== base);
  const told = base === undefined || baseSaid !== undefined ? when : differs < 0 ? [] : when.slice(differs);
  const others = told.map((w) => `${word(w.value, !w.times)}: ${w.text}`).join(", ");
  const general = baseSaid ?? (base === undefined ? undefined : word(base));
  if (general === undefined) return others === "" ? undefined : others;
  if (others === "") return general;
  return told[0]!.value === base ? `${general}, ${others}` : `${general}, ${pick(language, { de: "aber", en: "but", ru: "но", bg: "но", uk: "але", ro: "dar", tr: "ancak" })} ${others}`;
}

/** A condition in words; the whole as stated where it cannot be read. */
export function conditionText(stated: string, word: (value: string) => string | undefined, language: Language): string | undefined {
  const read = conditionsOf(stated, (v) => word(v) !== undefined, language);
  return read === undefined ? publisherWords(stated, language) : conditionsText(read, (v) => word(v)!, language);
}

/** A price text that says no more than "free". */
const saysFree = (text: string): boolean => /^(?:kostenlos|kostenfrei|gebührenfrei|gratis|frei|free|no|nein|0)[.!]?$/iu.test(text.trim());

function feeText(fee: T.ParkingFee, language: Language): string | undefined {
  const free = fee.charged === false;
  const stated = fee.condition ?? "";
  const read = conditionsOf(stated, (v) => v === "yes" || v === "no", language);
  const label = (text: string): string => `${pick(language, { de: "Gebühr", en: "fee", ru: "плата", bg: "такса", uk: "плата", ro: "taxă", tr: "ücret" })}: ${text}`;
  const word: ValueWord = (v, underConditions = false) => (v === "no" ? freeWord(language) : underConditions ? phrase("paidUnderConditions", language) : paidWord(language));
  const words = fee.text === stated || (free && saysFree(fee.text ?? "")) ? undefined : publisherWords(fee.text, language);
  // A fee of the whole week is plainly one.
  const always = isAlways(fee.hours);
  const hours = always ? undefined : publisherWords(fee.hours, language);
  const due = hours === undefined ? undefined : pick(language, { de: `gebührenpflichtig ${hours}`, en: `a fee is due ${hours}`, ru: `плата взимается ${hours}`, bg: `такса се дължи ${hours}`, uk: `плата стягується ${hours}`, ro: `taxa se plătește ${hours}`, tr: `ücretli saatler ${hours}` });
  const when = read?.when ?? [];
  // What the API says of the whole is made of the condition where that is all it states: "no @ (customers)" is free for them
  // alone. It is what holds else only where the condition, or the hours a fee is due in, says another thing.
  const general = free ? "no" : fee.charged === true ? "yes" : undefined;
  const ofAll = (free || due === undefined) && when.length > 0 && when.every((w) => w.value === general) ? undefined : general;
  // What could not be read stands as stated, and says what it is of.
  const unread = read === undefined ? publisherWords(stated, language) : undefined;
  const base = always && !free ? "yes" : read?.base ?? ofAll;
  const beside = (parts: readonly (string | undefined)[]): string | undefined => { const said = parts.filter((x) => x !== undefined); return said.length === 0 ? undefined : said.join(", "); };
  if (free) {
    const more = beside([words, due]);
    return beside([`${conditionsText({ base, when }, word, language)!}${more === undefined ? "" : ` (${more})`}`, unread === undefined ? undefined : label(unread)]);
  }
  if (words !== undefined) return beside([`${label(words)}${due === undefined ? "" : ` (${due})`}`, conditionsText({ base: read?.base, when }, word, language), unread]);
  // The hours a fee is due in say more than that one is.
  const said = due !== undefined && base !== "no" ? conditionsText({ base, when }, word, language, due) : beside([conditionsText({ base, when }, word, language), due]);
  return beside([said, unread === undefined ? undefined : label(unread)]);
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

/** The web pages stated, one or several; of what is no address as a whole ("https://alpha.example;gamma.example") the first. */
function websiteText(stated: string): string {
  const whole = (address: string): boolean => URL.canParse(address) && /^[a-z\d.-]+$/u.test(new URL(address).hostname);
  return listed(stated.split(/;\s*(?=https?:)/iu).map((t) => (whole(t.trim()) ? t : t.split(";")[0]!).trim()).filter((t) => t !== ""));
}

/** The kitchen: a country's by the country's name, any other by its word. */
function cuisineText(values: readonly string[], language: Language): string | undefined {
  const words = values.flatMap((v) => {
    const country = wordOf(DATA.countries, v);
    return (country === undefined ? wordOf(DATA.words["cuisine"]!, same("cuisine", v))?.[language] : displayNames(localeOf(language), { type: "region" }).of(country)) ?? [];
    // "" where a language's word says something narrower ("oriental" in English).
  }).filter((word) => word !== "");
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

/** Whom words of access let in, as a rule says it; undefined where one is not known here. */
const accessText = (words: readonly string[], language: Language): string | undefined =>
  words.every((w) => wordOf(DATA.access, w) !== undefined) ? ruleText({ whoMayPark: words.map((w) => DATA.access[w]!), ruleStatedBy: ["access"] }, language) ?? undefined : undefined;
/** A vehicle a place states itself open or closed to. */
const isVehicle = (fact: string): boolean => fact === "motorcycle" || fact === "caravan" || wordOf(DATA.vehicles, fact) !== undefined;

/** The same with a word not known here as a rule we do not know, never left out: silence would be read as open. */
const groupsText = (words: readonly string[], language: Language): string => ruleText({ whoMayPark: words.map((w) => wordOf(DATA.access, w) ?? ""), ruleStatedBy: ["access"] }, language)!;

const isAccess = (word: string): boolean => wordOf(DATA.access, word) !== undefined;
/** Whom a thing of the place is kept for. The permit of a rule is one for parking: of anything else it is one to use it. */
function reservedText(words: readonly string[], language: Language): string {
  const others = words.filter((w) => w !== "permit");
  return [...(others.length === 0 ? [] : [groupsText(others, language)]), ...(words.includes("permit") ? [DATA.values["permit"]![language]] : [])].join(", ");
}

/** What one of the further facts says; undefined where there is no word for it. */
function moreSaid(fact: string, value: unknown, language: Language): Said {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const words = String(value).split(";").map((w) => w.trim()).filter((w) => w !== "");
  const first = words[0];
  if (first === undefined) return undefined;
  if (DATA.numbers.includes(fact)) return /^\d{1,5}$/u.test(first) ? { text: groupedCount(Number(first), language) } : undefined;
  if (DATA.texts.includes(fact)) {
    const text = fact === "access_condition" ? conditionText(String(value), (v) => { const flag = accessFlag(v); return flag === undefined ? accessText([v], language) : DATA.values[flag]![language]; }, language)
      : fact === "kitchen_hours" ? publisherWords(String(value), language) : excerpt(String(value));
    return text === undefined ? undefined : { text };
  }
  if (isVehicle(fact)) {
    // "unknown" is what a mapper left open: not stated.
    if (words.every((w) => w === "unknown")) return undefined;
    const flag = words.length === 1 ? accessFlag(first) : undefined;
    return flag === undefined ? { text: groupsText(words, language) } : { flag };
  }
  const list = DATA.words[fact];
  if (list !== undefined) {
    const fixed = fact === "fuels" ? DATA.fixed.fuels : {};
    const known = words.flatMap((w) => wordOf(fixed, w) ?? wordOf(list, same(fact, w))?.[language] ?? []);
    // Whom it is for stands beside what there is: "Wi-Fi, only for customers".
    const reserved = words.filter((w) => DATA.yesToo.includes(fact) && isAccess(w));
    if (known.length > 0) return { text: listed([...known, ...(reserved.length === 0 ? [] : [reservedText(reserved, language)])]) };
    if (!DATA.yesToo.includes(fact)) return undefined;
  }
  if (fact !== "shop" && words.some(isAccess)) return { text: reservedText(words, language) };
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
      const stated = p[fact] ?? "";
      const text = excerpt(fact === "website" ? websiteText(stated) : stated, 200);
      // An operator withheld is one all the same: that it is not shown is said, and never that there is none.
      if (text === "") return fact === "operator" ? operatorMark(p, language) : undefined;
      return `${nameOf(fact, language)!}: ${text}`;
    }
    default: {
      const name = nameOf(fact, language);
      const said = moreSaid(fact, p.moreFacts?.[fact], language);
      if (said === undefined || name === undefined || ("flag" in said && isVehicle(fact))) return undefined;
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
const REST = ["access_condition", "vehicles", "open", "fee", "maxStay", "maxHeight", "spaces", "bays", "wheelchair", "payment", "cuisine", "brand", "operator"];

const noOf = (fact: string, language: Language): string | undefined => { const name = nameOf(fact, language); return name === undefined ? undefined : `${name}: ${DATA.values["no"]![language]}`; };

/** The vehicles a place is open to (`yes`) or closed to (`no`): in one sentence, and the two the rules have no word for by their names. */
function vehiclesSaid(p: T.PlaceFacts, flag: "yes" | "no", language: Language): string[] {
  const facts = Object.entries(p.moreFacts ?? {}).flatMap(([fact, value]) => { const s = isVehicle(fact) ? moreSaid(fact, value, language) : undefined; return s !== undefined && "flag" in s && s.flag === flag ? [fact] : []; });
  const known = facts.flatMap((fact) => wordOf(DATA.vehicles, fact) ?? []);
  const named = facts.filter((fact) => wordOf(DATA.vehicles, fact) === undefined);
  return [...(known.length === 0 ? [] : [vehiclesText(flag === "yes" ? "also" : "not", known, language)]), ...named.flatMap((fact) => (flag === "yes" ? nameOf(fact, language) : noOf(fact, language)) ?? [])];
}

/** A fact's pieces; "vehicles" stands for those a place is closed to or has a rule for. */
function factTexts(p: T.PlaceFacts, fact: string, language: Language, now: Date): string[] {
  if (fact !== "vehicles") return [factText(p, fact, language, now) ?? []].flat();
  return [...vehiclesSaid(p, "no", language), ...Object.keys(p.moreFacts ?? {}).filter(isVehicle).flatMap((v) => factText(p, v, language, now) ?? [])];
}

/** Every further fact not said yet: those with a value of their own, those there are, the vehicles it is open to, then what there is not, each by its name. */
function moreTexts(p: T.PlaceFacts, said: ReadonlySet<string>, language: Language, now: Date): string[] {
  const facts = Object.entries(p.moreFacts ?? {}).filter(([fact]) => !isVehicle(fact));
  return [
    ...facts.filter(([fact]) => !said.has(fact)).flatMap(([fact]) => factText(p, fact, language, now) ?? []),
    ...vehiclesSaid(p, "yes", language),
    ...facts.flatMap(([fact, value]) => { const s = moreSaid(fact, value, language); return s !== undefined && "flag" in s && s.flag === "no" ? noOf(fact, language) ?? [] : []; }),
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

/** The meeting point of car pools ("park_ride: hov") is no place to change to a train: a fact of its own. */
function withCarpool<P extends T.PlaceFacts>(p: P): P {
  const rides = String(p.moreFacts?.["park_ride"] ?? "").split(";").map((w) => w.trim());
  return rides.includes("hov") ? { ...p, moreFacts: { ...p.moreFacts, park_ride: rides.filter((w) => w !== "hov").join(";"), carpool: "yes" } } : p;
}

/** What the place states, a piece each, in the order one asks: may I and can I go now, what helps to choose, then the rest. */
export function placeFacts(stated: T.PlaceFacts, how: Telling, language: Language, now: Date): string[] {
  const p = withCarpool(stated);
  const { now: first, choose } = DATA.groups[groupOf(how.kind, how.category ?? null)]!;
  const skip = new Set(how.said ?? []);
  const lead = [...new Set([...first, ...choose, ...(how.whole ? REST : [])])].filter((fact) => !skip.has(fact));
  const texts = lead.flatMap((fact) => (how.whole && fact === "open" ? openingSaid(p, language, now) ?? [] : factTexts(p, fact, language, now)));
  const rest = !how.whole ? [] : [...moreTexts(p, new Set([...lead, ...skip]), language, now), ...["phone", "website"].flatMap((fact) => factText(p, fact, language, now) ?? [])];
  const all = [...texts, ...rest];
  const old = all.length === 0 ? undefined : oldText(p.factsStatedOn, language, now);
  return old === undefined ? all : [...all, old];
}

/** Whether the facts of a place say one of its hours ("open") at all. */
export const hoursSaid = (p: T.PlaceFacts, language: Language, now: Date): boolean => factText(p, "open", language, now) !== undefined;

/** What a line says of a place already, with what it states after it: "0.3 km; open until 20:00; cuisine: pizza". */
export const withFacts = (said: string, facts: readonly string[]): string => [said, ...facts].join("; ");

/** What the publisher of a car park states of it, in one line, with its address and note. Null where nothing. */
export function siteFacts(stated: T.ParkingFacts, language: Language, now: Date, whole = false): string | null {
  const p = withCarpool(stated);
  const note = publisherWords(p.note, language);
  const lead = ["fee", "maxStay", "maxHeight", "bays", "wheelchair"];
  const facts = [
    ...["access_condition", "vehicles"].flatMap((fact) => factTexts(p, fact, language, now)), openingSaid(p, language, now), ...lead.map((fact) => factText(p, fact, language, now)),
    addressLine(p.address) ?? excerpt(p.addressText ?? ""),
    note === undefined ? undefined : pick(language, { de: `Hinweis: ${note}`, en: `note: ${note}`, ru: `примечание: ${note}`, bg: `бележка: ${note}`, uk: `примітка: ${note}`, ro: `notă: ${note}`, tr: `not: ${note}` }),
    ...(whole ? [factText(p, "payment", language, now), ...moreTexts(p, new Set(["access_condition"]), language, now), factText(p, "phone", language, now), factText(p, "website", language, now)] : []),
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

/** What a place of interest is, on a car park who may park there, and what it states: the pieces beside its name in a line of its own; one without a name is called by what it is. */
export function poiSaid(p: T.Poi, whole: boolean, language: Language, now: Date): string[] {
  const rule = p.kind === "parking" ? ruleText(p, language) : null;
  return [...(ownName(p) === null ? [] : [poiCategoryWord(p.category, p.kind ?? "", language)]), ...(rule === null ? [] : [rule]), ...poiFacts(p, whole, language, now)];
}

/** What a place of interest states of itself; its brand stands beside its name, or is what it is called by. */
export const poiFacts = (p: T.Poi, whole: boolean, language: Language, now: Date): string[] =>
  placeFacts(p, { kind: p.kind, category: p.category, whole, said: ownName(p) === null ? saidInName(p) : ["brand"] }, language, now);

/** The same as data. */
export const poiData = (p: T.Poi): Record<string, unknown> => ({ ...(p.kind === "parking" ? ruleData(p) : {}), ...(p.nearStreet == null ? {} : { nearStreet: p.nearStreet }), ...factsData(p) });
