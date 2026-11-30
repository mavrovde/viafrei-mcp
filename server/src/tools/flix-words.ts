/**
 * The FlixBus/FlixTrain block beside the stops around a place, in today's server's words
 * (its COPY and flixLine), from the proposed StopBoards.longDistance.
 */
import type * as T from "../api/types.js";
import { localeOf, type Language } from "../presentation.js";
import { timeBeside } from "./departure-words.js";

/** Verbatim from today's server (its FlixBus/FlixTrain COPY). */
function COPY() {
  return {
  de: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain im Umkreis von ${new Intl.NumberFormat(localeOf("de")).format(m / 1000)} km (${n}):`,
    coach: "Fernbus", train: "FlixTrain", to: "nach", from: "ab", cancelled: "fällt aus",
    delay: (min: number): string => (min > 0 ? `+${min} min` : min < 0 ? `${min} min` : "pünktlich"),
    expected: "erwartet", timetable: "Fahrplanzeit",
    note: "Buchung und Preise nur bei FlixBus selbst; die Echtzeit ist FlixBus' eigene Prognose.",
    noRealtime: "Ohne aktuelle Echtzeit von FlixBus: Fahrplanzeiten.",
  },
  en: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain within ${new Intl.NumberFormat(localeOf("en")).format(m / 1000)} km (${n}):`,
    coach: "coach", train: "FlixTrain", to: "to", from: "from", cancelled: "cancelled",
    delay: (min: number): string => (min > 0 ? `+${min} min` : min < 0 ? `${min} min` : "on time"),
    expected: "expected", timetable: "timetable time",
    note: "Booking and fares only with FlixBus itself; the realtime is FlixBus' own prediction.",
    noRealtime: "No current realtime from FlixBus: timetable times.",
  },
  ru: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain в радиусе ${new Intl.NumberFormat(localeOf("ru")).format(m / 1000)} км (${n}):`,
    coach: "междугородний автобус", train: "FlixTrain", to: "до", from: "от", cancelled: "отменён",
    delay: (min: number): string => (min > 0 ? `+${min} мин` : min < 0 ? `${min} мин` : "вовремя"),
    expected: "ожидается", timetable: "время по расписанию",
    note: "Бронирование и цены — только у самого FlixBus; данные реального времени — собственный прогноз FlixBus.",
    noRealtime: "Нет текущих данных реального времени от FlixBus: время по расписанию.",
  },
  bg: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain в радиус от ${new Intl.NumberFormat(localeOf("bg")).format(m / 1000)} км (${n}):`,
    coach: "междуградски автобус", train: "FlixTrain", to: "за", from: "от", cancelled: "отменен",
    delay: (min: number): string => (min > 0 ? `+${min} мин` : min < 0 ? `${min} мин` : "навреме"),
    expected: "очаквано", timetable: "час по разписание",
    note: "Резервации и цени само при самия FlixBus; данните в реално време са собствената прогноза на FlixBus.",
    noRealtime: "Няма актуални данни в реално време от FlixBus: часове по разписание.",
  },
  uk: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain у радіусі ${new Intl.NumberFormat(localeOf("uk")).format(m / 1000)} км (${n}):`,
    coach: "міжміський автобус", train: "FlixTrain", to: "до", from: "від", cancelled: "скасовано",
    delay: (min: number): string => (min > 0 ? `+${min} хв` : min < 0 ? `${min} хв` : "вчасно"),
    expected: "очікується", timetable: "час за розкладом",
    note: "Бронювання й ціни — лише в самого FlixBus; дані реального часу — власний прогноз FlixBus.",
    noRealtime: "Немає поточних даних реального часу від FlixBus: час за розкладом.",
  },
  ro: {
    head: (n: number, m: number): string => `FlixBus/FlixTrain pe o rază de ${new Intl.NumberFormat(localeOf("ro")).format(m / 1000)} km (${n}):`,
    coach: "autocar", train: "FlixTrain", to: "spre", from: "din", cancelled: "anulat",
    delay: (min: number): string => (min > 0 ? `+${min} min` : min < 0 ? `${min} min` : "la timp"),
    expected: "estimat", timetable: "ora din orar",
    note: "Rezervări și tarife doar la FlixBus; datele în timp real sunt prognoza proprie a FlixBus.",
    noRealtime: "Fără date curente în timp real de la FlixBus: orele din orar.",
  },
  tr: {
    head: (n: number, m: number): string => `${new Intl.NumberFormat(localeOf("tr")).format(m / 1000)} km yarıçapta FlixBus/FlixTrain (${n}):`,
    coach: "şehirlerarası otobüs", train: "FlixTrain", to: "→", from: "durak:", cancelled: "iptal",
    delay: (min: number): string => (min > 0 ? `+${min} dk` : min < 0 ? `${min} dk` : "zamanında"),
    expected: "beklenen", timetable: "tarife saati",
    note: "Rezervasyon ve fiyatlar yalnızca FlixBus'ta; anlık veriler FlixBus'ın kendi tahminidir.",
    noRealtime: "FlixBus'tan güncel anlık veri yok: tarife saatleri.",
  },
} as const;
}

/** Today's flixLine: time, vehicle with its line, destination, stop with its distance, then the state. */
export function flixLine(d: T.LongDistanceDeparture, live: boolean, now: Date, language: Language): string {
  const c = COPY()[language];
  const vehicle = d.mode === "train" ? c.train : `${c.coach}${d.line === "" ? "" : ` ${d.line}`}`;
  const where = d.destination === null ? "" : ` ${c.to} ${d.destination}`;
  const state = d.cancelled
    ? ` — ${c.cancelled}`
    : d.delayMin !== null && d.expectedAt !== null
      ? ` — ${c.delay(d.delayMin)}${d.delayMin === 0 ? "" : ` (${c.expected} ${timeBeside(d.expectedAt, now, language)})`}`
      : live ? ` — ${c.timetable}` : "";
  return `- ${timeBeside(d.at, now, language)} ${vehicle}${where}, ${c.from} ${d.stop.name} (${d.stop.distanceM} m)${state}`;
}

/** Today's block: nothing where no Flix departure is near (no claim that no coach stops there). */
export function flixBlock(block: T.LongDistance | null | undefined, now: Date, language: Language): string[] {
  if (block === null || block === undefined || block.departures.length === 0) return [];
  const c = COPY()[language];
  return [c.head(block.departures.length, block.radiusM), ...block.departures.map((d) => flixLine(d, block.realtime, now, language)), block.realtime ? c.note : `${c.noRealtime} ${c.note}`];
}
