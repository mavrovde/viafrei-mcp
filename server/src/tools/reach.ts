/**
 * How far a road question about a place looks, and the sentence that says so. The API's own default is 2 km, the size
 * of a street corner: "no roadworks in Stuttgart" came from a circle that held a tenth of the town. A radius is
 * always sent and always said, so that "none" never stands without the area it was looked for in.
 */
import type { RoadReach } from "../api/client.js";
import { pick, type Language } from "../presentation.js";
import type { Position } from "./context.js";

/** Kilometres: a stop, an address or a junction; a town (as its page on the site); a city; a Kreis, a region or an island. */
export const ROAD_REACH: RoadReach = { point: 2, town: 5, city: 8, area: 25 };
/** The API's largest radius, for a Land asked as a point. */
export const REACH_MAX_KM = 50;

/** The cities with a status of their own inside a Kreis or Region, whose keys do not end in 000: Göttingen, Hannover, Aachen, Saarbrücken. */
const CITY_KEYS = /^(?:\d{5}000|03159016|03241001|05334002|10041100)$/u;

/** A Kreis: a district with a key of five digits; a town's district has none of its own. */
export const isKreis = (pos: Pick<Position, "kind" | "code">): boolean => pos.kind === "district" && /^\d{5}$/u.test(pos.code ?? "");

/** The kilometres around a place a road question reads: by its kind and official key, a position of no known kind as a town. */
export function roadReachKm(pos: Pick<Position, "kind" | "code">, set: Partial<RoadReach> = {}): number {
  const km = { ...ROAD_REACH, ...set };
  const code = pos.code ?? "";
  switch (pos.kind) {
    case undefined: return km.town;
    case "municipality": return CITY_KEYS.test(code) ? km.city : km.town;
    case "locality": return km.town;
    case "district": return isKreis(pos) ? km.area : km.town;
    case "region": case "island": return km.area;
    case "state": return REACH_MAX_KM;
    default: return km.point;
  }
}

/** "Searched within 8 km of Stuttgart.": said in every answer read around a point, above all in one that found nothing. */
export function searchedLine(km: number, where: string, language: Language): string {
  return pick(language, {
    de: `Gesucht im Umkreis von ${km} km um ${where}.`, en: `Searched within ${km} km of ${where}.`, ru: `Поиск в радиусе ${km} км, центр: ${where}.`,
    bg: `Търсено в радиус от ${km} км около ${where}.`, uk: `Пошук у радіусі ${km} км, центр: ${where}.`, ro: `Căutare pe o rază de ${km} km în jurul: ${where}.`, tr: `Aranan alan: ${where} çevresinde ${km} km.`,
  });
}

/** "Searched in all of Bavaria.": a Land is read by its key, not in a circle. */
export function searchedLand(land: string, language: Language): string {
  return pick(language, {
    de: `Gesucht im ganzen Land: ${land}.`, en: `Searched in the whole Land: ${land}.`, ru: `Поиск по всей федеральной земле: ${land}.`,
    bg: `Търсено в цялата провинция: ${land}.`, uk: `Пошук по всій федеральній землі: ${land}.`, ro: `Căutare în tot landul: ${land}.`, tr: `Aranan alan: eyaletin tamamı, ${land}.`,
  });
}

/** The lorry rules' own circle: 5 km for a lorry, 25 km for a long lorry, whose network is thin (the API's reach for each). */
export const lorryReachKm = (vehicle: "lorry" | "long_lorry"): number => (vehicle === "lorry" ? 5 : 25);

/** No lorry rule read around the place: said with its circle, never as "none applies there". */
export function noLorryRule(km: number, language: Language): string {
  return pick(language, {
    de: `Lkw-Regeln: in meinen Quellen keine im Umkreis von ${km} km. Das heißt nicht, dass dort keine gilt; maßgeblich sind die Schilder.`,
    en: `Lorry rules: none in my sources within ${km} km. That does not mean none applies there; the signs decide.`,
    ru: `Правила для грузовиков: в моих источниках в радиусе ${km} км нет ни одного. Это не значит, что их там нет; решают дорожные знаки.`,
    bg: `Правила за камиони: в източниците ми няма нито едно в радиус от ${km} км. Това не означава, че там няма такива; решават знаците.`,
    uk: `Правила для вантажівок: у моїх джерелах у радіусі ${km} км немає жодного. Це не означає, що їх там немає; вирішують знаки.`,
    ro: `Reguli pentru camioane: niciuna în sursele mele pe o rază de ${km} km. Aceasta nu înseamnă că acolo nu se aplică niciuna; decid indicatoarele.`,
    tr: `Kamyon kuralları: kaynaklarımda ${km} km içinde kural yok. Bu, orada kural olmadığı anlamına gelmez; belirleyici olan levhalardır.`,
  });
}
