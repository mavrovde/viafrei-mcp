/**
 * find_address's answer, as today's server words it (its find_address.ts COPY): the query as the head, the
 * address with its Land, its point, the same door mapped twice folded into one point, points further apart
 * said with their spread, and the day of the OpenStreetMap extract.
 *
 * What today's answer adds and the contract does not carry is not said: the kind of OSM object a point is
 * (node, way), the objects mapped at the address, the town's namesakes and the street's other stretches.
 */
import type * as T from "../api/types.js";
import type { Language } from "../presentation.js";
import { ruleData, rulesNote, ruleText, severalRules, whoNotKnown } from "./car-park-words.js";
import { landOf } from "./region.js";
import { poiCategoryWord } from "./osm-words.js";
import { wordOf } from "./closed-list.js";
import { factsData, groupOf, placeFacts } from "./place-facts.js";
import { nameData, ownName, placeName, saidInName, type Naming } from "./place-name.js";

/** Today's fold: two points of one street and number, no contradicting postcode or town, this close are one door. */
export const SAME_OBJECT_M = 150;

const WORDS = {
  de: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — ${n} kartierte Objekte an dieser Adresse:`),
    folded: (n: number, spread: number, what: string): string => `(${n} OpenStreetMap-Objekte dieser Adresse, bis ${spread} m auseinander, als ein Punkt gezeigt${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} m von Punkt 1`,
    spread: (n: number, m: number): string => `Die ${n} Punkte liegen bis zu ${m} m auseinander — weiter als ${SAME_OBJECT_M} m, also nicht dieselbe Tür doppelt kartiert; vermutlich mehrere Gebäude unter dieser Hausnummer.`,
    stand: (d: string): string => `Stand der OpenStreetMap-Daten: ${d}`,
  },
  en: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — ${n} mapped objects at this address:`),
    folded: (n: number, spread: number, what: string): string => `(${n} OpenStreetMap objects of this address, up to ${spread} m apart, shown as one point${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} m from point 1`,
    spread: (n: number, m: number): string => `The ${n} points lie up to ${m} m apart — further than ${SAME_OBJECT_M} m, so not one door mapped twice; probably several buildings under this house number.`,
    stand: (d: string): string => `OpenStreetMap data as of ${d}`,
  },
  ru: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — нанесённых на карту объектов по этому адресу: ${n}:`),
    folded: (n: number, spread: number, what: string): string => `(объекты OpenStreetMap по этому адресу: ${n}, на расстоянии до ${spread} м друг от друга, показаны одной точкой${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} м от точки 1`,
    spread: (n: number, m: number): string => `Точки (${n}) лежат на расстоянии до ${m} м друг от друга — дальше ${SAME_OBJECT_M} м, значит, это не одна дверь, нанесённая дважды; вероятно, несколько зданий под этим номером дома.`,
    stand: (d: string): string => `Данные OpenStreetMap по состоянию на ${d}`,
  },
  bg: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — ${n} картирани обекта на този адрес:`),
    folded: (n: number, spread: number, what: string): string => `(${n} обекта от OpenStreetMap на този адрес, на до ${spread} м един от друг, показани като една точка${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} м от точка 1`,
    spread: (n: number, m: number): string => `${n}-те точки са на до ${m} м една от друга — повече от ${SAME_OBJECT_M} м, така че не е една врата, картирана два пъти; вероятно няколко сгради под този номер.`,
    stand: (d: string): string => `Данни от OpenStreetMap към ${d}`,
  },
  uk: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — нанесених на мапу об'єктів за цією адресою: ${n}:`),
    folded: (n: number, spread: number, what: string): string => `(об'єкти OpenStreetMap за цією адресою: ${n}, на відстані до ${spread} м один від одного, показані однією точкою${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} м від точки 1`,
    spread: (n: number, m: number): string => `Точки (${n}) лежать на відстані до ${m} м одна від одної — далі ніж ${SAME_OBJECT_M} м, отже, це не одні двері, нанесені двічі; ймовірно, кілька будівель під цим номером будинку.`,
    stand: (d: string): string => `Дані OpenStreetMap станом на ${d}`,
  },
  ro: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — ${n} obiecte cartografiate la această adresă:`),
    folded: (n: number, spread: number, what: string): string => `(${n} obiecte OpenStreetMap ale acestei adrese, la până la ${spread} m distanță, afișate ca un singur punct${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `${m} m de punctul 1`,
    spread: (n: number, m: number): string => `Cele ${n} puncte se află la până la ${m} m unul de altul — mai mult de ${SAME_OBJECT_M} m, deci nu este o ușă cartografiată de două ori; probabil mai multe clădiri sub acest număr.`,
    stand: (d: string): string => `Date OpenStreetMap la ${d}`,
  },
  tr: {
    head: (q: string, n: number): string => (n === 1 ? `"${q}":` : `"${q}" — bu adreste haritalanmış ${n} nesne:`),
    folded: (n: number, spread: number, what: string): string => `(bu adresin ${n} OpenStreetMap nesnesi, birbirinden en fazla ${spread} m uzakta, tek nokta olarak gösterildi${what === "" ? "" : `: ${what}`})`,
    fromFirst: (m: number): string => `1. noktadan ${m} m`,
    spread: (n: number, m: number): string => `${n} nokta birbirinden en fazla ${m} m uzakta — ${SAME_OBJECT_M} m'den fazla, yani aynı kapı iki kez haritalanmamış; muhtemelen bu kapı numarası altında birden fazla bina var.`,
    stand: (d: string): string => `OpenStreetMap verileri ${d} itibarıyla`,
  },
} as const;

/** Today's osmTypeWord: what the loader stored, and nothing it did not. */
export function osmTypeWord(type: T.Address["osmType"], language: Language): string | null {
  const words: Record<T.OsmType, string> = language === "de"
    ? { node: "Adresspunkt (OSM-Knoten)", way: "Umriss, meist das Gebäude (OSM-Weg; Punkt = Mitte)", relation: "mehrteiliger Umriss (OSM-Relation; Punkt = Mitte)" }
    : { node: "address point (OSM node)", way: "outline, usually the building (OSM way; point = its centre)", relation: "multipart outline (OSM relation; point = its centre)" };
  return wordOf(words, type) ?? null;
}

/** Today's AT_ADDRESS_SHOWN and AT_ADDRESS_M. */
export const AT_ADDRESS_SHOWN = 8;
const AT_ADDRESS_M = 30;

/** Verbatim from today's server (its at-address COPY). */
const AT_ADDRESS = {
  de: {
    head: "In OpenStreetMap an dieser Adresse kartiert:",
    loose: (m: number): string => `ohne eigene Adresse, ${m} m entfernt`,
    also: (names: string): string => `auch kartiert als ${names}`,
    more: (n: number, all: number): string => `… und ${n} weitere (${all} Objekte an dieser Adresse kartiert)`,
    none: `An dieser Adresse ist in OpenStreetMap kein benanntes Objekt kartiert — keines trägt diese Adresse, und keines ohne eigene Adresse liegt im Umkreis von ${AT_ADDRESS_M} m.`,
  },
  en: {
    head: "Mapped at this address in OpenStreetMap:",
    loose: (m: number): string => `no address of its own, ${m} m away`,
    also: (names: string): string => `also mapped as ${names}`,
    more: (n: number, all: number): string => `… and ${n} more (${all} objects mapped at this address)`,
    none: `OpenStreetMap maps no named object at this address — none carries this address, and none without an address of its own lies within ${AT_ADDRESS_M} m.`,
  },
  ru: {
    head: "Нанесено на карту OpenStreetMap по этому адресу:",
    loose: (m: number): string => `без собственного адреса, в ${m} м`,
    also: (names: string): string => `также нанесено как ${names}`,
    more: (n: number, all: number): string => `… и ещё ${n} (всего объектов по этому адресу: ${all})`,
    none: `По этому адресу в OpenStreetMap не нанесено ни одного названного объекта — ни один не носит этот адрес, и ни один без собственного адреса не лежит в радиусе ${AT_ADDRESS_M} м.`,
  },
  bg: {
    head: "Картирано на този адрес в OpenStreetMap:",
    loose: (m: number): string => `без собствен адрес, на ${m} м`,
    also: (names: string): string => `картирано и като ${names}`,
    more: (n: number, all: number): string => `… и още ${n} (${all} обекта, картирани на този адрес)`,
    none: `В OpenStreetMap на този адрес няма картиран обект с име — никой не носи този адрес и никой без собствен адрес не е в радиус от ${AT_ADDRESS_M} м.`,
  },
  uk: {
    head: "Нанесено на мапу OpenStreetMap за цією адресою:",
    loose: (m: number): string => `без власної адреси, за ${m} м`,
    also: (names: string): string => `також нанесено як ${names}`,
    more: (n: number, all: number): string => `… і ще ${n} (усього об'єктів за цією адресою: ${all})`,
    none: `За цією адресою в OpenStreetMap не нанесено жодного названого об'єкта — жоден не має цієї адреси, і жоден без власної адреси не лежить у радіусі ${AT_ADDRESS_M} м.`,
  },
  ro: {
    head: "Cartografiat la această adresă în OpenStreetMap:",
    loose: (m: number): string => `fără adresă proprie, la ${m} m`,
    also: (names: string): string => `cartografiat și ca ${names}`,
    more: (n: number, all: number): string => `… și încă ${n} (${all} obiecte cartografiate la această adresă)`,
    none: `OpenStreetMap nu cartografiază niciun obiect cu nume la această adresă — niciunul nu poartă această adresă și niciunul fără adresă proprie nu se află pe o rază de ${AT_ADDRESS_M} m.`,
  },
  tr: {
    head: "OpenStreetMap'te bu adreste haritalanmış:",
    loose: (m: number): string => `kendi adresi yok, ${m} m uzakta`,
    also: (names: string): string => `ayrıca ${names} olarak haritalanmış`,
    more: (n: number, all: number): string => `… ve ${n} tane daha (bu adreste haritalanmış ${all} nesne)`,
    none: `OpenStreetMap bu adreste adı olan hiçbir nesne göstermiyor — hiçbiri bu adresi taşımıyor ve kendi adresi olmayan hiçbiri ${AT_ADDRESS_M} m içinde değil.`,
  },
} as const;

const isCarPark = (o: T.AddressObject): boolean => o.kinds.includes("amenity=parking");
/** Who may park on a car park at the address; nothing beside any other object. */
function parkingRule(o: T.AddressObject, language: Language): (string | null)[] {
  if (!isCarPark(o)) return [];
  if (o.hasSeveralRules === true) return [severalRules(language)];
  return [o.whoMayPark === undefined ? whoNotKnown(language) : ruleText(o, language)];
}

/** What stands at an address, each thing once however many of its points name it; undefined where the API lists none of any. */
export function objectsAt(points: readonly T.Address[]): T.AddressObject[] | undefined {
  if (points.every((p) => p.objects === undefined)) return undefined;
  // Two of one point are two where neither has a name, however alike they are; the same one at the next point is one.
  const keyed = points.flatMap((p) => {
    const met = new Map<string, number>();
    return (p.objects ?? []).map((o) => {
      if (ownName(o) !== null) return [JSON.stringify([o.name, o.kinds]), o] as const;
      const alike = JSON.stringify({ ...o, distanceM: null }), nth = met.get(alike) ?? 0;
      met.set(alike, nth + 1);
      return [`${alike}${nth}`, o] as const;
    });
  });
  const first = new Map<string, T.AddressObject>();
  for (const [key, o] of keyed) if (!first.has(key)) first.set(key, o);
  return [...first.values()];
}

const kindsText = (o: T.AddressObject, language: Language): string => [...new Set(o.kinds.map((k) => poiCategoryWord(k.split("=")[0]!, k.split("=").slice(1).join("="), language)))].join(" / ");
/** What an object without a name is called: every kind it is; where, only for one that does not carry the address asked. */
function objectNaming(o: T.AddressObject, language: Language): Naming {
  return { kind: null, words: kindsText(o, language), streetSaid: o.ownAddress };
}

/** The objects as data, once the API states what they state of themselves; else nothing, as before. */
export function objectsData(query: string, objects: readonly T.AddressObject[] | undefined, language: Language): { structured?: Record<string, unknown> } {
  if (!(objects ?? []).some((o) => o.openingState !== undefined)) return {};
  return { structured: { query, objects: objects!.map((o) => ({ ...nameData(o, objectNaming(o, language), language), kinds: o.kinds, distanceM: o.distanceM, ...(isCarPark(o) ? { ...ruleData(o), hasSeveralRules: o.hasSeveralRules === true } : {}), ...factsData(o) })) } };
}

/** Today's objectsLines: a line per object (AT_ADDRESS_SHOWN at most), or the sentence that none is mapped; nothing while the API does not list them. */
export function objectsLines(objects: readonly T.AddressObject[] | undefined, language: Language, now: Date = new Date()): string[] {
  if (objects === undefined) return [];
  const c = AT_ADDRESS[language];
  if (objects.length === 0) return [c.none];
  const lines = objects.slice(0, AT_ADDRESS_SHOWN).map((o) => {
    const extra = [o.ownAddress ? null : c.loose(o.distanceM), o.alsoNamed.length === 0 ? null : c.also(o.alsoNamed.map((n) => `"${n}"`).join(", ")), ...parkingRule(o, language), ...placeFacts(o, { kind: o.kinds.find((k) => groupOf(k) !== "other") ?? null, whole: objects.length === 1, said: ownName(o) === null ? saidInName(o) : [] }, language, now)].filter((x): x is string => x !== null);
    const name = ownName(o);
    return `- ${name === null ? placeName(o, objectNaming(o, language), language) : `${name} — ${kindsText(o, language)}`}${extra.length === 0 ? "" : ` (${extra.join("; ")})`}`;
  });
  if (objects.length > AT_ADDRESS_SHOWN) lines.push(c.more(objects.length - AT_ADDRESS_SHOWN, objects.length));
  const unstated = rulesNote(objects.slice(0, AT_ADDRESS_SHOWN).filter((o) => isCarPark(o) && o.hasSeveralRules !== true), language);
  return [c.head, ...lines, ...(unstated === undefined ? [] : [unstated])];
}

/** Today's distance (connectors/osm/same-object.ts `metres`): haversine on a 6 371 km sphere. */
function metres(a: T.Address, b: T.Address): number {
  const rad = Math.PI / 180;
  const dLat = (b.location.lat - a.location.lat) * rad;
  const dLon = (b.location.lon - a.location.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.location.lat * rad) * Math.cos(b.location.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Today's normalizeName (platform/name-fold.ts): lower case, ß as ss, no diacritics, every other run of non-letters a space. */
export function normalizeName(raw: string): string {
  return raw.toLowerCase().replaceAll(/ß/gu, "ss").normalize("NFD").replaceAll(/\p{Diacritic}/gu, "").replaceAll(/[^\p{L}\p{N}]+/gu, " ").trim();
}
/** A name as today's fold compares it: normalised, spaces removed ("12 a" is "12a"). */
const fold = (s: string | null): string => (s === null ? "" : normalizeName(s).replace(/\s+/gu, ""));
/** No contradiction: either side unknown (null or empty), or the same folded. */
const compatible = (a: string | null, b: string | null): boolean => a === null || b === null || a === "" || b === "" || fold(a) === fold(b);
const has = (s: string | null | undefined): number => (s === null || s === undefined || s.trim() === "" ? 0 : 1);

/** Today's isSameAddress: the same street and number, no postcode or town that contradicts, within SAME_OBJECT_M. */
export function sameDoor(a: T.Address, b: T.Address): boolean {
  return fold(a.street) === fold(b.street) && fold(a.number) === fold(b.number) && compatible(a.postcode, b.postcode) && compatible(a.place, b.place) && metres(a, b) <= SAME_OBJECT_M;
}

export type Folded = { hit: T.Address; members: T.Address[]; spreadM: number };
/**
 * Today's groupSameAddresses: a row joins the first group holding a member it is the same door as (a chain of
 * doors 140 m apart is one door); the kept row is the first that carries postcode and town where a member does;
 * the spread is the largest distance from the kept row to a member.
 */
export function foldAddresses(rows: readonly T.Address[]): Folded[] {
  const groups: T.Address[][] = [];
  for (const r of rows) {
    const g = groups.find((m) => m.some((x) => sameDoor(x, r)));
    if (g === undefined) groups.push([r]); else g.push(r);
  }
  return groups.map((members) => {
    const lead = members[0]!;
    const richness = (h: T.Address): number => has(h.postcode) + has(h.place);
    const hit = members.reduce((best, m) => (richness(m) > richness(best) ? m : best), lead);
    return { hit, members, spreadM: Math.max(0, ...members.map((m) => metres(hit, m))) };
  });
}

/** Street and number, postcode and town, and the Land in the answer's language. */
export function addressText(a: T.Address, language: Language): string {
  const town = [a.postcode, a.place].filter((x) => x !== null && x !== "").join(" ");
  const land = a.land === null || a.land === "" ? null : (landOf(a.land, language)?.name ?? a.land);
  return [[a.street, a.number].filter((x) => x !== null && x !== "").join(" "), town, land].filter((x): x is string => x !== null && x !== "").join(", ");
}

const point = (a: T.Address): string => `${a.location.lat.toFixed(5)}, ${a.location.lon.toFixed(5)}`;

/** The whole answer body for the addresses the API found. */
export function addressAnswer(query: string, rows: readonly T.Address[], language: Language): string {
  const c = WORDS[language];
  const groups = foldAddresses(rows);
  // What each folded point was (today's typesOf): the OSM object types of its members, once each.
  const typesOf = (g: Folded): string => [...new Set(g.members.map((m) => osmTypeWord(m.osmType, language)).filter((w): w is string => w !== null))].join(", ");
  const foldNote = (g: Folded): string[] => (g.members.length < 2 ? [] : [c.folded(g.members.length, Math.round(g.spreadM), typesOf(g))]);
  const first = groups[0]!;
  // At one address, what stands there or that nothing named does; of several, what stands at each.
  const objectLines = groups.length === 1 ? objectsLines(objectsAt(first.members), language) : [];
  const listed = groups.length === 1
    ? [addressText(first.hit, language), point(first.hit), ...foldNote(first)]
    : groups.flatMap((g, i) => [
      [`${i + 1}. ${addressText(g.hit, language)} — ${point(g.hit)}`, i === 0 ? null : c.fromFirst(Math.round(metres(first.hit, g.hit)))].filter((x): x is string => x !== null).join(" — "),
      ...foldNote(g).map((l) => `   ${l}`),
      ...((objectsAt(g.members) ?? []).length === 0 ? [] : objectsLines(objectsAt(g.members), language).map((l) => `   ${l}`)),
    ]);
  // Points of one address that stay apart are said with their spread.
  const oneAddress = groups.every((g) => fold(g.hit.street) === fold(first.hit.street) && fold(g.hit.number) === fold(first.hit.number));
  const spread = groups.length < 2 || !oneAddress ? 0 : Math.max(...groups.flatMap((a) => groups.map((b) => metres(a.hit, b.hit))));
  const days = rows.map((r) => r.dataAsOf).filter((d): d is string => typeof d === "string" && d !== "").sort();
  return [
    c.head(query, groups.length),
    ...listed,
    ...(spread > 0 ? [c.spread(groups.length, Math.round(spread))] : []),
    ...(objectLines.length === 0 ? [] : ["", ...objectLines]),
    ...(days[0] === undefined ? [] : ["", c.stand(days[0])]),
  ].join("\n");
}
