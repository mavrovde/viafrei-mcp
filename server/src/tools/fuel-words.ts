/**
 * Fuel words of today's server: the openness sentence with its hours stamp (opennessText)
 * and the unpriced OpenStreetMap stations block (osmFuelLines).
 */
import { addressLine, standTime, pick, roDe, type Language } from "../presentation.js";
import type * as T from "../api/types.js";
import { kmText } from "./nearby.js";
import { openAllDay, openingNow } from "./opening-words.js";
import { factsData, placeFacts, withFacts } from "./place-facts.js";
import { nameData, ownName, placeName, saidInName, type Naming } from "./place-name.js";

/** Today's berlinTime(when, now): the clock alone today, the date beside it on another day. */
const stampTime = (iso: string, now: Date, language: Language): string => standTime(iso, language, now);

/**
 * WHAT the schedule says and WHEN it was read (today's opennessText): "open 24 h (opening hours from …)". Undefined
 * while the API does not say when the hours were read (the station's detail carries no hoursFreshness).
 */
export function hoursOpenness(d: T.FuelStationData | null, language: Language, now: Date): string | undefined {
  if (d === null || d.hoursFreshness === undefined) return undefined;
  const when = d.hoursRefreshedAt ?? null;
  const stamp = when === null
    ? pick(language, { de: "Öffnungszeiten nie abgerufen", en: "opening hours never fetched", ru: `часы работы ни разу не запрашивались`, bg: `работното време никога не е извличано`, uk: `години роботи жодного разу не запитувалися`, ro: `programul nu a fost preluat niciodată`, tr: `çalışma saatleri hiç alınmadı` })
    : d.hoursFreshness === "stale"
      ? pick(language, { de: `Öffnungszeiten zuletzt am ${stampTime(when, now, language)} geprüft`, en: `opening hours last checked ${stampTime(when, now, language)}`, ru: `часы работы последний раз проверены ${stampTime(when, now, language)}`, bg: `работното време е проверено последно на ${stampTime(when, now, language)}`, uk: `години роботи востаннє перевірено ${stampTime(when, now, language)}`, ro: `program verificat ultima dată la ${stampTime(when, now, language)}`, tr: `çalışma saatleri en son ${stampTime(when, now, language)} tarihinde kontrol edildi` })
      : pick(language, { de: `Öffnungszeiten vom ${stampTime(when, now, language)}`, en: `opening hours from ${stampTime(when, now, language)}`, ru: `часы работы от ${stampTime(when, now, language)}`, bg: `работно време от ${stampTime(when, now, language)}`, uk: `години роботи від ${stampTime(when, now, language)}`, ro: `program din ${stampTime(when, now, language)}`, tr: `${stampTime(when, now, language)} tarihli çalışma saatleri` });
  const state = d.aroundTheClock && d.openingState === "open" && (d.openUntil ?? null) === null && when !== null ? openAllDay(language) : openingNow(d, language, now);
  if (state !== undefined) return `${state} (${stamp})`;
  return pick(language, { de: `Öffnung unbekannt (${stamp})`, en: `opening state unknown (${stamp})`, ru: `режим работы неизвестен (${stamp})`, bg: `дали е отворено, е неизвестно (${stamp})`, uk: `режим роботи невідомий (${stamp})`, ro: `stare de deschidere necunoscută (${stamp})`, tr: `açık olup olmadığı bilinmiyor (${stamp})` });
}

/** Verbatim from today's OSM_FUEL_HEADING. */
export const OSM_FUEL_HEADING: Readonly<Record<Language, string>> = {
  de: "Weitere Tankstellen laut OpenStreetMap — Preis liegt uns noch nicht vor:",
  en: "More filling stations mapped by OpenStreetMap — we don't have a price for these stations yet:", ru: `Другие АЗС по данным OpenStreetMap — цены на них у нас пока нет:`, bg: `Още бензиностанции според OpenStreetMap — за тях още нямаме цена:`, uk: `Інші АЗС за даними OpenStreetMap — ціни на них у нас поки немає:`, ro: `Alte benzinării cartografiate în OpenStreetMap — pentru ele nu avem încă un preț:`, tr: `OpenStreetMap'e göre diğer akaryakıt istasyonları — bunlar için henüz fiyatımız yok:`,
};

function osmNaming(s: T.OsmFuelStation): Naming {
  return { kind: "amenity=fuel", street: addressLine(s.address) };
}

/** One station's label (today's osmLabel): name, the brand when the name does not say it, the address; one without a name by what it is. */
function osmLabel(s: T.OsmFuelStation, language: Language): string {
  const name = ownName(s);
  if (name === null) return placeName(s, osmNaming(s), language);
  const brand = s.brand !== null && !name.toLowerCase().includes(s.brand.toLowerCase()) ? ` (${s.brand})` : "";
  const address = addressLine(s.address);
  return `${name}${brand}${address === null ? "" : `, ${address}`}`;
}

/** What a mapped station states of itself; its brand and address stand in its label. */
const osmFacts = (s: T.OsmFuelStation, whole: boolean, language: Language, now: Date): string[] => placeFacts(s, { kind: "amenity=fuel", whole, said: ownName(s) === null ? saidInName(s) : ["brand"] }, language, now);

/** Today's block of stations OpenStreetMap maps and the price feed does not hold; nothing when none. */
export function osmFuelLines(language: Language, stations: readonly T.OsmFuelStation[], now: Date = new Date()): string[] {
  if (stations.length === 0) return [];
  return [OSM_FUEL_HEADING[language], ...stations.map((s, i) => `${i + 1}. ${osmLabel(s, language)} — ${withFacts(kmText(s.distanceM, language), osmFacts(s, stations.length === 1, language, now))}`)];
}

/** find_nearby's one-line form (today's osmFuelInline): the heading, then the stations numbered on the same line. */
export function osmFuelInline(language: Language, stations: readonly T.OsmFuelStation[], now: Date = new Date()): string | null {
  if (stations.length === 0) return null;
  return `${OSM_FUEL_HEADING[language]} ${stations.map((s, i) => `${String(i + 1)}) ${osmLabel(s, language)} (${withFacts(kmText(s.distanceM, language), osmFacts(s, false, language, now))})`).join("; ")}`;
}

/**
 * A station open around the clock by its read hours (today's cheapest-fuel priceText): "open 24 h (opening hours
 * from …)", the schedule's date beside it. Undefined otherwise, or while the API does not say when hours were read.
 */
export function wholeDayOpen(d: T.FuelStationData | null, s: T.FuelStation, language: Language, now: Date = new Date()): string | undefined {
  if (d === null || !d.aroundTheClock || s.openingState !== "open" || (s.openUntil ?? null) !== null || d.hoursRefreshedAt === null || d.hoursRefreshedAt === undefined) return undefined;
  return pick(language, { de: `durchgehend offen (Öffnungszeiten vom ${stampTime(d.hoursRefreshedAt, now, language)})`, en: `open 24 h (opening hours from ${stampTime(d.hoursRefreshedAt, now, language)})`, ru: `круглосуточно (часы работы от ${stampTime(d.hoursRefreshedAt, now, language)})`, bg: `денонощно (работно време от ${stampTime(d.hoursRefreshedAt, now, language)})`, uk: `цілодобово (години роботи від ${stampTime(d.hoursRefreshedAt, now, language)})`, ro: `deschis non-stop (program din ${stampTime(d.hoursRefreshedAt, now, language)})`, tr: `24 saat açık (${stampTime(d.hoursRefreshedAt, now, language)} tarihli çalışma saatleri)` });
}

/** Today's price window in words (cacheWindowSeconds 1800). */
const WINDOW: Record<Language, string> = { de: "30 Minuten", en: "30 minutes", ru: `30 минут`, bg: `30 минути`, uk: `30 хвилин`, ro: `30 de minute`, tr: `30 dakika` };

/** Today's sentence on the held stations the ranking leaves out; "" when none. */
export function unrankedLine(language: Language, noCurrent: number, inRadius: number, grade: string): string {
  if (noCurrent === 0) return "";
  const win = WINDOW[language];
  return pick(language, { de: `\n${noCurrent === 1 ? "Eine" : String(noCurrent)} der ${inRadius} Tankstellen im Umkreis ${noCurrent === 1 ? "hat" : "haben"} keinen ${grade}-Preis aus den letzten ${win} (älter oder noch keiner) und ${noCurrent === 1 ? "steht" : "stehen"} nicht in der Rangfolge.`, en: `\n${noCurrent === 1 ? "One" : String(noCurrent)} of the ${inRadius} stations within the radius ${noCurrent === 1 ? "has" : "have"} no ${grade} price from the last ${win} (older, or none yet) and ${noCurrent === 1 ? "is" : "are"} not in the ranking.`, ru: `\nИз ${inRadius} АЗС в радиусе ${noCurrent} не имеют цены ${grade} за последние ${win} (более старая или ещё никакой) и не включены в рейтинг.`, bg: `\nОт ${inRadius} бензиностанции в радиуса ${noCurrent} нямат цена за ${grade} от последните ${win} (по-стара или още няма) и не са в класирането.`, uk: `\nЗ ${inRadius} АЗС у радіусі ${noCurrent} не мають ціни ${grade} за останні ${win} (старіша або ще жодної) і не входять до рейтингу.`, ro: `\n${noCurrent === 1 ? "Una" : String(noCurrent)} dintre cele ${inRadius} ${roDe(inRadius)}benzinării din rază nu ${noCurrent === 1 ? "are" : "au"} preț ${grade} din ultimele ${win} (mai vechi sau încă niciunul) și nu ${noCurrent === 1 ? "este" : "sunt"} în clasament.`, tr: `\nYarıçaptaki ${inRadius} istasyondan ${noCurrent} tanesinin son ${win} içinde ${grade} fiyatı yok (daha eski ya da henüz hiç yok) ve sıralamada yer almıyor.` });
}

/** A mapped station's name as data. */
export function osmFuelName(s: T.OsmFuelStation, language: Language): { name: string | null; label?: string } {
  return nameData(s, osmNaming(s), language);
}

/** The mapped stations as data, once the API states what they state of themselves; else nothing, as before. */
export function osmFuelData(stations: readonly T.OsmFuelStation[], language: Language): { structured?: Record<string, unknown> } {
  if (!stations.some((s) => s.openingState !== undefined)) return {};
  return { structured: { osmStations: stations.map((s) => ({ ...osmFuelName(s, language), distanceM: s.distanceM, lat: s.location.lat, lon: s.location.lon, address: s.address, ...factsData(s) })) } };
}
