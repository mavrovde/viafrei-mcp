/**
 * The tool handlers: each maps its catalogue arguments to one API operation (or a few), and renders the
 * envelope. No handler reads a database or calls a provider; get_train_departures (in `trains.ts`) asks the
 * API's live refresher for a fresh board. A tool whose operation the API contract lacks answers `notAvailable` and is listed in GAPS.
 */
import { departuresRefusal } from "./departures-input.js";
import { anyLive, beyondTimetable, BOARD, boardLine, boardNote, liveShareAlikeSubject, noTimetable, timeBeside } from "./departure-words.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { asArguments, orInstead, orUnknown, refusesValue, ApiError, type DataMeta, type Envelope, type LatLon, type TermsOffer } from "../api/client.js";
import { log } from "../log.js";
import { SID_REGISTER_ID } from "../source-exceptions.js";
import { creditOf, sourceList, unabridgedOnly } from "../sources.js";
import type * as T from "../api/types.js";
import { addressLine, berlinDateTime, berlinTime, checkedStamp, creditPlace, datedTime, decimalMark, eur, excerpt, km, localDay, placeCreditsOf, standTime, roDe, toolError, toolResult, type Language, type Words, pick, TOOL_RESULT_CHARS } from "../presentation.js";
import { afterYes, conditionNoteOf, isSidOffer, statedTerms, termsAvailable, termsQuestion, termsUnknown } from "../sid-consent.js";
import { atParam, bool, isResult, looksLikeHouseNumber, num, OPTIONAL_READ_MS, optionalRead, placeMissing, position, radiusM, str, strs, type Args, type Handler, type Position, type ToolContext } from "./context.js";
import { getDrivingRules } from "./driving-rules.js";
import { landBySlug } from "../rules/lorry-ban-calendar.js";
import { findNearby, kmText, nearestFirst } from "./nearby.js";
import { askedStreet } from "./asked-street.js";
import { parkingContextLines, parkingContextStructured, PARKING_ASIDE, PARKING_LISTS, readRoadContext, ROAD_ASIDE, roadContextStructured, roadContextText, type RoadContextRead } from "./road-context.js";
import { roadStatusData, roadStatusOf, roadStatusText } from "./road-status-words.js";
import { findPlace, kreisWord, LAENDER } from "./find-place.js";
import { COACH_LIMIT, COACH_RADIUS_M, COACH_STOP_RADIUS_M, coachBlock } from "./coach-words.js";
import { findCheapestFuel, findFuelStation } from "./fuel.js";
import { findChargingStation, siteNaming } from "./charging.js";
import { findHydrogenStation } from "./hydrogen.js";
import { cityTrafficStructured, cityTrafficText, jamMeasured, readCityTraffic, type CityTrafficRead } from "./city-traffic.js";
import { facilitiesData, facilitiesText } from "./facilities.js";
import { stationPageText } from "./station-page.js";
import { stationData, pageFromApi, shareAlikeSubjectOf, stationPageSectionsText } from "./station-sections.js";
import { byMachine, machineNote, translated, translatedQuote } from "./translations.js";
import { forVehicle, limitsUnsaid, nearestM, sectionsData, sectionsText, worksNow, workFactsData, workFactsMachine, workFactsText } from "./work-facts.js";
import { phaseData, phaseIdle, withPhase, wordsStart, wordsToCome } from "./words-phase.js";
import { stopWatchHandler } from "./stop-watch.js";
import { MAX_WATCHES, watchKeyError, watchOpened, type Resolved } from "./watch-words.js";
import { aroundText, asSummary, belowLevel, byLevel, isArea, landEventWords, landHead, landHidden, landNote, LOOKAHEAD_HOURS, maybeMore, MIN_LEVEL, noneShown, noWarning, onePointOf, outsideCoverage, summaryCredit, warningsHead } from "./weather-words.js";
import { findSpeedCameras } from "./speed-cameras.js";
import { getTrainDepartures } from "./trains.js";
import { isKreis, lorryReachKm, noLorryRule, roadReachKm, searchedLand, searchedLine } from "./reach.js";
import { abroadAnswer, lookUp, stationNamed, townIn, type NamedStation } from "./named-place.js";
import { landOf, landOfPlace, regionOf, type Region } from "./region.js";
import { doubtOf, whereabouts, type Doubt } from "./certainty.js";
import { checkTransitDisruption } from "./transit.js";
import { findSharing } from "./sharing.js";
import { findCityParking } from "./city-lists.js";
import { describeLocation, haversineM } from "./location.js";
import { roadGapLine, roadGapOf, type RoadGap } from "./road-gaps.js";
import { findDisabledBays } from "./parking-bays.js";
import { figureSources, gapFirst, parkingGapLine, parkingGapOf } from "./parking-gaps.js";
import { forecastStretches, isStale, notFullNote, osmCarParkBlock, osmCarParkFacility, parkingHead, parkingLine, parkingName } from "./parking-words.js";
import { poiCategoryWord } from "./osm-words.js";
import { factsNotKnown, rulesNote, withRule } from "./car-park-words.js";
import { exitCarParkLines, exitCarParks, exitCarParksData, readExitCarParks } from "./exit-car-parks.js";
import { factsData, poiData, poiFacts } from "./place-facts.js";
import { nameData, ownName, placeName, stopName, type Naming } from "./place-name.js";
import { addressAnswer, normalizeName, objectsAt, objectsData } from "./address-words.js";
import { hasEnglish, hazardLabel, VERBATIM_BUDGET_CHARS, warningsList } from "./weather-block.js";
import { roadFamilies, roadForecastAnswer } from "./road-forecast.js";
import { notKnown, wordOf } from "./closed-list.js";
import { dateFormat } from "../formatters.js";


const noneText = (language: Language, what: string, searched?: string): string =>
  `${pick(language, { de: `Keine ${what} gefunden.`, en: `No ${what} found.`, ru: `Не найдено: ${what}.`, bg: `Не са намерени: ${what}.`, uk: `Не знайдено: ${what}.`, ro: `Nu s-au găsit: ${what}.`, tr: `Bulunamadı: ${what}.` })}${searched === undefined ? "" : ` ${searched}`}`;
function none(language: Language, metas: readonly DataMeta[], what: string, structured?: Record<string, unknown>, searched?: string): CallToolResult {
  return toolResult(noneText(language, what, searched), metas, language, structured === undefined ? {} : { structured });
}

/** Today's server's refusals of a station, stop or region it cannot find (#120 A1, 3.3): errors, verbatim. */
const NOT_KNOWN = {
  facilityStation: (q: string, language: Language) => toolError(pick(language, { de: `Einen Bahnhof oder eine Haltestelle "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof oder an der Haltestelle steht, mit der Stadt (z. B. "Köln Hbf", "Stuttgart Charlottenplatz").`, en: `I do not know a station or stop called "${q}". Please give the name as it appears at the station or stop, with the city (e.g. "Köln Hbf", "Stuttgart Charlottenplatz").`, ru: `Вокзал или остановка "${q}" мне не известны. Назовите имя так, как оно написано на вокзале или остановке, с городом (например "Köln Hbf", "Stuttgart Charlottenplatz").`, bg: `Не познавам гара или спирка "${q}". Посочете името така, както е изписано на гарата или спирката, с града (например "Köln Hbf", "Stuttgart Charlottenplatz").`, uk: `Вокзал або зупинка "${q}" мені не відомі. Назвіть ім'я так, як воно написане на вокзалі чи зупинці, з містом (наприклад "Köln Hbf", "Stuttgart Charlottenplatz").`, ro: `Nu cunosc o gară sau stație numită "${q}". Dați numele așa cum apare la gară sau stație, cu orașul (de ex. "Köln Hbf", "Stuttgart Charlottenplatz").`, tr: `"${q}" adlı bir istasyon veya durak bilmiyorum. Lütfen adı istasyonda veya durakta yazdığı gibi, şehirle birlikte verin (örn. "Köln Hbf", "Stuttgart Charlottenplatz").` }), "not_found"),
  station: (q: string, language: Language) => toolError(pick(language, { de: `Den Bahnhof "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof steht (z. B. "Köln Hbf").`, en: `I do not know a station called "${q}". Please give the name as it appears at the station (e.g. "Köln Hbf").`, ru: `Вокзал "${q}" мне не известен. Назовите имя так, как оно написано на вокзале (например "Köln Hbf").`, bg: `Не познавам гара "${q}". Посочете името така, както е изписано на гарата (например "Köln Hbf").`, uk: `Вокзал "${q}" мені не відомий. Назвіть ім'я так, як воно написане на вокзалі (наприклад "Köln Hbf").`, ro: `Nu cunosc o gară numită "${q}". Dați numele așa cum apare la gară (de ex. "Köln Hbf").`, tr: `"${q}" adlı bir istasyon bilmiyorum. Lütfen adı istasyonda yazdığı gibi verin (örn. "Köln Hbf").` }), "not_found"),
  eva: (eva: string, language: Language) => toolError(pick(language, { de: `Zu EVA ${eva} halten wir keinen Bahnhofseintrag. Aufzüge: check_station_facilities; Abfahrten: get_train_departures.`, en: `We hold no station record for EVA ${eva}. Lifts: check_station_facilities; departures: get_train_departures.`, ru: `Для EVA ${eva} у нас нет записи о вокзале. Лифты: check_station_facilities; отправления: get_train_departures.`, bg: `За EVA ${eva} нямаме запис за гара. Асансьори: check_station_facilities; заминаващи: get_train_departures.`, uk: `Для EVA ${eva} у нас немає запису про вокзал. Ліфти: check_station_facilities; відправлення: get_train_departures.`, ro: `Nu avem nicio înregistrare de gară pentru EVA ${eva}. Lifturi: check_station_facilities; plecări: get_train_departures.`, tr: `EVA ${eva} için istasyon kaydımız yok. Asansörler: check_station_facilities; kalkışlar: get_train_departures.` }), "not_found"),
  stop: (q: string, language: Language) => toolError(stopUnknown(q, language), "not_found"),
};

function stopUnknown(q: string, language: Language): string {
  return pick(language, { de: `Die Haltestelle "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Schild steht, am besten mit Ort (z. B. "Fulda Bahnhof", "München, Marienplatz").`, en: `I do not know a stop called "${q}". Please give the name as it appears on the sign, ideally with its town (e.g. "Fulda Bahnhof", "München, Marienplatz").`, ru: `Остановка "${q}" мне не известна. Назовите имя так, как оно написано на табличке, лучше с населённым пунктом (например "Fulda Bahnhof", "München, Marienplatz").`, bg: `Не познавам спирка "${q}". Посочете името така, както е изписано на табелата, по възможност с населеното място (например "Fulda Bahnhof", "München, Marienplatz").`, uk: `Зупинка "${q}" мені не відома. Назвіть ім'я так, як воно написане на табличці, краще з населеним пунктом (наприклад "Fulda Bahnhof", "München, Marienplatz").`, ro: `Nu cunosc o stație numită "${q}". Dați numele așa cum apare pe indicator, ideal cu localitatea (de ex. "Fulda Bahnhof", "München, Marienplatz").`, tr: `"${q}" adlı bir durak bilmiyorum. Lütfen adı tabelada yazdığı gibi, mümkünse yerleşim yeriyle verin (örn. "Fulda Bahnhof", "München, Marienplatz").` });
}

/** A session holds at most this many open watches, as today's server does. */
export { MAX_WATCHES };

/**
 * What a closure's line says beside its headline, which may name only the works or the section: the road closed or a
 * junction's ramp closed, and from when where it is still to come. Undefined for any other entry, and where the
 * headline says all of it: a road closed now by "gesperrt" or "Sperrung", a ramp closed now by naming the junction
 * as well. A start still to come is always said, as the line carries only the end.
 */
export function closedWord(s: T.RoadSituation, what: string, language: Language, now = new Date()): string | undefined {
  if (!isClosure(s) || isOver(s, now)) return undefined;
  const ramp = closureScopeOf(s) === "ramp";
  const start = wordsStart(s);
  if (start !== null && wordsToCome(s, now)) {
    const from = berlinDateTime(start, language);
    return ramp
      ? pick(language, { de: `Anschlussstelle gesperrt ab ${from}`, en: `junction ramp closed from ${from}`, ru: `съезд закрыт с ${from}`, bg: `пътният възел е затворен от ${from}`, uk: `з’їзд закрито з ${from}`, ro: `racord închis din ${from}`, tr: `kavşak bağlantısı ${from} itibarıyla kapalı` })
      : pick(language, { de: `gesperrt ab ${from}`, en: `closed from ${from}`, ru: `закрыто с ${from}`, bg: `затворено от ${from}`, uk: `закрито з ${from}`, ro: `închis din ${from}`, tr: `${from} itibarıyla kapalı` });
  }
  // The words of a phase that is over, or of one to come without a date, close nothing now: withPhase says which it is.
  if (phaseIdle(s, now)) return undefined;
  if (ramp) {
    if (language === "de" && /sperr/iu.test(what) && /Anschlussstelle|Auffahrt|Abfahrt|Ausfahrt|Zufahrt|Rampe|(?<!\p{L})AS(?!\p{L})/u.test(what)) return undefined;
    return pick(language, { de: "Anschlussstelle gesperrt", en: "junction ramp closed", ru: "съезд закрыт", bg: "пътният възел е затворен", uk: "з’їзд закрито", ro: "racord închis", tr: "kavşak bağlantısı kapalı" });
  }
  if (language === "de" ? /sperr/iu.test(what) : what === KIND()[language].closure) return undefined;
  return pick(language, { de: "gesperrt", en: "closed", ru: "закрыто", bg: "затворено", uk: "закрито", ro: "închis", tr: "kapalı" });
}

/** Whether an entry's stated end is past: it holds, and closes, nothing any more. */
function isOver(s: Pick<T.RoadSituation, "validity">, now: Date): boolean {
  return s.validity.until !== null && Date.parse(s.validity.until) <= now.getTime();
}

/** Whether an entry closes a road at `now` or from a stated start still to come: what closedWord says, whatever the headline says already. */
function closes(s: T.RoadSituation, now: Date): boolean {
  return isClosure(s) && !isOver(s, now) && (wordsToCome(s, now) ? wordsStart(s) !== null : !phaseIdle(s, now));
}

/** The kind an entry's line leads with: works that close their road are a closure, whatever kind they came under. */
function kindWord(s: T.RoadSituation, language: Language, now: Date): string {
  return wordOf(KIND()[language], s.kind === "roadworks" && closes(s, now) ? "closure" : s.kind) ?? KIND()[language].other;
}

/** That an entry's position is approximate, where the API says so (2.33.0's positionApproximate); undefined else. */
function roughly(s: T.RoadSituation, language: Language): string | undefined {
  if (s.positionApproximate !== true) return undefined;
  return pick(language, { de: "Lage ungefähr", en: "position approximate", ru: "местоположение приблизительное", bg: "мястото е приблизително", uk: "місце приблизне", ro: "poziție aproximativă", tr: "konum yaklaşık" });
}

/** The end of every line of a road entry: its distance from an asked place, and that its position is approximate. */
function lineEnd(s: T.RoadSituation, language: Language): string {
  return [s.distanceM === undefined ? undefined : km(nearestM(s)!, language), roughly(s, language)].filter((x) => x !== undefined).map((x) => ` · ${x}`).join("");
}

/** roadPlace where no line of the entry follows it, so it says itself that the position is approximate. */
function placeAlone(s: T.RoadSituation, language: Language): string | null {
  const on = roadPlace(s, language);
  const rough = roughly(s, language);
  return on === null || rough === undefined ? on : `${on} (${rough})`;
}

/** "geplant ab 10.04.2026, 08:00": the start of an entry that is still to come. */
function plannedFrom(from: string, language: Language): string {
  return pick(language, { de: `geplant ab ${from}`, en: `planned from ${from}`, ru: `запланировано с ${from}`, bg: `планирано от ${from}`, uk: `заплановано з ${from}`, ro: `planificat din ${from}`, tr: `${from} itibarıyla planlanıyor` });
}

/** What a publisher states of works: the entry's own facts, or those of each section where it is told once for several. */
function worksSaid(s: T.RoadSituation, language: Language, now: Date): string[] {
  const from = (t: string | null): string => (t === null ? "?" : berlinDateTime(t, language));
  const sections = sectionsText(s, language, now, (v) => `${from(v.from)} – ${from(v.until)}`, (m) => km(m, language));
  return sections.length > 0 ? sections : workFactsText(s, language, worksNow(s, now));
}

export function situationLine(s: T.RoadSituation, language: Language): string {
  const now = new Date();
  const until = s.validity.until === null ? "" : pick(language, { de: ` bis ${berlinDateTime(s.validity.until, language)}`, en: ` until ${berlinDateTime(s.validity.until, language)}`, ru: ` до ${berlinDateTime(s.validity.until, language)}`, bg: ` до ${berlinDateTime(s.validity.until, language)}`, uk: ` до ${berlinDateTime(s.validity.until, language)}`, ro: ` până la ${berlinDateTime(s.validity.until, language)}`, tr: ` ${berlinDateTime(s.validity.until, language)} tarihine kadar` });
  // An entry still to come is said as planned from its start: its end alone would read as if it held now.
  // A closure's own word says that start already ("gesperrt ab …"): it is said once.
  const planned = s.wordsPhase === undefined && wordsToCome(s, now) && (isRecommendation(s) || !isClosure(s)) ? ` · ${plannedFrom(berlinDateTime(s.validity.from!, language), language)}` : "";
  const delay = s.delayMin === null ? "" : pick(language, { de: ` (+${s.delayMin} min)`, en: ` (+${s.delayMin} min)`, ru: ` (+${s.delayMin} мин)`, bg: ` (+${s.delayMin} мин)`, uk: ` (+${s.delayMin} хв)`, ro: ` (+${s.delayMin} min)`, tr: ` (+${s.delayMin} dk)` });
  const where = [s.road ?? "", s.directionText ?? ""].filter((x) => x.trim() !== "").join(" ");
  // A situation with no road starts with its words.
  const what = headlineWords(s, language);
  const word = KIND()[language].recommendation;
  // Said to be a recommendation whatever its headline says, so it is not read as a rule.
  const closed = isRecommendation(s) && what !== word ? word : closedWord(s, what, language);
  return `- ${where === "" ? "" : `${where}: `}${closed === undefined ? "" : `${closed} · `}${what} · ${[streetOf(s, language), ...worksSaid(s, language, now)].join(" · ")}${delay}${s.wordsPhase === undefined ? `${planned}${until}` : ` · ${withPhase(s, until.trim(), language)}`}${lineEnd(s, language)}`;
}

/**
 * The municipality the API gives an entry that no junction places, with its district where that says more: "in Haan
 * (Kreis Mettmann)" where the entry lies in it, "near Haan (…)" where its centre is only the nearest. Undefined for none.
 */
function municipalityWords(s: T.RoadSituation, language: Language): string | undefined {
  const near = s.nearMunicipality;
  const name = near?.name.trim() ?? "";
  if (near === undefined || name === "") return undefined;
  const kreis = near.district?.includes(name) === true ? null : kreisWord(near.district, language);
  const town = kreis === null ? name : `${name} (${kreis})`;
  return near.inside
    ? pick(language, { de: `in ${town}`, en: `in ${town}`, ru: `в ${town}`, bg: `в ${town}`, uk: `у ${town}`, ro: `în ${town}`, tr: `${town} içinde` })
    : nearTown(town, language);
}

function nearTown(town: string, language: Language): string {
  return pick(language, { de: `in der Nähe von ${town}`, en: `near ${town}`, ru: `недалеко от ${town}`, bg: `близо до ${town}`, uk: `неподалік від ${town}`, ro: `în apropiere de ${town}`, tr: `${town} yakınında` });
}

/** That municipality as data. */
function municipalityData({ nearMunicipality: m }: T.RoadSituation): Record<string, unknown> {
  return m === undefined ? {} : { municipality: { name: m.name, district: m.district, inside: m.inside, distanceM: m.distanceM } };
}

/**
 * Where an entry is whose publisher names no place: in or near the municipality the API gives, else near the town the API gives (the nearest of 10,000 people or more
 * to its junction, within 10 km: a hint, not where it lies), else in its Land, each with the word that the exact place
 * is not given; else that word alone.
 */
export function unnamedPlace(s: T.RoadSituation, language: Language): string {
  const municipality = municipalityWords(s, language);
  if (municipality !== undefined) return municipality;
  const town = s.town?.name.trim() ?? "";
  const rough = town !== "" ? nearTown(town, language)
    : s.state === undefined || s.state === null ? undefined : LAENDER()[s.state]?.[language];
  if (rough !== undefined) return pick(language, { de: `${rough}, genauer Ort nicht angegeben`, en: `${rough}, exact place not given`, ru: `${rough}, точное место не указано`, bg: `${rough}, точното място не е посочено`, uk: `${rough}, точне місце не вказано`, ro: `${rough}, locul exact neindicat`, tr: `${rough}, tam yer belirtilmemiş` });
  return pick(language, { de: "Ort nicht angegeben", en: "place not given", ru: `место не указано`, bg: `място не е посочено`, uk: `місце не вказано`, ro: `loc neindicat`, tr: `yer belirtilmemiş` });
}

/**
 * Where a place's entry is (#290 A1, round Q9 "Stau in Köln": "Straßensperrung until 23/12/2026 · 400 m" named no
 * street): the publisher's subtitle, else the first line of its text, else its stretch on the road; "place not
 * given" where the source has none. A bare point is no street and is not read out. A message that may not be cut is
 * said whole or in our own words (publisherPlace).
 */
export function streetOf(s: T.RoadSituation, language: Language): string {
  const { text } = publisherPlace(s, 100, language);
  if (typeof text === "string") return text;
  const on = s.position === undefined || s.position === null ? null : roadPlace({ ...s, location: null }, language);
  return on ?? (text === undefined ? inTheMessage(language) : null) ?? unnamedPlace(s, language);
}

/**
 * A lorry rule's layer in words: the code is never read out. Built per call in a function declaration: a
 * module-level table (or arrow) is mutated statically, each mutant against the whole suite (STATIC_MAX in
 * scripts/mutation.mjs); in a function only the tests that read it run.
 */
function lorryLayer(language: Language): Record<string, string> {
  const words: Record<Language, Record<string, string>> = {
    de: { long_lorry: "Lang-Lkw-Positivnetz", restriction: "Beschränkung", priority_route: "Lkw-Vorrangroute", zone: "Lkw-Zone" },
    en: { long_lorry: "long-lorry positive network (Lang-Lkw-Positivnetz)", restriction: "restriction", priority_route: "lorry priority route (Lkw-Vorrangroute)", zone: "lorry zone" }, ru: { long_lorry: "сеть для длинных грузовиков (Lang-Lkw-Positivnetz)", restriction: "ограничение", priority_route: "приоритетный маршрут для грузовиков (Lkw-Vorrangroute)", zone: "зона для грузовиков" }, bg: { long_lorry: "мрежа за дълги камиони (Lang-Lkw-Positivnetz)", restriction: "ограничение", priority_route: "приоритетен маршрут за камиони (Lkw-Vorrangroute)", zone: "зона за камиони" }, uk: { long_lorry: "мережа для довгих вантажівок (Lang-Lkw-Positivnetz)", restriction: "обмеження", priority_route: "пріоритетний маршрут для вантажівок (Lkw-Vorrangroute)", zone: "зона для вантажівок" }, ro: { long_lorry: "rețeaua pentru camioane lungi (Lang-Lkw-Positivnetz)", restriction: "restricție", priority_route: "rută prioritară pentru camioane (Lkw-Vorrangroute)", zone: "zonă pentru camioane" }, tr: { long_lorry: "uzun kamyon ağı (Lang-Lkw-Positivnetz)", restriction: "kısıtlama", priority_route: "kamyon öncelikli güzergâhı (Lkw-Vorrangroute)", zone: "kamyon bölgesi" },
  };
  return words[language];
}

/** What a lorry restriction limits, in words; a kind not listed is said as published (open enumeration). Built per call, as lorryLayer. */
function lorryKind(language: Language): Record<string, string> {
  const words: Record<Language, Record<string, string>> = {
    de: { height: "Höhe", weight: "Gewicht", width: "Breite", length: "Länge", axle_load: "Achslast", ban: "Durchfahrtverbot" },
    en: { height: "height limit", weight: "weight limit", width: "width limit", length: "length limit", axle_load: "axle-load limit", ban: "no through traffic" }, ru: { height: "ограничение высоты", weight: "ограничение массы", width: "ограничение ширины", length: "ограничение длины", axle_load: "ограничение осевой нагрузки", ban: "проезд запрещён" }, bg: { height: "ограничение на височината", weight: "ограничение на масата", width: "ограничение на ширината", length: "ограничение на дължината", axle_load: "ограничение на натоварването на ос", ban: "забрана за преминаване" }, uk: { height: "обмеження висоти", weight: "обмеження маси", width: "обмеження ширини", length: "обмеження довжини", axle_load: "обмеження осьового навантаження", ban: "проїзд заборонено" }, ro: { height: "limită de înălțime", weight: "limită de masă", width: "limită de lățime", length: "limită de lungime", axle_load: "limită de sarcină pe osie", ban: "accesul interzis" }, tr: { height: "yükseklik sınırı", weight: "ağırlık sınırı", width: "genişlik sınırı", length: "uzunluk sınırı", axle_load: "dingil yükü sınırı", ban: "geçiş yasağı" },
  };
  return words[language];
}

/** One lorry rule: where, its layer, the publisher's words (else the figure as published), the direction it applies in. */
export function lorryLine(x: T.LorryRule, language: Language): string {
  const where = [x.road, x.street, x.municipality].filter((p): p is string => p !== null && p.trim() !== "").join(", ");
  const figure = x.value === null ? null : `${String(x.value).replace(".", pick(language, { de: ",", en: ".", ru: decimalMark(language), bg: decimalMark(language), uk: decimalMark(language), ro: decimalMark(language), tr: decimalMark(language) }))}${x.unit === null ? "" : ` ${x.unit}`}`;
  const kind = x.kind === null ? null : lorryKind(language)[x.kind] ?? x.kind;
  const words = x.publishedText ?? ([kind, figure].filter((p) => p !== null).join(" ") || null);
  const dir = x.direction === undefined || x.direction === null || x.direction.trim() === "" ? "" : ` (${x.direction})`;
  return `- ${where === "" ? "" : `${where}: `}${lorryLayer(language)[x.layer] ?? x.layer}${words === null ? "" : `: ${words}`}${dir}`;
}

/** The lamp's colour and its reason in words, as today's server says them (autobahn-ampel.ts); the code is never read out. */
function lampWords(language: Language): Record<T.Lamp, string> {
  // Built per call, as lorryLayer: at module level each of its mutants is static and runs the whole suite.
  const words: Record<Language, Record<T.Lamp, string>> = {
    de: { red: "Rot", amber: "Gelb", green: "Grün" },
    en: { red: "red", amber: "yellow", green: "green" }, ru: { red: "красный", amber: "жёлтый", green: "зелёный" }, bg: { red: "червено", amber: "жълто", green: "зелено" }, uk: { red: "червоний", amber: "жовтий", green: "зелений" }, ro: { red: "roșu", amber: "galben", green: "verde" }, tr: { red: "kırmızı", amber: "sarı", green: "yeşil" },
  };
  return words[language];
}
/** A reason the API gives that has no word here: that there is one, never which. */
const otherReason = (language: Language): string => pick(language, { de: "ein anderer Grund", en: "another reason", ru: "другая причина", bg: "друга причина", uk: "інша причина", ro: "alt motiv", tr: "başka bir neden" });
function REASON(): Record<Language, Record<T.LampReasonCode, string>> {
  return {
  de: {
    road_closed: "Vollsperrung", ramp_closed: "Anschlussstelle gesperrt", safety: "Gefahr auf der Fahrbahn", bridge_closed: "Brücke gesperrt",
    long_jam: "Stau", jam: "Stau", weather_warning: "DWD-Warnung", slippery: "Glättegefahr", warning: "Verkehrsmeldung",
    narrowing: "Baustelle oder Einschränkung", limited_sight: "eingeschränkte Sicht — eine Quelle ist nicht aktuell oder nicht lesbar",
  },
  en: {
    road_closed: "full closure", ramp_closed: "a junction ramp closed", safety: "danger on the road", bridge_closed: "bridge closed",
    long_jam: "jam", jam: "jam", weather_warning: "DWD warning", slippery: "slippery road", warning: "traffic message",
    narrowing: "roadworks or a restriction", limited_sight: "limited sight — a source is not current or could not be read",
  }, ru: { road_closed: "полное перекрытие", ramp_closed: "закрыт съезд развязки", safety: "опасность на дороге", bridge_closed: "мост закрыт", long_jam: "пробка", jam: "пробка", weather_warning: "предупреждение DWD", slippery: "скользкая дорога", warning: "дорожное сообщение", narrowing: "дорожные работы или ограничение", limited_sight: "ограниченный обзор — один источник не актуален или не читается", }, bg: { road_closed: "пълно затваряне", ramp_closed: "затворен изход на възел", safety: "опасност на пътя", bridge_closed: "затворен мост", long_jam: "задръстване", jam: "задръстване", weather_warning: "предупреждение на DWD", slippery: "хлъзгав път", warning: "пътно съобщение", narrowing: "ремонт или ограничение", limited_sight: "ограничена видимост — един източник не е актуален или не може да бъде прочетен", }, uk: { road_closed: "повне перекриття", ramp_closed: "закритий з'їзд розв'язки", safety: "небезпека на дорозі", bridge_closed: "міст закрито", long_jam: "затор", jam: "затор", weather_warning: "попередження DWD", slippery: "слизька дорога", warning: "дорожнє повідомлення", narrowing: "дорожні роботи або обмеження", limited_sight: "обмежений огляд — одне джерело не актуальне або не читається", }, ro: { road_closed: "închidere totală", ramp_closed: "o bretea de nod închisă", safety: "pericol pe carosabil", bridge_closed: "pod închis", long_jam: "ambuteiaj", jam: "ambuteiaj", weather_warning: "avertizare DWD", slippery: "drum alunecos", warning: "informare de trafic", narrowing: "lucrări sau o restricție", limited_sight: "vizibilitate limitată — o sursă nu este actuală sau nu a putut fi citită", }, tr: { road_closed: "tam kapanma", ramp_closed: "bir kavşak rampası kapalı", safety: "yolda tehlike", bridge_closed: "köprü kapalı", long_jam: "trafik sıkışıklığı", jam: "trafik sıkışıklığı", weather_warning: "DWD uyarısı", slippery: "kaygan yol", warning: "trafik bildirimi", narrowing: "yol çalışması veya kısıtlama", limited_sight: "sınırlı görüş — bir kaynak güncel değil veya okunamadı", },
};
}

/** How grave a lamp is. One not known here, or not given, stands above green: it may be any, so green never hides it. */
function lampRank(lamp: string | null | undefined): number {
  return wordOf({ green: 0, amber: 2, red: 3 } satisfies Record<T.Lamp, number>, lamp) ?? 1;
}

export function lampText(d: Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasonsTotal">, language: Language, listed = false): string {
  const lamp = wordOf(lampWords(language), d.lamp) ?? notKnown(language);
  const light = pick(language, { de: `Ampel ${lamp}`, en: `traffic light ${lamp}`, ru: `светофор ${lamp}`, bg: `светофар ${lamp}`, uk: `світлофор ${lamp}`, ro: `semafor ${lamp}`, tr: `trafik ışığı ${lamp}` });
  // `listed`: closures stand in the list and none is in force, so the sentence says "in force", never that nothing is reported.
  if (listed && d.lamp === "green") {
    return pick(language, { de: `Ampel ${lamp}: von Autobahn GmbH, Polizei/Ländern und DWD nichts in Kraft gemeldet — keine Garantie für freie Fahrt`, en: `traffic light ${lamp}: nothing in force reported by the Autobahn GmbH, the police/Länder or the DWD — no guarantee the road is clear`, ru: `светофор ${lamp}: от Autobahn GmbH, полиции/земель и DWD нет сообщений о действующих событиях — это не гарантия свободной дороги`, bg: `светофар ${lamp}: от Autobahn GmbH, полицията/провинциите и DWD не е съобщено нищо в сила — без гаранция за свободен път`, uk: `світлофор ${lamp}: від Autobahn GmbH, поліції/земель і DWD немає повідомлень про чинні події — це не гарантія вільної дороги`, ro: `semafor ${lamp}: nimic în vigoare raportat de Autobahn GmbH, poliție/landuri sau DWD — nicio garanție că drumul e liber`, tr: `trafik ışığı ${lamp}: Autobahn GmbH, polis/eyaletler veya DWD yürürlükte bir şey bildirmedi — yolun açık olduğunun garantisi değil` });
  }
  if (d.lamp === "green") {
    return pick(language, { de: `Ampel ${lamp}: von Autobahn GmbH, Polizei/Ländern und DWD nichts gemeldet — keine Garantie für freie Fahrt`, en: `traffic light ${lamp}: nothing reported by the Autobahn GmbH, the police/Länder or the DWD — no guarantee the road is clear`, ru: `светофор ${lamp}: от Autobahn GmbH, полиции/земель и DWD ничего не сообщено — это не гарантия свободной дороги`, bg: `светофар ${lamp}: от Autobahn GmbH, полицията/провинциите и DWD нищо не е съобщено — без гаранция за свободен път`, uk: `світлофор ${lamp}: від Autobahn GmbH, поліції/земель і DWD нічого не повідомлено — це не гарантія вільної дороги`, ro: `semafor ${lamp}: nimic raportat de Autobahn GmbH, poliție/landuri sau DWD — nicio garanție că drumul e liber`, tr: `trafik ışığı ${lamp}: Autobahn GmbH, polis/eyaletler veya DWD hiçbir şey bildirmedi — yolun açık olduğunun garantisi değil` });
  }
  // Only green says that nothing is reported: a lamp not known here is said to be not known, beside it only a reason that is known.
  if (d.lampReason === null || (wordOf(lampWords(language), d.lamp) === undefined && wordOf(REASON()[language], d.lampReason) === undefined)) return light;
  // Today's ampel adds "(und N weitere Gründe)" over its folded reasons. The API's lampReasons count every
  // situation unfolded, so the count is the proposed lampReasonsTotal, said only where the API sends it.
  const more = (d.lampReasonsTotal ?? 1) - 1;
  const tail = more <= 0 ? "" : pick(language, { de: ` (und ${more} ${more === 1 ? "weiterer Grund" : "weitere Gründe"})`, en: ` (and ${more} more ${more === 1 ? "reason" : "reasons"})`, ru: ` (и ещё причин: ${more})`, bg: ` (и още ${more} ${more === 1 ? "причина" : "причини"})`, uk: ` (і ще причин: ${more})`, ro: ` (și încă ${more} ${more === 1 ? "motiv" : "motive"})`, tr: ` (ve ${more} neden daha)` });
  const why = wordOf(REASON()[language], d.lampReason) ?? otherReason(language);
  return `${light}: ${why}${tail}`;
}

/** A situation in force at `now`: begun (a start exactly now is begun) and not ended (an end exactly now is ended); one whose words are of a phase not in force is not. */
export function inForce(s: Pick<T.RoadSituation, "validity" | "wordsPhase">, now: Date): boolean {
  if (phaseIdle(s, now)) return false;
  const t = now.getTime();
  return (s.validity.from === null || Date.parse(s.validity.from) <= t) && (s.validity.until === null || Date.parse(s.validity.until) > t);
}

/**
 * The instant the API read what its answer says: its body may be written minutes later over a read it keeps. An entry of
 * `meta.freshness` states it as its data's instant plus that data's age at the read; without one, when it was written.
 */
function readAt(meta: DataMeta): number {
  const reads = (meta.freshness ?? []).map((f) => Date.parse(String(f.dataAsOf)) + (f.ageS ?? Number.NaN) * 1000).filter((t) => !Number.isNaN(t));
  return Math.min(Date.parse(meta.generatedAt), ...reads);
}

/**
 * An answer of road conditions as it stands at `now`: a closure of the carriageway that was still to come at the API's
 * read and has begun since, by its phase or by its own start, turns the lamp red and is counted, in the text and in the
 * structured result alike. The road-wide counts, the road operator's and those of the traffic messages beside them, leave
 * out what is only announced, so one begun since joins its own; the operator's leaves the announced ones, which are
 * the operator's alone, and their earliest start, once passed, is no longer said; a phase's works have begun before and are not counted twice.
 */
export function asNow<E extends Envelope<T.RoadConditionsData>>(r: E, now: Date): E {
  const d = r.data;
  const read = readAt(r.meta);
  const begun = d.situations.filter((s) => (s.wordsPhase === undefined ? Date.parse(String(s.validity.from)) > read : s.wordsPhase.state === "not_begun") && isClosure(s) && inForce(s, now) && closesCarriageway(s));
  if (begun.length === 0) return r;
  const had = d.lampReasons?.find((x) => x.reason === "road_closed");
  const uncounted = begun.filter((s) => s.wordsPhase === undefined);
  const operators = uncounted.filter((s) => typeof s.autobahnList === "string").length;
  const messages = uncounted.filter((s) => s.id.startsWith("datex:")).length;
  const plan = d.roadWide?.announced;
  const announced = plan === undefined || operators === 0 ? {}
    : { announced: { ...plan, closures: Math.max(0, plan.closures - operators), from: Date.parse(String(plan.from)) <= now.getTime() ? null : plan.from } };
  return { ...r, data: {
    ...d, lamp: "red", lampReason: "road_closed",
    ...(d.lampReasons === undefined ? {} : { lampReasons: [{ reason: "road_closed", lamp: "red", count: (had?.count ?? 0) + begun.length }, ...d.lampReasons.filter((x) => x !== had)] }),
    ...(d.lampReasonsTotal === undefined ? {} : { lampReasonsTotal: d.lampReasonsTotal + (had === undefined ? 1 : 0) }),
    ...(d.roadWide === undefined || d.roadWide === null ? {} : { roadWide: { ...d.roadWide, closures: d.roadWide.closures + operators, police: { ...d.roadWide.police, closures: d.roadWide.police.closures + messages }, ...announced } }),
  } };
}

/** One read of road conditions, as it stands now. */
async function readRoads(api: ToolContext["api"], op: "getMotorwayConditions" | "listRoadConditions" | "listStateRoadConditions", query: Record<string, string | string[] | number | undefined>): Promise<Envelope<T.RoadConditionsData>> {
  return asNow(await api.get<T.RoadConditionsData>(op, query), new Date());
}

type LampOf = Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasons" | "lampReasonsTotal" | "situations">;

/**
 * The lamp as the answer may say it now (#289 A, round 2.7.8 Q1-Q4: red over a closure valid only from next week,
 * and over ramp closures). Red for a full closure stands only while a closure in force is among the entries read;
 * when every closure the API counted is read and none is in force, the lamp is the next reason's, and the earliest
 * planned start is said beside it. A ramp closure alone is yellow at most. Otherwise the API's lamp is kept.
 */
export function lampNow(d: LampOf, now: Date): Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasonsTotal"> & { plannedFrom?: string } {
  if (d.lamp !== "red" || d.lampReasons === undefined) return d;
  const reasons = d.lampReasons.filter((r) => r.count > 0);
  const reds = reasons.filter((r) => r.lamp === "red");
  if (reds.length > 0 && reds.every((r) => r.reason === "ramp_closed")) return { lamp: "amber", lampReason: "ramp_closed", ...(d.lampReasonsTotal === undefined ? {} : { lampReasonsTotal: d.lampReasonsTotal }) };
  if (d.lampReason !== "road_closed") return d;
  // Every closure the API counted (its road and ramp closures) must be among the entries read. A closure in force
  // keeps the red unless it may be one of the counted ramp closures: no road_closed severity, no more than they.
  const closures = d.situations.filter(isClosure);
  const counted = (k: string): number => reasons.filter((r) => r.reason === k).reduce((n, r) => n + r.count, 0);
  const ramps = counted("ramp_closed");
  if (closures.length === 0 || closures.length < counted("road_closed") + ramps) return d;
  const live = closures.filter((s) => inForce(s, now));
  // A closure the API counted as the road's but whose publisher's text names a ramp is one more ramp (#289 Q2).
  const textRamps = live.filter((s) => s.closureScope !== "ramp" && closureScopeOf(s) === "ramp").length;
  if (live.some(closesCarriageway) || live.length > ramps + textRamps) return d;
  const starts = closures.filter((s) => !inForce(s, now) && closureScopeOf(s) !== "ramp").map(wordsStart).filter((f): f is string => f !== null && Date.parse(f) > now.getTime()).sort();
  const rest = reasons.filter((r) => r.reason !== "road_closed");
  // The gravest reason left, a ramp's yellow at most; one of a lamp not known here is never passed over for a green one.
  const rank = (r: T.LampReason): number => lampRank(r.reason === "ramp_closed" ? "amber" : r.lamp);
  const next = rest.reduce<T.LampReason | undefined>((a, r) => (a === undefined || rank(r) > rank(a) ? r : a), undefined);
  // A ramp closed in force is yellow at least, the API's count of it or not.
  const rampNow = textRamps > 0 && (next === undefined || rank(next) < lampRank("amber"));
  const lamp = rampNow ? "amber" : next === undefined ? "green" : next.reason === "ramp_closed" ? "amber" : next.lamp;
  const total = d.lampReasonsTotal === undefined ? {} : { lampReasonsTotal: Math.max(1, d.lampReasonsTotal - 1) };
  return { lamp, lampReason: rampNow ? "ramp_closed" : next?.reason ?? null, ...total, ...(starts[0] === undefined ? {} : { plannedFrom: starts[0] }) };
}

/** The lamp's sentence for the answer: lampNow's lamp, and the planned full closure's start where only it had turned it red. */
export function lampLine(d: LampOf, language: Language, now: Date): string {
  const l = lampNow(d, now);
  const at = l.plannedFrom === undefined ? null : standTime(l.plannedFrom, language, now);
  if (at === null) return `${lampText(l, language, d.situations.some((s) => isClosure(s) && !inForce(s, now)))}${l.lamp === "red" && l.lampReason === "road_closed" ? redClosureWords(d.situations, language, now) : ""}.`;
  const planned = pick(language, { de: `Vollsperrung geplant ab ${at}, jetzt nicht in Kraft`, en: `full closure planned from ${at}, not in force now`, ru: `полное перекрытие запланировано с ${at}, сейчас не действует`, bg: `пълно затваряне, планирано от ${at}, сега не е в сила`, uk: `повне перекриття заплановано з ${at}, зараз не діє`, ro: `închidere totală planificată de la ${at}, nu este în vigoare acum`, tr: `${at} itibarıyla tam kapanma planlandı, şu anda yürürlükte değil` });
  if (l.lamp === "green") return pick(language, { de: `Ampel Grün: nichts in Kraft gemeldet; ${planned}.`, en: `traffic light green: nothing in force reported; ${planned}.`, ru: `светофор зелёный: о действующих событиях не сообщено; ${planned}.`, bg: `светофар зелено: нищо в сила не е съобщено; ${planned}.`, uk: `світлофор зелений: про чинні події не повідомлено; ${planned}.`, ro: `semafor verde: nimic în vigoare raportat; ${planned}.`, tr: `trafik ışığı yeşil: yürürlükte bir şey bildirilmedi; ${planned}.` });
  return `${lampText(l, language)}; ${planned}.`;
}

/**
 * The closure that holds the lamp red (#289 A1, round Q4 "Stau in Bayern": red over a list led by ramp closures and
 * closures from next week): the first in force that closes the carriageway, by its publisher's scope, else by its
 * severity where the publisher gives no scope. Undefined when none of the rows read is one.
 */
export function redClosure(rows: readonly T.RoadSituation[], now: Date): T.RoadSituation | undefined {
  return rows.find((s) => isClosure(s) && inForce(s, now) && closesCarriageway(s));
}

/** Where a closure is, in the publisher's words (headline and subtitle), else on its road (roadPlace); "place not given" where neither says. */
export function closureWhere(s: T.RoadSituation, language: Language): string {
  // A bare kind word ("Vollsperrung") names no place.
  const own = publisherHeadline(s).trim();
  const head = /^(?:voll)?sperrung$/iu.test(own) ? "" : own;
  const words = [head, (s.subtitle ?? "").trim()].filter((x) => x !== "").join(" · ") || placeAlone(s, language);
  if (words === null) return [s.road, unnamedPlace(s, language)].filter((x) => x !== null).join(", ");
  return s.road === null || roadKey(words).startsWith(roadKey(s.road)) ? words : `${s.road} ${words}`;
}

/** The red lamp's closure said beside it: where and since when; that none is listed where the rows read hold none. */
function redClosureWords(rows: readonly T.RoadSituation[], language: Language, now: Date): string {
  const s = redClosure(rows, now);
  if (s === undefined) return pick(language, { de: " (die Sperrung steht nicht unter den gelisteten Meldungen)", en: " (the closure is not among the listed entries)", ru: ` (перекрытия нет среди перечисленных сообщений)`, bg: ` (затварянето не е сред изброените съобщения)`, uk: ` (перекриття немає серед перелічених повідомлень)`, ro: ` (închiderea nu se află printre intrările listate)`, tr: ` (kapanma listelenen kayıtlar arasında değil)` });
  const start = wordsStart(s);
  const since = start === null ? "" : pick(language, { de: `, seit ${standTime(start, language, now)}`, en: `, since ${standTime(start, language, now)}`, ru: `, с ${standTime(start, language, now)}`, bg: `, от ${standTime(start, language, now)}`, uk: `, з ${standTime(start, language, now)}`, ro: `, din ${standTime(start, language, now)}`, tr: `, ${standTime(start, language, now)} saatinden beri` });
  return ` — ${closureWhere(s, language)}${since}`;
}

/** From this rank on an entry is no danger. */
const FIRST_AFTER_DANGERS = 2;
/** The rank of what starts later. */
const PLANNED_RANK = 8;

/**
 * Where an entry stands in a road's list (viafrei-api#599, #289 A, B): a danger by its words (a wrong-way driver, people
 * or things on the road), any other hazard or accident; [2: what lies near an asked place, autobahnRows]; the jams; the
 * closures in force of the carriageway, then of ramps; the other reports; the roadworks; what starts later, as planned.
 */
function autobahnRank(s: T.RoadSituation, now: Date): number {
  const current = inForce(s, now);
  if (current && (lampReasonOf(s) === "safety" || namesDanger(s))) return 0;
  if (current && (s.kind === "hazard" || s.kind === "accident" || (s.kind === "other" && foldedWords(s).includes("unfall")))) return 1;
  if (isJam(s)) return 3;
  if (wordsToCome(s, now)) return PLANNED_RANK;
  if (isClosure(s)) return closureScopeOf(s) === "ramp" ? 5 : 4;
  return s.kind === "roadworks" ? 7 : 6;
}

/** A road's entries by autobahnRank; entries of one rank keep the API's order. */
export function autobahnOrder(rows: readonly T.RoadSituation[], now: Date): T.RoadSituation[] {
  return rows.map((s, i) => ({ s, i, rank: autobahnRank(s, now) })).sort((a, b) => a.rank - b.rank || a.i - b.i).map((x) => x.s);
}

/**
 * A Land's closures and narrowings as the API counts them (#289 AC 5), in force and planned alike: the lamp's reasons
 * beyond the jams, in a fixed order, each with its count. A closure the API counted as the road's whose publisher's
 * text names a ramp is counted as a ramp, as the lamp and the list read it (lampNow's textRamps, #289 Q2), but never
 * one the listed closures the lamp reads as the carriageway's (closesCarriageway) already account for. The API
 * gives a Land no roadworks figure, so none is said. Null when none is counted.
 */
export function landCountsLine(d: Pick<T.RoadConditionsData, "lampReasons" | "situations">, language: Language): string | null {
  const count = (reason: string): number => d.lampReasons?.filter((r) => r.reason === reason).reduce((sum, r) => sum + r.count, 0) ?? 0;
  // Only what the listed carriageway closures leave of the road_closed count may be a ramp: the Land's lamp names a
  // listed full closure, so the line never says none of them (Bayern 2026-12-01: an A3 section red, "0 Vollsperrungen").
  const closures = d.situations.filter(isClosure);
  const carriageways = closures.filter(closesCarriageway).length;
  const textRamps = Math.max(0, Math.min(count("road_closed") - carriageways, closures.filter((s) => s.closureScope !== "ramp" && closureScopeOf(s) === "ramp").length));
  // German and English put the count before a singular or a plural; the others put it after a plural, which reads for any count.
  const said = [
    [count("road_closed") - textRamps, ["Vollsperrung", "Vollsperrungen"], ["full closure", "full closures"], { ru: "полные перекрытия", bg: "пълни затваряния", uk: "повні перекриття", ro: "închideri complete", tr: "tam kapanma" }],
    [count("ramp_closed") + textRamps, ["gesperrte Anschlussstelle", "gesperrte Anschlussstellen"], ["ramp closure", "ramp closures"], { ru: "закрытые съезды", bg: "затворени пътни възли", uk: "закриті з’їзди", ro: "racorduri închise", tr: "kapalı bağlantı" }],
    [count("narrowing"), ["Baustelle oder Einschränkung", "Baustellen oder Einschränkungen"], ["roadworks site or restriction", "roadworks sites or restrictions"], { ru: "дорожные работы или ограничения", bg: "ремонти или ограничения", uk: "дорожні роботи або обмеження", ro: "lucrări sau restricții", tr: "yol çalışması veya kısıtlama" }],
  ] as const;
  const list = said.filter(([n]) => n > 0).map(([n, de, en, other]) =>
    language === "de" ? `${n} ${de[n === 1 ? 0 : 1]}` : language === "en" ? `${n} ${en[n === 1 ? 0 : 1]}` : `${other[language]}: ${n}`).join(", ");
  if (list === "") return null;
  return pick(language, { de: `Gezählt, in Kraft und geplant: ${list}.`, en: `Counted, in force and planned: ${list}.`, ru: `Посчитано, действующие и запланированные: ${list}.`, bg: `Преброени, действащи и планирани: ${list}.`, uk: `Пораховано, чинні та заплановані: ${list}.`, ro: `Numărate, în vigoare și planificate: ${list}.`, tr: `Sayılan, yürürlükte ve planlanan: ${list}.` });
}

/**
 * A Land's roads beyond its border (#289 C8): the API counts, never lists, what the same filters keep on them
 * outside the Land, so the answer says the count and lists none of it. Null when there is none.
 */
export function elsewhereLine(rows: readonly { road: string; situations: number }[] | undefined, land: string, language: Language): string | null {
  if (rows === undefined || rows.length === 0) return null;
  const list = rows.map((r) => `${r.road} ${r.situations}`).join(", ");
  return pick(language, { de: `Außerhalb von ${land} auf denselben Straßen, gezählt, nicht gelistet: ${list}.`, en: `Outside ${land} on the same roads, counted, not listed: ${list}.`, ru: `За пределами ${land} на тех же дорогах, посчитано, не перечислено: ${list}.`, bg: `Извън ${land} по същите пътища, преброени, не изброени: ${list}.`, uk: `За межами ${land} на тих самих дорогах, пораховано, не перелічено: ${list}.`, ro: `În afara ${land} pe aceleași drumuri, numărate, nelistate: ${list}.`, tr: `${land} dışında aynı yollarda, sayıldı, listelenmedi: ${list}.` });
}

/**
 * Today's count words (check_autobahn_traffic's COPY), built per call: a module-level table of arrow functions made
 * fifty static mutants, each a whole-suite run in the mutation shard that dealt them (STATIC_MAX, scripts/mutation.mjs).
 */
function nWords(): Record<Language, Record<"jams" | "warnings" | "closures" | "roadworks" | "reports" | "restrictions", (n: number) => string>> {
  return {
    de: {
      jams: (n) => `${n} ${n === 1 ? "Stau" : "Staus"}`, warnings: (n) => `${n} ${n === 1 ? "Warnmeldung" : "Warnmeldungen"} (Unfall, Gefahr u. a.)`,
      closures: (n) => `${n} ${n === 1 ? "Sperrung" : "Sperrungen"}`, roadworks: (n) => `${n} ${n === 1 ? "Baustelle" : "Baustellen"}`,
      reports: (n) => `${n} ${n === 1 ? "Meldung" : "Meldungen"}`, restrictions: (n) => `${n} ${n === 1 ? "Einschränkung" : "Einschränkungen"}`,
    },
    en: {
      jams: (n) => `${n} ${n === 1 ? "jam" : "jams"}`, warnings: (n) => `${n} ${n === 1 ? "warning" : "warnings"} (accident, hazard etc.)`,
      closures: (n) => `${n} ${n === 1 ? "closure" : "closures"}`, roadworks: (n) => `${n} ${n === 1 ? "roadworks site" : "roadworks sites"}`,
      reports: (n) => `${n} ${n === 1 ? "traffic message" : "traffic messages"}`, restrictions: (n) => `${n} ${n === 1 ? "restriction" : "restrictions"}`,
    }, ru: { jams: (n) => `пробок: ${n}`, warnings: (n) => `предупреждений (авария, опасность и др.): ${n}`, closures: (n) => `перекрытий: ${n}`, roadworks: (n) => `участков дорожных работ: ${n}`, reports: (n) => `сообщений: ${n}`, restrictions: (n) => `ограничений: ${n}`, }, bg: { jams: (n) => `${n} ${n === 1 ? "задръстване" : "задръствания"}`, warnings: (n) => `${n} ${n === 1 ? "предупреждение" : "предупреждения"} (катастрофа, опасност и др.)`, closures: (n) => `${n} ${n === 1 ? "затваряне" : "затваряния"}`, roadworks: (n) => `${n} ${n === 1 ? "ремонтен участък" : "ремонтни участъка"}`, reports: (n) => `${n} ${n === 1 ? "съобщение" : "съобщения"}`, restrictions: (n) => `${n} ${n === 1 ? "ограничение" : "ограничения"}`, }, uk: { jams: (n) => `заторів: ${n}`, warnings: (n) => `попереджень (аварія, небезпека тощо): ${n}`, closures: (n) => `перекриттів: ${n}`, roadworks: (n) => `ділянок дорожніх робіт: ${n}`, reports: (n) => `повідомлень: ${n}`, restrictions: (n) => `обмежень: ${n}`, }, ro: { jams: (n) => `${n} ${n === 1 ? "ambuteiaj" : `${roDe(n)}ambuteiaje`}`, warnings: (n) => `${n} ${n === 1 ? "avertizare" : `${roDe(n)}avertizări`} (accident, pericol etc.)`, closures: (n) => `${n} ${n === 1 ? "închidere" : `${roDe(n)}închideri`}`, roadworks: (n) => `${n} ${n === 1 ? "șantier" : `${roDe(n)}șantiere`}`, reports: (n) => `${n} ${n === 1 ? "raportare" : `${roDe(n)}raportări`}`, restrictions: (n) => `${n} ${n === 1 ? "restricție" : `${roDe(n)}restricții`}`, }, tr: { jams: (n) => `${n} trafik sıkışıklığı`, warnings: (n) => `${n} uyarı (kaza, tehlike vb.)`, closures: (n) => `${n} kapanma`, roadworks: (n) => `${n} yol çalışması`, reports: (n) => `${n} bildirim`, restrictions: (n) => `${n} kısıtlama`, },
  };
}

/**
 * Today's road-wide headline: the road's jams, other warnings, closures and roadworks; the police/Land messages
 * beside them; what is announced and from when; the time; and NRW's measured traffic state where it measures.
 */
export function roadWideLine(road: string, w: T.RoadWide, language: Language, now: Date = new Date()): string {
  const n = nWords()[language];
  const extra = w.warnings - w.jams;
  // The API counts closures and works by the whole works' time, whatever phase runs now: said as the Land's count is.
  const counted = pick(language, { de: "gezählt, in Kraft und geplant", en: "counted, in force and planned", ru: "посчитано, действующие и запланированные", bg: "преброени, действащи и планирани", uk: "пораховано, чинні та заплановані", ro: "numărate, în vigoare și planificate", tr: "sayılan, yürürlükte ve planlanan" });
  const counts = `${n.jams(w.jams)}${extra > 0 ? `, ${n.warnings(extra)}` : ""}; ${counted}: ${n.closures(w.closures)}, ${n.roadworks(w.roadworks)}`;
  const p = w.police;
  const police = [p.jams > 0 ? n.jams(p.jams) : null, p.closures > 0 ? n.closures(p.closures) : null, p.restrictions > 0 ? n.restrictions(p.restrictions) : null,
    p.roadworks > 0 ? n.roadworks(p.roadworks) : null, p.reports > 0 ? n.reports(p.reports) : null].filter((x): x is string => x !== null);
  const a = w.announced;
  const announced = [a.closures > 0 ? n.closures(a.closures) : null, a.roadworks > 0 ? n.roadworks(a.roadworks) : null, a.reports > 0 ? n.reports(a.reports) : null]
    .filter((x): x is string => x !== null);
  const from = a.from === null ? "" : pick(language, { de: ` ab ${standTime(a.from, language, now)}`, en: ` from ${standTime(a.from, language, now)}`, ru: ` с ${standTime(a.from, language, now)}`, bg: ` от ${standTime(a.from, language, now)}`, uk: ` з ${standTime(a.from, language, now)}`, ro: ` de la ${standTime(a.from, language, now)}`, tr: ` ${standTime(a.from, language, now)} itibarıyla` });
  const m = w.measured;
  const measured = m === null ? "" : (() => {
    const at = m.measuredAt === null ? "" : `, ${pick(language, { de: "Stand", en: "as of", ru: `по состоянию на`, bg: `към`, uk: `станом на`, ro: `la`, tr: `durum:` })} ${standTime(m.measuredAt, language, now)}`;
    const words = pick(language, { de: "Stillstand|zähfließend|dicht|frei", en: "standstill|slow|heavy|free-flowing", ru: `стоит|медленно|плотно|свободно`, bg: `в застой|бавно|натоварено|свободно`, uk: `стоїть|повільно|щільно|вільно`, ro: `blocat|lent|aglomerat|fluent`, tr: `duruyor|yavaş|yoğun|akıcı` }).split("|");
    const parts = [m.standstill > 0 ? `${m.standstill} ${words[0]}` : null, m.slow > 0 ? `${m.slow} ${words[1]}` : null, m.heavy > 0 ? `${m.heavy} ${words[2]}` : null, `${m.free} ${words[3]}`]
      .filter((x): x is string => x !== null).join(", ");
    const near = m.near.length === 0 ? "" : pick(language, { de: `; Stillstand oder zähfließend bei ${m.near.join(", ")}`, en: `; standstill or slow near ${m.near.join(", ")}`, ru: `; стоит или медленно у ${m.near.join(", ")}`, bg: `; в застой или бавно при ${m.near.join(", ")}`, uk: `; стоїть або повільно біля ${m.near.join(", ")}`, ro: `; blocat sau lent lângă ${m.near.join(", ")}`, tr: `; ${m.near.join(", ")} yakınında duruyor veya yavaş` });
    const lanes = m.laneSites <= 0 ? "" : pick(language, { de: `; davon ${m.laneSites} ohne aktuellen Querschnittswert, nach dem langsamsten Fahrstreifen gezählt`, en: `; ${m.laneSites} of them without a current cross-section reading, counted by their slowest lane`, ru: `; из них ${m.laneSites} без актуального значения по сечению, учтены по самой медленной полосе`, bg: `; от тях ${m.laneSites} без актуална стойност по сечение, преброени по най-бавната лента`, uk: `; з них ${m.laneSites} без актуального значення за перерізом, враховані за найповільнішою смугою`, ro: `; dintre care ${m.laneSites} fără o valoare curentă pe secțiune, numărate după banda cea mai lentă`, tr: `; bunların ${m.laneSites} tanesinde güncel kesit değeri yok, en yavaş şeride göre sayıldı` });
    return pick(language, { de: ` Verkehrslage an ${m.sites} ${m.sites === 1 ? "Messstelle" : "Messstellen"} (NRW${at}): ${parts}${near}${lanes}.`, en: ` Traffic state at ${m.sites} measuring ${m.sites === 1 ? "site" : "sites"} (NRW${at}): ${parts}${near}${lanes}.`, ru: ` Ситуация на дороге по пунктам измерения (${m.sites}) (NRW${at}): ${parts}${near}${lanes}.`, bg: ` Пътна обстановка в ${m.sites} ${m.sites === 1 ? "точка за измерване" : "точки за измерване"} (NRW${at}): ${parts}${near}${lanes}.`, uk: ` Ситуація на дорозі за пунктами вимірювання (${m.sites}) (NRW${at}): ${parts}${near}${lanes}.`, ro: ` Starea traficului la ${m.sites} ${m.sites === 1 ? "punct de măsurare" : `${roDe(m.sites)}puncte de măsurare`} (NRW${at}): ${parts}${near}${lanes}.`, tr: ` ${m.sites} ölçüm noktasında trafik durumu (NRW${at}): ${parts}${near}${lanes}.` });
  })();
  return pick(language, { de: `${road}, gesamte Strecke: ${counts}`, en: `${road}, road-wide: ${counts}`, ru: `${road}, вся трасса: ${counts}`, bg: `${road}, цялото трасе: ${counts}`, uk: `${road}, уся траса: ${counts}`, ro: `${road}, pe tot traseul: ${counts}`, tr: `${road}, tüm güzergâh: ${counts}` })
    + (police.length === 0 ? "" : pick(language, { de: `; dazu Polizei-/Landesmeldungen: ${police.join(", ")}`, en: `; plus police/Land messages: ${police.join(", ")}`, ru: `; кроме того, сообщения полиции/земель: ${police.join(", ")}`, bg: `; освен това съобщения на полицията/провинциите: ${police.join(", ")}`, uk: `; крім того, повідомлення поліції/земель: ${police.join(", ")}`, ro: `; plus mesaje ale poliției/landului: ${police.join(", ")}`, tr: `; ayrıca polis/eyalet mesajları: ${police.join(", ")}` }))
    + (announced.length === 0 ? "" : pick(language, { de: `; angekündigt${from}: ${announced.join(", ")}`, en: `; announced${from}: ${announced.join(", ")}`, ru: `; объявлено${from}: ${announced.join(", ")}`, bg: `; обявено${from}: ${announced.join(", ")}`, uk: `; оголошено${from}: ${announced.join(", ")}`, ro: `; anunțat${from}: ${announced.join(", ")}`, tr: `; duyurulan${from}: ${announced.join(", ")}` }))
    + ` — ${pick(language, { de: "Stand", en: "As of", ru: `По состоянию на`, bg: `Към`, uk: `Станом на`, ro: `La`, tr: `Durum:` })} ${standTime(w.asOf, language, now)}.${measured}`;
}

/** Today's plan lines: at most this many, never "+1 more" (today's linesShown). */
export const PLANS_NOW_LINES = 3;
function planLabels(): Record<Language, string> {
  return { de: "Arbeitsstelle kürzerer Dauer (Planung der Autobahn GmbH)", en: "Short-duration roadworks (Autobahn GmbH plan)", ru: `Краткосрочные дорожные работы (план Autobahn GmbH)`, bg: `Краткотрайни ремонтни работи (план на Autobahn GmbH)`, uk: `Короткочасні дорожні роботи (план Autobahn GmbH)`, ro: `Lucrări de scurtă durată (planul Autobahn GmbH)`, tr: `Kısa süreli yol çalışması (Autobahn GmbH planı)` };
}

/**
 * The short-duration roadworks planned now on a motorway, as today: the label, the road, the publisher's words,
 * the window "per the plan now" (never "closed"); its end without the day when it ends the day it starts.
 */
export function plannedNowLines(road: string, plans: NonNullable<T.RoadConditionsData["plannedNow"]>, language: Language): string[] {
  const shown = plans.slice(0, plans.length <= PLANS_NOW_LINES + 1 ? plans.length : PLANS_NOW_LINES).map((p) => {
    const { from, to } = p.window;
    const span = from === null ? "" : to === null ? pick(language, { de: `ab ${datedTime(from, language)}`, en: `from ${datedTime(from, language)}`, ru: `с ${datedTime(from, language)}`, bg: `от ${datedTime(from, language)}`, uk: `з ${datedTime(from, language)}`, ro: `de la ${datedTime(from, language)}`, tr: `${datedTime(from, language)} itibarıyla` })
      : `${datedTime(from, language)}–${standTime(to, language, new Date(from))}`;
    const window = span === "" ? "" : ` — ${pick(language, { de: "laut Planung jetzt", en: "per the plan now", ru: `по плану сейчас`, bg: `по план сега`, uk: `за планом зараз`, ro: `conform planului acum`, tr: `plana göre şu anda` })} ${span}`;
    return `• ${planLabels()[language]} ${road}${p.where === null ? "" : `: ${p.where}`}${window}`;
  });
  const more = plans.length - shown.length;
  return more > 0 ? [...shown, pick(language, { de: `  +${more} weitere im strukturierten Ergebnis.`, en: `  +${more} more in the structured result.`, ru: ` +${more} ещё в структурированном результате.`, bg: ` +${more} още в структурирания резултат.`, uk: ` +${more} ще в структурованому результаті.`, ro: ` +${more} în plus în rezultatul structurat.`, tr: ` +${more} tane daha yapılandırılmış sonuçta.` })] : shown;
}

/** Today's last line of a page that has a next one. */
function nextPageLines(): Record<Language, string> {
  return { de: "… weitere Einträge auf der nächsten Seite.", en: "… more entries on the next page.", ru: `… ещё записи на следующей странице.`, bg: `… още записи на следващата страница.`, uk: `… ще записи на наступній сторінці.`, ro: `… mai multe intrări pe pagina următoare.`, tr: `… sonraki sayfada daha fazla kayıt.` };
}

/** The lamp's weather reasons: a DWD warning and the road-weather forecast's slippery road. */
const WEATHER_REASONS = new Set(["weather_warning", "slippery"]);
/**
 * A road answer's weather credits, as today's ampel gives them: the lamp's weather part is our summary, so a
 * weather family is credited in its summary form ("Datenbasis: …, zusammengefasst") and only when a weather
 * reason is among the lamp's reasons; with none, or with no lamp shown, the weather families are not credited.
 */
export function roadWeatherCredits(metas: readonly DataMeta[], d: Pick<T.RoadConditionsData, "lampReasons"> | null): DataMeta[] {
  const weatherShown = d !== null && (d.lampReasons ?? []).some((r) => WEATHER_REASONS.has(r.reason));
  return metas.map((m) => ({
    ...m,
    attribution: (m.attribution ?? []).flatMap((a) => {
      if (a.domain !== "weather") return [a];
      if (!weatherShown) return [];
      return [{ ...a, text: summaryCredit(a.text) }];
    }),
  }));
}

/** Today's refusal of motorway numbers no register knows (check_autobahn_traffic.ts, motorway-known.ts). */
const UNKNOWN_ROAD = {
  all: (roads: string, count: number, near: string, language: Language) => pick(language, { de: `Für ${roads} liegen keine Daten vor — das ist keine mir bekannte Autobahnnummer, also keine Bundesautobahn, über die ich etwas sagen kann. ${count} Autobahnen sind erfasst.${near === "" ? "" : ` Nächstliegende Nummern: ${near}.`} Bitte prüfen Sie die Nummer (z. B. "A9", "A100").`, en: `No data for ${roads} — that is not a motorway number I know, so not a German motorway I can say anything about. ${count} motorways are on record.${near === "" ? "" : ` Nearest real numbers: ${near}.`} Please check the number (e.g. "A9", "A100").`, ru: `Для ${roads} данных нет — это не известный мне номер автобана, то есть не федеральный автобан (Bundesautobahn), о котором я могу что-то сказать. Учтено автобанов: ${count}.${near === "" ? "" : ` Ближайшие реальные номера: ${near}.`} Проверьте номер (например "A9", "A100").`, bg: `За ${roads} няма данни — това не е номер на магистрала, който познавам, значи не е германска магистрала (Bundesautobahn), за която мога да кажа нещо. Регистрирани са ${count} магистрали.${near === "" ? "" : ` Най-близки реални номера: ${near}.`} Проверете номера (например "A9", "A100").`, uk: `Для ${roads} даних немає — це не відомий мені номер автобану, тобто не федеральний автобан (Bundesautobahn), про який я можу щось сказати. Враховано автобанів: ${count}.${near === "" ? "" : ` Найближчі реальні номери: ${near}.`} Перевірте номер (наприклад "A9", "A100").`, ro: `Nu există date pentru ${roads} — nu este un număr de autostradă pe care îl cunosc, deci nu o autostradă germană (Bundesautobahn) despre care pot spune ceva. Sunt înregistrate ${count} autostrăzi.${near === "" ? "" : ` Cele mai apropiate numere reale: ${near}.`} Verificați numărul (de ex. "A9", "A100").`, tr: `${roads} için veri yok — bu bildiğim bir otoyol numarası değil, yani hakkında bir şey söyleyebileceğim bir Alman otoyolu (Bundesautobahn) değil. Kayıtlı ${count} otoyol var.${near === "" ? "" : ` En yakın gerçek numaralar: ${near}.`} Lütfen numarayı kontrol edin (örn. "A9", "A100").` }),
  one: (road: string, near: string, language: Language) => pick(language, { de: `${road}: keine bekannte Autobahnnummer — keine Bundesautobahn, über die ich etwas sagen kann. ${near === "" ? 'Bitte prüfen Sie die Nummer (z. B. "A9", "A100").' : `Nächstliegende Nummern: ${near}.`}`, en: `${road}: not a known motorway number — not a German motorway I can say anything about. ${near === "" ? 'Please check the number (e.g. "A9", "A100").' : `Nearest real numbers: ${near}.`}`, ru: `${road}: не известный номер автобана — не федеральный автобан, о котором я могу что-то сказать. ${near === "" ? 'Проверьте номер (например "A9", "A100").' : `Ближайшие реальные номера: ${near}.`}`, bg: `${road}: не е известен номер на магистрала — не е германска магистрала, за която мога да кажа нещо. ${near === "" ? 'Проверете номера (например "A9", "A100").' : `Най-близки реални номера: ${near}.`}`, uk: `${road}: не відомий номер автобану — не федеральний автобан, про який я можу щось сказати. ${near === "" ? 'Перевірте номер (наприклад "A9", "A100").' : `Найближчі реальні номери: ${near}.`}`, ro: `${road}: nu este un număr de autostradă cunoscut — nu o autostradă germană despre care pot spune ceva. ${near === "" ? 'Verificați numărul (de ex. "A9", "A100").' : `Cele mai apropiate numere reale: ${near}.`}`, tr: `${road}: bilinen bir otoyol numarası değil — hakkında bir şey söyleyebileceğim bir Alman otoyolu değil. ${near === "" ? 'Lütfen numarayı kontrol edin (örn. "A9", "A100").' : `En yakın gerçek numaralar: ${near}.`}` }),
};

const motorwayNo = (road: string): number => Number(road.slice(1));

/** check_road_status's refusal of a number no register knows, in today's words (motorway-known.ts). */
export function unknownMotorwaySentence(language: Language, road: string, suggestions: readonly string[]): string {
  const near = suggestions.join(", ");
  return pick(language, { de: `${road} ist keine Bundesautobahn, die ich kenne — weder die Autobahn GmbH noch unser Archiv führen diese Nummer, deshalb kann ich über sie nichts sagen.${near === "" ? "" : ` Nächstliegende Nummern: ${near}.`} Bitte prüfen Sie die Nummer.`, en: `${road} is not a German motorway (Bundesautobahn) I know — neither Autobahn GmbH nor our archive carries that number, so I cannot say anything about it.${near === "" ? "" : ` Nearest real numbers: ${near}.`} Please check the number.`, ru: `${road} — не известный мне федеральный автобан (Bundesautobahn): ни Autobahn GmbH, ни наш архив не ведут этот номер, поэтому я ничего не могу о нём сказать.${near === "" ? "" : ` Ближайшие реальные номера: ${near}.`} Проверьте номер.`, bg: `${road} не е германска магистрала (Bundesautobahn), която познавам — нито Autobahn GmbH, нито нашият архив водят този номер, затова не мога да кажа нищо за нея.${near === "" ? "" : ` Най-близки реални номера: ${near}.`} Проверете номера.`, uk: `${road} — не відомий мені федеральний автобан (Bundesautobahn): ні Autobahn GmbH, ні наш архів не ведуть цей номер, тому я нічого не можу про нього сказати.${near === "" ? "" : ` Найближчі реальні номери: ${near}.`} Перевірте номер.`, ro: `${road} nu este o autostradă germană (Bundesautobahn) pe care o cunosc — nici Autobahn GmbH, nici arhiva noastră nu au acest număr, deci nu pot spune nimic despre ea.${near === "" ? "" : ` Cele mai apropiate numere reale: ${near}.`} Verificați numărul.`, tr: `${road} bildiğim bir Alman otoyolu (Bundesautobahn) değil — ne Autobahn GmbH ne de arşivimiz bu numarayı taşıyor, bu yüzden hakkında bir şey söyleyemem.${near === "" ? "" : ` En yakın gerçek numaralar: ${near}.`} Lütfen numarayı kontrol edin.` });
}

/** The nearest real numbers to an unknown one, in number order: the number without its last digit first, then the closest (motorway-known.ts). */
export function nearestMotorways(road: string, registered: readonly string[], n = 3): string[] {
  const known = [...new Set(registered.filter((r) => /^A\d+$/u.test(r)))].filter((r) => r !== road);
  if (known.length === 0 || !/^A\d+$/u.test(road)) return [];
  const target = motorwayNo(road);
  const picked: string[] = [];
  const prefix = road.length > 2 ? road.slice(0, -1) : null;
  if (prefix !== null && known.includes(prefix)) picked.push(prefix);
  for (const r of known.filter((x) => !picked.includes(x)).sort((a, b) => Math.abs(motorwayNo(a) - target) - Math.abs(motorwayNo(b) - target) || motorwayNo(a) - motorwayNo(b))) {
    if (picked.length >= n) break;
    picked.push(r);
  }
  return picked.sort((a, b) => motorwayNo(a) - motorwayNo(b));
}

/** check_road_status's list: today's answer shows no lamp; nothing listed is never "the road is clear". */
/** How many situations a motorway's answer reads, so the cut comes after the dedupe and the closures-first sort. */
export const ROAD_READ = 100;

/**
 * What a place's answer says about jams on its streets (#290 D7, round Q9 "Stau in Köln"): which sources report
 * jams at all, so "no jam reported" is not read as "no jam in town".
 */
export function cityJamCover(language: Language): string {
  return pick(language, { de: "Staus auf Stadtstraßen erfasst keine meiner Quellen flächendeckend; Staus melden die Autobahn GmbH und, wo angebunden, Verkehrsmeldungen von Land oder Stadt.", en: "None of my sources covers jams on city streets throughout; jams come from the Autobahn GmbH and, where connected, from Land or city traffic messages.", ru: `Ни один из моих источников не охватывает пробки на городских улицах полностью; о пробках сообщают Autobahn GmbH и, где подключено, дорожные сообщения земли или города.`, bg: `Нито един от източниците ми не обхваща изцяло задръстванията по градските улици; задръстванията идват от Autobahn GmbH и, където са свързани, от пътни съобщения на провинцията или града.`, uk: `Жодне з моїх джерел не охоплює затори на міських вулицях повністю; про затори повідомляють Autobahn GmbH і, де підключено, дорожні повідомлення землі чи міста.`, ro: `Niciuna dintre sursele mele nu acoperă complet ambuteiajele de pe străzile orașelor; ambuteiajele provin de la Autobahn GmbH și, unde sunt conectate, din mesajele de trafic ale landului sau orașului.`, tr: `Kaynaklarımın hiçbiri şehir içi sokaklardaki trafik sıkışıklığını tam olarak kapsamıyor; sıkışıklık bildirimleri Autobahn GmbH'den ve bağlı olduğu yerlerde eyalet veya şehir trafik mesajlarından gelir.` });
}

/** Beside a place's list, which is by severity: every unlisted entry this near is named, NEAREST_NAMED at least and NEAREST_MOST at most. */
const AT_THE_PLACE_M = 500;
const NEAREST_NAMED = 3;
const NEAREST_MOST = 10;

/** The entries around a place that the list leaves out and are nearest to it, nearest first; none for a read without distances. */
function nearestUnlisted(all: readonly T.RoadSituation[], listed: number): T.RoadSituation[] {
  const left = all.slice(listed).flatMap((s, i) => { const m = nearestM(s); return m === undefined ? [] : [{ s, i, m }]; }).sort((a, b) => a.m - b.m || a.i - b.i);
  return left.filter((x, i) => i < NEAREST_NAMED || (i < NEAREST_MOST && x.m <= AT_THE_PLACE_M)).map((x) => x.s);
}

/** The entries check_road_status' text reads (`all`, one per event for a motorway's detail) and lists (`rows`, up to the limit). */
function roadStatusRows(d: RoadRows, limit: number | undefined, detail: boolean): { all: readonly T.RoadSituation[]; rows: readonly T.RoadSituation[] } {
  const all = detail ? roadEvents(d.situations) : d.situations;
  return { all, rows: all.slice(0, limit ?? 20) };
}

function roadStatusBody(d: RoadRows, language: Language, limit: number | undefined, what: string, detail = false, hasMore = false, place = false, gap?: RoadGap, unread?: number | null, searched?: string, jamThere = false): string {
  const looked = searched === undefined ? "" : ` ${searched}`;
  const { all, rows } = roadStatusRows(d, limit, detail);
  // Where no source of the town or Land is held, the road classes without one are named (#253); the jam sentence
  // stays beside it unless that names the jams too.
  const cover = [...(gap === undefined ? [] : [roadGapLine(gap, language)]), ...(place && gap?.noJams !== true ? [cityJamCover(language)] : [])];
  if (rows.length === 0 && typeof unread === "number") return [`${what}: ${unreadLine(unread, true, language)}${looked}`, ...cover].join("\n");
  if (rows.length === 0) {
    return [`${pick(language, { de: `${what}: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist.`, en: `${what}: there is no traffic message — which explicitly does not mean the road is clear.`, ru: `${what}: сообщений нет — что прямо не означает, что дорога свободна.`, bg: `${what}: няма съобщение — което изрично не означава, че пътят е свободен.`, uk: `${what}: повідомлень немає — що прямо не означає, що дорога вільна.`, ro: `${what}: nu există nicio raportare — ceea ce explicit nu înseamnă că drumul e liber.`, tr: `${what}: bildirim yok — bu, açıkça yolun açık olduğu anlamına gelmez.` })}${looked}`, ...cover].join("\n");
  }
  // A place or Land asked: whether a jam is reported leads, so a lone closure is never the whole answer (#290 D7, round Q9 "Stau in Köln").
  // For one road of an area (`unread` given: null once read to the end) what the list leaves out is said after it.
  const nearest = unread === undefined ? [] : nearestUnlisted(all, rows.length);
  const left = all.length - rows.length - nearest.length;
  const beside = unread === undefined ? [] : [
    ...(nearest.length === 0 ? [] : [nearestHead(language), ...nearest.map((s) => situationLine(s, language))]),
    ...(left > 0 ? [place ? unlistedHere(left, language) : unlistedLine(left, language)] : []),
    ...(unread === null ? [] : [place ? unreadHere(unread, language) : unreadLine(unread, false, language)]),
  ];
  if (!detail) return [`${jamHeadline(d, all, language, jamThere)}${looked}`, ...cover, ...rows.map((s) => situationLine(s, language)), ...beside, ...limitsUnsaid([...rows, ...nearest], language), ...machineNote([...rows, ...nearest].some((s) => machineSaid(s, language)), language)].join("\n");
  // A motorway asked by its number: today's counts head, one entry per event with its provider text, and the rest counted.
  // The road's own reports by reason; a source's limited sight and the DWD's warnings are no road event.
  const counts = (d.lampReasons ?? []).filter((r) => r.count > 0 && r.reason !== "limited_sight" && !WEATHER_REASONS.has(r.reason));
  const head = counts.length === 0 ? null : pick(language, { de: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, en: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, ru: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, bg: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, uk: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, ro: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.`, tr: `${what}: ${counts.map((r) => `${r.count}× ${wordOf(COUNT_WORDS()[language], r.reason) ?? otherReason(language)}`).join(", ")}.` });
  // The rest is counted over the deduplicated entries read, the closures among them named.
  const rest = all.slice(rows.length);
  const closures = rest.filter(isClosure).length;
  const beyond = hasMore ? pick(language, { de: ", und weitere über diese Lesung hinaus", en: ", and more beyond this read", ru: `, и ещё сверх этого чтения`, bg: `, и още отвъд това четене`, uk: `, і ще понад це читання`, ro: `, și altele dincolo de această citire`, tr: `, ve bu okumanın ötesinde daha fazlası` }) : "";
  const count = rest.length === 0
    ? pick(language, { de: "weitere Meldungen über diese Lesung hinaus", en: "more entries beyond this read", ru: `ещё сообщения сверх этого чтения`, bg: `още съобщения отвъд това четене`, uk: `ще повідомлення понад це читання`, ro: `alte intrări dincolo de această citire`, tr: `bu okumanın ötesinde daha fazla kayıt` })
    : pick(language, { de: `${rest.length} weitere Meldungen${closures > 0 ? `, davon ${closures} Sperrungen` : ""}${beyond}`, en: `${rest.length} more${closures > 0 ? `, ${closures} of them closures` : ""}${beyond}`, ru: `ещё сообщений: ${rest.length}${closures > 0 ? `, из них перекрытий: ${closures}` : ""}${beyond}`, bg: `още ${rest.length} съобщения${closures > 0 ? `, от тях ${closures} затваряния` : ""}${beyond}`, uk: `ще повідомлень: ${rest.length}${closures > 0 ? `, з них перекриттів: ${closures}` : ""}${beyond}`, ro: `încă ${rest.length}${closures > 0 ? `, dintre care ${closures} ${roDe(closures)}închideri` : ""}${beyond}`, tr: `${rest.length} kayıt daha${closures > 0 ? `, bunların ${closures} tanesi kapanma` : ""}${beyond}` });
  const tail = rest.length === 0 && !hasMore ? null : pick(language, { de: `… ${count} — mit einem Ort (Straße und Ort zusammen) oder einem kürzeren Zeitfenster eingrenzen.`, en: `… ${count} — narrow it with a place (road and place together) or a shorter window.`, ru: `… ${count} — сузьте поиск местом (дорога и населённый пункт вместе) или более коротким интервалом.`, bg: `… ${count} — стеснете с място (път и населено място заедно) или по-кратък интервал.`, uk: `… ${count} — звузьте пошук місцем (дорога й населений пункт разом) або коротшим інтервалом.`, ro: `… ${count} — restrângeți cu un loc (drum și localitate împreună) sau un interval mai scurt.`, tr: `… ${count} — bir yerle (yol ve yer birlikte) veya daha kısa bir zaman aralığıyla daraltın.` });
  return [head, ...rows.map((s) => roadEventLine(s, language)), tail].filter((x): x is string => x !== null).join("\n");
}

/** A situation's kind in words, the German term beside the English one as today's answer names it. */
export function KIND(): Record<Language, Record<T.RoadKind, string>> {
  return {
  de: { closure: "Sperrung", roadworks: "Baustelle", jam: "Stau", accident: "Unfall", hazard: "Gefahr", restriction: "Einschränkung", weather: "Wetter", recommendation: "Empfehlung des Herausgebers", other: "Meldung" },
  en: { closure: "Closure (Sperrung)", roadworks: "Roadworks (Baustelle)", jam: "Jam (Stau)", accident: "Accident (Unfall)", hazard: "Hazard (Gefahr)", restriction: "Restriction (Einschränkung)", weather: "Weather (Wetter)", recommendation: "Recommendation by the publisher (Empfehlung)", other: "Traffic message (Meldung)" }, ru: { closure: "Перекрытие (Sperrung)", roadworks: "Дорожные работы (Baustelle)", jam: "Пробка (Stau)", accident: "Авария (Unfall)", hazard: "Опасность (Gefahr)", restriction: "Ограничение (Einschränkung)", weather: "Погода (Wetter)", recommendation: "Рекомендация издателя (Empfehlung)", other: "Сообщение (Meldung)" }, bg: { closure: "Затваряне (Sperrung)", roadworks: "Ремонт (Baustelle)", jam: "Задръстване (Stau)", accident: "Катастрофа (Unfall)", hazard: "Опасност (Gefahr)", restriction: "Ограничение (Einschränkung)", weather: "Време (Wetter)", recommendation: "Препоръка на издателя (Empfehlung)", other: "Съобщение (Meldung)" }, uk: { closure: "Перекриття (Sperrung)", roadworks: "Дорожні роботи (Baustelle)", jam: "Затор (Stau)", accident: "Аварія (Unfall)", hazard: "Небезпека (Gefahr)", restriction: "Обмеження (Einschränkung)", weather: "Погода (Wetter)", recommendation: "Рекомендація видавця (Empfehlung)", other: "Повідомлення (Meldung)" }, ro: { closure: "Închidere (Sperrung)", roadworks: "Lucrări (Baustelle)", jam: "Ambuteiaj (Stau)", accident: "Accident (Unfall)", hazard: "Pericol (Gefahr)", restriction: "Restricție (Einschränkung)", weather: "Vreme (Wetter)", recommendation: "Recomandare a editorului (Empfehlung)", other: "Raportare (Meldung)" }, tr: { closure: "Kapanma (Sperrung)", roadworks: "Yol çalışması (Baustelle)", jam: "Trafik sıkışıklığı (Stau)", accident: "Kaza (Unfall)", hazard: "Tehlike (Gefahr)", restriction: "Kısıtlama (Einschränkung)", weather: "Hava (Wetter)", recommendation: "Yayıncının önerisi (Empfehlung)", other: "Bildirim (Meldung)" },
};
}

/** A strategy its publisher switched: a recommendation of a route, which closes, restricts and signals nothing. */
function isRecommendation(s: T.RoadSituation): boolean {
  return s.kind === "recommendation";
}
const isClosure = (s: T.RoadSituation): boolean => !isRecommendation(s) && (s.kind === "closure" || s.severity === "road_closed");

/**
 * What a closure closes (#289, round Q2: "Ampel Rot: Vollsperrung – A8 <bridge works> · AS <junction>" over
 * the Autobahn GmbH's closed "Auffahrt auf die A8" in Saarland). A ramp closure is a restriction at a junction, listed,
 * never the road's full closure. The ingest's rule (closureScopeOf in the platform's motorway lamp): the publisher's
 * FIRST location statement decides, whatever scope the API derived: "Auffahrt auf die A8: …", "Von Auffahrt …",
 * "Abfahrt von der A92: …", "Anschlussstelle gesperrt" is a ramp, and so is a road named with its direction in brackets
 * and no colon ("Auffahrt auf die B10[PforzheimB294-Stuttgart]", A8 Pforzheim-Ost, round 2026-12-01); "A9: …", "Von A9: …" the carriageway, and a ramp
 * phrase after it ("… nach Abfahrt von der A9: …", a detour "über die Ausfahrt …") never overrides it. With no
 * location statement, a closure the API left unscoped is a ramp where its words close a junction's entry or exit
 * (the subtitle "AS X (aus Richtung Y)", "Auffahrt auf …") and name no carriageway section; else the API's scope.
 */
export function closureScopeOf(s: T.RoadSituation): "ramp" | "carriageway" | null {
  // A scope not known here says nothing: the words and the severity decide, as where none is given.
  const scope = wordOf({ ramp: "ramp", carriageway: "carriageway" } as const, s.closureScope) ?? null;
  if (scope === "ramp" || !isClosure(s)) return scope;
  // The patterns built per call: a module-level pattern's mutants are static, each a whole-suite run (STATIC_MAX).
  // A location statement: a ramp's ("Von Auffahrt auf die A8:", "Anschlussstelle gesperrt") or the carriageway's ("Von A9:").
  const location = /(?<![\p{L}\p{N}])(?:von\s+)?(?:(?<ramp>(?:Auffahrt|Abfahrt|Ausfahrt|Zufahrt)\s+(?:auf|von|in|zur|zum|nach)\s+(?:die\s+|der\s+|den\s+)?[AB]\s?\d{1,3}[a-z]?(?::|\[[^\]\n]*\])|Anschlussstelle\s+gesperrt\b)|(?<road>A\s?\d{1,3}[a-z]?(?::\s|\[[^\]\n]*\])))/iu;
  const description = s.description ?? "";
  const first = location.exec(description);
  if (first !== null) return first.groups?.["ramp"] !== undefined ? "ramp" : scope;
  // The carriageway itself named: a section between two points, a direction's carriageway.
  const carriagewayWords = /\bzwischen\b[^·]*\bund\b|Richtungsfahrbahn|Vollsperrung\s+der\s+(?:Richtungs)?fahrbahn|\bcarriageway\b/iu;
  const head = [publisherHeadline(s), s.subtitle ?? ""].join(" · ");
  if (scope !== null || carriagewayWords.test(`${head} · ${description}`)) return scope;
  // A junction's entry or exit named as what is closed, a detour's sentence left out ("Umleitung über die Ausfahrt …").
  const rampWords = /\b(?:Auffahrt|Abfahrt|Ausfahrt|Zufahrt)\s+(?:auf|von|zur|zum|in|nach|aus)\b|\bAnschlussstelle\s+(?:\S+\s+)?gesperrt|\bramps?\b/iu;
  const rampSubtitle = /^AS\s[^·]*\(aus Richtung [^)]+\)/u;
  const said = `${head} · ${description}`.split(/(?<=[.;])\s+/u).filter((x) => !/Umleitung|detour/iu.test(x)).join(" ");
  return rampSubtitle.test((s.subtitle ?? "").trim()) || rampWords.test(said) ? "ramp" : scope;
}

/** A closure in force that closes the carriageway: by its scope, else by its severity where no scope is known. */
const closesCarriageway = (s: T.RoadSituation): boolean => {
  const scope = closureScopeOf(s);
  return scope === "carriageway" || (scope === null && s.severity === "road_closed");
};

/** The lamp reasons as counted nouns ("13× junction ramp closed"): no article, unlike the lamp's sentence. The DWD's and a source's limited sight are no road event and not counted. */
function COUNT_WORDS(): Record<Language, Record<Exclude<T.LampReasonCode, "weather_warning" | "slippery" | "limited_sight">, string>> {
  return {
  de: { road_closed: "Vollsperrung", ramp_closed: "Anschlussstelle gesperrt", safety: "Gefahr auf der Fahrbahn", bridge_closed: "Brücke gesperrt", long_jam: "langer Stau", jam: "Stau", warning: "Verkehrsmeldung", narrowing: "Baustelle oder Einschränkung" },
  en: { road_closed: "full closure", ramp_closed: "junction ramp closed", safety: "danger on the road", bridge_closed: "bridge closed", long_jam: "long jam", jam: "jam", warning: "traffic message", narrowing: "roadworks or a restriction" }, ru: { road_closed: "полное перекрытие", ramp_closed: "закрыт съезд развязки", safety: "опасность на дороге", bridge_closed: "мост закрыт", long_jam: "длинная пробка", jam: "пробка", warning: "дорожное сообщение", narrowing: "дорожные работы или ограничение" }, bg: { road_closed: "пълно затваряне", ramp_closed: "затворен изход на възел", safety: "опасност на пътя", bridge_closed: "затворен мост", long_jam: "дълго задръстване", jam: "задръстване", warning: "пътно съобщение", narrowing: "ремонт или ограничение" }, uk: { road_closed: "повне перекриття", ramp_closed: "закритий з'їзд розв'язки", safety: "небезпека на дорозі", bridge_closed: "міст закрито", long_jam: "довгий затор", jam: "затор", warning: "дорожнє повідомлення", narrowing: "дорожні роботи або обмеження" }, ro: { road_closed: "închidere totală", ramp_closed: "bretea de nod închisă", safety: "pericol pe carosabil", bridge_closed: "pod închis", long_jam: "ambuteiaj lung", jam: "ambuteiaj", warning: "informare de trafic", narrowing: "lucrări sau o restricție" }, tr: { road_closed: "tam kapanma", ramp_closed: "kavşak rampası kapalı", safety: "yolda tehlike", bridge_closed: "köprü kapalı", long_jam: "uzun trafik sıkışıklığı", jam: "trafik sıkışıklığı", warning: "trafik bildirimi", narrowing: "yol çalışması veya kısıtlama" },
};
}

/** One entry per event: the same text from two records is read once, two phases of one work are two entries; closures first, as today's list. */
export function roadEvents(situations: readonly T.RoadSituation[]): T.RoadSituation[] {
  const seen = new Set<string>();
  const out = situations.filter((s) => {
    const key = [s.kind, s.road, s.directionText, s.headline, s.subtitle ?? "", s.description ?? "", s.validity.from, s.validity.until, s.wordsPhase?.from ?? null, s.wordsPhase?.until ?? null].join("\u0000");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const closed = (s: T.RoadSituation): number => (isClosure(s) ? 0 : 1);
  return out.map((s, i) => ({ s, i })).sort((a, b) => closed(a.s) - closed(b.s) || a.i - b.i).map((x) => x.s);
}

/** A police message up to this many characters stands whole in an entry; a longer one is said in our own words. */
export const POLICE_MESSAGE_CHARS = 400;

/** A publisher's text in one line, cut at `max`; one that may be shown only unabridged whole, undefined over POLICE_MESSAGE_CHARS. */
export function cutOrWhole(text: string, family: string | undefined, max = 160, credit = creditOf(family)): string | undefined {
  if (!unabridgedOnly(family, credit)) return excerpt(text, max);
  const whole = excerpt(text, Infinity);
  return whole.length > POLICE_MESSAGE_CHARS ? undefined : whole;
}

/** Our words for a place that only the message itself says, where the message is too long for a line and may not be cut. */
export function inTheMessage(language: Language): string {
  return pick(language, { de: "Ort steht in der Meldung der Quelle, hier nicht gezeigt", en: "the place is in the source's own message, not shown here", ru: "место указано в сообщении источника, здесь не показано", bg: "мястото е посочено в съобщението на източника, не е показано тук", uk: "місце вказано в повідомленні джерела, тут не показано", ro: "locul este indicat în mesajul sursei, neafișat aici", tr: "yer, kaynağın kendi mesajında belirtiliyor, burada gösterilmiyor" });
}

/**
 * Where an entry is in its publisher's words: its subtitle, else the first line of its text, cut at `max`. Of a
 * message that may not be cut, the whole text and never its first line alone. Undefined where such a message is
 * too long for an entry (cutOrWhole), null where the publisher says nothing beside the headline. Its text is said in the
 * answer's language where the API has it translated (`machine`: by a machine).
 */
function publisherPlace(s: T.RoadSituation, max: number, language: Language): { text: string | null | undefined; machine: boolean } {
  const police = unabridgedOnly(s.sourceFamily);
  const subtitle = (s.subtitle ?? "").trim();
  const text = (police ? s.description ?? "" : (s.descriptionShown ?? s.description ?? "").split("\n")[0]!).trim();
  const said = [subtitle, text].find((x) => x !== "" && x !== s.headline.trim());
  if (said === undefined) return { text: null, machine: false };
  const own = said === subtitle ? undefined : translated(s.descriptionTranslation, language);
  if (own === undefined) return { text: cutOrWhole(said, s.sourceFamily, max), machine: false };
  // A translation has no lines: of a text of several, its beginning stands for the first.
  const lines = (s.description ?? "").trim().includes("\n");
  const place = cutOrWhole(own, s.sourceFamily, lines ? Math.min(max, 160) : max);
  return { text: place, machine: place !== undefined && byMachine(s.descriptionTranslation, language) };
}

/** Whether a list's line of an entry (its headline, its place) holds a machine translation. */
function machineSaid(s: T.RoadSituation, language: Language): boolean {
  return (publisherHeadline(s).trim() !== "" && byMachine(s.titleTranslation, language)) || publisherPlace(s, Infinity, language).machine || workFactsMachine(s, language);
}

/**
 * An entry as its publisher's words are quoted: with its headline and its text in the answer's language when both are
 * translated, else as published, so a quote is never half German. `by` says who translated it, null for the German.
 */
function quotedWords(s: T.RoadSituation, language: Language): { words: T.RoadSituation; by: "machine" | "table" | null } {
  const head = publisherHeadline(s).trim() === "" ? "" : translated(s.titleTranslation, language);
  const text = (s.description ?? "").trim() === "" ? "" : translated(s.descriptionTranslation, language);
  if (head === undefined || text === undefined || `${head}${text}` === "") return { words: s, by: null };
  const { descriptionShown: _, ...rest } = s;
  const machine = (head !== "" && byMachine(s.titleTranslation, language)) || (text !== "" && byMachine(s.descriptionTranslation, language));
  return { words: { ...rest, headline: head === "" ? s.headline : head, description: text }, by: machine ? "machine" : "table" };
}

/** A provider code with no words in it (a DATEX "abnormalTraffic") is said by its kind, never read out. */
const isCode = (t: string): boolean => /^[A-Za-z][a-z]+(?:[A-Z][a-z]+)+$/u.test(t);

/** The publisher's own headline: "" for a provider code, for one ViaFrei worded (headlineBy) and for none. */
function publisherHeadline(s: T.RoadSituation): string {
  // Who worded it is not said by an older API; a value not known here is no publisher's.
  const publishers = s.headlineBy == null || s.headlineBy === "publisher";
  return !publishers || isCode(s.headline) ? "" : s.headline;
}

/**
 * What an entry is, never empty: the publisher's headline, translated where the API has it; ViaFrei's word for it in the answer's language (the API's
 * German headline, or its headlineTranslation); else, for a provider code, an empty headline or a language the API
 * sends no word in, the kind in our words.
 */
export function headlineWords(s: T.RoadSituation, language: Language): string {
  const own = publisherHeadline(s);
  if (own.trim() !== "") return translated(s.titleTranslation, language) ?? own;
  const word = s.headlineBy !== "viafrei" ? undefined
    : language === "de" ? s.headline : s.headlineTranslation?.language === language ? s.headlineTranslation.text : undefined;
  return word === undefined || word.trim() === "" ? wordOf(KIND()[language], s.kind) ?? KIND()[language].other : word;
}

/** The structured result's headline: a headline the API sends is kept as it is (ViaFrei's in the answer's language), an empty one is said in our words. */
function structuredHeadline(s: T.RoadSituation, language: Language): string {
  return (s.headlineBy != null && s.headlineBy !== "publisher") || s.headline.trim() === "" ? headlineWords(s, language) : translated(s.titleTranslation, language) ?? s.headline;
}

/**
 * Who worded the structured headline, only when the API says it: null for the kind standing in for an empty one. Of a
 * translated headline or text also the publisher's German, and whether a machine translated it; the text up to
 * POLICE_MESSAGE_CHARS, null where it is longer and may not be cut.
 */
function headlineMark(s: T.RoadSituation, language: Language): Record<string, unknown> {
  const own = publisherHeadline(s).trim() !== "" && translated(s.titleTranslation, language) !== undefined;
  const text = (s.description ?? "").trim() !== "" && translated(s.descriptionTranslation, language) !== undefined;
  return {
    ...(s.headlineBy === undefined ? {} : { headlineBy: s.headlineBy }),
    ...(own ? { headlineOriginal: s.headline, headlineMachineTranslated: byMachine(s.titleTranslation, language) } : {}),
    ...(text ? { textOriginal: cutOrWhole(s.description ?? "", s.sourceFamily, POLICE_MESSAGE_CHARS) ?? null, textMachineTranslated: byMachine(s.descriptionTranslation, language) } : {}),
  };
}

/** The description without the headline it repeats at its end (the Autobahn GmbH's form), which is not read twice; a message that may not be cut stays as it is. */
function ownDescription(s: T.RoadSituation, head: string): string {
  const desc = (s.description ?? "").trimEnd();
  return head !== "" && desc.endsWith(head) && !unabridgedOnly(s.sourceFamily) ? desc.slice(0, -head.length) : desc;
}

export function roadEventLine(s: T.RoadSituation, language: Language): string {
  const kind = kindWord(s, language, new Date());
  const { words, by } = quotedWords(s, language);
  const head = publisherHeadline(words);
  const desc = cutOrWhole(ownDescription(words, head), s.sourceFamily);
  // A message that may not be cut and is too long for a line: the kind, the road, the direction and the place in our words.
  const text = desc === undefined ? "" : [[head, s.subtitle].filter((x) => x).join(" · "), desc].filter((x) => x).join(" — ");
  const quoted = desc === undefined ? ` ${roadPlace(s, language) ?? inTheMessage(language)}` : text === "" ? "" : by !== null ? ` ${translatedQuote(text, by === "machine", language)}` : pick(language, { de: ` Meldungstext: "${text}"`, en: ` Provider text (German): "${text}"`, ru: ` Текст поставщика (на немецком): "${text}"`, bg: ` Текст на доставчика (на немски): "${text}"`, uk: ` Текст постачальника (німецькою): "${text}"`, ro: ` Textul furnizorului (în germană): "${text}"`, tr: ` Sağlayıcı metni (Almanca): "${text}"` });
  const dir = s.directionText === null ? "" : ` — ${s.directionText}`;
  const from = s.validity.from === null ? null : berlinDateTime(s.validity.from, language);
  const until = s.validity.until === null ? null : berlinDateTime(s.validity.until, language);
  const when = from !== null && until !== null ? ` (${from}–${until})`
    : from !== null ? pick(language, { de: ` (ab ${from})`, en: ` (from ${from})`, ru: ` (с ${from})`, bg: ` (от ${from})`, uk: ` (з ${from})`, ro: ` (de la ${from})`, tr: ` (${from} itibarıyla)` })
    : until !== null ? pick(language, { de: ` (bis ${until})`, en: ` (until ${until})`, ru: ` (до ${until})`, bg: ` (до ${until})`, uk: ` (до ${until})`, ro: ` (până la ${until})`, tr: ` (${until} tarihine kadar)` }) : "";
  const delay = s.delayMin === null ? "" : ` (+${s.delayMin} min)`;
  return `• ${kind}${s.road ? ` ${s.road}` : ""}:${quoted}${dir}${delay}${s.wordsPhase === undefined ? when : ` (${withPhase(s, when.replace(/^ \(|\)$/gu, ""), language)})`}${lineEnd(s, language)}`;
}

/**
 * One roadworks site of a window (round Q13, Q14: "A7: Baustelle bis 27.07.2029" said neither where nor from when):
 * the road and carriageway, what it is, where on the road (the publisher's subtitle, else the first line of its
 * text; "place not given" where it has neither), its start and its end, and the distance from an asked place. Works
 * that close the road say so (viafrei-api#599).
 */
export function roadworksLine(s: T.RoadSituation, language: Language): string {
  const road = [s.road ?? "", s.directionText ?? ""].filter((x) => x.trim() !== "").join(" ");
  const now = new Date();
  const what = headlineWords(s, language);
  // Works that close their road are listed among the roadworks: the line says so first, and from when where that is
  // still to come. What a window of past days holds may be over: that is said instead.
  const lead = isOver(s, now) ? pick(language, { de: "beendet", en: "over", ru: "завершено", bg: "приключило", uk: "завершено", ro: "încheiat", tr: "sona erdi" }) : closedWord(s, what, language, now);
  const { text } = publisherPlace(s, Infinity, language);
  const on = roadPlace(s, language) ?? (text === undefined ? inTheMessage(language) : null);
  const where = [text, on].filter((x) => x !== undefined && x !== null).join(", ") || unnamedPlace(s, language);
  const from = s.validity.from === null ? null : berlinDateTime(s.validity.from, language);
  const until = s.validity.until === null ? null : berlinDateTime(s.validity.until, language);
  const when = from !== null && until !== null ? `${from} – ${until}`
    : from !== null ? pick(language, { de: `ab ${from}, Ende nicht angegeben`, en: `from ${from}, end not given`, ru: `с ${from}, окончание не указано`, bg: `от ${from}, краят не е посочен`, uk: `з ${from}, закінчення не вказано`, ro: `de la ${from}, sfârșit neindicat`, tr: `${from} itibarıyla, bitiş belirtilmemiş` })
    : until !== null ? pick(language, { de: `Beginn nicht angegeben, bis ${until}`, en: `start not given, until ${until}`, ru: `начало не указано, до ${until}`, bg: `началото не е посочено, до ${until}`, uk: `початок не вказано, до ${until}`, ro: `început neindicat, până la ${until}`, tr: `başlangıç belirtilmemiş, ${until} tarihine kadar` })
    : pick(language, { de: "ohne Zeitangabe", en: "no dates given", ru: `без указания времени`, bg: `без посочено време`, uk: `без зазначення часу`, ro: `fără date indicate`, tr: `tarih belirtilmemiş` });
  return `- ${road === "" ? "" : `${road}: `}${[...(lead === undefined ? [] : [lead]), what, where, ...worksSaid(s, language, now)].join(" · ")} · ${withPhase(s, when, language)}${lineEnd(s, language)}`;
}

/** The words for one place: a point's figures, or a junction's name (Turkish says "near" of a name, "at the position of" of a point). */
function atText(language: Language, at: string, named = true): string {
  return pick(language, { de: `bei ${at}`, en: `at ${at}`, ru: `у ${at}`, bg: `при ${at}`, uk: `біля ${at}`, ro: `la ${at}`, tr: named ? `${at} yakınında` : `${at} konumunda` });
}

/**
 * Where a site lies on its road when its publisher gives no text (round 2.7.9 Q13, Q14: the API's roadworks rows
 * carry no subtitle and no description, only the chainage and a point): between its junctions, else at its
 * kilometre, else at its point. Both ends are the same junction where the site lies at it (the API's contract): it is named once.
 * Null where the row has none of them.
 */
export function roadPlace(s: T.RoadSituation, language: Language): string | null {
  const p = s.position;
  const n = (x: number): string => (pick(language, { de: x.toFixed(1).replace(".", ","), en: x.toFixed(1), ru: x.toFixed(1).replace(".", decimalMark(language)), bg: x.toFixed(1).replace(".", decimalMark(language)), uk: x.toFixed(1).replace(".", decimalMark(language)), ro: x.toFixed(1).replace(".", decimalMark(language)), tr: x.toFixed(1).replace(".", decimalMark(language)) }));
  if (p?.junctionFrom && p.junctionFrom === p.junctionTo) return atText(language, p.junctionFrom);
  if (p?.junctionFrom && p.junctionTo) return pick(language, { de: `zwischen ${p.junctionFrom} und ${p.junctionTo}`, en: `between ${p.junctionFrom} and ${p.junctionTo}`, ru: `между ${p.junctionFrom} и ${p.junctionTo}`, bg: `между ${p.junctionFrom} и ${p.junctionTo}`, uk: `між ${p.junctionFrom} і ${p.junctionTo}`, ro: `între ${p.junctionFrom} și ${p.junctionTo}`, tr: `${p.junctionFrom} ile ${p.junctionTo} arasında` });
  if (typeof p?.fromKm === "number") return typeof p.toKm === "number" && p.toKm !== p.fromKm ? `km ${n(p.fromKm)}–${n(p.toKm)}` : `km ${n(p.fromKm)}`;
  if (s.location) return municipalityWords(s, language) ?? atText(language, `${s.location.lat.toFixed(3)}, ${s.location.lon.toFixed(3)}`, false);
  return null;
}

/** A Berlin calendar day (YYYY-MM-DD) as the answer says it: "01.12.2026" / "2026-12-01". */
function dayText(day: string, language: Language): string {
  return pick(language, { de: `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`, en: day, ru: localDay(`${day}T12:00:00Z`, language, true), bg: localDay(`${day}T12:00:00Z`, language, true), uk: localDay(`${day}T12:00:00Z`, language, true), ro: localDay(`${day}T12:00:00Z`, language, true), tr: localDay(`${day}T12:00:00Z`, language, true) });
}

/** The roadworks window's days: as asked, else today (Berlin) and, as the API defaults it, seven days after `from`. */
export function roadworksWindow(from: string | undefined, to: string | undefined, now: Date): { from: string; to: string } {
  const today = dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const start = from ?? today;
  return { from: start, to: to ?? new Date(Date.parse(`${start}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10) };
}

/** The UTC instant of a Berlin day's midnight (YYYY-MM-DD): midnight UTC less Berlin's offset then. */
export function berlinDayStart(day: string): number {
  const utc = Date.parse(`${day}T00:00:00Z`);
  const hour = Number(dateFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date(utc)));
  return utc - hour * 3_600_000;
}

/** A site whose validity overlaps the window's days: it ends after the first day's start and starts before the midnight after the last. */
export function overlapsWindow(s: Pick<T.RoadSituation, "validity">, window: { from: string; to: string }): boolean {
  const start = berlinDayStart(window.from);
  const end = berlinDayStart(new Date(Date.parse(`${window.to}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10));
  return (s.validity.until === null || Date.parse(s.validity.until) > start) && (s.validity.from === null || Date.parse(s.validity.from) < end);
}

/**
 * Whether a site is one of the window's: overlapping its days and, where the window starts today or later, not over by
 * now. A window from a past day keeps what ended in it, and its line says that it is over.
 */
function ofWindow(s: T.RoadSituation, window: { from: string; to: string }, now: Date): boolean {
  return overlapsWindow(s, window) && (!isOver(s, now) || window.from < roadworksWindow(undefined, undefined, now).from);
}

/** The sites find_roadworks_ahead lists: those of the window (`near`: the ones around an asked place), up to the limit. */
function windowSites(d: T.RoadConditionsData, limit: number | undefined, window: { from: string; to: string }, local?: LocalEntries): { near: T.RoadSituation[]; held: T.RoadSituation[]; rows: T.RoadSituation[] } {
  const now = new Date();
  const kept = d.situations.filter((s) => ofWindow(s, window, now));
  // A road and a place asked: the road's sites near the place lead, nearest first with their distance, and the
  // rest of the road follows (#289 C7, #290 C6; round Q3 "A3 bei Frankfurt", Q14 "A1 bei Hamburg").
  const near = (local?.items ?? []).filter((s) => ofWindow(s, window, now));
  const nearIds = new Set(near.map((s) => s.id));
  const held = [...near, ...kept.filter((s) => !nearIds.has(s.id))];
  return { near, held, rows: held.slice(0, limit ?? 20) };
}

/** How many sites the window holds, never fewer than those `held` (a place's come from a read of their own): `total` null when unknown, then at least `floor`; with `atMost` the total is a ceiling. */
function sitesCount(d: T.RoadConditionsData, held: readonly T.RoadSituation[], page: DataMeta["page"], window: { from: string; to: string }): { total: number | null; floor: number; atMost: boolean } {
  const now = new Date();
  const kept = d.situations.filter((s) => ofWindow(s, window, now));
  const dropped = d.situations.length - kept.length;
  // The API counts the whole filtered set per family (data.counts, the window and kinds applied as for the list),
  // past the limit too: their sum, less the rows this page set aside, is the total said where no page total comes
  // (round Q13/Q14 "mindestens 20" on the A7 and the A1, #290 AC 1), as localLine reads the road-wide figure; a row
  // beyond the page that would be set aside is still counted, so the figure can be over by those.
  const counted = d.counts === undefined || d.counts.length === 0 ? undefined : d.counts.reduce((n, c) => n + c.situations, 0);
  const total = page?.total !== undefined ? Math.max(held.length, page.total - dropped)
    : counted !== undefined ? Math.max(held.length, counted - dropped)
      : page?.hasMore === true ? null : held.length;
  const floor = Math.max(held.length, kept.length + 1);
  // More beyond this page and the page's total said: its rows outside the window were not checked here, so the total
  // is a ceiling; the counts are the API's own filtered set, said as a count, unless rows of this page were set aside
  // (over since this morning): then those not read may be too.
  const atMost = page?.hasMore === true && (page.total !== undefined || dropped > 0);
  return { total, floor, atMost };
}

/** How many of the window's sites close a road (`closed`), and, only where every site was read, how many do not (`works`, else null). */
function closedSites(held: readonly T.RoadSituation[], total: number | null, now: Date): { closed: number; works: number | null } {
  // What a window from a past day holds may be over: it is counted as what it was at its end.
  const at = (s: T.RoadSituation): Date => (isOver(s, now) ? new Date(Date.parse(s.validity.until!) - 1) : now);
  const closed = held.filter((s) => closes(s, at(s))).length;
  return { closed, works: held.length === total ? total - closed : null };
}

/**
 * The window's count where some of its sites close a road, which are no roadworks sites: both counts, the closures
 * first; where not every site was read, the count of both and at least how many are closures.
 */
function closuresCounted(span: string, c: { closed: number; works: number | null }, { total, floor, atMost }: { total: number | null; floor: number; atMost: boolean }, shown: number, language: Language): string {
  const n = nWords()[language];
  if (c.works !== null) {
    const both = [n.closures(c.closed), ...(c.works === 0 ? [] : [n.roadworks(c.works)])].join(pick(language, { de: " und ", en: " and ", ru: ", ", bg: " и ", uk: ", ", ro: " și ", tr: " ve " }));
    const first = shown === total ? "" : pick(language, { de: `; hier die ersten ${shown}`, en: `; the first ${shown}`, ru: `; вот первые ${shown}`, bg: `; ето първите ${shown}`, uk: `; ось перші ${shown}`, ro: `; primele ${shown}`, tr: `; ilk ${shown} tanesi` });
    return pick(language, { de: `Im Zeitraum ${span} ${both}${first}:`, en: `${both} for ${span}${first}:`, ru: `За период ${span} ${both}${first}:`, bg: `За периода ${span} ${both}${first}:`, uk: `За період ${span} ${both}${first}:`, ro: `${both} pentru ${span}${first}:`, tr: `${span} için ${both}${first}:` });
  }
  const bound = total === null ? pick(language, { de: "mindestens ", en: "At least ", ru: "не менее ", bg: "поне ", uk: "щонайменше ", ro: "Cel puțin ", tr: "en az " })
    : atMost ? pick(language, { de: "höchstens ", en: "At most ", ru: "не более ", bg: "най-много ", uk: "не більше ", ro: "Cel mult ", tr: "en fazla " }) : "";
  const all = `${bound}${total ?? floor}`;
  const closed = n.closures(c.closed);
  return pick(language, {
    de: `Im Zeitraum ${span} ${all} Baustellen und Sperrungen, davon mindestens ${closed}; hier die ersten ${shown}:`,
    en: `${all} roadworks sites and closures for ${span}, at least ${closed} among them; the first ${shown}:`,
    ru: `За период ${span} участков дорожных работ и перекрытий: ${all}, из них перекрытий не менее ${c.closed}; вот первые ${shown}:`,
    bg: `За периода ${span} ${all} ремонтни участъка и затваряния, от тях поне ${closed}; ето първите ${shown}:`,
    uk: `За період ${span} ділянок дорожніх робіт і перекриттів: ${all}, з них перекриттів щонайменше ${c.closed}; ось перші ${shown}:`,
    ro: `${all} ${roDe(total ?? floor)}șantiere și închideri pentru ${span}, dintre care cel puțin ${closed}; primele ${shown}:`,
    tr: `${span} için ${all} yol çalışması ve kapanma, aralarında en az ${closed}; ilk ${shown} tanesi:`,
  });
}

/**
 * Those sites as data, in the text's order, with what was asked. `more`: sites the list leaves out; `counts`: how many
 * the window holds, null where the answer knows no exact number; where some close a road and every site was read, those
 * (`closed`) and the others (`roadworks`) apart; `restrictions`: where they were read beside no works, null where that failed.
 */
function sitesData(d: T.RoadConditionsData, language: Language, limit: number | undefined, page: DataMeta["page"], window: { from: string; to: string }, asked: { place: string | null; road: string | null }, local?: LocalEntries, restrictions?: Restrictions): { structured: Record<string, unknown> } {
  const { held, rows } = windowSites(d, limit, window, local);
  const { total, atMost } = sitesCount(d, held, page, window);
  const exact = total === null || (atMost && total > rows.length) ? null : total;
  const { closed, works } = closedSites(held, total, new Date());
  return { structured: {
    ...asked, from: window.from, to: window.to, counts: exact === null ? null : { entries: exact, ...(closed === 0 || works === null ? {} : { closed, roadworks: works }) }, more: exact === null || exact > rows.length,
    events: rows.map((s) => eventData(s, language)),
    ...(restrictions === undefined ? {} : { restrictions: restrictions === "unread" ? null : restrictionsShown(restrictions, limit).map((s) => eventData(s, language)) }),
  } };
}

/**
 * find_roadworks_ahead's answer: the lamp, then how many sites the window holds and how many are listed, then one
 * line per site with where and when (roadworksLine). The total is the API's page total where it sends one, else
 * "at least" the listed where more exist.
 */
function situationsBody(d: T.RoadConditionsData, language: Language, limit: number | undefined, page: DataMeta["page"], window: { from: string; to: string }, local?: LocalEntries, searched?: string, closuresOf?: "read" | "unread", restrictions?: Restrictions): string {
  // Only sites overlapping the window are said (#290 AC 4, 5): one that ends at its start, or starts at its end
  // (the Berlin midnight after its last day), is outside. The API filters the same; a row it let through is not
  // listed and not counted.
  const { near, held, rows } = windowSites(d, limit, window, local);
  const head = lampLine(d, language, new Date());
  const span = `${dayText(window.from, language)}–${dayText(window.to, language)}`;
  const counted = sitesCount(d, held, page, window);
  const { total, floor, atMost } = counted;
  const closures = closedSites(held, total, new Date());
  const count = closures.closed > 0 ? closuresCounted(span, closures, counted, rows.length, language) : rows.length === 0
    ? page?.hasMore === true ? pick(language, {
      de: `Im Zeitraum ${span}: Von den gelesenen Einträgen ist keiner mehr aktuell; es gibt weitere, die nicht gelesen wurden.`,
      en: `For ${span}: none of the entries read still applies; there are more that were not read.`,
      ru: `За период ${span}: из прочитанных записей ни одна уже не действует; есть и другие, которые не прочитаны.`,
      bg: `За периода ${span}: от прочетените записи нито един вече не е актуален; има и други, които не са прочетени.`,
      uk: `За період ${span}: з прочитаних записів жоден уже не чинний; є й інші, які не прочитано.`,
      ro: `Pentru ${span}: niciuna dintre intrările citite nu mai este valabilă; există și altele, care nu au fost citite.`,
      tr: `${span} için: okunan kayıtların hiçbiri artık geçerli değil; okunmayan başka kayıtlar da var.`,
    }) : closuresOf === "read" ? pick(language, { de: `Im Zeitraum ${span} ist keine Baustelle und keine Sperrung gemeldet.`, en: `No roadworks and no closures are reported for ${span}.`, ru: `За период ${span} не сообщено ни дорожных работ, ни перекрытий.`, bg: `За периода ${span} не са съобщени нито ремонтни работи, нито затваряния.`, uk: `За період ${span} не повідомлено ні дорожніх робіт, ні перекриттів.`, ro: `Nu sunt raportate nici lucrări, nici închideri pentru ${span}.`, tr: `${span} için ne yol çalışması ne de kapanma bildirildi.` })
    : pick(language, { de: `Im Zeitraum ${span} ist keine Baustelle gemeldet.`, en: `No roadworks are reported for ${span}.`, ru: `За период ${span} дорожных работ не сообщено.`, bg: `За периода ${span} не са съобщени ремонтни работи.`, uk: `За період ${span} дорожніх робіт не повідомлено.`, ro: `Nu sunt raportate lucrări pentru ${span}.`, tr: `${span} için yol çalışması bildirilmedi.` })
    : total === null
      ? pick(language, { de: `Im Zeitraum ${span} mindestens ${floor} Baustellen; hier die ersten ${rows.length}:`, en: `At least ${floor} roadworks sites for ${span}; the first ${rows.length}:`, ru: `За период ${span} не менее ${floor} участков дорожных работ; вот первые ${rows.length}:`, bg: `За периода ${span} поне ${floor} ремонтни участъка; ето първите ${rows.length}:`, uk: `За період ${span} ділянок дорожніх робіт: щонайменше ${floor}; ось перші ${rows.length}:`, ro: `Cel puțin ${floor} ${roDe(floor)}șantiere pentru ${span}; primele ${rows.length}:`, tr: `${span} için en az ${floor} yol çalışması; ilk ${rows.length} tanesi:` })
      : total === rows.length
        ? pick(language, { de: `Im Zeitraum ${span} ${total === 1 ? "eine Baustelle" : `${total} Baustellen`}:`, en: `${total === 1 ? "One roadworks site" : `${total} roadworks sites`} for ${span}:`, ru: `За период ${span} участков дорожных работ: ${total}:`, bg: `За периода ${span} ${total === 1 ? "един ремонтен участък" : `${total} ремонтни участъка`}:`, uk: `За період ${span} ділянок дорожніх робіт: ${total}:`, ro: `${total === 1 ? "Un șantier" : `${total} ${roDe(total)}șantiere`} pentru ${span}:`, tr: `${span} için ${total} yol çalışması:` })
        : atMost
          ? pick(language, { de: `Im Zeitraum ${span} höchstens ${total} Baustellen; hier die ersten ${rows.length}:`, en: `At most ${total} roadworks sites for ${span}; the first ${rows.length}:`, ru: `За период ${span} не более ${total} участков дорожных работ; вот первые ${rows.length}:`, bg: `За периода ${span} най-много ${total} ремонтни участъка; ето първите ${rows.length}:`, uk: `За період ${span} не більше ${total} ділянок дорожніх робіт; ось перші ${rows.length}:`, ro: `Cel mult ${total} ${roDe(total)}șantiere pentru ${span}; primele ${rows.length}:`, tr: `${span} için en fazla ${total} yol çalışması; ilk ${rows.length} tanesi:` })
          : pick(language, { de: `Im Zeitraum ${span} ${total} Baustellen; hier die ersten ${rows.length}:`, en: `${total} roadworks sites for ${span}; the first ${rows.length}:`, ru: `За период ${span} участков дорожных работ: ${total}; вот первые ${rows.length}:`, bg: `За периода ${span} ${total} ремонтни участъка; ето първите ${rows.length}:`, uk: `За період ${span} ділянок дорожніх робіт: ${total}; ось перші ${rows.length}:`, ro: `${total} ${roDe(total)}șantiere pentru ${span}; primele ${rows.length}:`, tr: `${span} için ${total} yol çalışması; ilk ${rows.length} tanesi:` });
  const localCount = local === undefined ? null : nearbySitesLine(near.length, local, language);
  const said = [...rows, ...restrictionsShown(restrictions, limit)];
  // "None" and where it was looked for are one line; over a list the area stands before its count.
  const looked = searched === undefined ? [count] : rows.length === 0 ? [`${count} ${searched}`] : [searched, count];
  return [head, ...looked, localCount, ...rows.map((s) => roadworksLine(s, language)), ...(closuresOf === "unread" ? [closuresUnread(language)] : []), ...restrictionLines(restrictions, limit, language), ...limitsUnsaid(said, language), ...machineNote(said.some((s) => machineSaid(s, language)), language)].filter((x): x is string => x !== null).join("\n");
}

/** How many of a road's sites lie near the asked place, beside the road's count (#289 C7): "3 of them within 25 km of Frankfurt am Main, listed first". */
export function nearbySitesLine(n: number, local: LocalEntries, language: Language): string {
  const where = local.label === null ? pick(language, { de: `im Umkreis von ${local.radiusKm} km`, en: `within ${local.radiusKm} km`, ru: `в радиусе ${local.radiusKm} км`, bg: `в радиус от ${local.radiusKm} км`, uk: `у радіусі ${local.radiusKm} км`, ro: `pe o rază de ${local.radiusKm} km`, tr: `${local.radiusKm} km içinde` })
    : pick(language, { de: `im Umkreis von ${local.radiusKm} km um ${local.label}`, en: `within ${local.radiusKm} km of ${local.label}`, ru: `в радиусе ${local.radiusKm} км от ${local.label}`, bg: `в радиус от ${local.radiusKm} км около ${local.label}`, uk: `у радіусі ${local.radiusKm} км від ${local.label}`, ro: `pe o rază de ${local.radiusKm} km de ${local.label}`, tr: `${local.label} çevresinde ${local.radiusKm} km içinde` });
  if (local.partial === true) {
    const read = local.read ?? ROAD_NEAR_PAGES * ROAD_READ;
    if (n === 0) return pick(language, { de: `Davon keine ${where} unter den ersten ${read} gelesenen Baustellen der Straße; die Straße hat mehr, als gelesen wurden.`, en: `None of them ${where} among the first ${read} of the road's sites read; the road has more than were read.`, ru: `Среди первых ${read} прочитанных участков дороги ни одного ${where}; у дороги их больше, чем прочитано.`, bg: `Сред първите ${read} прочетени участъка на пътя нито един ${where}; пътят има повече, отколкото са прочетени.`, uk: `Серед перших ${read} прочитаних ділянок дороги жодної ${where}; у дороги їх більше, ніж прочитано.`, ro: `Niciuna ${where} printre primele ${read} ${roDe(read)}lucrări citite ale drumului; drumul are mai multe decât s-au citit.`, tr: `Yolun okunan ilk ${read} çalışmasından hiçbiri ${where} değil; yolda okunandan daha fazlası var.` });
    return pick(language, { de: `Davon mindestens ${n} ${where}, zuerst gelistet, mit Entfernung:`, en: `At least ${n} of them ${where}, listed first with their distance:`, ru: `Из них не менее ${n} ${where}, перечислены первыми, с расстоянием:`, bg: `От тях поне ${n} ${where}, изброени първи, с разстояние:`, uk: `З них щонайменше ${n} ${where}, перелічені першими, з відстанню:`, ro: `Cel puțin ${n} dintre ele ${where}, listate primele, cu distanța:`, tr: `Bunların en az ${n} tanesi ${where}, önce listelendi, mesafeleriyle:` });
  }
  if (n === 0) return pick(language, { de: `Davon keine ${where}.`, en: `None of them ${where}.`, ru: `Из них ни одного ${where}.`, bg: `От тях нито едно ${where}.`, uk: `З них жодного ${where}.`, ro: `Niciuna dintre ele ${where}.`, tr: `Bunların hiçbiri ${where} değil.` });
  return pick(language, { de: `Davon ${n} ${where}, zuerst gelistet, mit Entfernung:`, en: `${n} of them ${where}, listed first with their distance:`, ru: `Из них ${n} ${where}, перечислены первыми, с расстоянием:`, bg: `От тях ${n} ${where}, изброени първи, с разстояние:`, uk: `З них ${n} ${where}, перелічені першими, з відстанню:`, ro: `${n} dintre ele ${where}, listate primele, cu distanța:`, tr: `Bunların ${n} tanesi ${where}, önce listelendi, mesafeleriyle:` });
}

/** The radius a road's sites are looked for around an asked place, as check_autobahn_traffic's default. */
export const ROADWORKS_NEAR_KM = 25;

/** Today's stampText: the Berlin day in full, and its time unless midnight ("2026-12-11 12:00", "11.12.2026"). */
export function stampText(iso: string, language: Language): string {
  const day = dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const time = berlinTime(iso);
  const date = pick(language, { de: `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`, en: day, ru: localDay(`${day}T12:00:00Z`, language, true), bg: localDay(`${day}T12:00:00Z`, language, true), uk: localDay(`${day}T12:00:00Z`, language, true), ro: localDay(`${day}T12:00:00Z`, language, true), tr: localDay(`${day}T12:00:00Z`, language, true) });
  return time === "00:00" ? date : `${date} ${time}`;
}

/** Today's phaseEndText: ", until <phase end>" and, when the whole measure ends later, its end beside it. */
export function phaseEndWords(phase: { end: string | null; measureEnd: string | null }, language: Language): string {
  const whole = (iso: string): string => pick(language, { de: `Gesamtmaßnahme bis ${stampText(iso, language)}`, en: `whole measure until ${stampText(iso, language)}`, ru: `всё мероприятие до ${stampText(iso, language)}`, bg: `цялата мярка до ${stampText(iso, language)}`, uk: `увесь захід до ${stampText(iso, language)}`, ro: `întreaga măsură până la ${stampText(iso, language)}`, tr: `tüm çalışma ${stampText(iso, language)} tarihine kadar` });
  if (phase.end === null) return phase.measureEnd === null ? "" : `, ${whole(phase.measureEnd)}`;
  const later = phase.measureEnd !== null && new Date(phase.end).getTime() < new Date(phase.measureEnd).getTime();
  return `, ${pick(language, { de: "bis", en: "until", ru: `до`, bg: `до`, uk: `до`, ro: `până la`, tr: `bitiş:` })} ${stampText(phase.end, language)}${later ? ` (${whole(phase.measureEnd!)})` : ""}`;
}

/** Today's terms for the Autobahn GmbH's traffic types (today's TERMS). */
function TRAFFIC_TYPE(): Record<string, Words> {
  return {
  QUEUING_TRAFFIC: { de: "Stau", en: "Traffic jam", ru: `Пробка`, bg: `Задръстване`, uk: `Затор`, ro: `Ambuteiaj`, tr: `Trafik sıkışıklığı` }, STATIONARY_TRAFFIC: { de: "Stau (stehend)", en: "Stationary traffic", ru: `Стоящий транспорт`, bg: `Стоящ трафик`, uk: `Транспорт стоїть`, ro: `Trafic oprit`, tr: `Duran trafik` },
  HEAVY_TRAFFIC: { de: "Dichter Verkehr", en: "Heavy traffic", ru: `Плотное движение`, bg: `Натоварен трафик`, uk: `Щільний рух`, ro: `Trafic aglomerat`, tr: `Yoğun trafik` }, SLOW_TRAFFIC: { de: "Stockender Verkehr", en: "Slow traffic", ru: `Затруднённое движение`, bg: `Затруднено движение`, uk: `Утруднений рух`, ro: `Trafic lent`, tr: `Yavaş trafik` },
  UNSPECIFIED_ABNORMAL_TRAFFIC: { de: "Verkehrsstörung", en: "Traffic disruption", ru: `Нарушение движения`, bg: `Нарушение на движението`, uk: `Порушення руху`, ro: `Perturbare a traficului`, tr: `Trafik aksaması` },
};
}
function WEEKDAY(): Record<Language, readonly string[]> {
  return {
  de: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], ru: ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"], bg: ["понеделник", "вторник", "сряда", "четвъртък", "петък", "събота", "неделя"], uk: ["понеділок", "вівторок", "середа", "четвер", "п'ятниця", "субота", "неділя"], ro: ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"], tr: ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"],
};
}

/** Today's jamClauses: the jam's end, its length, its trend, the hour's usual, how long jams here last, the detour. */
export function jamWords(language: Language, j: T.RoadJam, now: Date): string {
  const k = (n: number): string => kmText(n * 1000, language);
  const quoted = (s: string): string => (pick(language, { de: `„${s.trim()}“`, en: `"${s.trim()}"`, ru: `«${s.trim()}»`, bg: `„${s.trim()}“`, uk: `«${s.trim()}»`, ro: `„${s.trim()}”`, tr: `"${s.trim()}"` }));
  const parts: string[] = [];
  if (j.endText !== null) {
    const p = j.endPlace;
    parts.push(p === null ? pick(language, { de: `Stauende bei ${quoted(j.endText)}`, en: `end of the jam at ${quoted(j.endText)}`, ru: `конец пробки у ${quoted(j.endText)}`, bg: `край на задръстването при ${quoted(j.endText)}`, uk: `кінець затору біля ${quoted(j.endText)}`, ro: `capătul ambuteiajului la ${quoted(j.endText)}`, tr: `sıkışıklığın sonu ${quoted(j.endText)} yakınında` })
      : p.km === null || p.side === "at" ? pick(language, { de: `Stauende bei ${p.place}`, en: `end of the jam at ${p.place}`, ru: `конец пробки у ${p.place}`, bg: `край на задръстването при ${p.place}`, uk: `кінець затору біля ${p.place}`, ro: `capătul ambuteiajului la ${p.place}`, tr: `sıkışıklığın sonu ${p.place} yakınında` })
      // on which side of the place is not known here: how far from it, and no side
      : !["past", "before"].includes(p.side) ? pick(language, { de: `Stauende ${k(p.km)} von ${p.place} entfernt`, en: `end of the jam ${k(p.km)} from ${p.place}`, ru: `конец пробки в ${k(p.km)} от ${p.place}`, bg: `край на задръстването на ${k(p.km)} от ${p.place}`, uk: `кінець затору за ${k(p.km)} від ${p.place}`, ro: `capătul ambuteiajului la ${k(p.km)} de ${p.place}`, tr: `sıkışıklığın sonu ${p.place} noktasına ${k(p.km)} uzaklıkta` })
      : pick(language, { de: `Stauende ${k(p.km)} ${p.side === "past" ? "hinter" : "vor"} ${p.place}`, en: `end of the jam ${k(p.km)} ${p.side === "past" ? "past" : "before"} ${p.place}`, ru: `конец пробки в ${k(p.km)} ${p.side === "past" ? "за" : "до"} ${p.place}`, bg: `край на задръстването на ${k(p.km)} ${p.side === "past" ? "след" : "преди"} ${p.place}`, uk: `кінець затору за ${k(p.km)} ${p.side === "past" ? "після" : "перед"} ${p.place}`, ro: `capătul ambuteiajului la ${k(p.km)} ${p.side === "past" ? "după" : "înainte de"} ${p.place}`, tr: `sıkışıklığın sonu ${p.place} ${p.side === "past" ? "sonrasında" : "öncesinde"} ${k(p.km)}` }));
  }
  if (j.lengthKm !== null && j.lengthKm >= 0.05) parts.push(pick(language, { de: `ca. ${k(j.lengthKm)} lang`, en: `about ${k(j.lengthKm)} long`, ru: `длиной около ${k(j.lengthKm)}`, bg: `дълго около ${k(j.lengthKm)}`, uk: `завдовжки близько ${k(j.lengthKm)}`, ro: `lung de aproximativ ${k(j.lengthKm)}`, tr: `yaklaşık ${k(j.lengthKm)} uzunluğunda` }));
  if (j.trend !== null) {
    const t = j.trend;
    const ago = Math.max(1, Math.round((now.getTime() - new Date(t.earlier.at).getTime()) / 60_000));
    const figures: Record<T.JamMetric, string> = { length: `${pick(language, { de: "ca.", en: "about", ru: `около`, bg: `около`, uk: `близько`, ro: `aproximativ`, tr: `yaklaşık` })} ${k(t.earlier.value / 1000)}`, delay: `${Math.round(t.earlier.value / 60) >= 0 ? "+" : ""}${Math.round(t.earlier.value / 60)} min` };
    const was = wordOf(figures, t.metric);
    const directions: Record<Language, Record<T.JamDirection, string>> = { de: { growing: "wächst", stable: "unverändert", shrinking: "geht zurück" }, en: { growing: "growing", stable: "steady", shrinking: "easing" }, ru: { growing: "растёт", stable: "без изменений", shrinking: "уменьшается" }, bg: { growing: "расте", stable: "без промяна", shrinking: "намалява" }, uk: { growing: "зростає", stable: "без змін", shrinking: "зменшується" }, ro: { growing: "crește", stable: "stabil", shrinking: "scade" }, tr: { growing: "büyüyor", stable: "değişmiyor", shrinking: "azalıyor" } };
    const word = wordOf(directions[language], t.direction);
    if (word !== undefined && was !== undefined) parts.push(pick(language, { de: `${word} (vor ${ago} Min.: ${was})`, en: `${word} (${was} ${ago} min ago)`, ru: `${word} (${ago} мин назад: ${was})`, bg: `${word} (преди ${ago} мин: ${was})`, uk: `${word} (${ago} хв тому: ${was})`, ro: `${word} (acum ${ago} min: ${was})`, tr: `${word} (${ago} dk önce: ${was})` }));
  }
  const verdicts: Record<T.JamVerdict, boolean> = { usual: true, unusual: false };
  const usual = wordOf(verdicts, j.usual?.verdict);
  if (j.usual !== null && usual !== undefined) {
    const u = j.usual;
    const hours = `${String(u.hour).padStart(2, "0")}–${String((u.hour + 1) % 24).padStart(2, "0")}`;
    const day = WEEKDAY()[language][u.weekday - 1] ?? "";
    parts.push(pick(language, { de: `für ${day} ${hours} Uhr ${usual ? "üblich" : "ungewöhnlich"} (Stau in ${u.jamWeeks} von ${u.weeks} Wochen)`, en: `${usual ? "usual" : "unusual"} for ${day} ${hours} (jammed in ${u.jamWeeks} of ${u.weeks} weeks)`, ru: `${usual ? "обычно" : "необычно"} для ${day} ${hours} ч (пробка в ${u.jamWeeks} из ${u.weeks} недель)`, bg: `${usual ? "обичайно" : "необичайно"} за ${day} ${hours} ч (задръстване в ${u.jamWeeks} от ${u.weeks} седмици)`, uk: `${usual ? "звично" : "незвично"} для ${day} ${hours} год (затор у ${u.jamWeeks} з ${u.weeks} тижнів)`, ro: `${usual ? "obișnuit" : "neobișnuit"} pentru ${day} ${hours} (ambuteiaj în ${u.jamWeeks} din ${u.weeks} săptămâni)`, tr: `${day} ${hours} için ${usual ? "olağan" : "olağandışı"} (${u.weeks} haftanın ${u.jamWeeks} haftasında sıkışıklık)` }));
  }
  const days: Record<T.JamDays, boolean> = { weekday: false, weekend: true };
  const weekend = wordOf(days, j.howLong?.dayKind);
  if (j.howLong !== null && weekend !== undefined) {
    const h = j.howLong;
    const span = h.fromHours === h.toHours ? String(h.toHours) : `${h.fromHours}–${h.toHours}`;
    parts.push(pick(language, { de: `Staus an dieser Stelle lösten sich ${weekend ? "am Wochenende" : "werktags"} meist innerhalb von ${span} Std. auf (${h.cases} Fälle in ${h.weeks} Wochen)`, en: `jams here usually cleared within ${span} h ${weekend ? "at weekends" : "on weekdays"} (${h.cases} cases in ${h.weeks} weeks)`, ru: `пробки здесь ${weekend ? "в выходные" : "в будни"} обычно рассасывались за ${span} ч (${h.cases} случаев за ${h.weeks} недель)`, bg: `задръстванията тук ${weekend ? "през уикенда" : "в делнични дни"} обикновено се разсейваха до ${span} ч (${h.cases} случая за ${h.weeks} седмици)`, uk: `затори тут ${weekend ? "у вихідні" : "у будні"} зазвичай розсмоктувалися за ${span} год (${h.cases} випадків за ${h.weeks} тижнів)`, ro: `ambuteiajele de aici se dizolvau de obicei în ${span} h ${weekend ? "în weekend" : "în zilele lucrătoare"} (${h.cases} cazuri în ${h.weeks} săptămâni)`, tr: `buradaki sıkışıklıklar ${weekend ? "hafta sonları" : "hafta içi"} genellikle ${span} saat içinde açıldı (${h.weeks} haftada ${h.cases} vaka)` }));
  }
  if (j.routeRecommendations.length > 0) {
    const recs = j.routeRecommendations.map(quoted).join("; ");
    parts.push(pick(language, { de: `Empfehlung der Autobahn GmbH: ${recs}`, en: `Autobahn GmbH recommends ${recs}`, ru: `Рекомендация Autobahn GmbH: ${recs}`, bg: `Препоръка на Autobahn GmbH: ${recs}`, uk: `Рекомендація Autobahn GmbH: ${recs}`, ro: `Recomandarea Autobahn GmbH: ${recs}`, tr: `Autobahn GmbH önerisi: ${recs}` }));
  }
  return parts.length === 0 ? "" : `, ${parts.join(", ")}`;
}

/** Today's gistDetails: the facts apart from the prose, in English or one of the five further languages (a German answer has the prose). */
export function factWords(f: T.RoadFacts, language: Exclude<Language, "de"> = "en"): string[] {
  const k = (n: number): string => kmText(n * 1000, language);
  const w = pick(language === "en" ? "en" : language, {
    de: null, en: { posts: "from km {a} to km {b}", between: "between {a} and {b}", towards: "towards {a}", over: "over {a}", shoulder: "hard shoulder closed", speed: "speed limit {a} km/h", width: "max. width {a} m", long: "{a} long" },
    ru: { posts: "от км {a} до км {b}", between: "между {a} и {b}", towards: "в направлении {a}", over: "на протяжении {a}", shoulder: "обочина закрыта", speed: "ограничение скорости {a} км/ч", width: "макс. ширина {a} м", long: "длиной {a}" },
    bg: { posts: "от км {a} до км {b}", between: "между {a} и {b}", towards: "в посока {a}", over: "на {a}", shoulder: "аварийната лента е затворена", speed: "ограничение на скоростта {a} км/ч", width: "макс. ширина {a} м", long: "дълго {a}" },
    uk: { posts: "від км {a} до км {b}", between: "між {a} і {b}", towards: "у напрямку {a}", over: "на протязі {a}", shoulder: "узбіччя закрите", speed: "обмеження швидкості {a} км/год", width: "макс. ширина {a} м", long: "завдовжки {a}" },
    ro: { posts: "de la km {a} la km {b}", between: "între {a} și {b}", towards: "spre {a}", over: "pe {a}", shoulder: "banda de urgență închisă", speed: "limită de viteză {a} km/h", width: "lățime max. {a} m", long: "lung de {a}" },
    tr: { posts: "km {a} ile km {b} arası", between: "{a} ile {b} arasında", towards: "{a} yönünde", over: "{a} boyunca", shoulder: "emniyet şeridi kapalı", speed: "hız sınırı {a} km/sa", width: "azami genişlik {a} m", long: "{a} uzunluğunda" },
  })!;
  const say = (t: string, a: string | number, b: string | number = ""): string => t.replace("{a}", String(a)).replace("{b}", String(b));
  const width = (m: number): string => String(Math.round(m * 100) / 100).replace(".", decimalMark(language === "en" ? "en" : language));
  return [
    f.between === undefined ? (f.posts === undefined ? null : f.posts.fromKm === f.posts.toKm ? (language === "ru" ? `на км ${f.posts.fromKm}` : atText(language, `${["bg", "uk"].includes(language) ? "км" : "km"} ${f.posts.fromKm}`)) : say(w.posts, f.posts.fromKm, f.posts.toKm)) : f.between.from === f.between.to ? atText(language, f.between.from) : say(w.between, f.between.from, f.between.to),
    f.towards === undefined ? null : say(w.towards, f.towards),
    f.lengthKm !== undefined && f.lengthKm > 0 ? say(w.over, k(f.lengthKm)) : null,
    f.lanes ?? null,
    f.hardShoulderClosed === true ? w.shoulder : null,
    f.maxSpeedKmh !== undefined && f.maxSpeedKmh > 0 ? say(w.speed, f.maxSpeedKmh) : null,
    f.maxWidthM !== undefined && f.maxWidthM > 0 ? say(w.width, width(f.maxWidthM)) : null,
    f.queueKm !== undefined && f.queueKm > 0 ? say(w.long, k(f.queueKm)) : null,
  ].filter((x): x is string => x !== null && x !== "");
}

/**
 * check_autobahn_traffic's entry, as today's line (check_autobahn_traffic.ts `line`): the kind in words, the road
 * (English) or the provider's place words (German), since when and until when, the delay and the length in our
 * words, and the provider's own German quoted and labelled in English. A provider code ("abnormalTraffic") is
 * said by its kind, never read out. A start today is its clock time, one this year its day and time, an older one
 * its day (today's sinceLabel); one not begun yet says "from".
 */
export function autobahnLine(s: T.RoadSituation, language: Language, now: Date = new Date()): string {
  const typed = TRAFFIC_TYPE()[s.trafficType ?? ""];
  const ramp = isClosure(s) && closureScopeOf(s) === "ramp" ? pick(language, { de: "Sperrung der Anschlussstelle", en: "Ramp closure (Sperrung der Anschlussstelle)", ru: `Закрытие съезда развязки (Sperrung der Anschlussstelle)`, bg: `Затваряне на изхода на възела (Sperrung der Anschlussstelle)`, uk: `Закриття з'їзду розв'язки (Sperrung der Anschlussstelle)`, ro: `Închiderea bretelei de nod (Sperrung der Anschlussstelle)`, tr: `Kavşak rampası kapalı (Sperrung der Anschlussstelle)` }) : null;
  const kind = typed === undefined ? (ramp ?? kindWord(s, language, now)) : pick(language, { de: typed.de, en: `${typed.en} (${typed.de})`, ru: `${pick(language, typed)} (${typed.de})`, bg: `${pick(language, typed)} (${typed.de})`, uk: `${pick(language, typed)} (${typed.de})`, ro: `${pick(language, typed)} (${typed.de})`, tr: `${pick(language, typed)} (${typed.de})` });
  const { words: said, by } = quotedWords(s, language);
  const head = publisherHeadline(said);
  const desc = cutOrWhole(ownDescription(said, head), s.sourceFamily);
  // A message that may not be cut and is too long for a line: nothing of it is quoted, its place is said in our words.
  const ownPlace = desc === undefined ? [s.directionText, roadPlace(s, language) ?? inTheMessage(language)].filter((x) => x).join(", ") : null;
  // The signed destination is the provider's words too: it stands with them, quoted in English.
  const where = desc === undefined ? "" : [head, s.subtitle, s.directionText].filter((x) => x).join(" · ");
  const shown = said.descriptionShown === undefined || unabridgedOnly(s.sourceFamily) ? desc ?? "" : (said.descriptionShown ?? "");
  const words = [where, shown].filter((x) => x !== "").join(" — ");
  const from = s.validity.from;
  const started = from === null || new Date(from).getTime() <= now.getTime();
  const sameYear = from !== null && berlinDateTime(from, language).slice(6, 10) === berlinDateTime(now.toISOString(), language).slice(6, 10);
  const fromText = from === null ? null : !started || sameYear ? standTime(from, language, now) : pick(language, { de: berlinDateTime(from, language).slice(0, 10), en: standTime(from, language, now).slice(0, 10), ru: localDay(from, language, true), bg: localDay(from, language, true), uk: localDay(from, language, true), ro: localDay(from, language, true), tr: localDay(from, language, true) });
  const jam = s.jam === undefined || s.jam === null ? "" : jamWords(language, s.jam, now).slice(2);
  const times = [
    fromText === null ? null : started ? pick(language, { de: `seit ${fromText}`, en: `since ${fromText}`, ru: `с ${fromText}`, bg: `от ${fromText}`, uk: `з ${fromText}`, ro: `din ${fromText}`, tr: `${fromText} saatinden beri` }) : pick(language, { de: `geplant ab ${fromText}`, en: `planned from ${fromText}`, ru: `запланировано с ${fromText}`, bg: `планирано от ${fromText}`, uk: `заплановано з ${fromText}`, ro: `planificat de la ${fromText}`, tr: `${fromText} itibarıyla planlandı` }),
    s.phase !== undefined && s.phase !== null ? phaseEndWords(s.phase, language).slice(2) : s.validity.until === null ? null : pick(language, { de: `bis ${standTime(s.validity.until, language, now)}`, en: `until ${standTime(s.validity.until, language, now)}`, ru: `до ${standTime(s.validity.until, language, now)}`, bg: `до ${standTime(s.validity.until, language, now)}`, uk: `до ${standTime(s.validity.until, language, now)}`, ro: `până la ${standTime(s.validity.until, language, now)}`, tr: `${standTime(s.validity.until, language, now)} tarihine kadar` }),
  ];
  const parts = [
    pick(language, { de: (where === "" ? s.road : where), en: s.road, ru: s.road, bg: s.road, uk: s.road, ro: s.road, tr: s.road }),
    // A jam is said with where it is; the source giving no place is said, not left out (#289 AC 6).
    ownPlace ?? (isJam(s) && jamPlace(s, language) === null ? unnamedPlace(s, language) : null),
    jam,
    ...(s.wordsPhase === undefined ? times : [withPhase(s, times.filter((x) => x !== null && x !== "").join(", "), language, now)]),
    s.delayMin === null || s.delayMin <= 0 ? null : `+${s.delayMin} min`,
    s.lengthM === null || s.lengthM === undefined || s.lengthM <= 0 ? null : pick(language, { de: `auf ${kmText(s.lengthM, language)}`, en: `over ${kmText(s.lengthM, language)}`, ru: `на протяжении ${kmText(s.lengthM, language)}`, bg: `на ${kmText(s.lengthM, language)}`, uk: `на протязі ${kmText(s.lengthM, language)}`, ro: `pe ${kmText(s.lengthM, language)}`, tr: `${kmText(s.lengthM, language)} boyunca` }),
    s.distanceM === undefined ? null : pick(language, { de: `ca. ${kmText(s.distanceM, language)} entfernt`, en: `about ${kmText(s.distanceM, language)} away`, ru: `примерно в ${kmText(s.distanceM, language)}`, bg: `на около ${kmText(s.distanceM, language)}`, uk: `приблизно за ${kmText(s.distanceM, language)}`, ro: `la aproximativ ${kmText(s.distanceM, language)}`, tr: `yaklaşık ${kmText(s.distanceM, language)} uzaklıkta` }),
    roughly(s, language) ?? null,
  ].filter((x): x is string => x !== null && x !== "");
  const quote = by !== null && words !== "" ? ` — ${translatedQuote(words, by === "machine", language)}` : pick(language, { de: (shown === "" ? "" : ` — ${shown}`), en: words === "" ? "" : ` — Provider text (German): "${words}"`, ru: (words === "" ? "" : ` — Текст поставщика (на немецком): "${words}"`), bg: (words === "" ? "" : ` — Текст на доставчика (на немски): "${words}"`), uk: (words === "" ? "" : ` — Текст постачальника (німецькою): "${words}"`), ro: (words === "" ? "" : ` — Textul furnizorului (în germană): "${words}"`), tr: (words === "" ? "" : ` — Sağlayıcı metni (Almanca): "${words}"`) });
  const segments = (s.segments ?? 1) > 1 ? pick(language, { de: `, in ${s.segments} Teilabschnitten gemeldet`, en: `, reported as ${s.segments} sections`, ru: `, сообщено ${s.segments} участками`, bg: `, съобщено като ${s.segments} участъка`, uk: `, повідомлено ${s.segments} ділянками`, ro: `, raportat în ${s.segments} ${roDe(s.segments ?? 0)}secțiuni`, tr: `, ${s.segments} kesim olarak bildirildi` }) : "";
  const facts = language === "de" || s.facts === undefined || s.facts === null ? [] : factWords(s.facts, language);
  return `• ${kind}: ${parts.join(", ")}${segments}${facts.length === 0 ? "" : ` — ${facts.join(", ")}`}${quote}`;
}

/** A jam: its kind, a jam block from the publisher, or a delay on the entry (a hazard with +12 min holds traffic up too). */
function isJam(s: T.RoadSituation): boolean {
  if (s.kind === "jam") return true;
  // A delay or a jam block makes a jam of a hazard, an accident or an unmapped message only; roadworks and
  // closures carry a delay of their own and stay what they are (#289 AC 6).
  if (s.kind !== "hazard" && s.kind !== "accident" && s.kind !== "other") return false;
  return (s.jam !== undefined && s.jam !== null) || (s.delayMin !== null && s.delayMin > 0);
}

/**
 * Where a jam is, in the publisher's words (its junction subtitle, else its headline), else on its road (roadPlace), else
 * in the message's own text, as published; a bare point only where none says, null where there is not even that. A Land's
 * or a city's message names its street in the text alone (viafrei-api#599: "B2 bei 52.524, 13.412"); the road
 * operator's opens with the times and names no place there.
 */
export function jamPlace(s: T.RoadSituation, language: Language): string | null {
  // A bare kind word ("Stau") names no place.
  const own = publisherHeadline(s).trim();
  const head = /^(?:stau|gefahr|unfall|verkehrsmeldung)$/iu.test(own) ? "" : own;
  const named = [(s.subtitle ?? "").trim(), head].find((x) => x !== "" && x !== s.road);
  if (named !== undefined) return named;
  if (typeof s.autobahnList === "string" || roadPlace({ ...s, location: null }, language) !== null) return placeAlone(s, language);
  const { text } = publisherPlace(s, JAM_PLACE_CHARS, "de");
  if (text === null) return placeAlone(s, language);
  // A police message is not cut: one longer than a place in a first line is said to hold it.
  return text === undefined || text.replace(/…$/u, "").length > JAM_PLACE_CHARS ? inTheMessage(language) : text;
}

/** The most characters of a message's own text that stand for a jam's place in an answer's first line. */
const JAM_PLACE_CHARS = 100;

/** The road before a jam's place, unless the place opens with it. */
function roadBefore(road: string | null, place: string): string {
  if (road === null) return "";
  const [key, own] = [roadKey(place), roadKey(road)];
  return key.startsWith(own) && !/\d/u.test(key.charAt(own.length)) ? "" : `${road} `;
}

/**
 * The answer's first line: the jams (round 2.7.8 Q1-Q4: the lamp led and a jam, if any, came at line 18). The count
 * is the API's (its lamp reasons jam and long_jam, every situation unfolded), at least the jams listed; the first
 * three are named with place and delay, "place not given" where the source gives neither. With no lamp reasons
 * from the API only the listed reports are known, and the line says so.
 */
export function jamHeadline(d: Pick<T.RoadConditionsData, "lampReasons" | "lampReason">, rows: readonly T.RoadSituation[], language: Language, jamThere = false): string {
  const jams = rows.filter(isJam);
  const counted = d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0);
  const total = Math.max(counted ?? 0, jams.length);
  if (total === 0 && counted === undefined && (d.lampReason === "jam" || d.lampReason === "long_jam")) {
    return pick(language, { de: "Ein Stau ist gemeldet, steht aber nicht unter den gelisteten Meldungen.", en: "A jam is reported, but it is not among the listed entries.", ru: `Пробка сообщена, но её нет среди перечисленных сообщений.`, bg: `Съобщено е задръстване, но то не е сред изброените съобщения.`, uk: `Затор повідомлено, але його немає серед перелічених повідомлень.`, ro: `Este raportat un ambuteiaj, dar nu se află printre intrările listate.`, tr: `Bir trafik sıkışıklığı bildirildi, ancak listelenen kayıtlar arasında değil.` });
  }
  // A jam is measured in the city's own traffic, said just before: only the messages hold none.
  if (total === 0 && jamThere) return pick(language, { de: "In den Verkehrsmeldungen steht kein Stau.", en: "There is no jam in the traffic messages.", ru: "В дорожных сообщениях пробок нет.", bg: "В пътните съобщения няма задръстване.", uk: "У дорожніх повідомленнях заторів немає.", ro: "În mesajele de trafic nu apare niciun ambuteiaj.", tr: "Trafik mesajlarında sıkışıklık yok." });
  if (total === 0) return counted === undefined ? pick(language, { de: "Kein Stau unter den gelisteten Meldungen.", en: "No jam among the listed traffic messages.", ru: `Среди перечисленных сообщений пробок нет.`, bg: `Сред изброените съобщения няма задръстване.`, uk: `Серед перелічених повідомлень заторів немає.`, ro: `Niciun ambuteiaj printre raportările listate.`, tr: `Listelenen bildirimler arasında trafik sıkışıklığı yok.` }) : pick(language, { de: "Kein Stau gemeldet.", en: "No jam reported.", ru: `Пробок не сообщено.`, bg: `Не е съобщено задръстване.`, uk: `Заторів не повідомлено.`, ro: `Niciun ambuteiaj raportat.`, tr: `Trafik sıkışıklığı bildirilmedi.` });
  const said = jams.slice(0, 3).map((s) => {
    const delay = s.delayMin !== null && s.delayMin > 0 ? ` +${s.delayMin} min` : "";
    const place = jamPlace(s, language) ?? unnamedPlace(s, language);
    return `${roadBefore(s.road, place)}${place}${delay}`;
  });
  const more = total - said.length;
  const count = pick(language, { de: (total === 1 ? "1 Stau" : `${total} Staus`), en: total === 1 ? "1 jam" : `${total} jams`, ru: `пробок: ${total}`, bg: (total === 1 ? "1 задръстване" : `${total} задръствания`), uk: `заторів: ${total}`, ro: (total === 1 ? "1 ambuteiaj" : `${total} ${roDe(total)}ambuteiaje`), tr: `${total} trafik sıkışıklığı` });
  const rest = more > 0 && said.length > 0 ? pick(language, { de: `; ${more} weitere`, en: `; ${more} more`, ru: `; ещё ${more}`, bg: `; още ${more}`, uk: `; ще ${more}`, ro: `; încă ${more}`, tr: `; ${more} tane daha` }) : "";
  // A jam the API counted but the rows read do not hold: its place is not given here, and that is said (#289 B6, round Q2 "A8 — 1 jam.").
  const unread = said.length === 0 ? pick(language, { de: ": Ort nicht angegeben (nicht unter den gelisteten Meldungen)", en: ": place not given (not among the listed entries)", ru: `: место не указано (нет среди перечисленных сообщений)`, bg: `: място не е посочено (не е сред изброените съобщения)`, uk: `: місце не вказано (немає серед перелічених повідомлень)`, ro: `: loc neindicat (nu se află printre intrările listate)`, tr: `: yer belirtilmemiş (listelenen kayıtlar arasında değil)` }) : "";
  return `${count}${said.length === 0 ? unread : `: ${said.join("; ")}`}${rest}.`;
}

/** The entries of one road near the asked place, nearest first, and where they were looked for. */
/** `partial`: the circle read had more pages, so the road's entries in it are a floor ("at least"); `read`: how many entries were read of it. */
export type LocalEntries = { readonly label: string | null; readonly radiusKm: number; readonly items: readonly T.RoadSituation[]; readonly partial?: boolean; readonly read?: number };

/** A road reference compared as the API writes it: upper case, no spaces ("a 3" is "A3"). */
function roadKey(road: string | null | undefined): string {
  return (road ?? "").replace(/\s+/gu, "").toUpperCase();
}

/** The road's entries within the radius of the asked position, nearest first (#289 AC 7). */
export function localEntries(road: string, near: readonly T.RoadSituation[], label: string | null, radiusKm: number): LocalEntries {
  const items = near.filter((s) => roadKey(s.road) === roadKey(road)).sort((a, b) => (nearestM(a) ?? Infinity) - (nearestM(b) ?? Infinity));
  return { label, radiusKm, items };
}

/**
 * The local count beside the road-wide one (#289 AC 7): "3 Meldungen im Umkreis von 25 km um Frankfurt, 41 auf der
 * gesamten A3". The road-wide figure is what the API counted on the road (its counts per family), else the entries read.
 */
export function localLine(road: string, local: LocalEntries, d: Pick<T.RoadConditionsData, "counts" | "situations">, language: Language): string {
  const total = d.counts === undefined || d.counts.length === 0 ? d.situations.length : d.counts.reduce((n, c) => n + c.situations, 0);
  const n = local.items.length;
  const name = roadKey(road);
  const where = local.label === null
    ? pick(language, { de: `im Umkreis von ${local.radiusKm} km`, en: `within ${local.radiusKm} km`, ru: `в радиусе ${local.radiusKm} км`, bg: `в радиус от ${local.radiusKm} км`, uk: `у радіусі ${local.radiusKm} км`, ro: `pe o rază de ${local.radiusKm} km`, tr: `${local.radiusKm} km içinde` })
    : pick(language, { de: `im Umkreis von ${local.radiusKm} km um ${local.label}`, en: `within ${local.radiusKm} km of ${local.label}`, ru: `в радиусе ${local.radiusKm} км от ${local.label}`, bg: `в радиус от ${local.radiusKm} км около ${local.label}`, uk: `у радіусі ${local.radiusKm} км від ${local.label}`, ro: `pe o rază de ${local.radiusKm} km de ${local.label}`, tr: `${local.label} çevresinde ${local.radiusKm} km içinde` });
  if (local.read !== undefined) {
    const { read } = local;
    const more = unreadWords(language);
    if (n === 0) return pick(language, { de: `Unter den ersten ${read} gelesenen Meldungen ${where} ist keine zur ${name}; ${more}. Auf der gesamten ${name}: ${total}.`, en: `None of the first ${read} traffic messages read ${where} is on the ${name}; ${more}. On the whole ${name}: ${total}.`, ru: `Среди первых ${read} прочитанных сообщений ${where} нет ни одного о ${name}; ${more}. На всей ${name}: ${total}.`, bg: `Сред първите ${read} прочетени съобщения ${where} няма нито едно за ${name}; ${more}. По цялата ${name}: ${total}.`, uk: `Серед перших ${read} прочитаних повідомлень ${where} немає жодного про ${name}; ${more}. На всій ${name}: ${total}.`, ro: `Niciuna dintre primele ${read} ${roDe(read)}raportări citite ${where} nu privește ${name}; ${more}. Pe toată ${name}: ${total}.`, tr: `${where} okunan ilk ${read} bildirimden hiçbiri ${name} ile ilgili değil; ${more}. ${name} genelinde: ${total}.` });
    return pick(language, { de: `Mindestens ${n} ${n === 1 ? "Meldung" : "Meldungen"} ${where} (${more}), ${total} auf der gesamten ${name}.`, en: `At least ${n} ${n === 1 ? "traffic message" : "traffic messages"} ${where} (${more}), ${total} on the whole ${name}.`, ru: `Сообщений ${where}: не менее ${n} (${more}), на всей ${name}: ${total}.`, bg: `Съобщения ${where}: поне ${n} (${more}), по цялата ${name}: ${total}.`, uk: `Повідомлень ${where}: щонайменше ${n} (${more}), на всій ${name}: ${total}.`, ro: `Cel puțin ${n} ${n === 1 ? "raportare" : `${roDe(n)}raportări`} ${where} (${more}), ${total} pe toată ${name}.`, tr: `${where} en az ${n} bildirim (${more}), ${name} genelinde ${total}.` });
  }
  return pick(language, { de: `${n} ${n === 1 ? "Meldung" : "Meldungen"} ${where}, ${total} auf der gesamten ${name}.`, en: `${n} ${n === 1 ? "traffic message" : "traffic messages"} ${where}, ${total} on the whole ${name}.`, ru: `Сообщений ${where}: ${n}, на всей ${name}: ${total}.`, bg: `${n} ${n === 1 ? "съобщение" : "съобщения"} ${where}, ${total} по цялата ${name}.`, uk: `Повідомлень ${where}: ${n}, на всій ${name}: ${total}.`, ro: `${n} ${n === 1 ? "raportare" : `${roDe(n)}raportări`} ${where}, ${total} pe toată ${name}.`, tr: `${where} ${n} bildirim, ${name} genelinde ${total}.` });
}

/** How many entries an Autobahn answer lists where no limit is asked (the schema's default). */
const TRAFFIC_LISTED = 20;

/**
 * The entries of an Autobahn answer, the first ones listed: by what holds traffic now (autobahnOrder); with a place asked,
 * the road's entries near it lead, nearest first (#289 AC 7), behind the dangers of the whole road alone.
 */
function autobahnRows(d: Pick<T.RoadConditionsData, "situations">, now: Date, local?: LocalEntries): { rows: T.RoadSituation[]; ranks: number[] } {
  const near = local?.items ?? [];
  const nearIds = new Set(near.map((s) => s.id));
  const ranked = [...near, ...d.situations.filter((s) => !nearIds.has(s.id))].map((s, i) => {
    const rank = autobahnRank(s, now);
    return { s, i, rank: i < near.length ? Math.min(rank, FIRST_AFTER_DANGERS) : rank };
  }).sort((a, b) => a.rank - b.rank || a.i - b.i);
  return { rows: ranked.map((x) => x.s), ranks: ranked.map((x) => x.rank) };
}

/** An answer whose entries are written, once each, and not yet put together: `after(n)` is what follows the first n of them. */
export type Listing = { readonly head: string; readonly entries: readonly string[]; readonly after: (n: number) => readonly string[] };

/** The first n entries of a listing, with what stands around them. */
function listingText({ head, entries, after }: Listing, n: number): string {
  return [head, ...entries.slice(0, n), ...after(n)].join("\n");
}

/**
 * check_autobahn_traffic's body: the jams first, then the lamp's line, then each entry listed (`rows`) as today's line;
 * `read`: every entry read, in its order; `rest(n)`: the line for what the first n leave out.
 */
function autobahnBody(d: T.RoadConditionsData, read: readonly T.RoadSituation[], rows: readonly T.RoadSituation[], language: Language, o: { road?: string; local?: LocalEntries | undefined; beyond?: string | null; counted?: string | null; searched?: string; dangersUnread?: boolean }, rest: (n: number) => string | null): Listing {
  const now = new Date();
  const { road, local } = o;
  const head = [`${road === undefined ? "" : `${road} — `}${jamHeadline(d, read, language)}${o.searched === undefined ? "" : ` ${o.searched}`}`, o.counted, local === undefined || road === undefined ? null : localLine(road, local, d, language), lampLine(d, language, now),
    o.dangersUnread === true ? dangersUnreadLine(language) : null, o.beyond,
    road === undefined || d.roadWide === undefined || d.roadWide === null ? null : roadWideLine(road, d.roadWide, language, now)]
    .filter((x): x is string => typeof x === "string").join("\n");
  const plans = road === undefined ? [] : plannedNowLines(road, d.plannedNow ?? [], language);
  const after = (n: number): string[] => { const left = rest(n); return left === null ? plans : [...plans, left]; };
  return { head, entries: rows.map((s) => autobahnLine(s, language, now)), after };
}

/** A road with more entries than one read holds, whose dangers beyond it could not be read. */
function dangersUnreadLine(language: Language): string {
  return pick(language, {
    de: "Weitere Gefahren- und Unfallmeldungen konnten gerade nicht gelesen werden.", en: "Further traffic messages on hazards and accidents could not be read just now.",
    ru: "Другие сообщения об опасностях и авариях сейчас прочитать не удалось.", bg: "Други съобщения за опасности и катастрофи не можаха да бъдат прочетени в момента.",
    uk: "Інші повідомлення про небезпеки та аварії зараз прочитати не вдалося.", ro: "Alte raportări de pericole și accidente nu au putut fi citite acum.",
    tr: "Diğer tehlike ve kaza bildirimleri şu anda okunamadı.",
  });
}

/** One road of several asked: its read (null: a number no register knows, `unknown` says so), its entries in their order with their ranks, and those near a place asked. */
type AskedRoad = { road: string; read: TrafficRead | null; unknown: string; rows: readonly T.RoadSituation[]; ranks: readonly number[]; local: LocalEntries | undefined };

/**
 * The roads an answer over several takes its entries from, one step an entry (the road's index), over each road's ranks in
 * their order: every danger first, whatever its road; then the first entry of each road that has none yet, the gravest
 * first, so a limit below the number of roads keeps the gravest; then by rank. The roads take turns within a rank.
 */
export function roadsInTurns(ranks: readonly (readonly number[])[]): number[] {
  const at = ranks.map(() => 0);
  const out: number[] = [];
  const take = (i: number): void => { out.push(i); at[i]! += 1; };
  const turns = (of: (rank: number) => boolean): void => {
    for (let before = -1; before !== out.length;) {
      before = out.length;
      ranks.forEach((list, i) => { const rank = list[at[i]!]; if (rank !== undefined && of(rank)) take(i); });
    }
  };
  const all = [...new Set(ranks.flat())].sort((a, b) => a - b);
  for (const rank of all.filter((x) => x < FIRST_AFTER_DANGERS)) turns((x) => x === rank);
  ranks.map((list, i) => ({ i, first: list[0] })).filter((x): x is { i: number; first: number } => at[x.i] === 0 && x.first !== undefined && x.first < PLANNED_RANK).sort((a, b) => a.first - b.first).forEach((x) => take(x.i));
  for (const rank of all.filter((x) => x >= FIRST_AFTER_DANGERS)) turns((x) => x === rank);
  return out;
}

/** What a road's part does not list, said with how to see it; `more`: the API holds entries beyond those read, so the count is a floor. */
function roadUnlisted(road: string, n: number, more: boolean, language: Language): string {
  const least = !more ? "" : pick(language, { de: "mindestens ", en: "at least ", ru: "не менее ", bg: "поне ", uk: "щонайменше ", ro: "cel puțin ", tr: "en az " });
  return pick(language, {
    de: `… ${least}${n} weitere ${n === 1 ? "Meldung" : "Meldungen"} zur ${road}, hier nicht gelistet; eine Frage nur zur ${road} zeigt mehr.`,
    en: `… ${least}${n} more ${n === 1 ? "traffic message" : "traffic messages"} on the ${road}, not listed here; a question about the ${road} alone shows more.`,
    ru: `… ещё сообщений о ${road}, не перечисленных здесь: ${least}${n}; больше покажет вопрос только о ${road}.`,
    bg: `… още съобщения за ${road}, неизброени тук: ${least}${n}; повече показва въпрос само за ${road}.`,
    uk: `… ще повідомлень про ${road}, не перелічених тут: ${least}${n}; більше покаже запитання лише про ${road}.`,
    ro: `… încă ${least}${n} ${n === 1 ? "raportare" : `${roDe(n)}raportări`} despre ${road}, ${n === 1 ? "nelistată" : "nelistate"} aici; o întrebare doar despre ${road} arată mai mult.`,
    tr: `… ${road} için burada listelenmeyen ${least}${n} bildirim daha; yalnızca ${road} sorulursa daha fazlası görünür.`,
  });
}

/** What a Land's or a circle's list leaves out, as roadUnlisted says it of a road. */
function areaUnlisted(n: number, more: boolean, language: Language): string {
  const least = !more ? "" : pick(language, { de: "mindestens ", en: "at least ", ru: "не менее ", bg: "поне ", uk: "щонайменше ", ro: "cel puțin ", tr: "en az " });
  return pick(language, {
    de: `… ${least}${n} weitere ${n === 1 ? "Meldung" : "Meldungen"}, hier nicht gelistet; eine Frage zu einer einzelnen Autobahn zeigt mehr.`,
    en: `… ${least}${n} more ${n === 1 ? "traffic message" : "traffic messages"}, not listed here; a question about one motorway shows more.`,
    ru: `… ещё сообщений, не перечисленных здесь: ${least}${n}; больше покажет вопрос об одной автомагистрали.`,
    bg: `… още съобщения, неизброени тук: ${least}${n}; повече показва въпрос за една автомагистрала.`,
    uk: `… ще повідомлень, не перелічених тут: ${least}${n}; більше покаже запитання про одну автомагістраль.`,
    ro: `… încă ${least}${n} ${n === 1 ? "raportare" : `${roDe(n)}raportări`}, ${n === 1 ? "nelistată" : "nelistate"} aici; o întrebare despre o singură autostradă arată mai mult.`,
    tr: `… burada listelenmeyen ${least}${n} bildirim daha; tek bir otoyol sorulursa daha fazlası görünür.`,
  });
}

/**
 * The most entries whose text stands whole: what is not in it is said or on the next page, never lost in the cut. Counted
 * from the length of each entry; nothing is written a second time for it.
 */
export function fitting({ head, entries, after }: Listing): number {
  const lengthOf = (lines: readonly string[]): number => lines.reduce((sum, x) => sum + x.length + 1, 0);
  let n = entries.length;
  let length = head.length + lengthOf(entries);
  while (n > 1 && length + lengthOf(after(n)) > TOOL_RESULT_CHARS) length -= entries[--n]!.length + 1;
  return n;
}

/**
 * The leads, then a block for each list with as many of its lines as fit into `max` characters, taken in the order given
 * (the numbers of the lists). `frame`: what stands around so many lines of a list, undefined where it has no block. A
 * list whose next line does not fit is full, so none is left out between two. The length is counted, never read off the
 * text put together again for every line.
 */
export function fittedText(leads: string, lists: readonly (readonly string[])[], frame: (list: number, given: number) => { head: string; foot: string | undefined } | undefined, order: readonly number[], max: number): { text: string; length: number } {
  const given = lists.map(() => 0), listed = lists.map(() => 0);
  const size = (i: number): number => {
    const f = frame(i, given[i]!);
    return f === undefined ? 0 : "\n\n".length + f.head.length + listed[i]! + (f.foot === undefined ? 0 : 1 + f.foot.length);
  };
  const sizes = lists.map((_, i) => size(i));
  let length = leads.length + sizes.reduce((n, x) => n + x, 0);
  const full = new Set<number>();
  for (const i of order) {
    if (full.has(i)) continue;
    const line = 1 + lists[i]![given[i]!]!.length;
    given[i]! += 1;
    listed[i]! += line;
    const now = size(i);
    if (length - sizes[i]! + now > max) { given[i]! -= 1; listed[i]! -= line; full.add(i); } else { length += now - sizes[i]!; sizes[i] = now; }
  }
  const blocks = lists.flatMap((lines, i) => {
    const f = frame(i, given[i]!);
    return f === undefined ? [] : [[f.head, ...lines.slice(0, given[i]), ...(f.foot === undefined ? [] : [f.foot])].join("\n")];
  });
  return { text: [leads, ...blocks].join("\n\n"), length };
}

/**
 * check_autobahn_traffic's body for several roads (viafrei-api#599: of A1, A3 and A4 the text held 20 entries of the
 * A1 and three of the A3, then its length was reached and the A4 was missing without a word). Every road asked comes
 * first in one line: its jams, the count near an asked place and its lamp. Then a part per road: its figures and its
 * entries, added in the order of `picks` (roadsInTurns, up to the limit) while the text holds them, then its plans, and
 * what is not listed is said.
 */
function severalRoadsBody(roads: readonly AskedRoad[], picks: readonly number[], language: Language): string {
  const now = new Date();
  const lead = ({ road, read, unknown, rows, local }: AskedRoad): string => (read === null ? unknown
    : `${road} — ${[jamHeadline(read.data, rows, language), ...(local === undefined ? [] : [localLine(road, local, read.data, language)]), lampLine(read.data, language, now), ...(read.dangersUnread ? [dangersUnreadLine(language)] : [])].join(" ")}`);
  const parts = roads.map(({ road, read, rows }, i) => {
    const listed = picks.filter((x) => x === i).length;
    const wide = read?.data.roadWide ?? null;
    return {
      road, known: read !== null, more: read?.meta.page?.hasMore === true, beyond: rows.length - listed,
      head: wide === null ? `${road}:` : roadWideLine(road, wide, language, now),
      lines: [...rows.slice(0, listed).map((s) => autobahnLine(s, language, now)), ...plannedNowLines(road, read?.data.plannedNow ?? [], language)],
    };
  });
  // The plans after every entry, in turns too.
  const plans = roadsInTurns(parts.map((p, i) => p.lines.slice(picks.filter((x) => x === i).length).map(() => PLANNED_RANK)));
  return fittedText(roads.map(lead).join("\n"), parts.map((p) => p.lines), (i, given) => {
    const p = parts[i]!;
    const left = Math.max(p.lines.length - given + p.beyond, p.more ? 1 : 0);
    if (!p.known || (p.lines.length === 0 && left === 0 && p.head === `${p.road}:`)) return undefined;
    return { head: p.head, foot: left === 0 ? undefined : roadUnlisted(p.road, left, p.more, language) };
  }, [...picks, ...plans], TOOL_RESULT_CHARS).text;
}

/** The kilometres a circle was read over: as the API says it applied them, else as asked. */
const kmRead = (d: Pick<T.RoadConditionsData, "area">, askedKm: number): number => (d.area?.radiusM ?? askedKm * 1000) / 1000;

/** check_autobahn_traffic's radius around a place where none is asked (its schema's default). */
const AUTOBAHN_RADIUS_KM = 25;

/**
 * The API's kinds of the tool's three: `warning`, the live traffic, is its jams, accidents, hazards, weather and what it
 * could not map ("other"), and it refuses the tool's own word. All three are no filter. Undefined: every kind.
 */
export function trafficKinds(kinds: readonly string[] | undefined): string[] | undefined {
  if (kinds === undefined || ["warning", "closure", "roadworks"].every((k) => kinds.includes(k))) return undefined;
  return [...new Set(kinds.flatMap((k) => (k === "warning" ? ["jam", "accident", "hazard", "weather", "other"] : [k])))];
}

/**
 * A place in an answer's pages: the API's page (`page`, its own cursor; undefined: the first), how many entries of it,
 * in the answer's order, came before (`done`), and of the first page the time its order was made at (`at`) and whether
 * the dangers of the whole road were read for it (`dangers`). `ours` is false for a cursor this server did not write:
 * it is the API's.
 */
type TrafficCursor = { page: string | undefined; done: number; at: Date; dangers: boolean; ours: boolean };

/** Reads what cursorText wrote. */
function trafficCursor(cursor: string | undefined, now: Date): TrafficCursor {
  const m = /^([^.]+)\.(\d{1,6})\.([0-9a-z]{1,8})(-d)?$/u.exec(cursor ?? "");
  if (m === null) return { page: cursor, done: 0, at: now, dangers: false, ours: false };
  return { page: m[1] === "0" ? undefined : m[1], done: Number(m[2]), at: new Date(parseInt(m[3]!, 36) * 1000), dangers: m[4] !== undefined, ours: true };
}

function cursorText(page: string, done: number, c: Pick<TrafficCursor, "at" | "dangers">): string {
  return `${page}.${done}.${Math.floor(c.at.getTime() / 1000).toString(36)}${c.dangers ? "-d" : ""}`;
}

/** One road's, Land's or circle's traffic as read; `metas`: every read's credits; `shown`: the dangers the first page held already, on a later one. */
type TrafficRead = { data: T.RoadConditionsData; meta: DataMeta; metas: DataMeta[]; shown: ReadonlySet<string>; dangersUnread: boolean; cursor: TrafficCursor };

/**
 * Traffic is read a whole page (ROAD_READ), whatever limit is asked, and cut after it is put in order: the API's own order
 * has a hazard behind jams and closures, in a Land behind roadworks too, and a small limit hid it. Where there are more
 * entries than the page holds, the hazards and accidents are read on their own as well and stand in the first page's
 * order; a cursor made with them reads them again, for the same order on every page and none twice on a later one, and
 * fails where they cannot be read rather than losing entries.
 */
async function readTraffic(op: "getMotorwayConditions" | "listRoadConditions" | "listStateRoadConditions", query: Record<string, string | string[] | number | undefined>, kinds: string[] | undefined, asked: string | undefined, ctx: ToolContext): Promise<TrafficRead> {
  const cursor = trafficCursor(asked, new Date());
  const r = await readRoads(ctx.api, op, { ...query, kinds, limit: ROAD_READ, cursor: cursor.page });
  const whole = { data: r.data, meta: r.meta, metas: [r.meta], shown: new Set<string>(), dangersUnread: false, cursor };
  const first = asked === undefined;
  if (first ? r.meta.page?.hasMore !== true || (kinds !== undefined && !kinds.includes("hazard")) : !cursor.dangers) return whole;
  const beyond = await readRoads(first ? ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS) : ctx.api, op, { ...query, kinds: ["hazard", "accident", "other"], limit: ROAD_READ })
    .catch((err: unknown) => { if (first && err instanceof ApiError) return undefined; throw err; });
  if (beyond === undefined) return { ...whole, dangersUnread: true };
  const dangers = beyond.data.situations.filter((s) => autobahnRank(s, cursor.at) < FIRST_AFTER_DANGERS);
  const read = { ...whole, cursor: { ...cursor, dangers: true } };
  if (cursor.page !== undefined) return { ...read, shown: new Set(dangers.map((s) => s.id)) };
  const held = new Set(r.data.situations.map((s) => s.id));
  const added = dangers.filter((s) => !held.has(s.id));
  return added.length === 0 ? read : { ...read, data: { ...r.data, situations: [...r.data.situations, ...added] }, metas: [r.meta, beyond.meta] };
}

/**
 * A road's entries in the order its answer goes through them, from where the cursor stands. The first page of the API has
 * the dangers of the whole road and what lies near an asked place among them; a later one leaves out what stood there.
 */
function trafficRows(read: TrafficRead, local: LocalEntries | undefined): { rows: T.RoadSituation[]; ranks: number[] } {
  const { page, done, at, ours } = read.cursor;
  const later = ours && page !== undefined;
  const near = new Set(later ? local?.items.map((s) => s.id) : []);
  const { rows, ranks } = autobahnRows({ situations: read.data.situations.filter((s) => !read.shown.has(s.id) && !near.has(s.id)) }, at, later ? undefined : local);
  return { rows: rows.slice(done), ranks: ranks.slice(done) };
}

/** The cursor of what follows `listed` of a road's `left` entries; null on the last page. */
function nextTraffic(read: TrafficRead, listed: number, left: number): string | null {
  const { page, done } = read.cursor;
  if (listed < left) return cursorText(page ?? "0", done + listed, read.cursor);
  const next = read.meta.page?.nextCursor ?? null;
  return next === null ? null : cursorText(next, 0, read.cursor);
}

const checkAutobahnTraffic: Handler = async (args, ctx) => {
  const { language } = ctx;
  const roads = strs(args["roads"]) ?? [];
  const kinds = trafficKinds(strs(args["kinds"]));
  const limit = num(args["limit"]) ?? TRAFFIC_LISTED;
  const now = new Date();
  if (roads.length > 0) {
    const asked = roads.slice(0, 5);
    const cursor = str(args["cursor"]);
    // A place beside the roads: each road's entries near it come first, counted beside the road-wide total (#289 AC 7).
    const placed = str(args["place"]) !== undefined || (num(args["lat"]) !== undefined && num(args["lon"]) !== undefined);
    const pos = placed ? await position(args, ctx, "place", undefined, true) : undefined;
    if (pos !== undefined && isResult(pos)) return pos;
    const radiusKm = num(args["radius_km"]) ?? AUTOBAHN_RADIUS_KM;
    const near = pos === undefined ? undefined
      : await areaPages("listRoadConditions", { at: atParam(pos.at), radius_m: radiusM(radiusKm), kinds, road_class: ["motorway"], ...asArguments({ radius_m: "radius_km" }) }, ctx);
    const localOf = (road: string): LocalEntries | undefined => (pos === undefined || near === undefined ? undefined : { ...localEntries(road, near.situations, pos.label ?? str(args["place"]) ?? null, radiusKm), ...(near.unread === null ? {} : { partial: true, read: near.unread }) });
    const all = await Promise.all(asked.map((road) => readTraffic("getMotorwayConditions", { road, ...asArguments({ road: "roads" }) }, kinds, cursor, ctx)
      .catch(orUnknown)));
    const registered = all.includes(null) ? (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road) : [];
    const known = all.filter((r): r is TrafficRead => r !== null);
    if (known.length === 0) {
      return toolError(UNKNOWN_ROAD.all(asked.join(", "), registered.length, asked.length === 1 ? nearestMotorways(asked[0]!, registered).join(", ") : "", language), "not_found");
    }
    const several: AskedRoad[] = all.map((read, i) => {
      const road = asked[i]!;
      const local = localOf(road);
      return { road, read, local, unknown: read === null ? UNKNOWN_ROAD.one(road, nearestMotorways(road, registered).join(", "), language) : "", ...(read === null ? { rows: [], ranks: [] } : trafficRows(read, local)) };
    });
    const nearCredits = near === undefined ? [] : roadWeatherCredits(near.metas, near.first);
    const credits = [...known.flatMap((r) => roadWeatherCredits(r.metas, r.data)), ...nearCredits];
    const filtered = kinds !== undefined || cursor !== undefined;
    if (several.length === 1) {
      const [{ road, rows, local }, read] = [several[0]!, known[0]!];
      const nextOf = (n: number): string | null => nextTraffic(read, n, rows.length);
      const body = autobahnBody(read.data, rows, rows.slice(0, limit), language, { road, local, dangersUnread: read.dangersUnread }, (n) => (nextOf(n) === null ? null : nextPageLines()[language]));
      const n = fitting(body);
      const [listed, next] = [rows.slice(0, n), nextOf(n)];
      return toolResult(listingText(body, n), credits, language, {
        nextCursor: next, structured: { roads: asked, byRoad: [{ road, known: true, ...autobahnStructured(read.data, read.meta, listed.length, next !== null, filtered) }], events: trafficEntries(listed, language) },
      });
    }
    // The limit counts across all roads, as the tool's schema says.
    const picks = roadsInTurns(several.map((x) => x.ranks)).slice(0, limit);
    const seen = several.map(() => 0);
    // The structured events in the order they were picked, the gravest first; the text groups them by road.
    const events = trafficEntries(picks.map((i) => { seen[i]! += 1; return several[i]!.rows[seen[i]! - 1]!; }), language);
    const byRoad = several.map(({ road, read, rows }, i) => (read === null ? { road, known: false } : { road, known: true, ...autobahnStructured(read.data, read.meta, seen[i]!, read.meta.page?.hasMore === true || seen[i]! < rows.length, filtered) }));
    return toolResult(severalRoadsBody(several, picks, language), credits, language, { structured: { roads: asked, byRoad, events } });
  }
  const land = str(args["land"]);
  const answer = (read: TrafficRead, o: Parameters<typeof autobahnBody>[4], asked: Record<string, unknown>): CallToolResult => {
    const { rows } = autobahnRows(read.data, now);
    const listed = rows.slice(0, limit);
    const further = read.meta.page?.hasMore === true;
    const body = autobahnBody(read.data, rows, listed, language, { ...o, dangersUnread: read.dangersUnread }, (n) => {
      const left = Math.max(rows.length - n, further ? 1 : 0);
      return left === 0 ? null : areaUnlisted(left, further, language);
    });
    return toolResult(listingText(body, fitting(body)), roadWeatherCredits(read.metas, read.data), language, {
      structured: { ...asked, ...autobahnStructured(read.data, read.meta, listed.length, further || listed.length < rows.length, kinds !== undefined), events: trafficEntries(listed, language) },
    });
  };
  if (land !== undefined) {
    const row = landBySlug(land);
    const read = await readTraffic("listStateRoadConditions", { state: row?.code ?? land, road_class: ["motorway"] }, kinds, undefined, ctx);
    return answer(read, { beyond: elsewhereLine(read.data.elsewhere, row === undefined ? land : row[language], language), counted: landCountsLine(read.data, language) }, { land });
  }
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  // The schema's default, sent and said: the API's own is 2 km.
  const radiusKm = num(args["radius_km"]) ?? AUTOBAHN_RADIUS_KM;
  const read = await readTraffic("listRoadConditions", { at: atParam(pos.at), radius_m: radiusM(radiusKm), road_class: ["motorway"], ...asArguments({ radius_m: "radius_km" }) }, kinds, undefined, ctx);
  const place = aroundText(pos.label, pos.at);
  return answer(read, { searched: searchedLine(kmRead(read.data, radiusKm), place, language) }, { place, radiusKm: kmRead(read.data, radiusKm) });
};

/** The entries an Autobahn answer lists, as structured rows (the text's lines, in the text's order). */
function trafficEntries(rows: readonly T.RoadSituation[], language: Language): Record<string, unknown>[] {
  return rows.map((x) => ({
    id: x.id, kind: isJam(x) ? "jam" : x.kind, severity: x.severity, road: x.road, direction: x.directionText ?? x.direction, ...municipalityData(x), headline: structuredHeadline(x, language), ...headlineMark(x, language),
    delayMinutes: x.delayMin, lengthM: x.lengthM, ...(x.positionApproximate === true ? { positionApproximate: true } : {}), from: x.validity.from, until: x.validity.until, ...phaseData(x),
  }));
}

/**
 * A road's (or a read's) figures. `counts`: the road-wide figures where the API gives them (roadWide), else the
 * entries read counted, and only when the read is whole: asked with no cursor and no kinds filter, and the API
 * saying there is no next page (page.hasMore false); a partial or filtered page is no count of the road. A closure
 * not yet begun is counted apart (closuresPlanned) from the closures in force.
 * `entriesListed`: how many of the road the events hold, `more`: that there are others.
 * `plannedNow`: every short-duration roadworks the text's "+N more in the structured result" points to.
 */
function autobahnStructured(d: T.RoadConditionsData, meta: DataMeta, entriesListed: number, more: boolean, filtered: boolean): Record<string, unknown> {
  const w = d.roadWide ?? null;
  const rows = d.situations;
  const now = new Date();
  const planned = (x: T.RoadSituation): boolean => wordsToCome(x, now);
  const closures = rows.filter((x) => !isJam(x) && isClosure(x) && !isOver(x, now));
  const listed = filtered || meta.page?.hasMore !== false ? null : {
    jams: Math.max(rows.filter(isJam).length, d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0) ?? 0),
    closures: closures.filter((x) => !planned(x) && !phaseIdle(x, now)).length, closuresPlanned: closures.filter(planned).length,
    roadworks: rows.filter((x) => !isJam(x) && !isClosure(x) && x.kind === "roadworks" && !isOver(x, now)).length,
  };
  return {
    lamp: d.lamp, lampReason: d.lampReason,
    counts: w === null ? listed : { jams: w.jams, warnings: w.warnings, closures: w.closures, roadworks: w.roadworks },
    countsFrom: w === null ? (listed === null ? null : "entries") : "roadWide",
    police: w?.police ?? null, announced: w?.announced ?? null,
    plannedNow: d.plannedNow ?? [], entriesListed, more,
  };
}

/** A read of road conditions whose lamp may be unknown: the API states none for one road inside an area (rowsLamp). */
type RoadRows = Omit<T.RoadConditionsData, "lamp"> & { lamp: string | null };
/** An area's read for check_road_status; `unread`: how many entries were read where the area holds more than that. */
type AreaRead = { data: RoadRows; meta: DataMeta; unread: number | null };

/** The road class the API's road_class filter knows a road by: its number's letter (check_road_status takes A, B, L and S). */
function roadClassOf(road: string): string {
  return road.startsWith("A") ? "motorway" : road.startsWith("B") ? "federal" : "state";
}

/** What an entry's publisher says, folded as the API's lamp rule folds it: lower case, umlauts written out, one space. */
function foldedWords(s: T.RoadSituation): string {
  const umlauts: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
  return [publisherHeadline(s), s.subtitle ?? "", s.description ?? ""].join(" | ").toLowerCase().replace(/[äöüß]/gu, (c) => umlauts[c]!).replace(/\s+/gu, " ");
}

/**
 * A report that names somebody or something on the road in other words than the lamp's rule knows ("Personen auf
 * Fahrbahn", "Gegenstände auf der A3"), by whole words ("Fahrstreifen auf" names no tyre), for the order of a list alone: the lamp keeps the API's rule (saysDanger).
 */
function namesDanger(s: T.RoadSituation): boolean {
  return (s.kind === "hazard" || s.kind === "accident" || s.kind === "other")
    && /falschfahr|geisterfahr|\b(?:person(?:en)?|fussgaenger(?:in(?:nen)?)?|radfahrer|kind(?:er)?|menschen|tiere?|wild|hunde?|pferde?|rinder|kuehe|schafe?|gegenstaende?n?|gegenstand|hindernis(?:se)?|ladung|(?:fahrzeug|ladungs|reifen)teile?|reifen|baum|baeume|truemmer) (?:liegen |liegt |laufen |laeuft )?auf /u.test(foldedWords(s));
}

/**
 * A danger on the road by its words, the API's lamp rule (its safety words over the folded text): a wrong-way driver, a
 * person, an animal or an object on the road, an accident with the road closed (a closed lane is none).
 */
function saysDanger(s: T.RoadSituation): boolean {
  const text = foldedWords(s);
  return /falschfahrer|geisterfahrer|falsch fahrend|entgegenkommendes fahrzeug|in falscher fahrtrichtung/u.test(text)
    || /(?:personen?|fussgaenger(?:in)?|menschen|tiere?|gegenstaende?|gegenstand|hindernis(?:se)?|ladung|ladungsteile|fahrzeugteile) auf (?:der|die) (?:fahrbahn|autobahn)|verlorene ladung|ladung verloren/u.test(text)
    || (text.includes("unfall") && /(?:vollsperrung|voll gesperrt|vollgesperrt|fahrbahn (?:ist )?(?:voll )?(?:gesperrt|blockiert)|alle fahrstreifen (?:sind )?(?:gesperrt|blockiert)|autobahn (?:ist )?gesperrt|richtungsfahrbahn (?:ist )?gesperrt)/u.test(text));
}

/**
 * The lamp's reason one entry gives, by the API's rule: a message is a danger by its words whatever its kind; the
 * motorway operator's closures, works and jams are what their kind says, only its other events a danger by their words.
 */
function lampReasonOf(s: T.RoadSituation): string | null {
  if (isRecommendation(s)) return null;
  const works = s.kind === "roadworks" || s.kind === "restriction";
  // Only an entry of the road operator names the list it was published in.
  const operator = typeof s.autobahnList === "string";
  if (!operator && saysDanger(s)) return "safety";
  if (isClosure(s) && closesCarriageway(s)) return "road_closed";
  if (isClosure(s) && closureScopeOf(s) === "ramp") return "ramp_closed";
  if (isJam(s)) return (s.delayMin ?? 0) >= 30 ? "long_jam" : "jam";
  if (works) return "narrowing";
  return operator && saysDanger(s) ? "safety" : "warning";
}

/**
 * The lamp of one road's rows, by the API's lamp rule over what an entry says: the first reason a row in force
 * gives, a red one before any amber one. Null where none gives one: the API's green also needs every source current,
 * which the rows do not tell, and an area's lamp is not the road's.
 */
export function rowsLamp(rows: readonly T.RoadSituation[], now: Date): { lamp: string | null; lampReason: string | null } {
  const given = new Set(rows.filter((s) => inForce(s, now)).map(lampReasonOf));
  const red = ["road_closed", "safety", "long_jam"].find((r) => given.has(r));
  if (red !== undefined) return { lamp: "red", lampReason: red };
  const amber = ["ramp_closed", "jam", "warning", "narrowing"].find((r) => given.has(r));
  return { lamp: amber === undefined ? null : "amber", lampReason: amber ?? null };
}

/** One entry a family, the last page's. */
const byFamily = <X extends { family: string }>(all: readonly X[]): X[] => [...new Map(all.map((x) => [x.family, x])).values()];

/** Several pages of one read as one meta: every page's credits, the oldest data time (null when one is unknown), and whether more is left. */
function pagesMeta(pages: readonly DataMeta[], hasMore: boolean): DataMeta {
  const first = pages[0]!;
  const times = pages.map((m) => m.asOf);
  const asOf = times.includes(null) ? null : times.filter((x): x is string => typeof x === "string").sort()[0];
  return {
    ...first, ...(asOf === undefined ? {} : { asOf }), attribution: byFamily(pages.flatMap((m) => m.attribution ?? [])), freshness: byFamily(pages.flatMap((m) => m.freshness ?? [])),
    page: { ...first.page, hasMore },
  };
}

/**
 * The meta of an area's pages kept to the asked road's rows: the credits of every source those rows come from (every
 * other domain's stays: the register that places them), dated as the API dates an answer: the oldest time of their live
 * sources, stale ones too, else of their registers; null when one of those is unknown. Without a row the sources
 * searched are credited and the live ones among them date it. A row that names no source leaves the read's own credits
 * and time.
 */
function rowsMeta(pages: readonly DataMeta[], rows: readonly T.RoadSituation[], hasMore: boolean): DataMeta {
  const first = pages[0]!;
  const credits = byFamily(pages.flatMap((m) => m.attribution ?? []));
  const freshness = byFamily(pages.flatMap((m) => m.freshness ?? []));
  const meta = { ...first, attribution: credits, freshness, page: { ...first.page, hasMore } };
  if (rows.some((s) => s.sourceFamily === undefined)) return meta;
  const families = new Set(rows.flatMap((s) => [s.sourceFamily, ...(s.alsoFrom ?? [])]));
  // The API's own bound of a live source: read at least every three hours.
  const live = freshness.filter((f) => (f.staleAfterS ?? Infinity) <= 10_800);
  const ofRows = freshness.filter((f) => families.has(f.family));
  const liveOfRows = live.filter((f) => families.has(f.family));
  const dates = (rows.length === 0 ? live : liveOfRows.length > 0 ? liveOfRows : ofRows).map((f) => f.dataAsOf);
  const asOf = dates.includes(null) ? null : dates.sort()[0] ?? null;
  return { ...meta, asOf, attribution: rows.length === 0 ? credits : credits.filter((a) => a.domain !== "roads" || families.has(a.family)) };
}

/**
 * An area's road conditions (a Land's, or those around a point). Without a road: one read of `limit` entries, as the
 * API answers it. With a road: the area has no filter by road number, only by class, so the class is read page by page
 * to its end, at most ROAD_NEAR_PAGES reads, and the road's own rows are kept; its lamp, time and credits are theirs,
 * and what the API counted over the whole area goes with the other roads' rows.
 */
async function areaRoads(op: "listStateRoadConditions" | "listRoadConditions", query: Record<string, string | number | undefined>, limit: number | undefined, asked: string | undefined, ctx: ToolContext): Promise<AreaRead> {
  if (asked === undefined && op === "listStateRoadConditions") {
    const r = await readRoads(ctx.api, op, { ...query, limit });
    return { data: r.data, meta: r.meta, unread: null };
  }
  if (asked === undefined) {
    // Around a place every page is read: the API lists by severity, so its first page alone hides what is nearest.
    const { first, metas, situations, unread } = await areaPages(op, query, ctx);
    return { data: { ...first, situations }, meta: pagesMeta(metas, unread !== null), unread };
  }
  const { first, metas, situations: all, unread } = await areaPages(op, { ...query, road_class: roadClassOf(asked) }, ctx);
  const situations = all.filter((s) => roadKey(s.road) === asked);
  return { data: { area: first.area ?? null, ...rowsLamp(situations, new Date()), situations }, meta: rowsMeta(metas, situations, unread !== null), unread };
}

type RoadPages = { first: T.RoadConditionsData; metas: DataMeta[]; situations: T.RoadSituation[]; unread: number | null };

/**
 * Road entries read page by page to the end, at most ROAD_NEAR_PAGES reads and the API client's pagedReadMs in all;
 * `unread`: how many were read where there are more. The first page's failure is the read's; a later page that fails or
 * comes after the deadline ends the read, and what was read is kept.
 */
async function areaPages(op: "listStateRoadConditions" | "listRoadConditions" | "getMotorwayConditions", query: Record<string, string | string[] | number | undefined>, ctx: ToolContext): Promise<RoadPages> {
  const deadline = performance.now() + (ctx.api.config.pagedReadMs ?? 8_000);
  const situations: T.RoadSituation[] = [];
  const seen = new Set<string>();
  let read = 0;
  const take = (r: Envelope<T.RoadConditionsData>): string | undefined => {
    read += r.data.situations.length;
    // An entry that slid onto the next page between two reads is one entry.
    situations.push(...r.data.situations.filter((s) => !seen.has(s.id)));
    for (const s of r.data.situations) seen.add(s.id);
    return r.meta.page?.nextCursor ?? undefined;
  };
  const first = await ctx.api.get<T.RoadConditionsData>(op, { ...query, limit: ROAD_READ });
  const metas = [first.meta];
  let cursor = take(first);
  while (cursor !== undefined && metas.length < ROAD_NEAR_PAGES) {
    const left = deadline - performance.now();
    if (left <= 0) break;
    try {
      const r = await readRoads(ctx.api.within(left), op, { ...query, limit: ROAD_READ, cursor });
      metas.push(r.meta);
      cursor = take(r);
    } catch (err) {
      log.warn({ op, page: metas.length + 1, error: err instanceof ApiError ? err.kind : "error" }, "a later page of a road read was not read; the pages before it answer");
      break;
    }
  }
  // the lamp is the first page's, and what has begun since may stand on any page
  return { first: { ...asNow({ data: { ...first.data, situations }, meta: first.meta }, new Date()).data, situations: first.data.situations }, metas, situations, unread: cursor === undefined ? null : read };
}

/** That an area holds more reports than the bound let be read. */
function unreadWords(language: Language): string {
  return pick(language, { de: "es gibt mehr, als gelesen wurden", en: "there are more than were read", ru: "их больше, чем прочитано", bg: "те са повече от прочетените", uk: "їх більше, ніж прочитано", ro: "sunt mai multe decât s-au citit", tr: "okunandan daha fazlası var" });
}

/** An area read to its bound, not to its end: how much was read, and that the asked road may have further reports. */
function unreadLine(read: number, none: boolean, language: Language): string {
  const more = unreadWords(language);
  if (none) return pick(language, { de: `Unter den ersten ${read} gelesenen Meldungen der Gegend ist keine zu dieser Straße; ${more}. Ob zu ihr eine vorliegt, ist damit offen.`, en: `None of the first ${read} traffic messages read in the area is on this road; ${more}. Whether it has one is therefore not known.`, ru: `Среди первых ${read} прочитанных сообщений района нет ни одного об этой дороге; ${more}. Есть ли о ней сообщение, поэтому неизвестно.`, bg: `Сред първите ${read} прочетени съобщения в района няма нито едно за този път; ${more}. Затова не е известно дали за него има съобщение.`, uk: `Серед перших ${read} прочитаних повідомлень району немає жодного про цю дорогу; ${more}. Тому невідомо, чи є про неї повідомлення.`, ro: `Niciuna dintre primele ${read} ${roDe(read)}raportări citite din zonă nu privește acest drum; ${more}. Prin urmare nu se știe dacă există una despre el.`, tr: `Bölgede okunan ilk ${read} bildirimden hiçbiri bu yolla ilgili değil; ${more}. Bu nedenle bu yol için bildirim olup olmadığı bilinmiyor.` });
  return pick(language, { de: `Nicht alle Meldungen der Gegend wurden gelesen, nur die ersten ${read}; ${more}, auch zu dieser Straße kann es weitere geben.`, en: `Not every traffic message in the area was read, only the first ${read}; ${more}, and this road may have further ones.`, ru: `Прочитаны не все сообщения района, только первые ${read}; ${more}, и об этой дороге могут быть ещё.`, bg: `Не всички съобщения в района са прочетени, само първите ${read}; ${more}, и за този път може да има още.`, uk: `Прочитано не всі повідомлення району, лише перші ${read}; ${more}, і про цю дорогу можуть бути ще.`, ro: `Nu s-au citit toate raportările din zonă, doar primele ${read}; ${more}, și despre acest drum pot exista altele.`, tr: `Bölgedeki bildirimlerin tümü okunmadı, yalnızca ilk ${read} tanesi; ${more}, bu yol için de başkaları olabilir.` });
}

/** Over the nearest entries of a place that its list, the gravest first, does not hold. */
function nearestHead(language: Language): string {
  return pick(language, { de: "Oben nicht gelistet, aber am nächsten:", en: "Not listed above, but nearest:", ru: "Не перечислены выше, но ближе всего:", bg: "Неизброени по-горе, но най-близо:", uk: "Не перелічені вище, але найближчі:", ro: "Nelistate mai sus, dar cele mai apropiate:", tr: "Yukarıda listelenmeyen, ancak en yakın olanlar:" });
}

/** The entries around a place that the answer does not name. */
function unlistedHere(n: number, language: Language): string {
  return pick(language, { de: `… ${n} weitere ${n === 1 ? "Meldung" : "Meldungen"} im Umkreis, hier nicht gelistet.`, en: `… ${n} more ${n === 1 ? "traffic message" : "traffic messages"} within the radius, not listed here.`, ru: `… ещё сообщений в этом радиусе, не перечисленных здесь: ${n}.`, bg: `… още съобщения в този радиус, неизброени тук: ${n}.`, uk: `… ще повідомлень у цьому радіусі, не перелічених тут: ${n}.`, ro: `… alte raportări pe această rază, nelistate aici: ${n}.`, tr: `… bu yarıçap içinde ${n} bildirim daha var, burada listelenmedi.` });
}

/** A place's area read to its bound: the API gives the gravest first, so a minor entry close by may be among the unread. */
function unreadHere(read: number, language: Language): string {
  const more = unreadWords(language);
  return pick(language, {
    de: `Gelesen wurden nur die ersten ${read}, die schwersten zuerst; ${more}, auch nähere können fehlen.`, en: `Only the first ${read} were read, the most severe first; ${more}, and nearer ones may be missing.`,
    ru: `Прочитаны только первые ${read}, сначала самые серьёзные; ${more}, могут отсутствовать и более близкие.`, bg: `Прочетени са само първите ${read}, най-тежките първо; ${more}, може да липсват и по-близки.`,
    uk: `Прочитано лише перші ${read}, спершу найсерйозніші; ${more}, можуть бракувати й ближчих.`, ro: `S-au citit doar primele ${read}, cele mai grave întâi; ${more}, pot lipsi și unele mai apropiate.`,
    tr: `Yalnızca ilk ${read} tanesi okundu, en ciddiler önce; ${more}, daha yakın olanlar da eksik olabilir.`,
  });
}

/** The asked road's entries that `limit` keeps off the list. */
function unlistedLine(n: number, language: Language): string {
  return pick(language, { de: `… ${n} weitere ${n === 1 ? "Meldung" : "Meldungen"} zu dieser Straße, hier nicht gelistet.`, en: `… ${n} more ${n === 1 ? "traffic message" : "traffic messages"} on this road, not listed here.`, ru: `… ещё сообщений об этой дороге, не перечисленных здесь: ${n}.`, bg: `… още съобщения за този път, неизброени тук: ${n}.`, uk: `… ще повідомлень про цю дорогу, не перелічених тут: ${n}.`, ro: `… alte raportări despre acest drum, nelistate aici: ${n}.`, tr: `… bu yolla ilgili ${n} bildirim daha var, burada listelenmedi.` });
}

const checkRoadStatus: Handler = async (args, ctx) => {
  const { language } = ctx;
  const road = str(args["road"]);
  const limit = num(args["limit"]);
  const horizon = num(args["horizon_days"]);
  const vehicle = str(args["vehicle"]);
  const place = str(args["place"]);
  let land: ReturnType<typeof landOf>;
  const metas: DataMeta[] = [];
  let body: string;
  let structured: Record<string, unknown>;
  let at: string | undefined;
  let undated = false;
  let lorryAround = false;
  let context: RoadContextRead | undefined;
  let city: CityTrafficRead | undefined;
  const asked = road?.replace(/\s/g, "").toUpperCase();
  // A motorway asked by its number alone: its road status; with a place or a point, the place's situations on it
  // (the narrowing the "… more" line offers: road and place together).
  if (road !== undefined && /^A\s?\d+$/i.test(road) && args["place"] === undefined && args["lat"] === undefined) {
    const code = asked!;
    const r = await readRoads(ctx.api, "getMotorwayConditions", { road: code, horizon_days: horizon, limit: ROAD_READ })
      .catch(orUnknown);
    if (r === null) {
      const registered = (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road);
      return toolError(unknownMotorwaySentence(language, code, nearestMotorways(code, registered)), "not_found");
    }
    metas.push(r.meta);
    structured = roadStatusStructured(language, null, code, r.data, r.meta, limit, true);
    const status = r.data.roadStatus ?? null;
    const said = status === null ? null : roadStatusOf(status, r.meta, language);
    // The list the text gives is the status's: more than it holds, whatever the read itself listed.
    if (said !== null) structured = { ...structured, more: said.hidden > 0, ...roadStatusData(said, language) };
    body = said === null ? roadStatusBody(r.data, language, limit, code, true, r.meta.page?.hasMore === true) : roadStatusText(code, said, language);
  } else if (asked !== undefined && /^[BLS]\d{1,4}$/u.test(asked) && args["place"] === undefined && args["lat"] === undefined) {
    // A federal or Land road asked by its number alone: the API reads the situations naming it (a Kreisstraße is no reference).
    const r = await readRoads(ctx.api, "getMotorwayConditions", { road: asked, horizon_days: horizon, limit });
    metas.push(r.meta);
    structured = roadStatusStructured(language, null, asked, r.data, r.meta, limit);
    body = roadStatusBody(r.data, language, limit, asked);
  } else if (place !== undefined && args["lat"] === undefined && vehicle === undefined && (land = landOf(place, language)) !== undefined) {
    // A Land asked as the place: its situations, as today's server reads a Land (by its key, not a circle).
    // A lorry question keeps the place's point: its rules are read around a position.
    const [r, measured] = await Promise.all([areaRoads("listStateRoadConditions", { state: land.code, horizon_days: horizon }, limit, asked, ctx), asked === undefined ? cityTrafficOfLand(land, args, ctx) : undefined]);
    city = measured;
    metas.push(r.meta);
    undated = asked !== undefined && r.meta.asOf === null;
    const gap = roadGapOf({ code: land.code }, asked, language, { situations: r.data.situations, credits: r.meta.attribution ?? [] });
    structured = { ...roadStatusStructured(language, land.name, asked ?? null, r.data, r.meta, limit), ...(gap === undefined ? {} : { uncoveredRoadClasses: gap.classes }) };
    body = roadStatusBody(r.data, language, limit, asked === undefined ? land.name : pick(language, { de: `${asked} in ${land.name}`, en: `${asked} in ${land.name}`, ru: `${asked} в ${land.name}`, bg: `${asked} в ${land.name}`, uk: `${asked} у ${land.name}`, ro: `${asked} în ${land.name}`, tr: `${asked} (${land.name})` }), false, false, false, gap, asked === undefined ? undefined : r.unread, undefined, city !== undefined && jamMeasured(city));
  } else {
    // A lorry question is today's lorry answer (check_road_status.lorry.ts), which words a place it cannot find
    // in its own sentence.
    const pos = await position(args, ctx, "place", vehicle === undefined ? undefined : (q) => toolError(pick(language, { de: `Ort "${q}" nicht gefunden. Bitte genauer angeben, z. B. mit Postleitzahl.`, en: `Place "${q}" not found. Please be more specific, e.g. with a postcode.`, ru: `Место "${q}" не найдено. Уточните, например с почтовым индексом.`, bg: `Мястото "${q}" не е намерено. Уточнете, например с пощенски код.`, uk: `Місце "${q}" не знайдено. Уточніть, наприклад з поштовим індексом.`, ro: `Locul "${q}" nu a fost găsit. Fiți mai precis, de ex. cu codul poștal.`, tr: `"${q}" yeri bulunamadı. Lütfen daha açık belirtin, örn. posta koduyla.` }), "not_found"));
    if (isResult(pos)) return pos;
    at = atParam(pos.at);
    lorryAround = true;
    const around = aroundText(pos.label, pos.at);
    const radiusKm = roadReachKm(pos, ctx.api.config.roadReachKm);
    // The place itself asked: also what its road authorities publish there. One road or a lorry's rules is another question.
    const [r, beside, measured] = await Promise.all([
      areaRoads("listRoadConditions", { at, radius_m: radiusKm * 1000, horizon_days: horizon }, limit, asked, ctx),
      asked === undefined && vehicle === undefined ? readRoadContext(pos.at, ctx, undefined, ROAD_ASIDE, askedStreet(args["lat"] === undefined ? place : undefined, pos.kind === "municipality" ? pos.name : undefined)) : undefined,
      asked === undefined && vehicle === undefined ? readCityTraffic(pos.at, pos.label, ctx) : undefined,
    ]);
    // A vehicle asked: after the closures and jams come the works that limit its width or weight.
    if (vehicle !== undefined) r.data = { ...r.data, situations: forVehicle(r.data.situations, (s) => isClosure(s) || s.kind === "jam") };
    context = beside;
    city = measured;
    const readKm = kmRead(r.data, radiusKm);
    metas.push(r.meta);
    undated = asked !== undefined && r.meta.asOf === null;
    const gap = roadGapOf(pos, asked, language, { situations: r.data.situations, credits: r.meta.attribution ?? [] });
    structured = { ...roadStatusStructured(language, around, asked ?? null, r.data, r.meta, limit, false, true), radiusKm: readKm, ...(gap === undefined ? {} : { uncoveredRoadClasses: gap.classes }) };
    body = roadStatusBody(r.data, language, limit, asked === undefined ? aroundText(pos.label, pos.at) : pick(language, { de: `${asked} bei ${aroundText(pos.label, pos.at)}`, en: `${asked} near ${aroundText(pos.label, pos.at)}`, ru: `${asked} у ${aroundText(pos.label, pos.at)}`, bg: `${asked} при ${aroundText(pos.label, pos.at)}`, uk: `${asked} біля ${aroundText(pos.label, pos.at)}`, ro: `${asked} lângă ${aroundText(pos.label, pos.at)}`, tr: `${asked}, ${aroundText(pos.label, pos.at)} yakınında` }), false, false, asked === undefined, gap, r.unread, searchedLine(readKm, around, language), city !== undefined && jamMeasured(city));
  }
  if (vehicle === "lorry" || vehicle === "long_lorry") {
    const rules = await ctx.api.get<T.LorryRule[]>("listLorryRules", { vehicle, road, at, radius_m: lorryAround ? lorryReachKm(vehicle) * 1000 : undefined });
    metas.push(rules.meta);
    // One line per rule as said: a street's priority route published as many segments is one rule, not ten.
    const lines = [...new Set(rules.data.map((x) => lorryLine(x, language)))];
    if (lines.length === 0 && lorryAround) body += `\n\n${noLorryRule(lorryReachKm(vehicle), language)}`;
    if (lines.length > 0) body += `\n\n${pick(language, { de: "Lkw-Regeln:", en: "Lorry rules:", ru: `Правила для грузовиков:`, bg: `Правила за камиони:`, uk: `Правила для вантажівок:`, ro: `Reguli pentru camioane:`, tr: `Kamyon kuralları:` })}\n${lines.slice(0, 10).join("\n")}`;
  }
  if (context !== undefined || city !== undefined) {
    // Their entries carry their own time: the answer's stays the messages'.
    const asOf = metas.map((m) => m.asOf).filter((x): x is string => typeof x === "string").sort()[0] ?? metas[0]?.generatedAt;
    // A jam measured there comes before the messages, whose first line may be "no jam reported".
    const messages = city === undefined ? [body] : jamMeasured(city) ? [cityTrafficText(city, language), body] : [body, cityTrafficText(city, language)];
    const blocks = [...messages, ...(context === undefined ? [] : [roadContextText(context, language)])];
    const beside = [...(city === undefined ? [] : [city.meta]), ...(context === undefined ? [] : [context.meta])];
    return toolResult(blocks.join("\n\n"), [...roadWeatherCredits(metas, null), ...beside], language, { structured: { ...structured, ...(city === undefined ? {} : { cityTraffic: cityTrafficStructured(city) }), ...(context === undefined ? {} : { roadContext: roadContextStructured(context) }) }, ...(asOf === undefined ? {} : { asOf }) });
  }
  // One road's rows in an area whose sources' time is unknown: no time is said, never the time of the read (rowsMeta).
  return toolResult(body, roadWeatherCredits(metas, null), language, { structured, ...(undated ? { asOf: null } : {}) });
};

/** One listed entry as data. */
function eventData(x: T.RoadSituation, language: Language): Record<string, unknown> {
  return { id: x.id, kind: x.kind, severity: x.severity, road: x.road, direction: x.directionText ?? x.direction, ...municipalityData(x), headline: structuredHeadline(x, language), ...headlineMark(x, language), delayMinutes: x.delayMin, lengthM: x.lengthM, distanceM: nearestM(x) ?? null, ...(x.positionApproximate === true ? { positionApproximate: true } : {}), from: x.validity.from, until: x.validity.until, ...phaseData(x), ...workFactsData(x), ...sectionsData(x) };
}

/** The measured city traffic around the centre of a Land that is itself a town; the place is looked up for those alone, and credited only with the block. */
async function cityTrafficOfLand(land: { town: boolean }, args: Args, ctx: ToolContext): Promise<CityTrafficRead | undefined> {
  if (!land.town) return undefined;
  const api = ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS);
  const { result, credits } = await placeCreditsOf(async () => {
    const pos = await position({ place: args["place"] }, { ...ctx, api }).catch((err: unknown) => { if (err instanceof ApiError) return undefined; throw err; });
    return pos === undefined || isResult(pos) ? undefined : readCityTraffic(pos.at, pos.label, ctx);
  });
  if (result !== undefined) creditPlace(credits);
  return result;
}

/**
 * check_road_status' structured result, from the rows its text reads (roadStatusRows; `d` already kept to the
 * asked road by areaRoads): the events the text lists, in its order and up to its limit; the entries read counted
 * as the text counts them (jams as the jam headline does, the lamp's jam reasons included; closures; every other
 * entry, whatever its start, as restricted, a recommendation as one, what is over by now as `over`), null when the read had more pages (`more`), as a page is no count;
 * and the radius the API read around a point (null for a road or a Land). Around a point also the nearest entries the
 * list leaves out, as the text names them, and how many it leaves out (null when not every page was read).
 */
function roadStatusStructured(language: Language, place: string | null, road: string | null, d: RoadRows, meta: DataMeta, limit: number | undefined, detail = false, around = false): Record<string, unknown> {
  const event = (x: T.RoadSituation): Record<string, unknown> => eventData(x, language);
  const { all, rows } = roadStatusRows(d, limit, detail);
  const jams = all.filter(isJam).length;
  const lampJams = d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0) ?? 0;
  const now = new Date();
  const over = all.filter((x) => !isJam(x) && isOver(x, now)).length;
  const closed = all.filter((x) => !isJam(x) && isClosure(x) && !isOver(x, now)).length;
  const recommended = all.filter((x) => !isJam(x) && isRecommendation(x) && !isOver(x, now)).length;
  const radiusM = d.area?.radiusM ?? null;
  const more = meta.page?.hasMore === true;
  return {
    place, road, radiusKm: radiusM === null ? null : radiusM / 1000, lamp: d.lamp, lampReason: d.lampReason,
    ...(around ? { nearest: nearestUnlisted(all, rows.length).map(event), notListed: more ? null : all.length - rows.length } : {}),
    counts: more ? null : { jams: Math.max(jams, lampJams), closed, restricted: all.length - jams - closed - recommended - over, ...(recommended === 0 ? {} : { recommended }), ...(over === 0 ? {} : { over }), entries: all.length },
    more: more || all.length > rows.length,
    events: rows.map(event),
  };
}

type RoadAnswer = Envelope<T.RoadConditionsData>;

/** One of `a`, one of `b`, in turns, then the rest of the longer list, so neither pushes the other off a short list. */
function inTurns<X>(a: readonly X[], b: readonly X[]): X[] {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [...a.slice(i, i + 1), ...b.slice(i, i + 1)]).flat();
}

/** How many sites a read's filter keeps: as the API states it, else its rows where there are no more; undefined where unknown. */
function filteredTotal(r: RoadAnswer): number | undefined {
  const { counts, situations } = r.data;
  if (r.meta.page?.total !== undefined) return r.meta.page.total;
  if (counts !== undefined && counts.length > 0) return counts.reduce((n, c) => n + c.situations, 0);
  return r.meta.page?.hasMore === true ? undefined : situations.length;
}

/** The two reads as one: the rows in turns, the closures first, the counts of both, and the graver of the two lamps. */
export function withClosures(works: RoadAnswer, closures: RoadAnswer): { data: T.RoadConditionsData; page: DataMeta["page"] } {
  if (closures.data.situations.length === 0) return { data: works.data, page: works.meta.page };
  const { counts: _, ...data } = works.data;
  const [a, b] = [filteredTotal(works), filteredTotal(closures)];
  const hasMore = works.meta.page?.hasMore === true || closures.meta.page?.hasMore === true;
  // A page's total is a ceiling while there are more (sitesCount); the counts of the filtered set are exact.
  const ceiling = works.meta.page?.total !== undefined || closures.meta.page?.total !== undefined;
  const total = a === undefined || b === undefined ? undefined : a + b;
  const { lamp, lampReason, lampReasons, lampReasonsTotal } = lampRank(closures.data.lamp) > lampRank(works.data.lamp) ? closures.data : works.data;
  return {
    data: {
      ...data, lamp, lampReason, ...(lampReasons === undefined ? {} : { lampReasons }), ...(lampReasonsTotal === undefined ? {} : { lampReasonsTotal }),
      ...(total === undefined || ceiling ? {} : { counts: [{ sourceFamily: "", situations: total }] }),
      situations: inTurns(closures.data.situations, works.data.situations),
    },
    page: { ...works.meta.page, hasMore, ...(total === undefined || !ceiling ? { total: undefined } : { total }) } as DataMeta["page"],
  };
}

/**
 * A road's or a Land's works of a window, with its closures in one further read: by road and by Land the API lists them
 * under their own kind alone, and "no roadworks" must not stand for a road that is closed. A closures' read that fails
 * leaves the works answered, and the answer says where closures are told. Each read asks a whole page, whatever the
 * caller's limit: the list is cut after what is over is set aside.
 */
async function sitesOf(op: "getMotorwayConditions" | "listStateRoadConditions", query: Record<string, string | string[] | number | undefined>, ctx: ToolContext): Promise<{ data: T.RoadConditionsData; page: DataMeta["page"]; metas: DataMeta[]; closures: "read" | "unread" }> {
  const [works, closures] = await Promise.all([
    readRoads(ctx.api, op, { ...query, limit: ROAD_READ, kinds: ["roadworks"] }),
    readRoads(ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS), op, { ...query, limit: ROAD_READ, kinds: ["closure"] }).catch((err: unknown) => { if (err instanceof ApiError) return undefined; throw err; }),
  ]);
  if (closures === undefined) return { data: works.data, page: works.meta.page, metas: [works.meta], closures: "unread" };
  return { ...withClosures(works, closures), metas: [works.meta, closures.meta], closures: "read" };
}

/** The restrictions of a window beside an answer without works: those read, each once, and whether the API holds more; or that they could not be read; undefined where none was asked. */
type Restrictions = { rows: readonly T.RoadSituation[]; more: boolean } | "unread" | undefined;

/**
 * The lamp's reason "narrowing" is works or a restriction: where the window holds no works and no closure though the
 * lamp gives that reason, its restrictions are read too, so "no roadworks" does not stand beside it unexplained
 * (viafrei-api#599: the S36's lorry restrictions). They add to the answer, so a read that fails leaves it, and is said.
 */
async function restrictionsOf(op: "getMotorwayConditions" | "listRoadConditions" | "listStateRoadConditions", query: Record<string, string | string[] | number | undefined>, d: T.RoadConditionsData, window: { from: string; to: string }, ctx: ToolContext): Promise<{ restrictions: Restrictions; metas: DataMeta[] }> {
  const now = new Date();
  const narrowing = d.lampReason === "narrowing" || (d.lampReasons ?? []).some((x) => x.reason === "narrowing" && x.count > 0);
  if (!narrowing || d.situations.some((s) => ofWindow(s, window, now))) return { restrictions: undefined, metas: [] };
  const r = await readRoads(ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS), op, { ...query, from: window.from, to: window.to, limit: ROAD_READ, kinds: ["restriction"] })
    .catch((err: unknown) => { if (err instanceof ApiError) return undefined; throw err; });
  if (r === undefined) return { restrictions: "unread", metas: [] };
  // One that two sources state, or one source twice, is one: the same line is said and counted once, in the data too.
  const once = new Map(r.data.situations.filter((s) => s.kind === "restriction" && ofWindow(s, window, now)).reverse().map((s) => [roadworksLine(s, ctx.language), s]));
  const rows = [...once.values()].reverse();
  return { restrictions: { rows, more: r.meta.page?.hasMore === true }, metas: rows.length === 0 ? [] : [r.meta] };
}

/** The restrictions an answer lists, up to its limit. */
function restrictionsShown(restrictions: Restrictions, limit: number | undefined): readonly T.RoadSituation[] {
  return restrictions === undefined || restrictions === "unread" ? [] : restrictions.rows.slice(0, limit ?? 20);
}

/** The restrictions' lines under their count ("at least" where the API holds more than were read); none where none is held. */
function restrictionLines(restrictions: Restrictions, limit: number | undefined, language: Language): string[] {
  if (restrictions === undefined) return [];
  if (restrictions === "unread") {
    return [pick(language, {
      de: "Einschränkungen konnten gerade nicht mitgelesen werden; check_road_status nennt sie.", en: "Restrictions could not be read just now; check_road_status names them.",
      ru: "Ограничения сейчас прочитать не удалось; их назовёт check_road_status.", bg: "Ограниченията не можаха да бъдат прочетени в момента; назовава ги check_road_status.",
      uk: "Обмеження зараз прочитати не вдалося; їх назве check_road_status.", ro: "Restricțiile nu au putut fi citite acum; check_road_status le numește.",
      tr: "Kısıtlamalar şu anda okunamadı; bunları check_road_status belirtir.",
    })];
  }
  const held = restrictions.rows.length;
  if (held === 0) return [];
  const shown = restrictionsShown(restrictions, limit).map((s) => roadworksLine(s, language));
  const all = nWords()[language].restrictions(held);
  // Russian and Ukrainian name the noun first, the bound stands before the number.
  const n = !restrictions.more ? all : pick(language, { de: `mindestens ${all}`, en: `At least ${all}`, ru: all.replace(/(?=\d)/u, "не менее "), bg: `поне ${all}`, uk: all.replace(/(?=\d)/u, "щонайменше "), ro: `Cel puțin ${all}`, tr: `en az ${all}` });
  const first = shown.length === held ? "" : shown.length === 1 ? pick(language, { de: "; hier die erste", en: "; the first one", ru: "; вот первое", bg: "; ето първото", uk: "; ось перше", ro: "; prima", tr: "; ilki" }) : pick(language, { de: `; hier die ersten ${shown.length}`, en: `; the first ${shown.length}`, ru: `; вот первые ${shown.length}`, bg: `; ето първите ${shown.length}`, uk: `; ось перші ${shown.length}`, ro: `; primele ${shown.length}`, tr: `; ilk ${shown.length} tanesi` });
  return [pick(language, { de: `Im selben Zeitraum ${n}${first}:`, en: `${n} for the same days${first}:`, ru: `За тот же период ${n}${first}:`, bg: `За същия период ${n}${first}:`, uk: `За той самий період ${n}${first}:`, ro: `${n} pentru aceeași perioadă${first}:`, tr: `Aynı dönem için ${n}${first}:` }), ...shown];
}

/** Said where the closures could not be read beside the works. */
function closuresUnread(language: Language): string {
  return pick(language, {
    de: "Sperrungen konnten gerade nicht mitgelesen werden; ob die Straße offen ist, sagt check_road_status.",
    en: "Closures could not be read just now; check_road_status says whether the road is open.",
    ru: "Перекрытия сейчас прочитать не удалось; открыта ли дорога, скажет check_road_status.",
    bg: "Затварянията не можаха да бъдат прочетени в момента; дали пътят е отворен, казва check_road_status.",
    uk: "Перекриття зараз прочитати не вдалося; чи відкрита дорога, скаже check_road_status.",
    ro: "Închiderile nu au putut fi citite acum; dacă drumul este deschis spune check_road_status.",
    tr: "Kapanmalar şu anda okunamadı; yolun açık olup olmadığını check_road_status söyler.",
  });
}

/** The most pages of a road's sites read to find those near a place: five reads, 500 sites. */
export const ROAD_NEAR_PAGES = 5;

/**
 * A road's sites over a window within ROADWORKS_NEAR_KM of a position, each with its distance, read page by page
 * from the road itself, with the credits of every page; `unread`: how many sites were read where the road holds more.
 */
async function roadSitesNear(code: string, window: { from: string; to: string }, at: LatLon, ctx: ToolContext): Promise<{ items: T.RoadSituation[]; metas: DataMeta[]; unread: number | null }> {
  const { situations, metas, unread } = await areaPages("getMotorwayConditions", { road: code, kinds: ["roadworks", "closure"], from: window.from, to: window.to }, ctx);
  const items = situations.flatMap((s) => {
    if (!s.location) return [];
    const distanceM = Math.round(haversineM(at.lat, at.lon, s.location.lat, s.location.lon));
    return distanceM <= ROADWORKS_NEAR_KM * 1000 ? [{ ...s, distanceM }] : [];
  });
  return { items, metas, unread };
}

const findRoadworksAhead: Handler = async (args, ctx) => {
  const { language } = ctx;
  const road = str(args["road"]);
  const limit = num(args["limit"]);
  // The asked window goes to the API, which keeps a site when its validity overlaps it (round Q13: a fixed
  // fortnight from now was read whatever days were asked).
  const window = roadworksWindow(str(args["from"]), str(args["to"]), new Date());
  if (road !== undefined) {
    const code = road.replace(/\s/g, "").toUpperCase();
    const r = await sitesOf("getMotorwayConditions", { road: code, from: window.from, to: window.to }, ctx)
      .catch(orUnknown);
    // A number no register knows: today's refusal, with the nearest real numbers (as check_road_status).
    if (r === null) {
      const registered = (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road);
      return toolError(unknownMotorwaySentence(language, code, nearestMotorways(code, registered)), "not_found");
    }
    const beside = await restrictionsOf("getMotorwayConditions", { road: code }, r.data, window, ctx);
    if (str(args["place"]) === undefined) return toolResult(situationsBody(r.data, language, limit, r.page, window, undefined, undefined, r.closures, beside.restrictions), [...r.metas, ...beside.metas], language, sitesData(r.data, language, limit, r.page, window, { place: null, road: code }, undefined, beside.restrictions));
    // The road with a place: its sites around the place, read with their distance, lead the road's list.
    const pos = await position({ place: args["place"] }, ctx);
    if (isResult(pos)) return pos;
    // The road's own sites over the window, placed by their point: the API's circle over a window reads the Länder's
    // and the cities' planned works only, never a motorway's (its roads.planned_place_families), so it held none of
    // the A3's sites at Frankfurt and the answer said none were there (prod 2026-12-01).
    const near = await roadSitesNear(code, window, pos.at, ctx);
    const local = { ...localEntries(code, near.items, pos.label ?? str(args["place"]) ?? null, ROADWORKS_NEAR_KM), partial: near.unread !== null, ...(near.unread === null ? {} : { read: near.unread }) };
    return toolResult(situationsBody(r.data, language, limit, r.page, window, local, undefined, r.closures, beside.restrictions), [...r.metas, ...near.metas, ...beside.metas], language, sitesData(r.data, language, limit, r.page, window, { place: local.label, road: code }, local, beside.restrictions));
  }
  // A Land asked as the place is read by its key, as check_road_status reads one: no circle holds it.
  const land = landOf(str(args["place"]) ?? "", language);
  if (land !== undefined) {
    const r = await sitesOf("listStateRoadConditions", { state: land.code, from: window.from, to: window.to }, ctx);
    const beside = await restrictionsOf("listStateRoadConditions", { state: land.code }, r.data, window, ctx);
    return toolResult(situationsBody(r.data, language, limit, r.page, window, undefined, searchedLand(land.name, language), r.closures, beside.restrictions), [...r.metas, ...beside.metas], language, sitesData(r.data, language, limit, r.page, window, { place: land.name, road: null }, undefined, beside.restrictions));
  }
  // `from` and `to` are the window's days (YYYY-MM-DD, the schema's pattern), never a place.
  const pos = await position({ place: args["place"] }, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = roadReachKm(pos, ctx.api.config.roadReachKm);
  // The API lists by severity, then distance: every page is read before the nearest are kept.
  const { first, metas, situations, unread } = await areaPages("listRoadConditions", { at: atParam(pos.at), radius_m: radiusKm * 1000, kinds: ["roadworks"], from: window.from, to: window.to }, ctx);
  // A place's sites nearest first, the same distance in the API's order.
  const near = situations.map((s, i) => ({ s, i })).sort((a, b) => (nearestM(a.s) ?? Infinity) - (nearestM(b.s) ?? Infinity) || a.i - b.i).map((x) => x.s);
  // A read to the end counts its own rows; the API's per-family counts stand only where it was cut.
  const { counts, ...read } = first;
  const sites = { ...read, ...(unread === null || counts === undefined ? {} : { counts }), situations: near };
  const page = { limit: ROAD_READ, hasMore: unread !== null };
  const beside = await restrictionsOf("listRoadConditions", { at: atParam(pos.at), radius_m: radiusKm * 1000 }, sites, window, ctx);
  const text = situationsBody(sites, language, limit, page, window, undefined, searchedLine(kmRead(first, radiusKm), aroundText(pos.label, pos.at), language), undefined, beside.restrictions);
  return toolResult(unread === null ? text : `${text}\n${unreadHere(unread, language)}`, [pagesMeta(metas, unread !== null), ...beside.metas], language, sitesData(sites, language, limit, page, window, { place: pos.label ?? str(args["place"]) ?? null, road: null }, undefined, beside.restrictions));
};

/** The question about an offer's terms, for the assistant to ask, and the value that says the person accepted them. */
type TermsAsked = { readonly question: string; readonly accept: string };
type ParkingRead = { r: Envelope<T.ParkingSite[]>; sid: boolean; heldBack: boolean; unfiltered: boolean; conditionNote?: string; note?: string; ask?: readonly TermsAsked[] };

/** Free spaces asked, a report without their number: whether it says, now, that there is room. */
function saysRoom(p: T.ParkingSite, now: Date): boolean {
  const o = p.occupancy;
  if (o === null || (o.free ?? null) !== null || o.observedAt === null || isStale(o.observedAt, now) || o.state === "full" || o.state === "closed") return false;
  return typeof o.percent === "number" ? o.percent < 100 : o.state === "free" || o.state === "filling";
}

/** Two reads of one question as one: the first's sites, then `more`, with what both reads credit and note. */
function readsJoined(a: Envelope<T.ParkingSite[]>, b: Envelope<T.ParkingSite[]>, more: readonly T.ParkingSite[]): Envelope<T.ParkingSite[]> {
  const both = <X>(x: readonly X[] | undefined, y: readonly X[] | undefined): X[] => [...new Map([...(x ?? []), ...(y ?? [])].map((e) => [JSON.stringify(e), e])).values()];
  return {
    data: [...a.data, ...more],
    meta: {
      ...b.meta, around: a.meta["around"], scope: undefined, page: { hasMore: a.meta.page?.hasMore === true || b.meta.page?.hasMore === true },
      attribution: both(a.meta.attribution, b.meta.attribution), freshness: both(a.meta.freshness, b.meta.freshness),
      notes: { condition: both(a.meta.notes?.condition, b.meta.notes?.condition), purpose: both(a.meta.notes?.purpose, b.meta.notes?.purpose) },
    } as DataMeta,
  };
}

/** The most sites one parking read may ask for (the contract's bound). */
const PARKING_READ = 100;

/**
 * The parking sites, with the figures of the terms the person accepted; `sid`: section 2 of our own terms is among the
 * offers; `heldBack`: an offer is not accepted. What the person stated as accepted (their connection, a yes in this
 * session, `stated`: the call's own argument) goes with a read at once, beside the plain one that names the offers: the
 * API lists a site only the terms' source knows after them, and refuses a name that is not in force, which then gives
 * nothing. `note`: where a listed site's figure is held back, a question for the person who asked how full the lorry
 * parks are (`occupancyAsked`), else that it can be had; without such a site a yes would bring nothing, so none is
 * asked. An empty list beside an offer is such a case too: the API offers terms only where a site would follow (#562). `unfiltered`: free spaces were asked, no site passed, and the list names what there is.
 */
async function parkingRead(ctx: ToolContext, op: "listParkingOptions" | "listMotorwayParking", params: Record<string, unknown>, occupancyAsked: boolean, stated: ReadonlySet<string>): Promise<ParkingRead> {
  const { language } = ctx;
  const get = (more: Record<string, unknown> = {}): Promise<Envelope<T.ParkingSite[]>> => ctx.api.get<T.ParkingSite[]>(op, { ...params, ...more } as never);
  const gated = (e: Envelope<T.ParkingSite[]>): boolean => e.data.some((p) => p.termsRequired);
  const freeOnly = params["free_min"] !== undefined;
  // A source under terms may publish no number of free spaces, so with free spaces asked it is read without the filter.
  const under = (names: readonly string[]): Promise<Envelope<T.ParkingSite[]>> => get({ accept_terms: names.join(","), ...(freeOnly ? { free_min: undefined, limit: PARKING_READ } : {}) });
  const refused = (err: unknown): null => { if (err instanceof ApiError && (err.status === 400 || err.status === 403)) return null; throw err; };
  const given = params["kind"] === "car_park" || params["kind"] === "park_and_ride" ? [] : [...new Set([...(ctx.terms?.stated ?? []), ...stated])];
  const [first, early] = await Promise.all([get(), given.length === 0 ? null : under(given).catch(refused)]);
  const offers = first.meta.terms ?? [];
  for (const o of offers) if (stated.has(o.accept)) ctx.terms?.accept(o);
  const accepted = offers.filter((o) => given.includes(o.accept));
  const open = offers.filter((o) => !accepted.includes(o));
  const unlocked = early ?? (accepted.length === 0 ? null : await under(accepted.map((o) => o.accept)));
  const before = new Map(first.data.map((p) => [p.id, p]));
  let r = unlocked ?? first;
  let unfiltered = false;
  if (unlocked !== null && freeOnly) {
    const now = new Date();
    const more = unlocked.data.filter((p) => !before.has(p.id) && saysRoom(p, now));
    // None says it has room: the sites with what is published of each, never "no lorry park there".
    const limit = num(params["limit"]) ?? first.meta.page?.limit ?? unlocked.data.length;
    unfiltered = first.data.length + more.length === 0;
    r = !unfiltered ? (more.length === 0 ? first : readsJoined(first, unlocked, more))
      : { data: unlocked.data.slice(0, limit), meta: { ...unlocked.meta, page: { ...unlocked.meta.page, hasMore: unlocked.meta.page?.hasMore === true || unlocked.data.length > limit } } };
  }
  let held = open.length > 0 && (gated(r) || r.data.length === 0);
  // Free lorry spaces asked while their figure is held back: no such site can pass the filter, so they are looked for
  // without it, and listed so where nothing else passed it (#295 A3).
  if (open.length > 0 && freeOnly && (occupancyAsked || r.data.length === 0)) {
    const all = unlocked ?? await get({ free_min: undefined });
    held = gated(all) || r.data.length === 0;
    if (gated(all) && r.data.length === 0) {
      r = all;
      unfiltered = true;
    }
  }
  // Offers of the same terms are one question.
  const questions = new Map<string, string[]>();
  if (held && occupancyAsked) for (const o of open) questions.set(termsQuestion(o, language), [...(questions.get(termsQuestion(o, language)) ?? []), o.accept]);
  const ask = questions.size === 0 ? undefined : [...questions].map(([question, accept]) => ({ question, accept: accept.join(",") }));
  const unknown = given.filter((v) => !offers.some((o) => o.accept === v));
  const note = ask !== undefined ? [...unknown.map((v) => termsUnknown(v, language)), ...ask.flatMap((a) => [a.question, afterYes(a.accept, language)])]
    : held ? [...new Set(open.map((o) => termsAvailable(o, language)))] : [];
  // What the acceptance gave: a site the plain read held back or did not name (with the filter off, one without a count).
  const gave = unlocked !== null && r.data.some((p) => (before.get(p.id)?.termsRequired ?? true) && (!freeOnly || (p.occupancy !== null && p.occupancy.free === null)));
  return {
    r, sid: offers.some(isSidOffer), heldBack: open.length > 0, unfiltered,
    ...(gave && accepted.length > 0 ? { conditionNote: [...new Set(accepted.map((o) => conditionNoteOf(o, language)))].join("\n\n") } : {}),
    ...(note.length === 0 ? {} : { note: note.join("\n") }), ...(ask === undefined ? {} : { ask }),
  };
}

export const PARKING_DEFAULT_RADIUS_KM = 10;
const PARKING_MAX_RADIUS_KM = 25;
type ParkingWhere = { road: string } | { place: string; radiusKm: number };
function keinDe(): Record<string, string> {
  return { rest_area: "keine Rastanlage", car_park: "kein Parkhaus", park_and_ride: "keine P+R-Anlage", truck: "keinen Lkw-Parkplatz", other: "keinen Parkplatz" };
}
function kindEn(): Record<string, string> {
  return { rest_area: "rest area (Rastanlage)", car_park: "car park (Parkhaus)", park_and_ride: "park and ride (P+R)", truck: "lorry parking (Lkw-Parkplatz)", other: "parking area (Parkplatz)" };
}
/** The parking kind in the five further languages, the German term beside it as kindEn keeps it; built per call. */
function parkKindWord(kind: string, language: Exclude<Language, "de" | "en">): string {
  const words: Record<string, Readonly<Record<Exclude<Language, "de" | "en">, string>>> = {
    rest_area: { ru: "зона отдыха (Rastanlage)", bg: "зона за почивка (Rastanlage)", uk: "зона відпочинку (Rastanlage)", ro: "zonă de odihnă (Rastanlage)", tr: "dinlenme tesisi (Rastanlage)" },
    car_park: { ru: "парковочный гараж (Parkhaus)", bg: "многоетажен паркинг (Parkhaus)", uk: "паркінг (Parkhaus)", ro: "parcare etajată (Parkhaus)", tr: "katlı otopark (Parkhaus)" },
    park_and_ride: { ru: "перехватывающая парковка (P+R)", bg: "паркинг „Паркирай и пътувай“ (P+R)", uk: "перехоплювальна парковка (P+R)", ro: "parcare park and ride (P+R)", tr: "park et ve devam et otoparkı (P+R)" },
    truck: { ru: "стоянка для грузовиков (Lkw-Parkplatz)", bg: "паркинг за камиони (Lkw-Parkplatz)", uk: "стоянка для вантажівок (Lkw-Parkplatz)", ro: "parcare pentru camioane (Lkw-Parkplatz)", tr: "kamyon park yeri (Lkw-Parkplatz)" },
    other: { ru: "стоянка (Parkplatz)", bg: "паркинг (Parkplatz)", uk: "стоянка (Parkplatz)", ro: "parcare (Parkplatz)", tr: "otopark (Parkplatz)" },
  };
  return (words[kind] ?? words["other"]!)[language];
}

/**
 * Today's server's empty answer where it says "I know of no …": nothing of what was asked is held there.
 * A facility filter, or the free-spaces filter around a place, has its own sentence from counts the API
 * does not carry yet: those keep the short answer (null here) rather than a sentence that could be false.
 * Nothing was listed, so nothing is credited but the place search that found the place.
 */
const parkingWhereText = (language: Language, where: ParkingWhere): string => ("road" in where
  ? pick(language, { de: `an der ${where.road}`, en: `along the ${where.road}`, ru: `на ${where.road}`, bg: `по ${where.road}`, uk: `на ${where.road}`, ro: `pe ${where.road}`, tr: `${where.road} boyunca` })
  : pick(language, { de: `um ${where.place} (Umkreis ${where.radiusKm} km)`, en: `around ${where.place} (within ${where.radiusKm} km)`, ru: `вокруг ${where.place} (радиус ${where.radiusKm} км)`, bg: `около ${where.place} (радиус ${where.radiusKm} км)`, uk: `навколо ${where.place} (радіус ${where.radiusKm} км)`, ro: `în jurul ${where.place} (pe o rază de ${where.radiusKm} km)`, tr: `${where.place} çevresinde (${where.radiusKm} km içinde)` }));

/** No site can be named before the terms are accepted, and at least one would follow (viafrei-api#562): said instead of "I know of no …". */
export function parkingBehindTerms(language: Language, where: ParkingWhere): string {
  const w = parkingWhereText(language, where), W = `${w.charAt(0).toUpperCase()}${w.slice(1)}`;
  return pick(language, {
    de: `${W} kann ich vor der Zustimmung zu Bedingungen keinen passenden Parkplatz nennen; danach nenne ich, was es dort gibt.`,
    en: `${W} I can name no matching parking before certain terms are accepted; after that I list what is there.`,
    ru: `${W} я не могу назвать ни одной подходящей стоянки, пока не приняты определённые условия; после этого я перечислю, что там есть.`,
    bg: `${W} не мога да посоча подходящ паркинг, преди да бъдат приети определени условия; след това ще изброя какво има там.`,
    uk: `${W} я не можу назвати жодної відповідної стоянки, доки не прийнято певні умови; після цього я перелічу, що там є.`,
    ro: `${W} nu pot numi nicio parcare potrivită înainte de acceptarea anumitor condiții; după aceea enumăr ce există acolo.`,
    tr: `${W} belirli koşullar kabul edilmeden uygun bir park yeri belirtemem; kabulden sonra orada ne olduğunu listelerim.`,
  });
}

/** Today's answer to the free-spaces filter around a place where no site publishes an occupancy (find_parking.ts, verbatim). */
export function parkingNoOccupancy(language: Language, where: ParkingWhere): string {
  const whereText = parkingWhereText(language, where);
  return pick(language, { de: `${whereText.charAt(0).toUpperCase()}${whereText.slice(1)} meldet keine Anlage, die ich führe, eine Belegung — ob gerade Plätze frei sind, kann ich nicht sagen. Ohne die Einschränkung auf freie Plätze nenne ich, was es dort gibt.`, en: `No site I hold ${whereText} publishes its occupancy, so I cannot say whether spaces are free right now. Asked without the free-spaces filter, I list what is there.`, ru: `Ни один известный мне объект ${whereText} не публикует занятость, поэтому я не могу сказать, есть ли сейчас свободные места. Если спросить без ограничения на свободные места, я перечислю, что там есть.`, bg: `Нито един обект, който познавам, ${whereText} не публикува заетостта си, затова не мога да кажа дали в момента има свободни места. Ако питате без ограничението за свободни места, ще изброя какво има там.`, uk: `Жоден відомий мені об'єкт ${whereText} не публікує зайнятість, тому я не можу сказати, чи є зараз вільні місця. Якщо запитати без обмеження на вільні місця, я перелічу, що там є.`, ro: `Niciun obiectiv pe care îl cunosc ${whereText} nu își publică gradul de ocupare, deci nu pot spune dacă acum sunt locuri libere. Întrebat fără filtrul de locuri libere, enumăr ce există acolo.`, tr: `${whereText} bildiğim hiçbir tesis doluluğunu yayımlamıyor, bu yüzden şu anda boş yer olup olmadığını söyleyemem. Boş yer filtresi olmadan sorulursa orada ne olduğunu listelerim.` });
}

export function parkingEmpty(language: Language, where: ParkingWhere, kind: string | null, facilities: boolean, freeOnly: boolean, filter?: readonly string[]): ((meta: DataMeta, publishers?: ReadonlyMap<string, string>) => CallToolResult) | null {
  if (facilities || ("place" in where && freeOnly)) return null;
  const whereText = parkingWhereText(language, where);
  const wider = "road" in where ? "" : pick(language, { de: ` — ein größerer Radius (bis ${PARKING_MAX_RADIUS_KM} km) hilft oft`, en: ` — a larger radius (up to ${PARKING_MAX_RADIUS_KM} km) often helps`, ru: ` — часто помогает больший радиус (до ${PARKING_MAX_RADIUS_KM} км)`, bg: ` — по-голям радиус (до ${PARKING_MAX_RADIUS_KM} км) често помага`, uk: ` — часто допомагає більший радіус (до ${PARKING_MAX_RADIUS_KM} км)`, ro: ` — o rază mai mare (până la ${PARKING_MAX_RADIUS_KM} km) ajută adesea`, tr: ` — daha büyük bir yarıçap (en fazla ${PARKING_MAX_RADIUS_KM} km) çoğu zaman yardımcı olur` });
  const text = pick(language, { de: `Ich kenne ${whereText} ${kind === null ? "keine Parkmöglichkeiten" : (keinDe()[kind] ?? "keinen Parkplatz")}. Die Abdeckung ist bundesweit, aber nicht lückenlos${wider}.`, en: `I know of no ${kind === null ? "parking" : (kindEn()[kind] ?? "parking area (Parkplatz)")} ${whereText}. Coverage is nationwide but not complete${wider}.`, ru: `${kind === null ? "Мне не известно ни одного места для парковки" : `Мне не известен ни один объект вида «${parkKindWord(kind, "ru")}»`} ${whereText}. Охват общегерманский, но не полный${wider}.`, bg: `${kind === null ? "Не познавам място за паркиране" : `Не познавам обект от вида „${parkKindWord(kind, "bg")}“`} ${whereText}. Обхватът е за цяла Германия, но не е пълен${wider}.`, uk: `${kind === null ? "Мені не відоме жодне місце для паркування" : `Мені не відомий жоден об'єкт виду «${parkKindWord(kind, "uk")}»`} ${whereText}. Охоплення загальнонімецьке, але не повне${wider}.`, ro: `${kind === null ? "Nu cunosc niciun loc de parcare" : `Nu cunosc niciun obiectiv de tipul „${parkKindWord(kind, "ro")}”`} ${whereText}. Acoperirea este la nivel național, dar nu completă${wider}.`, tr: `${whereText} ${kind === null ? "hiçbir park yeri" : `"${parkKindWord(kind, "tr")}" türünde hiçbir tesis`} bilmiyorum. Kapsam ülke geneli ama eksiksiz değil${wider}.` });
  const unfiltered = kind === null && !freeOnly;
  // A lorry park asked where none is held says which sources were searched (#295, round Q40 Kassel).
  const searched = (meta: DataMeta, publishers: ReadonlyMap<string, string> | undefined): string => {
    if (kind !== "truck") return "";
    const named = [...new Set((meta.attribution ?? []).map((a) => a.text.trim().replace(/\.$/u, "")))];
    // No attribution on an empty read: the publishers of the families the API looked at (its freshness, named by
    // the source register); a family no publisher names, or none at all, is the "not named" sentence, never an id.
    const families = [...new Set((meta.freshness ?? []).map((f) => f.family))];
    const byName = families.map((f) => publishers?.get(f));
    const list = named.length > 0 ? named : families.length > 0 && byName.every((x) => x !== undefined) ? [...new Set(byName as string[])] : [];
    if (list.length > 0) return pick(language, { de: ` Durchsucht: ${list.join("; ")}.`, en: ` Searched: ${list.join("; ")}.`, ru: ` Просмотрено: ${list.join("; ")}.`, bg: ` Претърсени: ${list.join("; ")}.`, uk: ` Переглянуто: ${list.join("; ")}.`, ro: ` Căutate: ${list.join("; ")}.`, tr: ` Aranan: ${list.join("; ")}.` });
    return pick(language, { de: " Die durchsuchten Quellen nennt die Antwort nicht.", en: " The answer does not name the sources searched.", ru: ` Просмотренные источники в ответе не названы.`, bg: ` Отговорът не посочва претърсените източници.`, uk: ` Переглянуті джерела у відповіді не названо.`, ro: ` Răspunsul nu numește sursele căutate.`, tr: ` Yanıt, aranan kaynakları belirtmiyor.` });
  };
  return (meta, publishers) => toolResult(`${text}${searched(meta, publishers)}`, [], language, {
    asOf: meta.generatedAt,
    structured: {
      place: "place" in where ? where.place : null, road: "road" in where ? where.road : null, kind: kind ?? "any", radiusKm: "place" in where ? where.radiusKm : null,
      facilities: [], ...(unfiltered ? { facilitiesInScope: 0, facilitiesAnyKind: 0, withoutOccupancy: 0 } : {}), onlyWithFreeSpaces: freeOnly,
      // The facilities filter asked where nothing at all is held: today's keys, every count 0.
      ...(filter === undefined ? {} : { facilitiesFilter: [...filter], facilitiesFilterScope: { sitesOfKind: 0, sitesStatingFacilities: 0 } }),
    },
  });
}

/**
 * find_parking lists two things, each with pages of its own: OpenStreetMap's car parks and the publishers' sites. Its one
 * cursor says where each goes on, "<OpenStreetMap>-<sites>": "10" is the first alone, "-10" the second, "10-10" both.
 */
function parkingPages(cursor: string | undefined): { osm: string | undefined; sites: string | undefined } {
  const [osm = "", sites = ""] = (cursor ?? "").split("-");
  return { osm: osm === "" ? undefined : osm, sites: sites === "" ? undefined : sites };
}
function parkingCursor(osm: string | null, sites: string | null): string | null {
  return osm === null && sites === null ? null : `${osm ?? ""}${sites === null ? "" : `-${sites}`}`;
}

/** No publisher's site on a motorway whose exits have car parks. */
function noSiteOnRoad(road: string, language: Language): string {
  return pick(language, {
    de: `Auf der ${road} selbst führen wir keinen passenden Parkplatz.`, en: `On the ${road} itself we hold no such car park.`, ru: `На самой ${road} подходящих парковок у нас нет.`, bg: `На самата ${road} нямаме данни за такъв паркинг.`,
    uk: `На самій ${road} відповідних парковок у нас немає.`, ro: `Pe ${road} propriu-zisă nu avem o astfel de parcare.`, tr: `${road} üzerinde böyle bir otopark verimiz yok.`,
  });
}

/** The publishers hold more sites there than the page lists. */
function moreSites(cursor: string, language: Language): string {
  return pick(language, {
  de: `Von Betreibern und Städten sind dort weitere Parkplätze gemeldet; die nächsten mit cursor "${cursor}".`, en: `Operators and cities publish more car parks there; the next ones with cursor "${cursor}".`,
  ru: `Операторы и города публикуют там и другие парковки; следующие — с cursor "${cursor}".`, bg: `Оператори и градове публикуват там и други паркинги; следващите — с cursor "${cursor}".`,
  uk: `Оператори та міста публікують там й інші парковки; наступні — з cursor "${cursor}".`, ro: `Operatorii și orașele publică acolo și alte parcări; următoarele cu cursor "${cursor}".`,
  tr: `İşletmeciler ve şehirler orada başka otoparklar da yayımlıyor; sonrakiler için cursor "${cursor}".`,
  });
}

/** The answer to a cursor for a search that has no pages: a motorway's sites, and the lists of one kind of space. */
function noPages(language: Language): CallToolResult {
  return toolError(pick(language, {
    de: "Diese Suche hat keine weiteren Seiten. Bitte ohne cursor fragen, bei Bedarf mit höherem limit oder einem Ort näher am Ziel.",
    en: "This search has no further pages. Please ask without cursor, if need be with a higher limit or a place nearer to the destination.",
    ru: "У этого поиска нет следующих страниц. Спросите без cursor, при необходимости с большим limit или указав место ближе к цели.",
    bg: "Това търсене няма следващи страници. Попитайте без cursor, при нужда с по-голям limit или с място по-близо до целта.",
    uk: "Цей пошук не має наступних сторінок. Запитайте без cursor, за потреби з більшим limit або вказавши місце ближче до мети.",
    ro: "Această căutare nu are alte pagini. Întrebați fără cursor, la nevoie cu un limit mai mare sau cu un loc mai aproape de destinație.",
    tr: "Bu aramanın başka sayfası yok. Lütfen cursor olmadan, gerekirse daha yüksek limit ile ya da hedefe daha yakın bir yerle sorun.",
  }), "invalid_input");
}

const findParking: Handler = async (args, ctx) => {
  const { language } = ctx;
  const kindArg = str(args["kind"]);
  // Today's server asks for the place before it looks at the kind.
  if (str(args["road"]) === undefined && str(args["place"]) === undefined && (num(args["lat"]) === undefined || num(args["lon"]) === undefined)) return placeMissing(ctx);
  // A next page is one of the car parks around a point; never the first page again.
  const cursor = str(args["cursor"]);
  const pages = parkingPages(cursor);
  if (cursor !== undefined && (str(args["road"]) !== undefined || ["disabled_badge", "motorhome", "bicycle"].includes(kindArg ?? ""))) return noPages(language);
  if (kindArg === "disabled_badge") return findDisabledBays(args, ctx);
  if (kindArg === "motorhome" || kindArg === "bicycle") return findCityParking(kindArg, args, ctx);
  const lorryOccupancy = bool(args["lorry_occupancy"]) === true;
  // How full lorry parks are is a question about lorry parks, whatever else the call left open.
  const kind = kindArg === undefined || kindArg === "any" ? (lorryOccupancy ? "truck" : undefined) : kindArg;
  const stated = statedTerms(str(args["accept_terms"]));
  const occupancyAsked = (kind === "truck" && (lorryOccupancy || bool(args["only_with_free_spaces"]) === true)) || (stated.size > 0 && (kind === undefined || kind === "truck"));
  const common = { kind, free_min: bool(args["only_with_free_spaces"]) === true ? 1 : undefined, facilities: strs(args["facilities"]), limit: num(args["limit"]), ...asArguments({ radius_m: "radius_km", free_min: "only_with_free_spaces" }) };
  const road = str(args["road"]);
  let where: ParkingWhere;
  let town: Pick<Position, "code" | "name"> = {};
  let scope: Record<string, unknown>;
  let op: "listParkingOptions" | "listMotorwayParking";
  let loadingAt: LatLon | undefined;
  if (road !== undefined) {
    const code = road.replace(/\s/g, "").toUpperCase();
    op = "listMotorwayParking";
    scope = { road: code };
    where = { road: code };
  } else {
    const pos = await position(args, ctx);
    if (isResult(pos)) return pos;
    const radiusKm = num(args["radius_km"]) ?? PARKING_DEFAULT_RADIUS_KM;
    op = "listParkingOptions";
    scope = { at: atParam(pos.at), radius_m: Math.round(radiusKm * 1000) };
    where = { place: pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`, radiusKm };
    town = pos;
    // A question with a filter is about sites that pass it: no bay does.
    if (kind === undefined && common.free_min === undefined && common.facilities === undefined) loadingAt = pos.at;
  }
  // How full the publisher forecasts a car park or a park-and-ride site to be.
  const forecast = op === "listParkingOptions" && kind !== "truck";
  // A road asked without a filter: the car parks at its exits too, which are no sites of the motorway.
  const exitsOf = "road" in where && (kind === undefined || kind === "car_park") && common.free_min === undefined && common.facilities === undefined ? where.road : undefined;
  const [read, loading, exitRead] = await Promise.all([parkingRead(ctx, op, { ...scope, ...common, ...(forecast ? { include: ["forecast"] } : {}), osm_cursor: pages.osm, cursor: pages.sites }, occupancyAsked, stated), loadingAt === undefined ? undefined : readRoadContext(loadingAt, ctx, PARKING_LISTS, PARKING_ASIDE), exitsOf === undefined ? [] : readExitCarParks(exitsOf, common.limit, ctx)]);
  const { r } = read;
  const withheld = read.note === undefined ? [] : [read.note];
  const withheldStructured = { ...(read.note === undefined ? {} : { occupancyNote: read.note }), ...(read.ask === undefined ? {} : { occupancyTerms: read.ask }) };
  // OpenStreetMap's car parks the API lists beside the publishers' sites (listParkingOptions meta.around, null where not
  // read; listMotorwayParking carries none).
  const around = (r.meta["around"] as T.ParkingAround | undefined) ?? null;
  // After a cursor only the list it goes on with is answered: the other is its first page again.
  const osm = cursor !== undefined && pages.osm === undefined ? [] : around?.osmCarParks ?? [];
  const osmNext = osm.length === 0 ? null : around?.osmPage?.nextCursor ?? null;
  const sitesNext = "place" in where && (cursor === undefined || pages.sites !== undefined) ? r.meta.page?.nextCursor ?? null : null;
  // The town's coach places and on-street bays, and its loading bays: listed after the sites, or alone where there is none.
  const bays = parkingContextLines(around?.roadContext ?? [], loading?.data, language);
  const bayLines = bays.length === 0 ? [] : ["", ...bays];
  const bayStructured = parkingContextStructured(around?.roadContext ?? [], loading, language);
  const metas: DataMeta[] = loading === undefined ? [r.meta] : [r.meta, loading.meta];
  const dated = loading === undefined ? {} : { asOf: r.meta.asOf ?? r.meta.generatedAt };
  const osmAsOf = around?.osmDataAsOf ?? null;
  const notJudged = common.free_min !== undefined ? "free" : common.facilities !== undefined ? "amenities" : null;
  // A town with no usable source of live occupancy says so, and whose the listed figures are.
  const sources = figureSources(r.data, r.meta.attribution ?? [], language);
  const gap = parkingGapOf(town, kind, sources);
  const gapLine = gap === undefined ? [] : [parkingGapLine(gap, sources, language)];
  const gapStructured = gap === undefined ? {} : { noLiveOccupancySource: gap.name };
  const nextCursor = parkingCursor(osmNext, sitesNext);
  const osmText = (held: boolean): string => osmCarParkBlock(language, osm, osmAsOf, parkingWhereText(language, where), held, notJudged, around?.osmPage && { ...around.osmPage, nextCursor: osmNext === null ? null : nextCursor }, Number(pages.osm ?? 0));
  const moreLines = sitesNext === null ? [] : [moreSites(nextCursor!, language)];
  const unknownFacts = factsNotKnown(r.data, osm, language);
  const factLines = unknownFacts === undefined ? [] : [unknownFacts];
  const osmLicence = (r.meta.attribution ?? []).find((a) => a.text.includes("OpenStreetMap"))?.licence ?? null;
  const osmStructured = osm.length === 0 ? {} : { osmFacilities: osm.map((c) => osmCarParkFacility(c, osmAsOf, osmLicence, language)) };
  if (cursor !== undefined) {
    const sites = pages.sites === undefined ? [] : r.data;
    // A page of sites that is empty beside an offer says so: what the terms hold back is not listed.
    const [waiting, waitingStructured] = pages.sites !== undefined && sites.length === 0 ? [withheld, withheldStructured] : [[], {}];
    if (osm.length === 0 && sites.length === 0) return toolResult([pick(language, { de: "Keine weiteren Parkplätze.", en: "No further car parks.", ru: "Больше парковок нет.", bg: "Няма повече паркинги.", uk: "Більше парковок немає.", ro: "Nu mai sunt alte parcări.", tr: "Başka otopark yok." }), ...waiting].join("\n"), [r.meta], language, { nextCursor: null, ...(waiting.length === 0 ? {} : { structured: waitingStructured }) });
    const at = new Date();
    const siteLines = sites.length === 0 ? waiting : [parkingHead(where, language), ...sites.map((p, i) => parkingLine(p, Number(pages.sites) + i, language, at)), ...moreLines, ...withheld];
    return toolResult([...siteLines, ...(osm.length === 0 ? [] : [...(siteLines.length === 0 ? [] : [""]), osmText(true)])].join("\n"), [r.meta], language, {
      nextCursor, ...(sites.length === 0 ? {} : { note: notFullNote(language, sites), ...(read.conditionNote === undefined ? {} : { conditionNote: read.conditionNote }), ...(read.sid && (read.conditionNote !== undefined || sites.some((p) => p.termsRequired)) ? { registerSources: [SID_REGISTER_ID] } : {}) }),
      structured: { ...(sites.length === 0 ? { place: "place" in where ? where.place : null, kind: kind ?? "any", ...waitingStructured } : { ...parkingStructured(language, where, kind ?? "any", common.free_min !== undefined && !read.unfiltered, r, read.heldBack, at), ...withheldStructured }), ...osmStructured },
    });
  }
  const roadCode = "road" in where ? where.road : "";
  const exits = exitCarParks(exitRead, r.data, common.limit);
  const exitLines = exits === undefined ? [] : ["", ...exitCarParkLines(exits, roadCode, language, new Date())];
  const exitStructured = exits === undefined ? {} : exitCarParksData(exits, language);
  if (exits !== undefined) metas.push(...exits.metas);
  if (r.data.length === 0 && read.note !== undefined) {
    // Sites that wait behind terms are not none: said before all else that is there. No branch below meets such a list, so
    // each of them may say that no site is held.
    return toolResult([...gapLine, parkingBehindTerms(language, where), ...withheld, ...(osm.length === 0 ? [] : ["", osmText(true)]), ...factLines, ...bayLines, ...exitLines].join("\n"), metas, language, {
      ...dated, ...(osm.length === 0 ? {} : { nextCursor }),
      structured: { ...parkingStructured(language, where, kind ?? "any", common.free_min !== undefined, r, read.heldBack, new Date()), ...withheldStructured, ...osmStructured, ...bayStructured, ...gapStructured, ...exitStructured },
    });
  }
  if (r.data.length === 0 && exits !== undefined) {
    return toolResult([noSiteOnRoad(roadCode, language), ...exitLines].join("\n"), metas, language, { ...dated, structured: { place: null, road: roadCode, kind: kind ?? "any", facilities: [], ...exitStructured } });
  }
  if (r.data.length === 0 && osm.length > 0) {
    // No publisher's site there, but OpenStreetMap maps car parks: those are the answer, never "no parking".
    return toolResult([...gapLine, osmText(false), ...factLines, ...bayLines].join("\n"), metas, language, { ...dated, nextCursor, structured: { place: "place" in where ? where.place : null, kind: kind ?? "any", facilities: [], ...osmStructured, ...bayStructured, ...gapStructured } });
  }
  if (r.data.length === 0 && bays.length > 0) {
    const noSite = noneText(language, pick(language, { de: "Parkplätze", en: "car parks", ru: `парковки`, bg: `паркинги`, uk: `парковки`, ro: `parcări`, tr: `otoparklar` }), "place" in where ? searchedLine(where.radiusKm, where.place, language) : undefined);
    return toolResult([...gapLine, noSite, ...bayLines].join("\n"), metas, language, { ...dated, structured: { place: "place" in where ? where.place : null, kind: "any", facilities: [], ...bayStructured, ...gapStructured } });
  }
  if (r.data.length === 0) {
    const facilities = common.facilities !== undefined;
    const freeOnly = common.free_min !== undefined;
    const empty = parkingEmpty(language, where, kind ?? null, facilities, freeOnly);
    if (empty !== null) return gapFirst(empty(r.meta, await publishersOf(ctx, r.meta, kind)), gap, language);
    // A filter emptied the answer. Where nothing at all is held, today's server says so, as it does without the
    // filter (free spaces around a place: no site publishes an occupancy); where sites are held, its sentence
    // counts them by kind and stated facility, which the API does not carry yet.
    const any = await ctx.api.get<T.ParkingSite[]>(op, { ...scope, limit: 1 } as never);
    // One that waits behind terms is held too: that is said beside "none found", for lorry parks are what terms hold back.
    const waiting = (any.meta.terms ?? []).filter((o) => !stated.has(o.accept) && ctx.terms?.stated.has(o.accept) !== true);
    if (any.data.length === 0 && waiting.length === 0) {
      if ("place" in where && freeOnly) return gapFirst(toolResult(parkingNoOccupancy(language, where), [], language, { asOf: r.meta.generatedAt }), gap, language);
      return gapFirst(parkingEmpty(language, where, kind ?? null, false, freeOnly, common.facilities)!(r.meta, await publishersOf(ctx, r.meta, kind)), gap, language);
    }
    const noneFound = noneText(language, pick(language, { de: "Parkplätze", en: "car parks", ru: `парковки`, bg: `паркинги`, uk: `парковки`, ro: `parcări`, tr: `otoparklar` }), "place" in where ? searchedLine(where.radiusKm, where.place, language) : undefined);
    const terms = any.data.length > 0 || (kind !== undefined && kind !== "truck") ? [] : [...new Set(waiting.map((o) => termsAvailable(o, language)))];
    return gapFirst(toolResult([noneFound, ...terms].join("\n"), [r.meta], language, terms.length === 0 ? {} : { structured: { occupancyNote: terms.join("\n") } }), gap, language);
  }
  const now = new Date();
  const lines = [...gapLine, parkingHead(where, language), ...r.data.map((p, i) => parkingLine(p, i, language, now, r.data.length === 1 && osm.length === 0)), ...moreLines, ...withheld, ...(osm.length === 0 ? [] : ["", osmText(true)]), ...factLines, ...bayLines, ...exitLines];
  return toolResult(lines.join("\n"), metas, language, {
    ...dated, nextCursor,
    // A site the SID publishes is the register's toll_collect_sid whether or not its occupancy was given.
    note: notFullNote(language, r.data), ...(read.conditionNote === undefined ? {} : { conditionNote: read.conditionNote }),
    ...(read.sid && (read.conditionNote !== undefined || r.data.some((p) => p.termsRequired)) ? { registerSources: [SID_REGISTER_ID] } : {}),
    structured: { ...parkingStructured(language, where, kind ?? "any", common.free_min !== undefined && !read.unfiltered, r, read.heldBack, now), ...withheldStructured, ...osmStructured, ...bayStructured, ...gapStructured, ...exitStructured },
  });
};

/**
 * find_parking's structured result for the publishers' sites the text lists: each with its figures as the line
 * says them (a stale reading flagged, never as current), and the scope: how many sites, how many publish no
 * occupancy. A road read takes both from the API's meta.scope, counted over every page whatever the limit asks (a
 * motorway holds more lorry parks than one answer may list), and taken as the API counts it: there a report the
 * terms hold back counts as none, so a withheld SID site is one without occupancy. Without a scope they are counted
 * where the read is whole (no next page), and there, unlike the scope, a SID site whose occupancy was withheld is no
 * site without occupancy (it publishes, it was not given). `occupancyWithheld`: the SID's occupancy was not given.
 */
function parkingStructured(language: Language, where: ParkingWhere, kind: string, freeOnly: boolean, r: Envelope<T.ParkingSite[]>, withheld: boolean, now: Date): Record<string, unknown> {
  const whole = r.meta.page?.hasMore !== true;
  const scope = parkingScope(r.meta["scope"]);
  // The API counts a report without a number of free spaces as none; one that states how full the site is, is an occupancy.
  const share = (p: T.ParkingSite): boolean => p.occupancy !== null && p.occupancy.free === null && typeof p.occupancy.percent === "number";
  const counted = scope !== null && !r.data.some(share) ? scope.withoutOccupancy : null;
  const total = scope?.sites ?? r.meta.page?.total ?? (whole ? r.data.length : null);
  return {
    place: "place" in where ? where.place : null, road: "road" in where ? where.road : null, kind, radiusKm: "place" in where ? where.radiusKm : null, onlyWithFreeSpaces: freeOnly,
    facilities: r.data.map((p) => {
      const o = p.occupancy;
      return {
        id: p.id, ...parkingName(p, language), operator: p.operator, kind: p.kind, lat: p.location.lat, lon: p.location.lon,
        distanceM: p.distanceM ?? null, distanceKm: p.distanceM === null || p.distanceM === undefined ? null : Math.round(p.distanceM / 100) / 10,
        spacesFree: o?.free ?? null, spacesTotal: o?.total ?? null, occupancyPercent: o?.percent ?? null, occupancyState: o?.state ?? null, occupancyObservedAt: o?.observedAt ?? null,
        occupancyStale: o?.observedAt === null || o?.observedAt === undefined ? false : isStale(o.observedAt, now), termsRequired: p.termsRequired, ...factsData(p),
        ...(p.forecast === null || p.forecast === undefined || forecastStretches(p.forecast, now).length === 0 ? {} : { publisherForecast: { hours: forecastStretches(p.forecast, now), editionValidFrom: p.forecast.validFrom, source: p.forecast.sourceFamily } }),
      };
    }),
    facilitiesInScope: total, withoutOccupancy: counted ?? (whole ? r.data.filter((p) => !(withheld && p.termsRequired) && !share(p) && (p.occupancy === null || p.occupancy.free === null)).length : null),
    occupancyWithheld: withheld,
  };
}

/** The API's meta.scope where it carries whole counts that agree (no more sites without occupancy than sites), else null. */
function parkingScope(v: unknown): T.ParkingScope | null {
  if (typeof v !== "object" || v === null) return null;
  const { sites, withoutOccupancy } = v as Record<string, unknown>;
  const count = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
  return count(sites) && count(withoutOccupancy) && withoutOccupancy <= sites ? { sites, withoutOccupancy } : null;
}

/**
 * The publishers of the families an empty lorry read looked at, by the source register (listSources), read only
 * where the read names none itself; undefined where it is not needed or the register does not answer.
 */
async function publishersOf(ctx: ToolContext, meta: DataMeta, kind: string | undefined): Promise<ReadonlyMap<string, string> | undefined> {
  if (kind !== "truck" || (meta.attribution ?? []).length > 0 || (meta.freshness ?? []).length === 0) return undefined;
  const rows = await sourceList(ctx.api);
  return rows === undefined ? undefined : new Map(rows.filter((x) => typeof x.publisher === "string" && x.publisher.trim() !== "").map((x) => [x.family, x.publisher.trim()]));
}

/** Today's find_poi words (main packages/mcp/src/tools/find_poi.ts COPY), verbatim. */
const POI_WORDS = {
  de: {
    head: (name: string, where: string): string => `"${name}"${where}:`,
    inTown: (t: string): string => ` in ${t}`,
    around: (t: string, km: number): string => ` im Umkreis von ${km} km um ${t}`,
    from: (km: string, t: string): string => `${km} von ${t}`,
    page: (total: number, a: number, b: number): string => `${total} Treffer, hier ${a}–${b}.`,
    pageNext: (total: number, a: number, b: number): string => `${total} Treffer, hier ${a}–${b} — die nächsten auf der nächsten Seite.`,
    stand: (d: string): string => `Stand der OpenStreetMap-Daten: ${d}`,
    nearest: (a: string, m: number): string => `nächste Adresse ${a} (${m} m)`,
  },
  en: {
    head: (name: string, where: string): string => `"${name}"${where}:`,
    inTown: (t: string): string => ` in ${t}`,
    around: (t: string, km: number): string => ` within ${km} km of ${t}`,
    from: (km: string, t: string): string => `${km} from ${t}`,
    page: (total: number, a: number, b: number): string => `${total} matches, ${a}–${b} shown.`,
    pageNext: (total: number, a: number, b: number): string => `${total} matches, ${a}–${b} shown — the next on the next page.`,
    stand: (d: string): string => `OpenStreetMap data as of ${d}`,
    nearest: (a: string, m: number): string => `nearest address ${a} (${m} m)`,
  }, ru: { head: (name: string, where: string): string => `"${name}"${where}:`, inTown: (t: string): string => ` в ${t}`, around: (t: string, km: number): string => ` в радиусе ${km} км от ${t}`, from: (km: string, t: string): string => `${km} от ${t}`, page: (total: number, a: number, b: number): string => `Совпадений: ${total}, показаны ${a}–${b}.`, pageNext: (total: number, a: number, b: number): string => `Совпадений: ${total}, показаны ${a}–${b} — следующие на следующей странице.`, stand: (d: string): string => `Данные OpenStreetMap по состоянию на ${d}`, nearest: (a: string, m: number): string => `ближайший адрес ${a} (${m} м)`, }, bg: { head: (name: string, where: string): string => `"${name}"${where}:`, inTown: (t: string): string => ` в ${t}`, around: (t: string, km: number): string => ` в радиус от ${km} км около ${t}`, from: (km: string, t: string): string => `${km} от ${t}`, page: (total: number, a: number, b: number): string => `${total} съвпадения, показани ${a}–${b}.`, pageNext: (total: number, a: number, b: number): string => `${total} съвпадения, показани ${a}–${b} — следващите на следващата страница.`, stand: (d: string): string => `Данни от OpenStreetMap към ${d}`, nearest: (a: string, m: number): string => `най-близък адрес ${a} (${m} м)`, }, uk: { head: (name: string, where: string): string => `"${name}"${where}:`, inTown: (t: string): string => ` у ${t}`, around: (t: string, km: number): string => ` у радіусі ${km} км від ${t}`, from: (km: string, t: string): string => `${km} від ${t}`, page: (total: number, a: number, b: number): string => `Збігів: ${total}, показано ${a}–${b}.`, pageNext: (total: number, a: number, b: number): string => `Збігів: ${total}, показано ${a}–${b} — наступні на наступній сторінці.`, stand: (d: string): string => `Дані OpenStreetMap станом на ${d}`, nearest: (a: string, m: number): string => `найближча адреса ${a} (${m} м)`, }, ro: { head: (name: string, where: string): string => `"${name}"${where}:`, inTown: (t: string): string => ` în ${t}`, around: (t: string, km: number): string => ` pe o rază de ${km} km de ${t}`, from: (km: string, t: string): string => `${km} de ${t}`, page: (total: number, a: number, b: number): string => `${total} rezultate, afișate ${a}–${b}.`, pageNext: (total: number, a: number, b: number): string => `${total} rezultate, afișate ${a}–${b} — următoarele pe pagina următoare.`, stand: (d: string): string => `Date OpenStreetMap la ${d}`, nearest: (a: string, m: number): string => `cea mai apropiată adresă ${a} (${m} m)`, }, tr: { head: (name: string, where: string): string => `"${name}"${where}:`, inTown: (t: string): string => ` (${t})`, around: (t: string, km: number): string => ` (${t} çevresinde ${km} km içinde)`, from: (km: string, t: string): string => `${t} noktasına ${km}`, page: (total: number, a: number, b: number): string => `${total} sonuç, ${a}–${b} gösteriliyor.`, pageNext: (total: number, a: number, b: number): string => `${total} sonuç, ${a}–${b} gösteriliyor — sonrakiler bir sonraki sayfada.`, stand: (d: string): string => `OpenStreetMap verileri ${d} itibarıyla`, nearest: (a: string, m: number): string => `en yakın adres ${a} (${m} m)`, },
} as const;

/** What a place of interest is and its own street, for its name. */
function poiNaming(p: T.Poi): Naming {
  return { kind: p.kind, category: p.category, street: addressLine({ street: p.street, number: p.street === null ? null : p.number, postcode: null, place: null }) };
}

/**
 * One object, as today's line says where it is: what it is (never the OSM tag), its address, its distance from the
 * place it is measured from, and its point. The nearest address of an object without one (named as the nearest,
 * with its distance) and its Land (not where the address already ends with it) come from the proposed fields.
 */
export function poiLine(p: T.Poi, i: number, from: string | null, language: Language, whole = false, now: Date = new Date()): string {
  const what = poiCategoryWord(p.category, p.kind ?? "", language);
  const own = addressLine(p) ?? "";
  const near = p.nearestAddress ?? null;
  const address = own !== "" || near === null ? own : POI_WORDS[language].nearest(addressLine(near) ?? "", Math.round(near.distanceM));
  const land = p.landCode === undefined || p.landCode === null ? null : LAENDER()[p.landCode]?.[language] ?? null;
  const landShown = land !== null && address.endsWith(` ${land}`) ? null : land;
  const kmShown = p.distanceM === null ? null : kmText(p.distanceM, language);
  const distance = kmShown === null ? null : from === null ? kmShown : POI_WORDS[language].from(kmShown, from);
  const name = ownName(p);
  // One without a name is called by what it is and by whom, with the street it is near where the address does not say it.
  const nearSaid = own === "" && near !== null && near.street === (p.nearStreet ?? null);
  const called = name === null ? placeName(p, { ...poiNaming(p), streetSaid: p.street !== null || nearSaid }, language)
    : p.brand === null || p.brand === undefined || p.brand === name ? name : `${name} (${p.brand})`;
  const point = `${p.location.lat.toFixed(5)}, ${p.location.lon.toFixed(5)}`;
  const facts = poiFacts(p, whole, language, now);
  return `${i + 1}. ${withRule(called, p, language)} — ${[name === null ? null : what, address === "" ? null : address, landShown, distance, point].filter((x): x is string => x !== null).join(", ")}${facts.length === 0 ? "" : `\n   ${facts.join("; ")}`}`;
}

/**
 * Around a position: the contract's name rank kept (0 the folded name is the asked one, 1 it begins with it,
 * 2 any other or none), the nearest first within a rank, ties in the API's order.
 */
export function poiOrder<X extends { name: string | null; distanceM?: number | null }>(rows: readonly X[], asked: string): X[] {
  const want = normalizeName(asked);
  const tier = (x: X): number => {
    const n = x.name === null ? null : normalizeName(x.name);
    return n === want ? 0 : n?.startsWith(want) === true ? 1 : 2;
  };
  return nearestFirst(rows).map((x) => ({ x, t: tier(x) })).sort((a, b) => a.t - b.t).map((e) => e.x);
}

const findPoi: Handler = async (args, ctx) => {
  const { language } = ctx;
  const w = POI_WORDS[language];
  const radiusKm = num(args["radius_km"]) ?? 10;
  let at: string | undefined;
  let where = "";
  let from: string | null = null;
  const town = str(args["in"])?.trim();
  // Today's order (find_poi.ts): a town given is the scope and `near` is not resolved at all; else the position.
  if (town !== undefined && town !== "") {
    where = w.inTown(town);
    from = town;
  } else if (str(args["near"]) !== undefined || num(args["lat"]) !== undefined) {
    const pos = await position(args, ctx, "near");
    if (isResult(pos)) return pos;
    at = atParam(pos.at);
    const label = pos.label ?? `${pos.at.lat.toFixed(5)}, ${pos.at.lon.toFixed(5)}`;
    where = w.around(label, radiusKm);
    from = pos.label ?? `(${label})`;
  }
  const inTown = town === "" ? undefined : town;
  const r = await ctx.api.get<T.Poi[]>("listPois", { name: str(args["name"]), in: inTown, at, radius_m: at === undefined ? undefined : radiusM(radiusKm), category: str(args["category"]), limit: num(args["limit"]), cursor: str(args["cursor"]), ...asArguments({ radius_m: "radius_km" }) });
  const query = { name: str(args["name"]) ?? null, category: str(args["category"]) ?? null, in: inTown ?? null };
  // An empty page after a cursor is the end of the list, no count of it: found 0 and no total.
  const elsewhere = r.data.length === 0 && inTown !== undefined ? await abroadAnswer(inTown, ctx) : undefined;
  if (elsewhere !== undefined) return elsewhere;
  if (r.data.length === 0) return none(language, [r.meta], pick(language, { de: "Orte", en: "places", ru: `места`, bg: `места`, uk: `місця`, ro: `locuri`, tr: `yerler` }), { ...query, found: 0, ...(str(args["cursor"]) === undefined ? { total: 0 } : {}), results: [] }, at === undefined ? undefined : searchedLine(radiusKm, (from ?? "").replace(/^\((.*)\)$/u, "$1"), language));
  const total = r.meta.page?.total;
  const next = r.meta.page?.nextCursor ?? null;
  // The page's first number is known on the first page only: a cursor's offset is the API's.
  const pageLine = total === undefined || str(args["cursor"]) !== undefined || total <= r.data.length ? null : next === null ? w.page(total, 1, r.data.length) : w.pageNext(total, 1, r.data.length);
  const days = r.data.map((p) => p.dataAsOf).filter((d): d is string => typeof d === "string").sort();
  // Around a position the page keeps the contract's name rank (listPois: the name spelt as asked first, then one
  // that begins with it, then the rest) and is said nearest first within each rank (#294); a distance order
  // across pages is an API need.
  const rows = at === undefined ? r.data : poiOrder(r.data, str(args["name"]) ?? "");
  const unstated = rulesNote(rows.filter((p) => p.kind === "parking"), language);
  const lines = [
    w.head(str(args["name"]) ?? "", where),
    ...rows.map((p, i) => poiLine(p, i, from, language, rows.length === 1 && next === null)),
    ...(unstated === undefined ? [] : [unstated]),
    ...(pageLine === null ? [] : ["", pageLine]),
    ...(days[0] === undefined ? [] : ["", w.stand(days[0])]),
  ];
  // The whole count where the API gives it; else the page, a floor when more pages follow.
  const counted = total === undefined ? (next === null ? { total: rows.length } : { totalAtLeast: rows.length }) : { total };
  const results = rows.map((p) => ({ ...nameData(p, poiNaming(p), language), category: p.category, kind: p.kind, street: p.street, houseNumber: p.number, postcode: p.postcode, place: p.place, distanceM: p.distanceM, lat: p.location.lat, lon: p.location.lon, ...poiData(p) }));
  return toolResult(lines.join("\n"), [r.meta], language, { nextCursor: next, structured: { ...query, found: rows.length, ...counted, results } });
};

/** Today's server's find_address sentences (main packages/mcp/src/tools/find_address.ts, COPY), verbatim. */
const ADDRESS_WORDS = {
  de: { notLoaded: "Für diese Installation sind keine OpenStreetMap-Adressdaten geladen — ich kann nach Orten und Haltestellen suchen, aber nicht nach Hausnummern." },
  en: { notLoaded: "This installation holds no OpenStreetMap address data — I can look up towns and stations, but not house numbers." }, ru: { notLoaded: "Для этой установки не загружены адресные данные OpenStreetMap — я могу искать населённые пункты и остановки, но не номера домов." }, bg: { notLoaded: "За тази инсталация не са заредени адресни данни от OpenStreetMap — мога да търся населени места и спирки, но не и номера на сгради." }, uk: { notLoaded: "Для цієї інсталяції не завантажено адресні дані OpenStreetMap — я можу шукати населені пункти й зупинки, але не номери будинків." }, ro: { notLoaded: "Această instalare nu deține date de adresă OpenStreetMap — pot căuta localități și stații, dar nu numere de casă." }, tr: { notLoaded: "Bu kurulumda OpenStreetMap adres verisi yok — şehirleri ve durakları arayabilirim, ama kapı numaralarını arayamam." },
} as const;

/** A typed address with no town part: no comma before a town and no postcode (the API's q is street and number, then a postcode or a town). */
function noTown(q: string): boolean {
  return looksLikeHouseNumber(q) && !q.includes(",") && !/\b\d{5}\b/u.test(q);
}

const findAddress: Handler = async (args, ctx) => {
  const { language } = ctx;
  const q = str(args["query"]);
  const r = await ctx.api.get<T.AddressData>("listAddresses", { q, limit: num(args["limit"]) }).catch((err: unknown) => {
    // The API refuses a street and number alone (400): said in the person's words, asking for the town, never its generic sentence.
    if (refusesValue(err, "q") && q !== undefined && noTown(q)) return null;
    throw err;
  });
  if (r === null) {
    const typed = q!.trim();
    return toolError(pick(language, { de: `„${typed}“ habe ich als Straße und Hausnummer gelesen — dazu fehlt der Ort oder die Postleitzahl. Bitte mit angeben, z. B. „${typed}, Fulda“.`, en: `I read "${typed}" as a street and house number — the town or postcode is missing. Please add it, e.g. "${typed}, Fulda".`, ru: `«${typed}» я прочитал как улицу и номер дома — не хватает населённого пункта или почтового индекса. Добавьте его, например «${typed}, Fulda».`, bg: `Прочетох „${typed}“ като улица и номер — липсва населеното място или пощенският код. Добавете го, например „${typed}, Fulda“.`, uk: `«${typed}» я прочитав як вулицю й номер будинку — бракує населеного пункту або поштового індексу. Додайте його, наприклад «${typed}, Fulda».`, ro: `Am citit „${typed}” ca stradă și număr — lipsește localitatea sau codul poștal. Adăugați-l, de ex. „${typed}, Fulda”.`, tr: `"${typed}" ifadesini sokak ve kapı numarası olarak okudum — şehir veya posta kodu eksik. Lütfen ekleyin, örn. "${typed}, Fulda".` }), "invalid_input", "place_missing");
  }
  if (r.data.addresses.length === 0) {
    // Today's server first asks whether any address is loaded at all (osmAddressesLoaded): with none, it says so,
    // credits nothing and lists found 0. The contract's coverage names the Länder the addresses cover.
    const cov = await ctx.api.get<T.PlacesCoverageData>("getPlacesCoverage", {});
    if (cov.data.addresses.length === 0) return toolResult(ADDRESS_WORDS[language].notLoaded, [], language, { structured: { found: 0, query: str(args["query"]) } });
    const elsewhere = q === undefined ? undefined : await abroadAnswer(q, ctx);
    if (elsewhere !== undefined) return elsewhere;
    return none(language, [r.meta], pick(language, { de: "Adressen", en: "addresses", ru: `адреса`, bg: `адреси`, uk: `адреси`, ro: `adrese`, tr: `adresler` }));
  }
  return toolResult(addressAnswer(str(args["query"]) ?? "", r.data.addresses, language), [r.meta], language, objectsData(str(args["query"]) ?? "", objectsAt(r.data.addresses), language));
};

/** The official region code the contract's `area` wants: given as one, a region name through listPlaces, or a position through describeLocation. */
async function areaCode(args: Args, ctx: ToolContext): Promise<Pick<Region, "code" | "metas" | "refusal">> {
  return regionOf(args, ctx);
}

/**
 * A warning's own detail the API carries, as today's answer gives it per warning: the level of 4, the DWD's
 * event word, the warn area and its cell, and since when a warning in force holds.
 */
const checkWeatherWarnings: Handler = async (args, ctx) => {
  const { language } = ctx;
  const asked = num(args["lat"]) === undefined || num(args["lon"]) === undefined ? str(args["place"]) : undefined;
  // A Land is asked as a whole: its middle point says nothing of its other places.
  const named = asked === undefined ? undefined : landOf(asked, language);
  if (named !== undefined && !named.town) return landWarnings(named, args, ctx);
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  // The search knows a Land by other names too ("NRW").
  const land = named ?? landOfPlace(pos, language);
  if (land !== undefined && !land.town) return landWarnings(land, args, ctx);
  // Every warning the API holds for now and the look-ahead; the level is applied here, so the ones it
  // hides are counted and said, as today's server says them.
  const r = await ctx.api.get<T.WeatherRiskData>("getWeatherRisk", { at: atParam(pos.at) });
  const minLevel = num(args["min_level"]) ?? MIN_LEVEL;
  const around = aroundText(pos.label, pos.at);
  const { shown, hidden } = byLevel(r.data.warnings, minLevel);
  // "No warning" is an answer only where warnings are given: in Germany. A place with an official key lies in it.
  const place = r.data.warnings.length === 0 && (pos.code === undefined || pos.code === null) ? await whereabouts(pos.at, ctx) : undefined;
  if (place?.lies === "maybe_outside") return toolResult(outsideCoverage(language, around), [place.meta], language, { structured: { place: around, available: false, mayLieOutsideGermany: true } });
  // A city that is a Land: what is in force elsewhere in it, at the level asked.
  if (land !== undefined && shown.length === 0) {
    const whole = await landWarnings(land, args, ctx, true);
    if (whole !== undefined) return whole;
  }
  const notes = isArea(pos.kind) ? [onePointOf(language, pos.name ?? around)] : [];
  const now = new Date();
  // The road-surface forecast beside the warnings, as its own last block; a run older than 24 h is one sentence
  // and credits nothing of it.
  const road = roadForecastAnswer(language, r.data.roadForecast, now);
  const unused = new Set(road.shown ? [] : roadFamilies(r.data.roadForecast));
  const tail = road.text === null ? [] : ["", road.text];
  // The sources of the warnings: the ones the shown ones name and any other feed credited in the same line, else every
  // source of the read but the road forecast's and other domains'.
  const credits = r.meta.attribution ?? [];
  const sources = new Set(shown.flatMap((w) => credits.filter((a) => a.family === w.sourceFamily).map((a) => a.family)));
  const sameLine = new Set(credits.filter((a) => sources.has(a.family)).map((a) => a.text));
  const other = new Set([...roadFamilies(r.data.roadForecast), ...credits.filter((a) => a.domain !== undefined && a.domain !== "weather").map((a) => a.family)]);
  const warned = new Set(credits.filter((a) => (sources.size === 0 ? !other.has(a.family) : sources.has(a.family) || sameLine.has(a.text))).map((a) => a.family));
  const feeds = sources.size > 0 ? sources : new Set((r.meta.freshness ?? []).map((f) => f.family).filter((f) => !other.has(f)));
  // Today's stamp (stampOf): the last fetch of the warnings, and the newest publication shown.
  const newest = shown.map((w) => w.published ?? null).filter((x): x is string => x !== null).sort().at(-1) ?? null;
  const checked = checkedStamp(r.meta, feeds, newest, language, now);
  const doubt: Doubt | undefined = doubtOf(r.meta, feeds, r.data.truncated === true) ?? (place?.lies === "unknown" ? { why: "place" } : undefined);
  const stamp = { ...checked, structured: weatherStructured(around, shown, hidden, minLevel, doubt !== undefined) };
  if (shown.length === 0) return toolResult([...noneShown(language, around, minLevel, doubt, noWarning(language, around, minLevel, hidden), hidden === 0 ? null : belowLevel(language, hidden, minLevel)), ...notes, ...tail].join("\n"), withoutFamilies(asSummary([r.meta], warned), unused), language, stamp);
  // Each warning as today's block; one not yet in force says when it starts, so it is never read as in force now.
  const head = [warningsHead(language, around, shown), ...(doubt === undefined ? [] : [maybeMore(language, doubt)]), ...notes].join("\n");
  const asOf = newest ?? checked?.asOf ?? r.meta.asOf ?? undefined;
  const list = warningsList(language, shown, now, { forecastSlippery: road.anySlippery, budgetChars: VERBATIM_BUDGET_CHARS - head.length - (road.text?.length ?? 0), ...(asOf === undefined ? {} : { asOf }) });
  // A source of warnings is credited only when its words are shown: the issuer's English one only where they are said in it.
  const english = shown.flatMap((w) => (w.english ? [w.english.sourceFamily] : []));
  if (list.mode === "verbatim" && language === "en" && shown.some(hasEnglish)) for (const f of english) sources.add(f);
  else for (const f of english) unused.add(f);
  // Nor another feed under the very line of one that is said.
  if (sources.size > 0) for (const f of warned) if (!sources.has(f)) unused.add(f);
  // The head counts the warnings and names the highest level, and each block words the level, the hazard and the drive:
  // our words, so the summary credit stands in place of the source note, also where the official text is quoted below.
  const metas = withoutFamilies(asSummary([r.meta], warned), unused);
  const body = [head, "", list.text, ...(list.notice === null ? [] : ["", list.notice]), ...tail].join("\n");
  return toolResult(body, metas, language, stamp);
};

/**
 * check_weather_warnings' structured result, from the warnings the text says (shown, highest level first) and the
 * ones the level hid. `degraded`: the warnings' data is old or was read in part, so "no warning" is no all-clear.
 */
function weatherStructured(place: string, shown: readonly T.WeatherWarning[], hidden: number, minLevel: number, degraded: boolean): Record<string, unknown> {
  return {
    place, available: true, degraded,
    lookaheadHours: LOOKAHEAD_HOURS, minLevel, hiddenBelowLevel: hidden, highestLevel: shown[0]?.level ?? null,
    warnings: shown.map((w) => ({
      event: w.event ?? w.headline, headline: w.headline, level: w.level, levelName: w.levelName, hazard: w.hazard,
      validFrom: w.validity.from, validUntil: w.validity.until, inForce: w.inForce ?? null, area: w.area?.name ?? null,
    })),
  };
}

/**
 * The warnings in force in a whole Land, one line an event. The API gives them from level 1 and without those that begin
 * later, and the answer says so. `onlySome`: undefined where none stands at the level asked.
 */
async function landWarnings(land: { code: string; name: string }, args: Args, ctx: ToolContext): Promise<CallToolResult>;
async function landWarnings(land: { code: string; name: string }, args: Args, ctx: ToolContext, onlySome: true): Promise<CallToolResult | undefined>;
async function landWarnings(land: { code: string; name: string }, args: Args, ctx: ToolContext, onlySome = false): Promise<CallToolResult | undefined> {
  const { language } = ctx;
  const { data, meta } = await ctx.api.get<T.StateWarningsData>("listStateWeatherWarnings", { state: land.code });
  const minLevel = num(args["min_level"]) ?? MIN_LEVEL;
  const shown = data.events.filter((e) => e.level >= minLevel);
  const hidden = data.events.length - shown.length;
  if (shown.length === 0 && onlySome) return undefined;
  const now = new Date();
  const families = new Set((meta.attribution ?? []).map((a) => a.family));
  const doubt = doubtOf(meta, families);
  const lines = shown.map((e) => `• ${landEventWords(language, hazardLabel(language, e.event), e, e.until === null ? null : standTime(e.until, language, now))}`);
  const head = shown.length > 0 ? [landHead(language, land.name, shown.length, minLevel), ...(doubt === undefined ? [] : [maybeMore(language, doubt)])]
    : noneShown(language, land.name, minLevel, doubt, landHead(language, land.name, 0, minLevel), null);
  return toolResult([...head, ...lines, ...(hidden === 0 ? [] : [landHidden(language, hidden, minLevel)]), landNote(language)].join("\n"), asSummary([meta], families), language, {
    ...checkedStamp(meta, families, null, language, now),
    structured: {
      place: land.name, state: land.code, available: true, degraded: doubt !== undefined, lookaheadHours: 0, minLevel, hiddenBelowLevel: hidden, highestLevel: shown[0]?.level ?? null,
      warnings: shown.map((e) => ({ event: e.event, level: e.level, notices: e.notices, cells: e.cells, validUntil: e.until, inForce: true, area: land.name })),
    },
  });
}

/** The metas without the credits of families the answer does not show. */
function withoutFamilies(metas: readonly DataMeta[], families: ReadonlySet<string>): DataMeta[] {
  return families.size === 0 ? [...metas] : metas.map((m) => ({ ...m, attribution: (m.attribution ?? []).filter((a) => !families.has(a.family)) }));
}

/**
 * The station a station tool asks about: by its number as given, or the one its name names (stationNamed). `railway`
 * keeps the DB stations only, as today's station facilities check resolves a name (a bus stop of the same name
 * is no station with lifts DB reports); a stop board asks every stop.
 */
async function stationOf(args: Args, ctx: ToolContext, railway = false): Promise<NamedStation> {
  const code = str(args["eva_no"]) ?? str(args["stop_id"]);
  const q = str(args["station"]) ?? str(args["stop"]);
  if (code === undefined && q !== undefined) return stationNamed(q, ctx, railway);
  const r = await ctx.api.get<T.Station[]>("listStations", { code, limit: 1, railway: railway ? "true" : undefined });
  return { station: r.data[0], meta: r.meta };
}

/** Verbatim from today's server (get_departures.ts unknownInTown). */
const STOP_IN_TOWN: Record<Language, (q: string, town: string) => string> = {
  de: (q, town) => `In ${town} finde ich keine Haltestelle "${q}". Bitte den Namen so nennen, wie er am Schild steht — eine gleichnamige Haltestelle in einem anderen Ort nenne ich nicht.`,
  en: (q, town) => `I do not know a stop called "${q}" in ${town}. Please give the name as it appears on the sign — I will not answer with a stop of that name in another town.`, ru: (q, town) => `В ${town} я не знаю остановки "${q}". Назовите имя так, как оно написано на табличке — остановку с таким же названием в другом месте я не назову.`, bg: (q, town) => `В ${town} не познавам спирка "${q}". Посочете името така, както е изписано на табелата — спирка със същото име в друго място няма да посоча.`, uk: (q, town) => `У ${town} я не знаю зупинки "${q}". Назвіть ім'я так, як воно написане на табличці — зупинку з такою самою назвою в іншому місці я не назву.`, ro: (q, town) => `Nu cunosc o stație numită "${q}" în ${town}. Dați numele așa cum apare pe indicator — nu răspund cu o stație cu același nume din altă localitate.`, tr: (q, town) => `${town} içinde "${q}" adlı bir durak bilmiyorum. Lütfen adı tabelada yazdığı gibi verin — başka bir yerdeki aynı adlı durakla yanıt vermem.`,
};

/** How far, how many stops and how many departures each the answer around a place gives, as today's. */
export const NEAR_RADIUS_M = 5000;
export const NEAR_STOPS = 8;
const NEAR_PER_STOP = 4;
const NEAR_WINDOW_MIN = 60;

/**
 * listStopBoards: the API chooses the stops around a position (today's choice, the API's job) and reads their
 * boards in one call. It takes a position only (at), never a place name, so the place is resolved first, as the
 * stops one by one are. Undefined, and the stops read one by one as before, when the API does not offer it (404)
 * or holds no boards for the point (null); any other failure is the API's failure.
 */
async function stopBoards(at: LatLon, args: Args, ctx: ToolContext): Promise<Envelope<NonNullable<T.StopBoards>> | undefined> {
  try {
    const r = await ctx.api.get<T.StopBoards>("listStopBoards", {
      at: atParam(at), radius_m: NEAR_RADIUS_M, limit: NEAR_STOPS, per_stop: NEAR_PER_STOP,
      from: str(args["when"]), ...asArguments({ from: "when" }), duration_min: num(args["duration_min"]) ?? NEAR_WINDOW_MIN, modes: strs(args["modes"]),
    });
    return r.data === null ? undefined : { ...r, data: r.data };
  } catch (err) {
    return orInstead(err);
  }
}

/** Today's answer around a place: the head with the window's end, each stop with its stop_id and departures, the hint. */
function nearAnswer(label: string, stops: readonly { name: string | null; stopId: string; distanceM: number | null | undefined; departures: readonly T.Departure[] | null }[], read: DataMeta[], language: Language, coaches?: Envelope<T.CoachesData>): CallToolResult {
  const now = new Date();
  // Today's window around a place: the next 60 minutes from now, one end for the head and every empty stop.
  const to = timeBeside(new Date(now.getTime() + NEAR_WINDOW_MIN * 60_000).toISOString(), now, language);
  const c = BOARD[language];
  const live = anyLive(stops.flatMap((s) => s.departures ?? []));
  const lines = [c.nearHead(label, NEAR_RADIUS_M / 1000, to)];
  for (const s of stops) {
    const dist = s.distanceM === null || s.distanceM === undefined ? "" : ` (${kmText(s.distanceM, language)})`;
    lines.push(`${stopName(s, language)}${dist} — stop_id ${s.stopId}:`);
    if (s.departures === null) lines.push(`  ${pick(language, { de: "Abfahrten nicht gelesen.", en: "departures not read.", ru: `отправления не прочитаны.`, bg: `заминаващите не са прочетени.`, uk: `відправлення не прочитано.`, ro: `plecările nu au fost citite.`, tr: `kalkışlar okunmadı.` })}`);
    else if (s.departures.length === 0) lines.push(c.nearNone(to));
    else for (const d of s.departures) lines.push(`  ${boardLine(d, live, now, language)}`);
  }
  lines.push(pick(language, { de: "Mehr Abfahrten einer Haltestelle: get_departures mit ihrer stop_id.", en: "More departures of one stop: get_departures with its stop_id.", ru: `Больше отправлений одной остановки: get_departures с её stop_id.`, bg: `Още заминавания от една спирка: get_departures с нейния stop_id.`, uk: `Більше відправлень однієї зупинки: get_departures з її stop_id.`, ro: `Mai multe plecări ale unei stații: get_departures cu stop_id-ul ei.`, tr: `Bir durağın daha fazla kalkışı: durağın stop_id değeriyle get_departures.` }));
  const beside = besideBoards(coaches, stops.flatMap((s) => s.departures ?? []), now, language);
  lines.push(...beside.lines);
  const metas = [...read, ...beside.metas];
  return toolResult(lines.join("\n"), metas, language, { asOf: now.toISOString(), note: c.nearNote(live), ...shareAlikeOf(stops.flatMap((s) => s.departures ?? []), metas, language) });
}

/** The board's share-alike subject, from the realtime sources of its departures. */
function shareAlikeOf(departures: readonly T.Departure[], metas: readonly DataMeta[], language: Language): { shareAlikeSubject?: string } {
  const live = new Set(departures.flatMap((d) => (d.realtimeSource ? [d.realtimeSource] : [])));
  const subject = liveShareAlikeSubject(language, metas.flatMap((m) => m.attribution ?? []), live);
  return subject === undefined ? {} : { shareAlikeSubject: subject };
}

/**
 * The next long-distance coaches around a position, where the API offers them. Undefined where none is near or the
 * read failed: the stops' own boards answer the question without it. Beside one named stop (`stop`) the radius is a
 * walk, only the kinds asked are listed (a coach is a bus, its timetable's train rail), and a later time asked reads
 * none, because the API answers from now on.
 */
async function coachesNear(at: LatLon, ctx: ToolContext, stop?: Args): Promise<Envelope<T.CoachesData> | undefined> {
  const modes = stop === undefined ? undefined : strs(stop["modes"]);
  const asked = (vehicle: string): boolean => modes === undefined || modes.includes(wordOf<string>({ coach: "bus", train: "rail" } satisfies Record<T.CoachVehicle, string>, vehicle) ?? "");
  if (stop !== undefined && (str(stop["when"]) !== undefined || (!asked("coach") && !asked("train")))) return undefined;
  const r = await optionalRead<T.CoachesData>(ctx, "listCoachDepartures", { at: atParam(at), radius_m: stop === undefined ? COACH_RADIUS_M : COACH_STOP_RADIUS_M, limit: COACH_LIMIT });
  return r === undefined ? undefined : { ...r, data: { ...r.data, departures: r.data.departures.filter((d) => asked(d.vehicle)) } };
}

/** The coaches' block and its credit; a train the boards above already list (its line, or another of its names, and planned time) is not said twice, and no row is no credit. */
function besideBoards(coaches: Envelope<T.CoachesData> | undefined, boards: readonly T.Departure[], now: Date, language: Language): { lines: string[]; metas: DataMeta[] } {
  if (coaches === undefined) return { lines: [], metas: [] };
  const listed = new Set(boards.flatMap((d) => [d.line ?? "", ...(d.otherNames ?? [])].map((line) => `${line} ${String(Date.parse(d.plannedAt))}`)));
  const departures = coaches.data.departures.filter((d) => d.vehicle !== "train" || !listed.has(`${d.line} ${String(Date.parse(d.planned))}`));
  return { lines: coachBlock({ ...coaches.data, departures }, now, language), metas: departures.length === 0 ? [] : [coaches.meta] };
}

/** No stop near: said as ever, and the coaches that leave within their wider radius after it. */
function noStops(pt: { label: string }, read: DataMeta, coaches: Envelope<T.CoachesData> | undefined, language: Language): CallToolResult {
  const beside = besideBoards(coaches, [], new Date(), language);
  const searched = [searchedLine(NEAR_RADIUS_M / 1000, pt.label, language), ...beside.lines].join("\n");
  return none(language, [read, ...beside.metas], pick(language, { de: "Haltestellen", en: "stops", ru: `остановки`, bg: `спирки`, uk: `зупинки`, ro: `stații`, tr: `duraklar` }), undefined, searched);
}

/** With a place or a position: the nearest stops (one per stop code) with their next departures, as today's answer. */
async function departuresNear(args: Args, ctx: ToolContext): Promise<CallToolResult> {
  const { language } = ctx;
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const pt = { at: pos.at, label: aroundText(pos.label, pos.at) };
  const [one, coaches] = await Promise.all([stopBoards(pt.at, args, ctx), coachesNear(pt.at, ctx)]);
  if (one !== undefined) {
    if (one.data.stops.length === 0) return noStops(pt, one.meta, coaches, language);
    return nearAnswer(pt.label, one.data.stops, [one.meta], language, coaches);
  }
  const near = await ctx.api.get<T.Station[]>("listStations", { at: atParam(pt.at), radius_m: NEAR_RADIUS_M, limit: 40 });
  const seen = new Set<string>();
  const stops = near.data.filter((s) => { const k = s.stopCode ?? s.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, NEAR_STOPS);
  if (stops.length === 0) return noStops(pt, near.meta, coaches, language);
  // One stop's board that fails is said for that stop; the others still answer.
  const boards = await Promise.allSettled(stops.map((s) => ctx.api.get<T.Board>("listStationDepartures", {
    stationId: s.id, from: str(args["when"]), ...asArguments({ from: "when" }), duration_min: num(args["duration_min"]) ?? NEAR_WINDOW_MIN, modes: strs(args["modes"]), limit: NEAR_PER_STOP,
  })));
  // Only the API's own failure is said per stop; anything else is a fault here and is not hidden.
  for (const b of boards) if (b.status === "rejected" && !(b.reason instanceof ApiError)) throw b.reason;
  if (boards.every((b) => b.status === "rejected")) throw (boards[0] as PromiseRejectedResult).reason;
  const rows = stops.map((s, i) => { const b = boards[i]!; return { name: s.name, stopId: s.id, distanceM: s.distanceM, departures: b.status === "fulfilled" ? b.value.data.departures : null }; });
  const metas = [near.meta, ...boards.flatMap((b) => (b.status === "fulfilled" ? [b.value.meta] : []))];
  return nearAnswer(pt.label, rows, metas, language, coaches);
}

/** The API's own station id ("1:de:11000:900100003"), as the answer around a place prints it as stop_id. */
export const STATION_ID = /^\d+:\S+$/u;

const getDepartures: Handler = async (args, ctx) => {
  const { language } = ctx;
  const refusal = departuresRefusal(args, language);
  if (refusal !== null) return refusal;
  const given = (k: string): boolean => str(args[k]) !== undefined;
  if (!given("stop") && !given("stop_id") && !given("place") && (num(args["lat"]) === undefined || num(args["lon"]) === undefined)) return placeMissing(ctx);
  // A stop named or given by id is searched first; with only a place or a position the search has no
  // q or code to send (the API refuses that), so the stop nearest the position answers.
  const id = str(args["stop_id"]);
  if (id !== undefined && STATION_ID.test(id)) {
    // A station id this tool printed goes straight to its board; no lookup by code.
    const r = await ctx.api.get<T.Board>("listStationDepartures", { stationId: id, from: str(args["when"]), ...asArguments({ from: "when" }), duration_min: num(args["duration_min"]), modes: strs(args["modes"]), limit: num(args["limit"]) })
      .catch(orUnknown);
    if (r === null) return NOT_KNOWN.stop(id, language);
    return boardAnswer(r, [r.meta], language, r.data.station.location ? await coachesNear(r.data.station.location, ctx, args) : undefined);
  }
  // One way in (departuresRefusal): without a stop or stop_id, a place or a position was given.
  if (!given("stop") && !given("stop_id")) return departuresNear(args, ctx);
  const { station, meta: read, refusal: unsure } = await stationOf(args, ctx);
  if (unsure !== undefined) return unsure;
  if (station === undefined) {
    const asked = str(args["stop"]) ?? str(args["stop_id"]);
    if (asked === undefined) return none(language, [read], pick(language, { de: "Haltestellen", en: "stops", ru: `остановки`, bg: `спирки`, uk: `зупинки`, ro: `stații`, tr: `duraklar` }));
    // Today's server reads a town out of the stop's name and says the stop is not in THAT town.
    const town = str(args["stop"]) === undefined ? undefined : (await townIn(asked, ctx))?.name;
    return town === undefined ? NOT_KNOWN.stop(asked, language) : toolError(STOP_IN_TOWN[language](asked, town), "not_found");
  }
  const beside = coachesNear(station.location, ctx, args);
  // Awaited with the board; a fault in it is thrown then, not while the board is still read.
  beside.catch(() => undefined);
  const r = await ctx.api.get<T.Board>("listStationDepartures", { stationId: station.id, from: str(args["when"]), ...asArguments({ from: "when" }), duration_min: num(args["duration_min"]), modes: strs(args["modes"]), limit: num(args["limit"]) });
  const other = r.data.departures.length === 0 ? await modesElsewhere(args, ctx, station) : null;
  return boardAnswer(other ?? r, [read, (other ?? r).meta], language, await beside);
};

/**
 * The asked modes from another stop of the asked name in the same town, when the first stop the search ranks has none
 * (#296 Q90 on prod 2026-12-01: "Leipzig, Hauptbahnhof" with modes tram ranked the DB station "Leipzig Hbf" first, which
 * has no trams, while "Leipzig, Hauptbahnhof (Tram/Bus)" had lines 15, 3 and 11 at 07:30). Read only on that path: modes
 * asked by a stop's name and an empty first board; only a stop within a kilometre of the first is read (a station's tram
 * or bus stop stands beside it; a same-named stop of another town or across the town never answers), the first with a
 * departure answers, else null. The first search stays at one result, so this wider one is read on this path alone.
 */
async function modesElsewhere(args: Args, ctx: ToolContext, first: T.Station): Promise<Envelope<T.Board> | null> {
  const modes = strs(args["modes"]);
  const q = str(args["stop"]);
  if (modes === undefined || modes.length === 0 || q === undefined || str(args["stop_id"]) !== undefined) return null;
  // How many further stops are read and how near they stand; in the function, so they are no static mutants (STATIC_MAX).
  const candidates = 5, besideM = 1000;
  const beside = (c: T.Station): boolean => haversineM(first.location.lat, first.location.lon, c.location.lat, c.location.lon) <= besideM;
  const more = await ctx.api.get<T.Station[]>("listStations", { q, limit: candidates + 1 });
  for (const s of more.data.filter((c) => c.id !== first.id && beside(c)).slice(0, candidates)) {
    const b = await ctx.api.get<T.Board>("listStationDepartures", { stationId: s.id, from: str(args["when"]), ...asArguments({ from: "when" }), duration_min: num(args["duration_min"]), modes, limit: num(args["limit"]) });
    if (b.data.departures.length > 0) return b;
  }
  return null;
}

function boardAnswer(r: Envelope<T.Board>, read: DataMeta[], language: Language, coaches?: Envelope<T.CoachesData>): CallToolResult {
  const now = new Date();
  const { window, departures } = r.data;
  const station = { ...r.data.station, name: stopName(r.data.station, language) };
  const from = timeBeside(window.from, now, language), to = timeBeside(window.until, now, language);
  // Today's board is dated by the call, not by the plan's load time (its asOf: now).
  const asOf = now.toISOString();
  const live = anyLive(departures);
  // Today's note on what the times are and how far the timetable reaches, when the API says its reach.
  const note = boardNote(window, live, language);
  const noted = note === undefined ? {} : { note };
  const beside = besideBoards(coaches, departures, now, language);
  const metas = [...read, ...beside.metas];
  // What the answer does not know stands before what it lists, or finds none of.
  const beyond = beyondTimetable(window, station.name, departures, beside.lines.length > 0, now, language);
  const first = beyond === undefined ? [] : [beyond];
  if (departures.length === 0 && noTimetable(window)) return toolResult([...first, ...beside.lines].join("\n"), metas, language, { asOf, ...noted });
  if (departures.length === 0) {
    return toolResult([...first, pick(language, { de: `Ab ${station.name} fährt zwischen ${from} und ${to} planmäßig nichts ab.`, en: `Nothing is scheduled to leave ${station.name} between ${from} and ${to}.`, ru: `С ${station.name} между ${from} и ${to} по расписанию ничего не отправляется.`, bg: `От ${station.name} между ${from} и ${to} по разписание не заминава нищо.`, uk: `З ${station.name} між ${from} і ${to} за розкладом нічого не відправляється.`, ro: `Nu este programată nicio plecare din ${station.name} între ${from} și ${to}.`, tr: `${station.name} istasyonundan ${from} ile ${to} arasında tarifeli kalkış yok.` }), ...beside.lines].join("\n"), metas, language, { asOf, ...noted });
  }
  const c = BOARD[language];
  const lines = [...first, c.head(station.name, from, to, live), ...departures.map((d) => boardLine(d, live, now, language))];
  const more = (window.matched ?? departures.length) - departures.length;
  if (more > 0) lines.push(c.more(more));
  if (station.stopCode) lines.push(c.stopId(station.stopCode));
  lines.push(...beside.lines);
  return toolResult(lines.join("\n"), metas, language, { asOf, ...noted, ...shareAlikeOf(departures, metas, language) });
}

/** Today's words when a station tool is called with no station at all: ask, never search for nothing. */
const NEED_STATION = (language: Language): CallToolResult => toolError(pick(language, { de: 'Bitte station (Bahnhofsname als Freitext) oder eva_no angeben. Hat die Person keinen Bahnhof genannt, bitte fragen, welchen. Zum Beispiel {"station": "Hannover Hbf"}.', en: 'Give a station name (free text) or an eva_no. If the person named no station, ask which one. For example {"station": "Hannover Hbf"}.', ru: `Укажите station (название вокзала свободным текстом) или eva_no. Если человек не назвал вокзал, спросите какой. Например {"station": "Hannover Hbf"}.`, bg: `Посочете station (име на гарата като свободен текст) или eva_no. Ако човекът не е посочил гара, попитайте коя. Например {"station": "Hannover Hbf"}.`, uk: `Вкажіть station (назву вокзалу довільним текстом) або eva_no. Якщо людина не назвала вокзал, запитайте який. Наприклад {"station": "Hannover Hbf"}.`, ro: `Indicați station (numele gării ca text liber) sau eva_no. Dacă persoana nu a numit o gară, întrebați care. De exemplu {"station": "Hannover Hbf"}.`, tr: `Bir station (serbest metin olarak istasyon adı) veya eva_no verin. Kişi istasyon belirtmediyse hangisi olduğunu sorun. Örneğin {"station": "Hannover Hbf"}.` }), "invalid_input");
const noStation = (args: Args): boolean => str(args["station"]) === undefined && str(args["eva_no"]) === undefined;

/** check_station_facilities' default list length (today's schema). */
const FACILITIES_LIMIT = 20;

const checkStationFacilities: Handler = async (args, ctx) => {
  const { language } = ctx;
  if (noStation(args)) return NEED_STATION(language);
  const { station, meta: read, refusal, settled } = await stationOf(args, ctx, true);
  const facility = str(args["facility"]);
  const kind = facility === "any" ? undefined : facility;
  // Today's default list length, sent so the counts and the list agree on it.
  const limit = num(args["limit"]) ?? FACILITIES_LIMIT;
  if (station === undefined) {
    if (settled) return refusal!;
    const asked = str(args["station"]) ?? str(args["eva_no"]);
    if (asked === undefined) return none(language, [read], pick(language, { de: "Bahnhöfe", en: "stations", ru: `вокзалы`, bg: `гари`, uk: `вокзали`, ro: `gări`, tr: `istasyonlar` }));
    const name = str(args["station"]);
    // No DB station of that name: a stop of it (a tram or U-Bahn stop) is known, and its lifts are read where any are published.
    const any = name === undefined ? undefined : await stationNamed(name, ctx, false);
    const stop = any?.station;
    if (stop === undefined) return refusal ?? any?.refusal ?? NOT_KNOWN.facilityStation(asked, language);
    const own = await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: stop.id, kind, limit, ...asArguments({ kind: "facility" }) })
      .catch(orUnknown);
    if (own !== null && own.data.counts.active + own.data.counts.inactive + own.data.counts.unknown > 0) {
      return toolResult(facilitiesText(language, own.data, kind, limit, [], own.meta.attribution), [own.meta], language, { structured: facilitiesData(language, own.data, limit) });
    }
    return toolError(pick(language, { de: `„${asked}“ kenne ich als Haltestelle, aber nicht als Bahnhof der DB, und für diese Haltestelle wird kein Zustand von Aufzügen und Fahrtreppen veröffentlicht. Ihre stufenfreien Steige, wo erhoben: describe_station.`, en: `I know "${asked}" as a stop, but not as a DB station, and no lift or escalator status is published for this stop. Its step-free platforms, where surveyed: describe_station.`, ru: `«${asked}» мне известна как остановка, но не как вокзал DB, и для этой остановки состояние лифтов и эскалаторов не публикуется. Её платформы без ступеней, где обследованы: describe_station.`, bg: `Познавам „${asked}“ като спирка, но не като гара на DB, и за тази спирка не се публикува състояние на асансьори и ескалатори. Пероните ѝ без стъпала, където са проучени: describe_station.`, uk: `«${asked}» мені відома як зупинка, але не як вокзал DB, і для цієї зупинки стан ліфтів та ескалаторів не публікується. Її платформи без сходинок, де обстежено: describe_station.`, ro: `Cunosc „${asked}” ca stație, dar nu ca gară DB, iar pentru această stație nu se publică starea lifturilor și scărilor rulante. Peroanele ei fără trepte, unde au fost inventariate: describe_station.`, tr: `"${asked}" adını durak olarak biliyorum, ama bir DB istasyonu olarak değil; bu durak için asansör ve yürüyen merdiven durumu yayımlanmıyor. Basamaksız peronları, incelendiği yerlerde: describe_station.` }), "out_of_coverage");
  }
  const r = await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id, kind, limit, ...asArguments({ kind: "facility" }) });
  const d = r.data;
  // None of the asked kind: one more read, on this path only, says what DB does list ("nur 6 Fahrtreppen").
  const empty = d.counts.active + d.counts.inactive + d.counts.unknown === 0;
  const others = kind !== undefined && empty ? await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id, limit: 50 }) : null;
  // Credited as today: the facilities read names its own sources (DB's station data among them); the station
  // lookup only found the id the read is keyed by, and none of its timetable data is said.
  return toolResult(facilitiesText(language, d, kind, limit, others?.data.facilities ?? [], r.meta.attribution), [r.meta, ...(others === null ? [] : [others.meta])], language, { structured: facilitiesData(language, d, limit) });
};

/** Today's DEFAULT_STATION_DEPARTURES (BOARD_MIN_ROWS), the catalogue's default: as many as the station page shows. */
const STATION_DEPARTURES = 10;

/** getStationPage: the page's sections; undefined where the API does not offer it (404) or holds no page (null). */
async function stationPage(stationId: string, stationName: string, departures: number, ctx: ToolContext): Promise<{ data: NonNullable<T.StationPage>; meta: DataMeta } | undefined> {
  try {
    const r = await ctx.api.get<T.ApiStationPage>("getStationPage", { stationId, departures });
    return r.data === null ? undefined : { data: pageFromApi(r.data, stationName), meta: r.meta };
  } catch (err) {
    return orInstead(err);
  }
}

const describeStation: Handler = async (args, ctx) => {
  const { language } = ctx;
  if (noStation(args)) return NEED_STATION(language);
  // The DB station of that name first ("Leipzig Hbf" is the station, not the tram stop in front of it); a stop otherwise.
  const railway = await stationOf(args, ctx, true);
  const { station, meta: found, refusal } = railway.station === undefined && railway.settled === undefined ? await stationOf(args, ctx) : railway;
  if (station === undefined) {
    const unsure = railway.refusal ?? refusal;
    if (unsure !== undefined) return unsure;
    const eva = str(args["eva_no"]);
    const name = str(args["station"]);
    if (eva !== undefined) return NOT_KNOWN.eva(eva, language);
    return name === undefined ? none(language, [found], pick(language, { de: "Bahnhöfe", en: "stations", ru: `вокзалы`, bg: `гари`, uk: `вокзали`, ro: `gări`, tr: `istasyonlar` })) : NOT_KNOWN.station(name, language);
  }
  const n = num(args["departures"]) ?? STATION_DEPARTURES;
  // The API lists at least one departure (getStationPage's minimum is 1): 0 asks for its least, and the board is left out.
  const read = await stationPage(station.id, stopName(station, language, "station"), Math.max(n, 1), ctx);
  const page = read === undefined || n > 0 ? read : { ...read, data: { ...read.data, sections: read.data.sections.filter((s) => s.id !== "departures") } };
  if (page !== undefined) {
    const subject = shareAlikeSubjectOf(page.data, language, page.meta.attribution ?? []);
    return toolResult(stationPageSectionsText(page.data, language, new Date()), [page.meta], language, { ...stationData(page.data, language), ...(subject === undefined ? {} : { shareAlikeSubject: subject }) });
  }
  const [fac, board] = await Promise.all([
    ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id }),
    n > 0 ? ctx.api.get<T.Board>("listStationDepartures", { stationId: station.id, limit: n }) : Promise.resolve(null),
  ]);
  return toolResult(stationPageText(language, station, fac, board), [found, fac.meta, ...(board === null ? [] : [board.meta])], language);
};

const LAT_LON = /^-?\d{1,2}(\.\d+)?,\s*-?\d{1,3}(\.\d+)?$/u;

/**
 * The platform key a watch is opened on (getWatch's `target`), from the person's words the way today's
 * server resolved them (watch_situation.ts, resolvedWatchKey): a place or a weather watch on the place's
 * position, a station on the station the search finds, a region on its official key. A road number, a
 * position, a station id, an official key and a charging site id go through as given.
 */
export async function watchTarget(kind: string, key: string, ctx: ToolContext): Promise<string | CallToolResult> {
  const r = await resolveWatch(kind, key, ctx);
  return isResult(r) ? r : r.target;
}

/** find_charging_station's default radius: the site a place's charger watch takes is one that list would show. */
const CHARGER_RADIUS_KM = 10;

/** A site a charger watch can wait on: its place reports a live status (find_charging_station's "Site id" rule), else its record does. */
function chargerLive(s: T.ChargingSite): boolean {
  return s.place === undefined ? s.summary.availableNow !== null : s.place.status !== null && !s.place.sourceEnded;
}

/**
 * A charger watch on a place waits on the nearest site find_charging_station lists that reports a live
 * status: a site that never reports would make a watch that never fires, so none is opened then.
 */
async function chargerByPlace(key: string, ctx: ToolContext): Promise<{ target: string; resolved?: Resolved } | CallToolResult> {
  const { language } = ctx;
  const pos = await position({ place: key }, ctx);
  if (isResult(pos)) return pos;
  // The finder's read (#292, round Q39 Würzburg: the finder showed three live sites, the watch refused): its place
  // grouping and its limit (the API's default page), where a place's live counts are its status and its watch id is its id, as its "Site id" line says.
  const r = await ctx.api.get<T.ChargingSite[]>("listChargingOptions", { at: atParam(pos.at), radius_m: CHARGER_RADIUS_KM * 1000, group: "place" });
  const label = pos.label ?? key;
  const site = r.data.find(chargerLive);
  if (site === undefined) {
    const reason = r.data.length === 0 ? "no_site_near" : "no_live_site";
    // The page holds the nearest sites; with more beyond it (page.hasMore) the answer says "the n nearest", no total.
    const n = r.data.length;
    const more = r.meta.page?.hasMore === true;
    const known = more
      ? pick(language, { de: `Unter den ${n} nächsten Ladestandorten im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} meldet keiner eine`, en: `Of the ${n} nearest charging sites within ${CHARGER_RADIUS_KM} km of ${label}, none reports`, ru: `Из ${n} ближайших зарядных станций в радиусе ${CHARGER_RADIUS_KM} км от ${label} ни одна не сообщает`, bg: `От ${n}-те най-близки зарядни станции в радиус от ${CHARGER_RADIUS_KM} км около ${label} нито една не съобщава`, uk: `З ${n} найближчих зарядних станцій у радіусі ${CHARGER_RADIUS_KM} км від ${label} жодна не повідомляє`, ro: `Dintre cele ${n} cele mai apropiate stații de încărcare pe o rază de ${CHARGER_RADIUS_KM} km de ${label}, niciuna nu raportează`, tr: `${label} çevresinde ${CHARGER_RADIUS_KM} km içindeki en yakın ${n} şarj istasyonunun hiçbiri bildirmiyor:` })
      : pick(language, { de: `Im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} kenne ich ${n === 1 ? "einen Ladestandort, er meldet keine" : `${n} Ladestandorte, keiner meldet eine`}`, en: `I know ${n === 1 ? "one charging site" : `${n} charging sites`} within ${CHARGER_RADIUS_KM} km of ${label}, and ${n === 1 ? "it does not report" : "none reports"}`, ru: `В радиусе ${CHARGER_RADIUS_KM} км от ${label} мне известно зарядных станций: ${n}, и ${n === 1 ? "она не сообщает" : "ни одна не сообщает"}`, bg: `В радиус от ${CHARGER_RADIUS_KM} км около ${label} познавам ${n === 1 ? "една зарядна станция и тя не съобщава" : `${n} зарядни станции и нито една не съобщава`}`, uk: `У радіусі ${CHARGER_RADIUS_KM} км від ${label} мені відомо зарядних станцій: ${n}, і ${n === 1 ? "вона не повідомляє" : "жодна не повідомляє"}`, ro: `Cunosc ${n === 1 ? "o stație de încărcare" : `${n} ${roDe(n)}stații de încărcare`} pe o rază de ${CHARGER_RADIUS_KM} km de ${label}, iar ${n === 1 ? "ea nu raportează" : "niciuna nu raportează"}`, tr: `${label} çevresinde ${CHARGER_RADIUS_KM} km içinde ${n} şarj istasyonu biliyorum ve ${n === 1 ? "o bildirmiyor:" : "hiçbiri bildirmiyor:"}` });
    const text = r.data.length === 0
      ? pick(language, { de: `Im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} kenne ich keinen Ladestandort, deshalb öffne ich keine Lade-Beobachtung. Bitte einen anderen Ort nennen.`, en: `I know no charging site within ${CHARGER_RADIUS_KM} km of ${label}, so I am not opening a charger watch. Name another place.`, ru: `В радиусе ${CHARGER_RADIUS_KM} км от ${label} мне не известно ни одной зарядной станции, поэтому я не открываю наблюдение за зарядкой. Назовите другое место.`, bg: `В радиус от ${CHARGER_RADIUS_KM} км около ${label} не познавам зарядна станция, затова не отварям наблюдение за зареждане. Посочете друго място.`, uk: `У радіусі ${CHARGER_RADIUS_KM} км від ${label} мені не відома жодна зарядна станція, тому я не відкриваю спостереження за заряджанням. Назвіть інше місце.`, ro: `Nu cunosc nicio stație de încărcare pe o rază de ${CHARGER_RADIUS_KM} km de ${label}, deci nu deschid o urmărire de încărcare. Numiți alt loc.`, tr: `${label} çevresinde ${CHARGER_RADIUS_KM} km içinde hiçbir şarj istasyonu bilmiyorum, bu yüzden şarj izlemesi açmıyorum. Başka bir yer söyleyin.` })
      : pick(language, { de: `${known} Live-Belegung — eine Beobachtung würde nie auslösen, deshalb öffne ich keine. Die Standorte dort zeigt find_charging_station.`, en: `${known} live occupancy — a watch would never fire, so I am not opening one. find_charging_station shows the sites there.`, ru: `${known} занятость в реальном времени — наблюдение никогда бы не сработало, поэтому я его не открываю. Станции там показывает find_charging_station.`, bg: `${known} заетост в реално време — наблюдението никога не би се задействало, затова не го отварям. Станциите там показва find_charging_station.`, uk: `${known} зайнятість у реальному часі — спостереження ніколи б не спрацювало, тому я його не відкриваю. Станції там показує find_charging_station.`, ro: `${known} gradul de ocupare în timp real — o urmărire nu s-ar declanșa niciodată, deci nu o deschid. find_charging_station arată stațiile de acolo.`, tr: `${known} anlık doluluk — izleme hiçbir zaman tetiklenmez, bu yüzden açmıyorum. Oradaki istasyonları find_charging_station gösterir.` });
    return toolResult(text, [r.meta], language, { structured: { watchOpened: false, reason, sites: n, ...(more ? { more: true } : {}) } });
  }
  for (const a of r.meta.attribution ?? []) creditPlace([a]);
  const name = placeName(site, siteNaming(), language);
  const away = kmText(site.distanceM ?? 0, language);
  // The record's whole id (family:key), which the watch is found by; the place's own key alone is not.
  const id = site.id;
  return { target: id, resolved: { from: key, label: name, what: {
    de: `nächster Ladestandort mit Live-Belegung, ${name} (${away} entfernt), Standort-ID ${id}`,
    en: `the nearest charging site with live occupancy, ${name} (${away} away), site id ${id}`, ru: `ближайшая зарядная станция с занятостью в реальном времени, ${name} (в ${away}), ID станции ${id}`, bg: `най-близката зарядна станция със заетост в реално време, ${name} (на ${away}), ID на станцията ${id}`, uk: `найближча зарядна станція із зайнятістю в реальному часі, ${name} (за ${away}), ID станції ${id}`, ro: `cea mai apropiată stație de încărcare cu grad de ocupare în timp real, ${name} (la ${away}), ID stație ${id}`, tr: `anlık doluluk bildiren en yakın şarj istasyonu, ${name} (${away} uzaklıkta), istasyon kimliği ${id}`,
  } } };
}

/** Verbatim from today's server (watch_situation.ts weatherNoCell). */
const WEATHER_NO_CELL: Record<Language, (label: string) => string> = {
  de: (label) => `Für ${label} kenne ich noch keine Warnzelle des DWD — dort wurde bisher keine Warnung geführt —, deshalb öffne ich keine Wetter-Beobachtung, die womöglich nie auslöst. Bitte einen größeren Ort in der Nähe nennen.`,
  en: (label) => `I know no DWD warn cell for ${label} yet — no warning has been held there so far — so I am not opening a weather watch that might never fire. Name a larger town nearby.`, ru: (label) => `Для ${label} мне ещё не известна ячейка предупреждений DWD — там пока не было ни одного предупреждения, — поэтому я не открываю наблюдение за погодой, которое, возможно, никогда не сработает. Назовите более крупный населённый пункт поблизости.`, bg: (label) => `За ${label} още не познавам клетка за предупреждения на DWD — досега там не е имало предупреждение, — затова не отварям наблюдение за времето, което може никога да не се задейства. Посочете по-голямо населено място наблизо.`, uk: (label) => `Для ${label} мені ще не відома комірка попереджень DWD — там поки не було жодного попередження, — тому я не відкриваю спостереження за погодою, яке, можливо, ніколи не спрацює. Назвіть більший населений пункт поблизу.`, ro: (label) => `Nu cunosc încă o celulă de avertizare DWD pentru ${label} — acolo nu a existat până acum nicio avertizare — deci nu deschid o urmărire meteo care s-ar putea să nu se declanșeze niciodată. Numiți un oraș mai mare din apropiere.`, tr: (label) => `${label} için henüz bir DWD uyarı hücresi bilmiyorum — orada şimdiye kadar hiç uyarı olmadı — bu yüzden hiç tetiklenmeyebilecek bir hava izlemesi açmıyorum. Yakındaki daha büyük bir yer söyleyin.`,
};

/**
 * A stop name the stop search does not hold, in watch_situation: today's server reads it with get_departures'
 * resolver (watch_situation.ts stationKey), so the town in the name is found by the same rule (townIn), and the
 * refusal is get_departures' own sentence followed by "no watch was opened".
 */
function notOpenedLines(): Record<Language, string> {
  return { de: "Es wurde keine Beobachtung geöffnet.", en: "No watch was opened.", ru: `Наблюдение не открыто.`, bg: `Не е отворено наблюдение.`, uk: `Спостереження не відкрито.`, ro: `Nu a fost deschisă nicio urmărire.`, tr: `İzleme açılmadı.` };
}

async function stopNotFound(key: string, ctx: ToolContext): Promise<CallToolResult> {
  const town = await townIn(key, ctx);
  return toolError(`${town === undefined ? stopUnknown(key, ctx.language) : STOP_IN_TOWN[ctx.language](key, town.name)} ${notOpenedLines()[ctx.language]}`, "not_found");
}

/** A weather watch on an area with many warn cells: none is opened, and a town is asked for. */
function manyCells(key: string, language: Language): CallToolResult {
  const why = pick(language, {
    de: `„${key}“ ist ein Gebiet mit vielen Warnzellen des DWD, eine Wetter-Beobachtung wartet aber auf eine einzige. Bitte einen Ort darin nennen; was jetzt in einem ganzen Land gilt, zeigt check_weather_warnings.`,
    en: `"${key}" is an area with many DWD warn cells, and a weather watch waits on a single one. Name a town in it; check_weather_warnings shows what is in force now in a whole Land.`,
    ru: `«${key}» — территория со множеством ячеек предупреждений DWD, а наблюдение за погодой ждёт только одну. Назовите город в ней; что действует сейчас во всей земле, показывает check_weather_warnings.`,
    bg: `„${key}“ е територия с много клетки за предупреждения на DWD, а наблюдението за времето следи само една. Посочете град в нея; какво е в сила сега в цялата провинция, показва check_weather_warnings.`,
    uk: `«${key}» — територія з багатьма комірками попереджень DWD, а спостереження за погодою чекає лише на одну. Назвіть місто в ній; що діє зараз у всій землі, показує check_weather_warnings.`,
    ro: `„${key}” este o zonă cu multe celule de avertizare DWD, iar o urmărire meteo așteaptă una singură. Indicați o localitate din ea; ce este în vigoare acum în întregul land arată check_weather_warnings.`,
    tr: `"${key}" birçok DWD uyarı hücresi olan bir bölgedir; hava izlemesi ise tek bir hücreyi bekler. İçinden bir yer adı verin; eyaletin tamamında şu anda neyin geçerli olduğunu check_weather_warnings gösterir.`,
  });
  return toolResult(`${why} ${notOpenedLines()[language]}`, [], language, { structured: { watchOpened: false, reason: "area_of_many_cells" } });
}

function stopResolved(key: string, stop: T.Station): Resolved {
  // One without a name by the id it is watched by.
  const name = ownName(stop) ?? stop.id;
  return { from: key, label: name, what: { de: `Haltestelle ${name}`, en: `the stop ${name}`, ru: `остановка ${name}`, bg: `спирка ${name}`, uk: `зупинка ${name}`, ro: `stația ${name}`, tr: `${name} durağı` } };
}

/** watchTarget, with what a station or a region named in words became, for the answer to say it. */
async function resolveWatch(kind: string, key: string, ctx: ToolContext): Promise<{ target: string; resolved?: Resolved; label?: string } | CallToolResult> {
  if (kind === "road") return { target: key.replace(/\s/g, "").toUpperCase() };
  // A DWD warn cell's id is no place's name: nine digits, as the API takes it.
  if (kind === "weather" && /^\d{9}$/u.test(key.trim())) return { target: key.trim(), label: key.trim() };
  if ((kind === "place" || kind === "weather") && !LAT_LON.test(key)) {
    if (kind === "weather" && landOf(key, ctx.language)?.town === false) return manyCells(key, ctx.language);
    const pos = await position({ place: key }, ctx);
    if (isResult(pos)) return pos;
    // A watch waits on one warn cell: the one in the middle of a Land or a Kreis would be silent about all the others.
    if (kind === "weather" && (pos.kind === "state" || pos.kind === "region" || isKreis(pos))) return manyCells(key, ctx.language);
    return { target: atParam(pos.at), label: pos.label ?? key };
  }
  if (kind === "place" || kind === "weather") return { target: key.replace(/\s/g, "") };
  if (kind === "station" && !/^[\w:-]*\d[\w:-]*$/u.test(key)) {
    const { station: first, refusal } = await stationNamed(key, ctx, false);
    if (first === undefined) return refusal ?? stopNotFound(key, ctx);
    return { target: first.id, resolved: stopResolved(key, first) };
  }
  if (kind === "station") {
    // A code of the outside (DHID, EVA number) is looked up; the API's own id, as a listing gives it ("1:de:14612:28"), stands.
    if (/^\d+:/u.test(key)) return { target: key };
    const { station: coded } = await stationOf({ stop_id: key }, ctx);
    return coded === undefined ? stopNotFound(key, ctx) : { target: coded.id, resolved: stopResolved(key, coded) };
  }
  if (kind === "charger" && !(/\d/u.test(key) && !/\s/u.test(key))) return chargerByPlace(key, ctx);
  if (kind === "region") {
    const { code, metas, refusal } = await areaCode({ region: key }, ctx);
    if (refusal !== undefined) return refusal;
    if (code === undefined) return toolError(pick(ctx.language, { de: `Die Region „${key}“ habe ich nicht gefunden. Es wurde keine Beobachtung geöffnet.`, en: `I could not find the region "${key}". No watch was opened.`, ru: `Регион «${key}» я не нашёл. Наблюдение не открыто.`, bg: `Не намерих региона „${key}“. Не е отворено наблюдение.`, uk: `Регіон «${key}» я не знайшов. Спостереження не відкрито.`, ro: `Nu am găsit regiunea „${key}”. Nu a fost deschisă nicio urmărire.`, tr: `"${key}" bölgesini bulamadım. İzleme açılmadı.` }), "not_found");
    if (/^[0-9]{2,12}$/u.test(key)) return { target: code };
    for (const m of metas) creditPlace(m.attribution ?? []);
    return { target: code, resolved: { from: key, label: key, what: { de: `Region ${key}, AGS ${code}`, en: `the region ${key}, AGS ${code}`, ru: `регион ${key}, AGS ${code}`, bg: `регионът ${key}, AGS ${code}`, uk: `регіон ${key}, AGS ${code}`, ro: `regiunea ${key}, AGS ${code}`, tr: `${key} bölgesi, AGS ${code}` } } };
  }
  return { target: key };
}

/** A site id the API does not hold: one of an earlier answer may be out of use, so the way to a present one is said. */
function chargerIdUnknown(key: string, language: Language): string {
  return pick(language, {
    de: `Einen Ladestandort mit der ID „${key}“ kenne ich nicht. Bitte die Station mit find_charging_station neu suchen und die ID von dort nehmen. Es wurde keine Beobachtung geöffnet.`,
    en: `I know no charging site with the id "${key}". Please search the station again with find_charging_station and take the id from there. No watch was opened.`,
    ru: `Зарядную станцию с ID «${key}» я не знаю. Найдите станцию снова через find_charging_station и возьмите ID оттуда. Наблюдение не открыто.`,
    bg: `Не познавам зарядна станция с ID „${key}“. Потърсете станцията отново с find_charging_station и вземете ID оттам. Не е отворено наблюдение.`,
    uk: `Зарядну станцію з ID «${key}» я не знаю. Знайдіть станцію знову через find_charging_station і візьміть ID звідти. Спостереження не відкрито.`,
    ro: `Nu cunosc nicio stație de încărcare cu ID-ul „${key}”. Căutați din nou stația cu find_charging_station și luați ID-ul de acolo. Nu a fost deschisă nicio urmărire.`,
    tr: `"${key}" kimlikli bir şarj istasyonu bilmiyorum. Lütfen istasyonu find_charging_station ile yeniden arayın ve kimliği oradan alın. İzleme açılmadı.`,
  });
}

const watchSituation: Handler = async (args, ctx) => {
  const { language } = ctx;
  const kind = str(args["kind"]);
  const key = str(args["key"]);
  if (kind === undefined || key === undefined) return toolError(pick(language, { de: "kind und key sind nötig.", en: "kind and key are required.", ru: `нужны kind и key.`, bg: `необходими са kind и key.`, uk: `потрібні kind і key.`, ro: `kind și key sunt obligatorii.`, tr: `kind ve key gerekli.` }), "invalid_input");
  const keyError = watchKeyError(kind, key, args["condition"], language);
  if (keyError !== null) return toolError(keyError, "invalid_input");
  if (ctx.watches.list().length >= MAX_WATCHES) {
    return toolError(pick(language, { de: `Diese Sitzung hat bereits ${MAX_WATCHES} offene Beobachtungen — das Maximum ist ${MAX_WATCHES}. Beende eine mit stop_watch (die Liste steht in viafrei://watches) und versuche es dann noch einmal.`, en: `This session already has ${MAX_WATCHES} open watches — the limit is ${MAX_WATCHES}. End one with stop_watch (viafrei://watches lists them) and try again.`, ru: `В этой сессии уже открыто ${MAX_WATCHES} наблюдений — это максимум. Завершите одно через stop_watch (список в viafrei://watches) и попробуйте снова.`, bg: `Тази сесия вече има ${MAX_WATCHES} отворени наблюдения — максимумът е ${MAX_WATCHES}. Прекратете едно със stop_watch (списъкът е във viafrei://watches) и опитайте отново.`, uk: `У цій сесії вже відкрито ${MAX_WATCHES} спостережень — це максимум. Завершіть одне через stop_watch (список у viafrei://watches) і спробуйте знову.`, ro: `Această sesiune are deja ${MAX_WATCHES} urmăriri deschise — limita este ${MAX_WATCHES}. Încheiați una cu stop_watch (viafrei://watches le listează) și încercați din nou.`, tr: `Bu oturumda zaten ${MAX_WATCHES} açık izleme var — sınır ${MAX_WATCHES}. Birini stop_watch ile sonlandırın (viafrei://watches listeler) ve yeniden deneyin.` }), "limit_reached");
  }
  const resolved = await resolveWatch(kind, key, ctx);
  if (isResult(resolved)) return resolved;
  const target = resolved.target;
  const condition = args["condition"];
  const asked = ctx.api.get<T.WatchData>("getWatch", {
    kind, target, ...asArguments({ target: "key" }), request: str(args["request"]), hours: num(args["hours"]), until: str(args["until"]),
    condition: condition === undefined ? undefined : JSON.stringify(condition),
  });
  // A place with no DWD warn cell: a fact of the data, answered as today's server answers it, not an error.
  const r = kind === "charger" || (kind === "weather" && resolved.label !== undefined)
    ? await asked.catch(orUnknown)
    : await asked;
  if (r === null && kind === "charger") return toolError(chargerIdUnknown(key, language), "not_found");
  if (r === null) return toolResult(WEATHER_NO_CELL[language](resolved.label!), [], language, { structured: { watchOpened: false, reason: "no_warn_cell" } });
  const id = ctx.watches.add({ watchId: r.data.watchId, uri: r.data.uri, kind: r.data.kind, key: r.data.key }, key);
  // A place is said by its name, as it was asked; a station named in words by the station's own name, never its id
  // (stop_watch ends a watch by its uri); every other kind by the key the platform watches.
  const said = r.data.kind === "station" && resolved.resolved !== undefined ? resolved.resolved.label : undefined;
  return watchOpened({
    language, id, kind: r.data.kind, key: r.data.kind === "place" ? key : r.data.key, ...(said === undefined ? {} : { label: said }), condition: r.data.condition, until: r.data.until,
    open: ctx.watches.list().length, note: r.data.note, ...(resolved.resolved === undefined ? {} : { resolved: resolved.resolved }),
  });
};

const stopWatch = stopWatchHandler(watchTarget);

export const HANDLERS: Readonly<Record<string, Handler>> = {
  check_autobahn_traffic: checkAutobahnTraffic,
  find_cheapest_fuel: findCheapestFuel,
  find_fuel_station: findFuelStation,
  find_parking: findParking,
  check_road_status: checkRoadStatus,
  find_roadworks_ahead: findRoadworksAhead,
  find_charging_station: findChargingStation,
  find_hydrogen_station: findHydrogenStation,
  find_speed_cameras: findSpeedCameras,
  find_place: findPlace,
  find_poi: findPoi,
  find_address: findAddress,
  describe_location: describeLocation,
  find_nearby: findNearby,
  find_sharing: findSharing,
  get_driving_rules: getDrivingRules,
  check_transit_disruption: checkTransitDisruption,
  check_weather_warnings: checkWeatherWarnings,
  get_train_departures: getTrainDepartures,
  get_departures: getDepartures,
  check_station_facilities: checkStationFacilities,
  describe_station: describeStation,
  watch_situation: watchSituation,
  stop_watch: stopWatch,
};

/**
 * What the contract lacks for today's behaviour, tool by tool. Kept here so a test can hold the PR body's
 * gap list to the code: each entry names the tool, the case and the operation it needs.
 */
export const GAPS: readonly { tool: string; case: string; needs: string }[] = [
  { tool: "*", case: "answers in the caller's language (language=de|en)", needs: "a language parameter (or Accept-Language) on every operation" },
  { tool: "find_roadworks_ahead", case: "a route from → to", needs: "a route/corridor road-conditions operation" },
  { tool: "watch_situation", case: "notifications when a watch reports (resources/updated)", needs: "a push or since-poll contract for watches" },
];
