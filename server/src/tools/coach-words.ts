/**
 * The long-distance coaches (and the trains of their timetable) beside the stops around a place, from
 * listCoachDepartures: a list of its own, whose timetable is never joined to the stops' boards. The operators are
 * named as the API names them; no operator is known here.
 */
import { stopName } from "./place-name.js";
import type * as T from "../api/types.js";
import { localeOf, type Language } from "../presentation.js";
import { timeBeside } from "./departure-words.js";
import { numberFormat } from "../formatters.js";

/** How far around the place its stops are read, and how many departures are listed. */
export const COACH_RADIUS_M = 5000;
/** Around one named stop: a walk from it. */
export const COACH_STOP_RADIUS_M = 1500;
export const COACH_LIMIT = 5;

function COPY() {
  const minutes = (onTime: string, unit = "min") => (min: number): string => (min > 0 ? `+${min} ${unit}` : min < 0 ? `${min} ${unit}` : onTime);
  return {
    de: {
      head: (n: number, km: string) => `Fernbusse und Fernzüge im Umkreis von ${km} km (${n}):`, coach: "Fernbus", train: "Zug", other: "Fahrt", to: "nach", from: "ab", cancelled: "fällt aus",
      delay: minutes("pünktlich"), expected: "erwartet", timetable: "Fahrplanzeit",
      note: "Buchung und Preise nur beim Betreiber; die Echtzeit ist dessen eigene Prognose.", noRealtime: "Ohne aktuelle Echtzeit des Betreibers: Fahrplanzeiten. Buchung und Preise nur beim Betreiber.",
    },
    en: {
      head: (n: number, km: string) => `Long-distance coaches and trains within ${km} km (${n}):`, coach: "coach", train: "train", other: "service", to: "to", from: "from", cancelled: "cancelled",
      delay: minutes("on time"), expected: "expected", timetable: "timetable time",
      note: "Booking and fares only with the operator; the realtime is its own prediction.", noRealtime: "No current realtime from the operator: timetable times. Booking and fares only with the operator.",
    },
    ru: {
      head: (n: number, km: string) => `Междугородние автобусы и поезда в радиусе ${km} км (${n}):`, coach: "междугородний автобус", train: "поезд", other: "рейс", to: "до", from: "от", cancelled: "отменён",
      delay: minutes("вовремя", "мин"), expected: "ожидается", timetable: "время по расписанию",
      note: "Бронирование и цены — только у перевозчика; данные реального времени — его собственный прогноз.", noRealtime: "Нет текущих данных реального времени от перевозчика: время по расписанию. Бронирование и цены — только у перевозчика.",
    },
    bg: {
      head: (n: number, km: string) => `Междуградски автобуси и влакове в радиус от ${km} км (${n}):`, coach: "междуградски автобус", train: "влак", other: "курс", to: "до", from: "от", cancelled: "отменен",
      delay: minutes("навреме", "мин"), expected: "очаква се", timetable: "час по разписание",
      note: "Резервации и цени само при превозвача; данните в реално време са негова собствена прогноза.", noRealtime: "Няма актуални данни в реално време от превозвача: часове по разписание. Резервации и цени само при превозвача.",
    },
    uk: {
      head: (n: number, km: string) => `Міжміські автобуси й потяги в радіусі ${km} км (${n}):`, coach: "міжміський автобус", train: "потяг", other: "рейс", to: "до", from: "від", cancelled: "скасовано",
      delay: minutes("вчасно", "хв"), expected: "очікується", timetable: "час за розкладом",
      note: "Бронювання й ціни — лише в перевізника; дані реального часу — його власний прогноз.", noRealtime: "Немає поточних даних реального часу від перевізника: час за розкладом. Бронювання й ціни — лише в перевізника.",
    },
    ro: {
      head: (n: number, km: string) => `Autocare și trenuri de lungă distanță pe o rază de ${km} km (${n}):`, coach: "autocar", train: "tren", other: "cursă", to: "spre", from: "din", cancelled: "anulat",
      delay: minutes("la timp"), expected: "așteptat", timetable: "oră din orar",
      note: "Rezervări și tarife doar la operator; datele în timp real sunt prognoza proprie a acestuia.", noRealtime: "Fără date curente în timp real de la operator: orele din orar. Rezervări și tarife doar la operator.",
    },
    tr: {
      head: (n: number, km: string) => `${km} km yarıçapta şehirlerarası otobüs ve trenler (${n}):`, coach: "şehirlerarası otobüs", train: "tren", other: "sefer", to: "varış", from: "kalkış", cancelled: "iptal",
      delay: minutes("zamanında", "dk"), expected: "beklenen", timetable: "tarife saati",
      note: "Rezervasyon ve fiyatlar yalnızca işletmecide; anlık veriler işletmecinin kendi tahminidir.", noRealtime: "İşletmeciden güncel anlık veri yok: tarife saatleri. Rezervasyon ve fiyatlar yalnızca işletmecide.",
    },
  } as const;
}

/** One departure: the time, the vehicle with its line and operator, where it goes, its stop with the distance, then its state. */
export function coachLine(d: T.CoachDeparture, live: boolean, now: Date, language: Language): string {
  const c = COPY()[language];
  const vehicle = [d.vehicle === "coach" ? c.coach : d.vehicle === "train" ? c.train : c.other, d.line, d.operator === null ? "" : `(${d.operator})`].filter((x) => x !== "").join(" ");
  const where = d.destination === null ? "" : ` ${c.to} ${d.destination}`;
  const state = d.cancelled
    ? ` — ${c.cancelled}`
    : d.delayMinutes !== null && d.expected !== null
      ? ` — ${c.delay(d.delayMinutes)}${d.delayMinutes === 0 ? "" : ` (${c.expected} ${timeBeside(d.expected, now, language)})`}`
      : live ? ` — ${c.timetable}` : "";
  return `- ${timeBeside(d.planned, now, language)} ${vehicle}${where}, ${c.from} ${stopName(d.stop, language)} (${d.stop.distanceM} m)${state}`;
}

/** The block: nothing where no such departure is near, which is no claim that no coach stops there. */
export function coachBlock(data: Pick<T.CoachesData, "radiusM" | "departures"> | undefined, now: Date, language: Language): string[] {
  if (data === undefined || data.departures.length === 0) return [];
  const c = COPY()[language];
  const live = data.departures.some((d) => d.predictedAt !== null);
  const km = numberFormat(localeOf(language)).format(data.radiusM / 1000);
  return [c.head(data.departures.length, km), ...data.departures.map((d) => coachLine(d, live, now, language)), live ? c.note : c.noRealtime];
}
