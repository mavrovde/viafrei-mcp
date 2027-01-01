/**
 * find_parking's list in today's server's words (main packages/mcp/src/tools/find_parking.ts `facilityHead`,
 * `capacityText`, `occupancyText`, `NOT_FULL_NOTE`; presentation/parking-status.ts): a numbered line per site with
 * its kind, its distance, its spaces, the free count, the occupied share and the operator's status word, dated by
 * the report's time (its day too when it is not today's Berlin day). A reading older than three of the cadences
 * meant to replace it is stale and said as a past statement with its age ("last reported 12 free", "as of 21:56,
 * 42 min ago"); the API carries no feed, so the cadence is today's for an unknown feed (reading.ts
 * UNKNOWN_CADENCE_S), and a feed's own cadence is the API lane's. The occupied share is the publisher's own percentage
 * where it states one, else counted. What the API does not carry (the stated facilities, the OpenStreetMap neighbours)
 * is left out, never invented.
 */
import type * as T from "../api/types.js";
import { addressLine, berlinTime, localDay, standTime, type Language, type Words, pick } from "../presentation.js";
import { ruleData, rulesNote, withRule } from "./car-park-words.js";
import { factsData, placeFacts, siteFacts } from "./place-facts.js";
import { nameData, ownName, placeName, saidInName, type Callable, type Naming } from "./place-name.js";
import { kmText } from "./nearby.js";
import { fill } from "./road-context.js";
import { NOT_KNOWN, wordOf } from "./closed-list.js";

/** The API's kinds as today's terms (presentation/language.ts TERMS): the English term carries the German sign word. */
function KIND_TERM(): Record<string, Words> {
  return {
  garage: { de: "Parkhaus", en: "Car park", ru: `Паркинг`, bg: `Многоетажен паркинг`, uk: `Паркінг`, ro: `Parcare etajată`, tr: `Katlı otopark` },
  park_and_ride: { de: "P+R", en: "Park and ride", ru: `Перехватывающая парковка (P+R)`, bg: `Паркирай и пътувай (P+R)`, uk: `Перехоплювальна парковка (P+R)`, ro: `Park and ride (P+R)`, tr: `Park et-devam et (P+R)` },
  rest_area: { de: "Rastanlage", en: "Rest area", ru: `Зона отдыха на автомагистрали`, bg: `Място за почивка`, uk: `Зона відпочинку на автомагістралі`, ro: `Zonă de odihnă`, tr: `Dinlenme tesisi` },
  truck_parking: { de: "Lkw-Parkplatz", en: "Lorry parking", ru: `Стоянка для грузовиков`, bg: `Паркинг за камиони`, uk: `Стоянка для вантажівок`, ro: `Parcare pentru camioane`, tr: `Kamyon otoparkı` },
  other: { de: "Parkplatz", en: "Parking area", ru: `Парковка`, bg: `Паркинг`, uk: `Парковка`, ro: `Parcare`, tr: `Otopark` },
};
}

export function parkingKindText(kind: string, language: Language): string {
  const t = KIND_TERM()[kind] ?? KIND_TERM()["other"]!;
  return pick(language, { de: t.de, en: `${t.en} (${t.de})`, ru: `${t[language]} (${t.de})`, bg: `${t[language]} (${t.de})`, uk: `${t[language]} (${t.de})`, ro: `${t[language]} (${t.de})`, tr: `${t[language]} (${t.de})` });
}

/** What a publisher's site is called: one without a name by its own kind, its operator and its address. */
function siteNaming(p: T.ParkingSite, language: Language): Naming {
  return { kind: null, words: parkingKindText(p.kind, language), street: addressLine(p.address) ?? ownName({ name: p.addressText ?? null }) };
}
export function parkingLabel(p: T.ParkingSite, language: Language): string {
  return placeName(p, siteNaming(p, language), language);
}
/** Its name as data. */
export function parkingName(p: T.ParkingSite, language: Language): { name: string | null; label?: string } {
  return nameData(p, siteNaming(p, language), language);
}

/** The API's occupancy states as today's operator's status words (PARKING_STATUS_TEXT); unknown and other say nothing. */
const STATE_TEXT = (): Record<string, Words> => ({
  free: { de: "Plätze frei", en: "spaces available", ru: `есть свободные места`, bg: `има свободни места`, uk: `є вільні місця`, ro: `locuri disponibile`, tr: `boş yer var` },
  filling: { de: "fast voll", en: "almost full", ru: `почти заполнено`, bg: `почти пълно`, uk: `майже заповнено`, ro: `aproape plin`, tr: `neredeyse dolu` },
  full: { de: "voll", en: "full", ru: `заполнено`, bg: `пълно`, uk: `заповнено`, ro: `plin`, tr: `dolu` },
});

/** The occupied share from the reported counts, whole percent; null without both counts. */
export function occupiedPct(free: number | null, total: number | null): number | null {
  if (free === null || total === null || total <= 0 || free > total) return null;
  return Math.round(((total - free) / total) * 100);
}

/** Today's stale rule (domain/parking/reading.ts): three cadences, a feed of unknown cadence 600 s. */
export const STALE_CADENCES = 3;
export const UNKNOWN_CADENCE_S = 600;
export function isStale(observedAt: string, now: Date): boolean {
  return now.getTime() - new Date(observedAt).getTime() > STALE_CADENCES * UNKNOWN_CADENCE_S * 1000;
}

/** Today's fmtAgeIn: "gerade eben"/"just now", "vor 42 min"/"42 min ago", "1 h 5 min ago". */
export function ageText(language: Language, ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 1) return pick(language, { de: "gerade eben", en: "just now", ru: `только что`, bg: `току-що`, uk: `щойно`, ro: `chiar acum`, tr: `az önce` });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const span = hours === 0 ? `${rest} min` : rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
  return pick(language, { de: `vor ${span}`, en: `${span} ago`, ru: `${span} назад`, bg: `преди ${span}`, uk: `${span} тому`, ro: `acum ${span}`, tr: `${span} önce` });
}

/** The occupancy half of a line: what the report says, then its time; "no occupancy published" when it says nothing. */
export function parkingOccupancyText(o: T.ParkingSite["occupancy"], language: Language, now: Date = new Date()): string {
  const nothing = pick(language, { de: "keine Belegungsdaten veröffentlicht", en: "no occupancy published", ru: `данные о занятости не публикуются`, bg: `не се публикуват данни за заетост`, uk: `дані про зайнятість не публікуються`, ro: `gradul de ocupare nu este publicat`, tr: `doluluk yayımlanmıyor` });
  if (o === null) return nothing;
  const at = o.observedAt === null || o.observedAt === undefined ? null : o.observedAt;
  const stale = at !== null && isStale(at, now);
  const stamp = at === null ? "" : `${pick(language, { de: "Stand", en: "as of", ru: `по состоянию на`, bg: `към`, uk: `станом на`, ro: `situația la`, tr: `veri zamanı` })} ${standTime(at, language, now)}${stale ? `, ${ageText(language, now.getTime() - new Date(at).getTime())}` : ""}`;
  const when = stamp === "" ? "" : ` (${stamp})`;
  if (o.state === "closed") return `${pick(language, { de: "als geschlossen gemeldet", en: "reported closed", ru: `заявлено как закрытое`, bg: `съобщено като затворено`, uk: `заявлено як зачинене`, ro: `raportat închis`, tr: `kapalı bildirildi` })}${when}`;
  // A stale reading is a past statement: its first figure is said as one, as today's.
  const parts: string[] = [];
  let figureSaid = false;
  if (o.free !== null && o.free !== undefined) {
    figureSaid = true;
    parts.push(stale ? (pick(language, { de: `zuletzt ${o.free} frei gemeldet`, en: `last reported ${o.free} free`, ru: `последний раз заявлено свободных: ${o.free}`, bg: `последно съобщени ${o.free} свободни`, uk: `востаннє заявлено вільних: ${o.free}`, ro: `ultima dată raportate ${o.free} libere`, tr: `son bildirilen ${o.free} boş` })) : pick(language, { de: `${o.free} frei`, en: `${o.free} free`, ru: `свободно: ${o.free}`, bg: `${o.free} свободни`, uk: `вільно: ${o.free}`, ro: `${o.free} libere`, tr: `${o.free} boş` }));
  }
  const pct = typeof o.percent === "number" ? Math.round(o.percent) : occupiedPct(o.free ?? null, o.total ?? null);
  if (pct !== null) {
    const first = stale && !figureSaid;
    figureSaid = true;
    parts.push(pick(language, { de: (first ? `zuletzt zu ${pct} % belegt gemeldet` : `zu ${pct} % belegt`), en: first ? `last reported ${pct} % occupied` : `${pct} % occupied`, ru: (first ? `последний раз заявлено занятым на ${pct} %` : `занято на ${pct} %`), bg: (first ? `последно съобщено ${pct} % заето` : `${pct} % заето`), uk: (first ? `востаннє заявлено зайнятим на ${pct} %` : `зайнято на ${pct} %`), ro: (first ? `ultima dată raportat ocupat ${pct} %` : `ocupat ${pct} %`), tr: (first ? `son bildirilen doluluk %${pct}` : `doluluk %${pct}`) }));
  }
  // A state not known here is said as that where nothing else is reported, never as "none published".
  const listed: Record<T.OccupancyState, true> = { free: true, filling: true, full: true, closed: true, unknown: true, other: true };
  const word = STATE_TEXT()[o.state] ?? (parts.length === 0 && o.state != null && wordOf(listed, o.state) === undefined ? NOT_KNOWN : undefined);
  if (word !== undefined) {
    const past = stale && !figureSaid;
    if (parts.length === 0 && o.state === "full") parts.push(pick(language, { de: "als voll gemeldet", en: "reported full", ru: `заявлено как заполненное`, bg: `съобщено като пълно`, uk: `заявлено як заповнене`, ro: `raportat plin`, tr: `dolu bildirildi` }));
    else parts.push(pick(language, { de: `${past ? "zuletzt gemeldeter " : ""}Status laut Betreiber: ${word.de}`, en: `${past ? "last reported " : ""}operator's status: ${word.en}`, ru: `${past ? "последний заявленный " : ""}статус по данным оператора: ${word[language]}`, bg: `${past ? "последно съобщен " : ""}статус според оператора: ${word[language]}`, uk: `${past ? "останній заявлений " : ""}статус за даними оператора: ${word[language]}`, ro: `${past ? "ultima " : ""}stare raportată de operator: ${word[language]}`, tr: `${past ? "son bildirilen " : ""}işletmeci durumu: ${word[language]}` }));
  }
  return parts.length === 0 ? nothing : `${parts.join(", ")}${when}`;
}

/** A site whose occupancy waits for the terms (Toll Collect SID): said as that, never as "none published"; not whether there is one. */
function occupancyHeldBack(language: Language): string {
  return pick(language, { de: "Belegung nur nach Zustimmung zu den Nutzungsbedingungen", en: "occupancy only after the terms of use are accepted", ru: "занятость только после принятия условий использования", bg: "заетост само след приемане на условията за ползване", uk: "зайнятість лише після прийняття умов користування", ro: "gradul de ocupare doar după acceptarea condițiilor de utilizare", tr: "doluluk yalnızca kullanım koşulları kabul edildikten sonra" });
}

/** The closing sentence: a site without a "free" count is not full; beside one held back for the terms, that this too may be why. */
export function notFullNote(language: Language, sites: readonly T.ParkingSite[]): string {
  if (!sites.some((p) => p.termsRequired && p.occupancy === null)) {
    // A share without a count (the Toll Collect SID): the operator publishes how full it is, only no number of free spaces.
    return !sites.some((p) => (p.occupancy?.free ?? null) === null && typeof p.occupancy?.percent === "number") ? NOT_FULL_NOTE[language] : pick(language, {
      de: "Fehlt eine Angabe „frei“, ist keine Zahl freier Plätze veröffentlicht — das heißt nicht, dass die Anlage voll ist; steht ein Prozentwert oder ein Status dabei, sagt er, wie voll sie gemeldet ist.",
      en: "Where no \"free\" count is shown, no number of free spaces is published — it does not mean the site is full; a percentage or a status beside it says how full it is reported.",
      ru: "Где не указано число свободных мест, оно не публикуется — это не значит, что парковка заполнена; процент или статус рядом показывает, насколько она заполнена по сообщению.",
      bg: "Където липсва брой „свободни“, броят на свободните места не се публикува — това не означава, че паркингът е пълен; процентът или статусът до него показва колко пълен е съобщен.",
      uk: "Де не вказано кількість вільних місць, вона не публікується — це не означає, що парковка заповнена; відсоток або статус поруч показує, наскільки вона заповнена за повідомленням.",
      ro: "Unde nu este afișat numărul de locuri „libere”, acesta nu este publicat — asta nu înseamnă că parcarea este plină; procentul sau starea alăturată arată cât de plină este raportată.",
      tr: "\"Boş\" sayısı gösterilmeyen yerlerde boş yer sayısı yayımlanmıyor — bu, otoparkın dolu olduğu anlamına gelmez; yanındaki yüzde veya durum, ne kadar dolu bildirildiğini gösterir.",
    });
  }
  return pick(language, {
    de: "Fehlt eine Angabe „frei“, veröffentlicht der Betreiber keine Belegung, oder ich nenne sie erst nach Zustimmung zu den Nutzungsbedingungen — das heißt nicht, dass die Anlage voll ist.",
    en: "Where no \"free\" count is shown the operator publishes no occupancy, or I give it only after the terms of use are accepted — it does not mean the site is full.",
    ru: "Где не указано число свободных мест, оператор не публикует занятость или я сообщаю её только после принятия условий использования — это не значит, что парковка заполнена.",
    bg: "Където липсва брой „свободни“, операторът не публикува заетост или я давам само след приемане на условията за ползване — това не означава, че паркингът е пълен.",
    uk: "Де не вказано кількість вільних місць, оператор не публікує зайнятість або я повідомляю її лише після прийняття умов користування — це не означає, що парковка заповнена.",
    ro: "Unde nu este afișat numărul de locuri „libere”, operatorul nu publică gradul de ocupare sau îl comunic doar după acceptarea condițiilor de utilizare — asta nu înseamnă că parcarea este plină.",
    tr: "\"Boş\" sayısı gösterilmeyen yerlerde işletmeci doluluk yayımlamıyor veya bunu yalnızca kullanım koşulları kabul edildikten sonra veriyorum — bu, otoparkın dolu olduğu anlamına gelmez.",
  });
}

/** The publisher's own forecast of how full a car park is, in the site's words: never a measurement, and from which edition. */
function FORECAST_WORDS(language: Language) {
  return pick(language, { de: {
    line: "Prognose des Herausgebers für {band}: {cls} – keine Messung, Ausgabe vom {stand}",
    cls: { green: "meist frei", yellow: "meist teilweise belegt", red: "meist voll" },
  }, en: {
    line: "Publisher’s forecast for {band}: {cls} – not a measurement, edition of {stand}",
    cls: { green: "usually free", yellow: "usually partly occupied", red: "usually full" },
  }, ru: {
    line: "Прогноз издателя данных на {band}: {cls} – не измерение, версия от {stand}",
    cls: { green: "обычно свободно", yellow: "обычно частично занято", red: "обычно заполнено" },
  }, bg: {
    line: "Прогноза на издателя на данните за {band}: {cls} – не е измерване, версия от {stand}",
    cls: { green: "обикновено свободно", yellow: "обикновено частично заето", red: "обикновено пълно" },
  }, uk: {
    line: "Прогноз видавця даних на {band}: {cls} – не вимірювання, версія від {stand}",
    cls: { green: "зазвичай вільно", yellow: "зазвичай частково зайнято", red: "зазвичай заповнено" },
  }, ro: {
    line: "Prognoza publicatorului datelor pentru {band}: {cls} – nu este o măsurătoare, ediția din {stand}",
    cls: { green: "de obicei liber", yellow: "de obicei parțial ocupat", red: "de obicei plin" },
  }, tr: {
    line: "Veri yayımcısının {band} için tahmini: {cls} – ölçüm değildir, sürüm: {stand}",
    cls: { green: "genellikle boş", yellow: "genellikle kısmen dolu", red: "genellikle dolu" },
  } });
}

const DAY_MIN = 1440;
const minuteOf = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

/**
 * The forecast's hours from the band `now` lies in: neighbours of one class are one stretch, the current one and the next.
 * Empty when no band holds `now` (an edition or an answer that is not of this hour).
 */
export function forecastStretches(f: T.ParkingForecast, now: Date): { class: string; from: string; to: string }[] {
  const at = minuteOf(berlinTime(now.toISOString()));
  const first = f.bands.findIndex((b) => (at - minuteOf(b.fromTime) + DAY_MIN) % DAY_MIN < ((minuteOf(b.toTime) - minuteOf(b.fromTime) + DAY_MIN) % DAY_MIN || DAY_MIN));
  const out: { class: string; from: string; to: string }[] = [];
  for (const b of first < 0 ? [] : f.bands.slice(first)) {
    const last = out.at(-1);
    if (last !== undefined && minuteOf(last.to) % DAY_MIN !== minuteOf(b.fromTime)) break;
    if (last?.class === b.class) last.to = b.toTime;
    else out.push({ class: b.class, from: b.fromTime, to: b.toTime });
  }
  return out.slice(0, 2);
}

/** "Publisher's forecast for 20:00–06:00: usually free – not a measurement, edition of 2025-09-01"; null without one for this hour. */
export function forecastLine(f: T.ParkingForecast | null | undefined, language: Language, now: Date): string | null {
  const [here, next] = f === null || f === undefined ? [] : forecastStretches(f, now);
  const w = FORECAST_WORDS(language);
  const cls = (c: string): string | undefined => (w.cls as Readonly<Record<string, string>>)[c];
  if (here === undefined || cls(here.class) === undefined) return null;
  const later = next === undefined || cls(next.class) === undefined ? "" : `; ${next.from}–${next.to}: ${cls(next.class)!}`;
  return fill(w.line, { band: `${here.from}–${here.to}`, cls: `${cls(here.class)!}${later}`, stand: localDay(`${f!.validFrom}T12:00:00Z`, language, true) });
}

/** One site, and on lines of their own what its publisher states of it and forecasts (`whole`: it is the only one, and all is said): "1. Alsterhaus — Car park (Parkhaus), 0.2 km, 87 spaces, 84 free, 3 % occupied, operator's status: spaces available (as of 21:56)". */
export function parkingLine(p: T.ParkingSite, i: number, language: Language, now: Date = new Date(), whole = false): string {
  const de = language === "de";
  const name = ownName(p);
  const kind = parkingKindText(p.kind, language);
  const naming = siteNaming(p, language);
  // A German name that already says its kind ("Parkhaus Gänsemarkt") is not told it again.
  const kindShown = name !== null && de && name.toLowerCase().includes(kind.toLowerCase()) ? null : kind;
  const total = p.occupancy?.total ?? p.capacityTotal ?? null;
  const free = p.occupancy?.free ?? null;
  // A total smaller than the free count beside it is never printed: a line may not contradict itself.
  const spaces = total === null || (free !== null && total < free) ? null : pick(language, { de: `${total} Plätze`, en: `${total} spaces`, ru: `мест: ${total}`, bg: `${total} места`, uk: `місць: ${total}`, ro: `${total} locuri`, tr: `${total} yer` });
  const parts = [
    name === null ? null : kindShown,
    p.distanceM === null || p.distanceM === undefined ? null : kmText(p.distanceM, language),
    spaces,
    p.termsRequired && p.occupancy === null ? occupancyHeldBack(language) : parkingOccupancyText(p.occupancy, language, now),
  ].filter((x): x is string => x !== null);
  const more = [siteFacts(p, language, now, whole), forecastLine(p.forecast, language, now)].filter((x) => x !== null);
  return [`${i + 1}. ${name ?? placeName(p, { ...naming, streetSaid: naming.street != null }, language)} — ${parts.join(", ")}`, ...more].join("\n   ");
}

/** The list's head line, as today's: a place is nearest first, a road list is in its own order. */
export function parkingHead(where: { road: string } | { place: string; radiusKm: number }, language: Language): string {
  if ("road" in where) return pick(language, { de: `Parken an der ${where.road}:`, en: `Parking along the ${where.road}:`, ru: `Парковка вдоль ${where.road}:`, bg: `Паркиране по ${where.road}:`, uk: `Паркування вздовж ${where.road}:`, ro: `Parcare de-a lungul ${where.road}:`, tr: `${where.road} boyunca park:` });
  return pick(language, { de: `Parken um ${where.place} (Umkreis ${where.radiusKm} km), nächste zuerst:`, en: `Parking around ${where.place} (within ${where.radiusKm} km), nearest first:`, ru: `Парковка вокруг ${where.place} (радиус ${where.radiusKm} км), сначала ближайшие:`, bg: `Паркиране около ${where.place} (радиус ${where.radiusKm} км), най-близките първо:`, uk: `Паркування навколо ${where.place} (радіус ${where.radiusKm} км), спочатку найближчі:`, ro: `Parcare în jurul ${where.place} (rază ${where.radiusKm} km), cele mai apropiate primele:`, tr: `${where.place} çevresinde park (yarıçap ${where.radiusKm} km), en yakını önce:` });
}

/** Today's closing sentence under a list (find_parking.ts NOT_FULL_NOTE, verbatim). */
export const NOT_FULL_NOTE: Record<Language, string> = {
  de: "Fehlt eine Angabe „frei“, veröffentlicht der Betreiber keine Belegung — das heißt nicht, dass die Anlage voll ist.",
  en: "Where no \"free\" count is shown the operator publishes no occupancy — it does not mean the site is full.", ru: `Где не указано число свободных мест, оператор не публикует занятость — это не значит, что парковка заполнена.`, bg: `Където липсва брой „свободни“, операторът не публикува заетост — това не означава, че паркингът е пълен.`, uk: `Де не вказано кількість вільних місць, оператор не публікує зайнятість — це не означає, що парковка заповнена.`, ro: `Unde nu este afișat numărul de locuri „libere”, operatorul nu publică gradul de ocupare — asta nu înseamnă că parcarea este plină.`, tr: `"Boş" sayısı gösterilmeyen yerlerde işletmeci doluluk yayımlamıyor — bu, otoparkın dolu olduğu anlamına gelmez.`,
};

/** What the question asked that no OpenStreetMap car park can be judged by: said before the list, never read as "none". */
export type OsmNotJudged = "free" | "amenities" | null;

function OSM_PARK() {
  return {
  de: {
    notHeld: (where: string) => `${where} führen wir keine Parkhaus- oder P+R-Daten eines Betreibers oder einer Stadt.`,
    alone: "Laut OpenStreetMap (ODbL, separat geführt) gibt es dort diese Parkplätze und Parkhäuser — ohne Platzzahl und ohne Belegung:",
    also: "Außerdem laut OpenStreetMap (ODbL, separat geführt; was oben schon steht, ist ausgelassen) — Parkplätze und Parkhäuser, ohne Platzzahl und ohne Belegung:",
    free: "Ob dort Plätze frei sind, kann ich bei den folgenden Parkplätzen nicht prüfen — OpenStreetMap führt keine Belegung; sie stehen deshalb ohne diese Einschränkung hier, nicht als „keine freien Plätze“.",
    amenities: "Die gefragte Ausstattung kann ich bei den folgenden Parkplätzen nicht prüfen — OpenStreetMap führt dazu keine Angaben; sie stehen deshalb ohne diese Einschränkung hier.",
    stand: (d: string) => `Stand der OpenStreetMap-Daten: ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`,
  },
  en: {
    notHeld: (where: string) => `${where} we hold no car park or P+R data from an operator or a city.`,
    alone: "OpenStreetMap (ODbL, held separately) lists these car parks there — with no capacity and no occupancy:",
    also: "Also, from OpenStreetMap (ODbL, held separately; what is listed above is left out) — car parks, with no capacity and no occupancy:",
    free: "Whether spaces are free I cannot check for the car parks below — OpenStreetMap holds no occupancy; they are listed without that filter, not as \"no free spaces\".",
    amenities: "The facilities asked for I cannot check for the car parks below — OpenStreetMap holds no such data; they are listed without that filter.",
    stand: (d: string) => `OpenStreetMap data as of ${d}`,
  }, ru: { notHeld: (where: string) => `${where}: данных о паркингах или P+R от операторов или города у нас нет.`, alone: "По данным OpenStreetMap (ODbL, хранятся отдельно) там есть эти парковки и паркинги — без числа мест и без занятости:", also: "Кроме того, по данным OpenStreetMap (ODbL, хранятся отдельно; уже перечисленное выше пропущено) — парковки и паркинги, без числа мест и без занятости:", free: "Есть ли свободные места, я для парковок ниже проверить не могу — OpenStreetMap не ведёт занятость; поэтому они перечислены без этого условия, а не как «нет свободных мест».", amenities: "Запрошенное оснащение я для парковок ниже проверить не могу — OpenStreetMap таких данных не ведёт; поэтому они перечислены без этого условия.", stand: (d: string) => `Данные OpenStreetMap по состоянию на ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`, }, bg: { notHeld: (where: string) => `${where}: нямаме данни за паркинги или P+R от оператор или град.`, alone: "Според OpenStreetMap (ODbL, води се отделно) там има тези паркинги — без брой места и без заетост:", also: "Освен това според OpenStreetMap (ODbL, води се отделно; изброеното по-горе е пропуснато) — паркинги, без брой места и без заетост:", free: "Дали има свободни места, не мога да проверя за паркингите по-долу — OpenStreetMap не води заетост; затова са изброени без това условие, а не като „няма свободни места“.", amenities: "Търсеното оборудване не мога да проверя за паркингите по-долу — OpenStreetMap не води такива данни; затова са изброени без това условие.", stand: (d: string) => `Данни от OpenStreetMap към ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`, }, uk: { notHeld: (where: string) => `${where}: даних про паркінги чи P+R від операторів або міста в нас немає.`, alone: "За даними OpenStreetMap (ODbL, зберігаються окремо) там є ці парковки й паркінги — без кількості місць і без зайнятості:", also: "Крім того, за даними OpenStreetMap (ODbL, зберігаються окремо; уже перелічене вище пропущено) — парковки й паркінги, без кількості місць і без зайнятості:", free: "Чи є вільні місця, я для парковок нижче перевірити не можу — OpenStreetMap не веде зайнятість; тому вони перелічені без цієї умови, а не як «немає вільних місць».", amenities: "Запитане оснащення я для парковок нижче перевірити не можу — OpenStreetMap таких даних не веде; тому вони перелічені без цієї умови.", stand: (d: string) => `Дані OpenStreetMap станом на ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`, }, ro: { notHeld: (where: string) => `${where}: nu deținem date de parcare sau P+R de la un operator sau un oraș.`, alone: "Conform OpenStreetMap (ODbL, ținut separat) acolo există aceste parcări — fără capacitate și fără grad de ocupare:", also: "De asemenea, conform OpenStreetMap (ODbL, ținut separat; ce apare mai sus este omis) — parcări, fără capacitate și fără grad de ocupare:", free: "Dacă sunt locuri libere nu pot verifica pentru parcările de mai jos — OpenStreetMap nu ține gradul de ocupare; de aceea sunt listate fără acest filtru, nu ca „fără locuri libere”.", amenities: "Dotările cerute nu le pot verifica pentru parcările de mai jos — OpenStreetMap nu ține astfel de date; de aceea sunt listate fără acest filtru.", stand: (d: string) => `Date OpenStreetMap la ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`, }, tr: { notHeld: (where: string) => `${where}: bir işletmeciden veya şehirden otopark ya da P+R verimiz yok.`, alone: "OpenStreetMap'e göre (ODbL, ayrı tutulur) orada şu otoparklar var — kapasite ve doluluk olmadan:", also: "Ayrıca OpenStreetMap'e göre (ODbL, ayrı tutulur; yukarıda olanlar çıkarıldı) — otoparklar, kapasite ve doluluk olmadan:", free: "Aşağıdaki otoparklarda boş yer olup olmadığını kontrol edemiyorum — OpenStreetMap doluluk tutmuyor; bu yüzden \"boş yer yok\" olarak değil, bu filtre olmadan listelendiler.", amenities: "İstenen donanımı aşağıdaki otoparklar için kontrol edemiyorum — OpenStreetMap bu tür veri tutmuyor; bu yüzden bu filtre olmadan listelendiler.", stand: (d: string) => `OpenStreetMap veri tarihi: ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`, },
} as const;
}

/** What a mapped car park is called; `street`: its own, said beside the name already. */
export const osmParkName = (c: Callable, language: Language, street: string | null = null): string => placeName(c, { kind: "amenity=parking", streetSaid: street !== null }, language);

/** The words "no capacity and no occupancy" for an API that states the capacity: no occupancy alone. */
export function withCapacity(text: string, parks: readonly T.PlaceFacts[], language: Language): string {
  if (!parks.some((c) => c.capacityTotal !== undefined)) return text;
  const [both, alone] = pick(language, {
    de: [/ohne Platzzahl und (?:ohne )?/u, "ohne "], en: [/no capacity (?:and no|or) /u, "no "], ru: [/без числа мест и (?:без )?/u, "без "], bg: [/без брой места и (?:без )?/u, "без "],
    uk: [/без кількості місць і (?:без )?/u, "без "], ro: [/fără capacitate (?:și fără|sau) /u, "fără "], tr: [/kapasite (?:ve|veya) /u, ""],
  } satisfies Record<Language, [RegExp, string]>);
  return text.replace(both, alone);
}

/** As much of a mapped car park's address as OpenStreetMap maps. */
const osmCarParkAddress = (c: T.OsmCarPark): string | null => addressLine({ street: c.street, number: c.houseNo, postcode: c.zip, place: c.town });

/** There are more than the page lists; the total counts them before same-named ones are listed as one. */
const osmMore = (total: number, cursor: string, language: Language): string => pick(language, {
  de: `OpenStreetMap verzeichnet dort insgesamt ${total}; die nächsten mit cursor "${cursor}".`,
  en: `OpenStreetMap maps ${total} there in all; the next ones with cursor "${cursor}".`,
  ru: `Всего в OpenStreetMap там отмечено ${total}; следующие — с cursor "${cursor}".`,
  bg: `OpenStreetMap отбелязва там общо ${total}; следващите — с cursor "${cursor}".`,
  uk: `Усього в OpenStreetMap там позначено ${total}; наступні — з cursor "${cursor}".`,
  ro: `OpenStreetMap indică acolo în total ${total}; următoarele cu cursor "${cursor}".`,
  tr: `OpenStreetMap orada toplam ${total} otopark gösteriyor; sonrakiler için cursor "${cursor}".`,
});

/**
 * The OpenStreetMap car parks the API lists beside the publishers' sites (ParkingMeta.around.osmCarParks), in the
 * API's order and cap: their own heading and numbering, name (operator), distance and address, and the extract's
 * day; who may park there stands beside the name (car-park-words.ts). `where` is "around X (within N km)"; `before`: how many the pages before listed, for the numbers to go on; `held` says the publishers' list is above, so the block is "also".
 * "" when the API lists none.
 */
export function osmCarParkBlock(language: Language, parks: readonly T.OsmCarPark[], asOf: string | null, where: string, held: boolean, notJudged: OsmNotJudged, page?: NonNullable<T.ParkingAround>["osmPage"], before = 0, now: Date = new Date()): string {
  if (parks.length === 0) return "";
  const w = OSM_PARK()[language];
  const lead = withCapacity(notJudged !== null ? `${w[notJudged]} ${held ? w.also : w.alone}` : held ? w.also : `${w.notHeld(`${where.charAt(0).toUpperCase()}${where.slice(1)}`)} ${w.alone}`, parks, language);
  const lines = parks.map((c, i) => {
    const name = osmParkName(c, language, c.street);
    const op = c.operator?.trim() ?? "";
    const operator = ownName(c) !== null && op !== "" && op !== name ? ` (${op})` : "";
    const called = withRule(`${name}${operator}`, c, language);
    const address = osmCarParkAddress(c);
    const facts = placeFacts(c, { kind: "amenity=parking", whole: parks.length === 1 && !held, said: op === "" ? saidInName(c) : ["operator"] }, language, now);
    return [`${before + i + 1}. ${called} — ${[kmText(c.distanceM, language), address].filter((x): x is string => x !== null).join(", ")}`, ...(facts.length === 0 ? [] : [facts.join("; ")])].join("\n   ");
  });
  const note = rulesNote(parks, language);
  const next = page?.nextCursor ?? null;
  return [lead, ...lines, ...(note === undefined ? [] : [note]), ...(next === null ? [] : [osmMore(page!.total, next, language)]), ...(asOf === null ? [] : [w.stand(asOf)])].join("\n");
}

/** One OpenStreetMap car park as structured JSON: capacity and free spaces null, never read as zero or full. */
export function osmCarParkFacility(c: T.OsmCarPark, asOf: string | null, licence: string | null, language: Language): Record<string, unknown> {
  return {
    id: c.id, ...nameData(c, { kind: "amenity=parking", street: osmCarParkAddress(c) }, language), operator: c.operator, address: osmCarParkAddress(c), lat: c.location.lat, lon: c.location.lon,
    distanceM: Math.round(c.distanceM), distanceKm: Math.round(c.distanceM / 100) / 10, capacityTotal: null, spacesFree: null, ...ruleData(c), ...(c.nearStreet == null ? {} : { nearStreet: c.nearStreet }), ...factsData(c), extractDate: asOf, license: licence,
  };
}
