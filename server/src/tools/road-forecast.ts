/**
 * The DWD road-surface forecast beside a weather answer, as today's server words it (its road-weather lines
 * and the road-weather selection rules): per
 * station the hour for now, the first slippery hour (class 3 and above) inside the next 24 hours, a caution when
 * the run is more than 4 hours old, and no forecast at all, only a sentence, when it is more than 24 hours old.
 *
 * The API (data.roadForecast) gives the nearest 3 stations within 25 km, nearest first, with their hours from 60
 * minutes before the answer to 24 hours after it; this file only selects and words. The disclaimer the forecast
 * is shown under is the API's own condition note (meta.notes), shown verbatim by toolResult.
 */
import { nameUnknown, ownName } from "./place-name.js";
import type * as T from "../api/types.js";
import { standTime, type Language, type Words, pick } from "../presentation.js";
import { kmText } from "./nearby.js";

export const ROAD_FORECAST_LOOKAHEAD_H = 24;
export const RUN_STALE_MS = 4 * 3_600_000;
export const RUN_UNAVAILABLE_MS = 24 * 3_600_000;
export const SLIPPERY_FROM = 3;

function CLASS_WORDS(): Readonly<Record<number, Words>> {
  return {
  1: { de: "trocken", en: "dry", ru: `сухо`, bg: `сухо`, uk: `сухо`, ro: `uscat`, tr: `kuru` },
  2: { de: "feucht", en: "damp", ru: `влажно`, bg: `влажно`, uk: `волого`, ro: `umed`, tr: `nemli` },
  3: { de: "Schnee", en: "snow", ru: `снег`, bg: `сняг`, uk: `сніг`, ro: `zăpadă`, tr: `kar` },
  4: { de: "Reif", en: "hoar frost", ru: `иней`, bg: `скреж`, uk: `іній`, ro: `chiciură`, tr: `kırağı` },
  5: { de: "überfrierende Nässe", en: "freezing wet surface", ru: `замерзающая влага`, bg: `замръзваща влага`, uk: `вода, що замерзає`, ro: `suprafață udă care îngheață`, tr: `donan ıslak zemin` },
  6: { de: "Glatteis", en: "glaze ice", ru: `гололёд`, bg: `поледица`, uk: `ожеледиця`, ro: `polei`, tr: `buzlanma` },
};
}

type Hour = T.RoadForecastHour;
export type StationForecast = { station: T.RoadForecastStation; next: Hour | null; firstSlippery: Hour | null; lastValidAt: string };

/** Today's slot rule: an hour is not over while its valid time is not before the request's minute. */
const slotNotOver = (validAt: string, now: Date): boolean => new Date(validAt).getTime() >= Math.floor(now.getTime() / 60_000) * 60_000;

/** Per station with hours: the hour for now, the first slippery hour, the last hour held (today's selectStationForecasts). */
export function selectStations(stations: readonly T.RoadForecastStation[], now: Date): StationForecast[] {
  const until = now.getTime() + ROAD_FORECAST_LOOKAHEAD_H * 3_600_000;
  return stations.flatMap((station) => {
    const hours = [...station.hours].filter((h) => new Date(h.validAt).getTime() <= until).sort((a, b) => Date.parse(a.validAt) - Date.parse(b.validAt));
    const last = hours.at(-1);
    if (last === undefined) return [];
    const upcoming = hours.filter((h) => slotNotOver(h.validAt, now));
    return [{ station, next: upcoming[0] ?? null, firstSlippery: upcoming.find((h) => h.roadCondition !== null && h.roadCondition >= SLIPPERY_FROM) ?? null, lastValidAt: last.validAt }];
  }).sort((a, b) => a.station.distanceM - b.station.distanceM);
}

export function roadForecastUnavailableLine(language: Language): string {
  return pick(language, { de: "Straßenwetter-Prognose des DWD derzeit nicht verfügbar: Der letzte vorliegende Prognoselauf ist älter als 24 Stunden.", en: "DWD road-surface forecast currently unavailable: the latest forecast run held is more than 24 hours old.", ru: `Прогноз состояния дорожного покрытия DWD сейчас недоступен: последний имеющийся расчёт прогноза старше 24 часов.`, bg: `Прогнозата на DWD за пътната настилка в момента не е налична: последното налично изчисление е по-старо от 24 часа.`, uk: `Прогноз стану дорожнього покриття DWD зараз недоступний: останній наявний розрахунок прогнозу старший за 24 години.`, ro: `Prognoza DWD pentru carosabil nu este disponibilă acum: ultima rulare de prognoză deținută are peste 24 de ore.`, tr: `DWD yol yüzeyi tahmini şu anda kullanılamıyor: elimizdeki son tahmin çalışması 24 saatten eski.` });
}

function classWord(language: Language, rc: number | null): string {
  if (rc === null) return pick(language, { de: "Zustand nicht angegeben", en: "condition not given", ru: `состояние не указано`, bg: `състоянието не е посочено`, uk: `стан не вказано`, ro: `stare neindicată`, tr: `durum belirtilmemiş` });
  const w = CLASS_WORDS()[rc];
  if (w === undefined) return pick(language, { de: `Klasse ${rc}`, en: `class ${rc}`, ru: `класс ${rc}`, bg: `клас ${rc}`, uk: `клас ${rc}`, ro: `clasa ${rc}`, tr: `sınıf ${rc}` });
  return pick(language, { de: w.de, en: w.en, ru: w[language], bg: w[language], uk: w[language], ro: w[language], tr: w[language] });
}

function temp(language: Language, ts: number | null): string {
  if (ts === null) return pick(language, { de: "Fahrbahntemperatur nicht angegeben", en: "road-surface temperature not given", ru: `температура покрытия не указана`, bg: `температурата на настилката не е посочена`, uk: `температуру покриття не вказано`, ro: `temperatura carosabilului neindicată`, tr: `yol yüzeyi sıcaklığı belirtilmemiş` });
  const v = (Math.round(ts * 10) / 10).toFixed(1).replace("-", "−");
  return pick(language, { de: `Fahrbahn ${v.replace(".", ",")} °C`, en: `road surface ${v} °C`, ru: `покрытие ${v.replace(".", ",")} °C`, bg: `настилка ${v.replace(".", ",")} °C`, uk: `покриття ${v.replace(".", ",")} °C`, ro: `carosabil ${v.replace(".", ",")} °C`, tr: `yol yüzeyi ${v.replace(".", ",")} °C` });
}

const segmentWord = (language: Language, s: number | null): string | null =>
  s === 2 ? (pick(language, { de: "Brücke", en: "bridge", ru: `мост`, bg: `мост`, uk: `міст`, ro: `pod`, tr: `köprü` })) : s === 1 ? (pick(language, { de: "freie Strecke", en: "open road", ru: `открытый участок`, bg: `открит участък`, uk: `відкрита ділянка`, ro: `drum deschis`, tr: `açık yol` })) : null;

function stationLine(language: Language, s: StationForecast, now: Date): string {
  const seg = segmentWord(language, s.station.segmentType);
  const where = `${ownName(s.station) ?? nameUnknown(language)} (${seg === null ? "" : `${seg}, `}${kmText(s.station.distanceM, language)})`;
  const at = (iso: string): string => standTime(iso, language, now);
  if (s.next === null) {
    return pick(language, { de: `- Station ${where} — keine aktuelle Prognose: die letzte Prognosestunde dieses Laufs (${at(s.lastValidAt)}) ist vorbei.`, en: `- Station ${where} — no current forecast: this run's last forecast hour (${at(s.lastValidAt)}) has passed.`, ru: `- Станция ${where} — нет актуального прогноза: последний час прогноза этого расчёта (${at(s.lastValidAt)}) прошёл.`, bg: `- Станция ${where} — няма актуална прогноза: последният прогнозен час на това изчисление (${at(s.lastValidAt)}) е минал.`, uk: `- Станція ${where} — немає актуального прогнозу: остання година прогнозу цього розрахунку (${at(s.lastValidAt)}) минула.`, ro: `- Stația ${where} — nicio prognoză actuală: ultima oră de prognoză a acestei rulări (${at(s.lastValidAt)}) a trecut.`, tr: `- İstasyon ${where} — güncel tahmin yok: bu çalışmanın son tahmin saati (${at(s.lastValidAt)}) geçti.` });
  }
  const nextText = `${at(s.next.validAt)}: ${classWord(language, s.next.roadCondition)}, ${temp(language, s.next.surfaceTempC)}`;
  const until = new Date(now.getTime() + ROAD_FORECAST_LOOKAHEAD_H * 3_600_000).toISOString();
  const slip = s.firstSlippery;
  const slipText = slip === null
    ? pick(language, { de: `bis ${at(until)} keine Glätte-Klasse prognostiziert`, en: `no slippery class forecast until ${at(until)}`, ru: `до ${at(until)} класс скользкости не прогнозируется`, bg: `до ${at(until)} не се прогнозира клас хлъзгавост`, uk: `до ${at(until)} клас слизькості не прогнозується`, ro: `nicio clasă de alunecare prognozată până la ${at(until)}`, tr: `${at(until)} saatine kadar kaygan zemin sınıfı tahmin edilmiyor` })
    : pick(language, { de: `Prognose: Glätte-Klasse ab ${at(slip.validAt)} — ${classWord("de", slip.roadCondition)}, ${temp("de", slip.surfaceTempC)}`, en: `forecast: slippery class from ${at(slip.validAt)} — ${classWord("en", slip.roadCondition)}, ${temp("en", slip.surfaceTempC)}`, ru: `прогноз: класс скользкости с ${at(slip.validAt)} — ${classWord(language, slip.roadCondition)}, ${temp(language, slip.surfaceTempC)}`, bg: `прогноза: клас хлъзгавост от ${at(slip.validAt)} — ${classWord(language, slip.roadCondition)}, ${temp(language, slip.surfaceTempC)}`, uk: `прогноз: клас слизькості з ${at(slip.validAt)} — ${classWord(language, slip.roadCondition)}, ${temp(language, slip.surfaceTempC)}`, ro: `prognoză: clasă de alunecare de la ${at(slip.validAt)} — ${classWord(language, slip.roadCondition)}, ${temp(language, slip.surfaceTempC)}`, tr: `tahmin: ${at(slip.validAt)} itibarıyla kaygan zemin sınıfı — ${classWord(language, slip.roadCondition)}, ${temp(language, slip.surfaceTempC)}` });
  return pick(language, { de: `- Station ${where} — Prognose ${nextText}; ${slipText}.`, en: `- Station ${where} — forecast ${nextText}; ${slipText}.`, ru: `- Станция ${where} — прогноз ${nextText}; ${slipText}.`, bg: `- Станция ${where} — прогноза ${nextText}; ${slipText}.`, uk: `- Станція ${where} — прогноз ${nextText}; ${slipText}.`, ro: `- Stația ${where} — prognoză ${nextText}; ${slipText}.`, tr: `- İstasyon ${where} — tahmin ${nextText}; ${slipText}.` });
}

/** What the answer says of the road surface: the block, the unavailable sentence, or nothing; and whether a station forecasts slipperiness. */
export type RoadAnswer = { text: string | null; shown: boolean; anySlippery: boolean };

export function roadForecastAnswer(language: Language, stations: readonly T.RoadForecastStation[] | undefined, now: Date): RoadAnswer {
  const picked = selectStations(stations ?? [], now);
  // Today reads the run of the nearest station's first hour.
  const runAt = picked[0]?.station.hours.slice().sort((a, b) => Date.parse(a.validAt) - Date.parse(b.validAt))[0]?.runAt;
  if (runAt === undefined) return { text: null, shown: false, anySlippery: false };
  const age = now.getTime() - Date.parse(runAt);
  if (age > RUN_UNAVAILABLE_MS) return { text: roadForecastUnavailableLine(language), shown: false, anySlippery: false };
  const run = standTime(runAt, language, now);
  const anySlippery = picked.some((s) => s.firstSlippery !== null);
  const caution = age <= RUN_STALE_MS ? ""
    : pick(language, { de: `Achtung, nicht aktuell: Dieser Prognoselauf (${run}) ist älter als ${RUN_STALE_MS / 3_600_000} Stunden. `, en: `Caution, not current: this forecast run (${run}) is more than ${RUN_STALE_MS / 3_600_000} hours old. `, ru: `Внимание, не актуально: этот расчёт прогноза (${run}) старше ${RUN_STALE_MS / 3_600_000} часов. `, bg: `Внимание, не е актуално: това изчисление на прогнозата (${run}) е по-старо от ${RUN_STALE_MS / 3_600_000} часа. `, uk: `Увага, не актуально: цей розрахунок прогнозу (${run}) старший за ${RUN_STALE_MS / 3_600_000} годин. `, ro: `Atenție, neactual: această rulare de prognoză (${run}) are peste ${RUN_STALE_MS / 3_600_000} ore. `, tr: `Dikkat, güncel değil: bu tahmin çalışması (${run}) ${RUN_STALE_MS / 3_600_000} saatten eski. ` });
  const head = caution + (pick(language, { de: `Straßenwetter-Prognose des DWD für die nächsten Straßenwetterstationen (Modellvorhersage SWSMOS/METRo, Lauf ${run} — keine Messung und keine amtliche Warnung):`, en: `DWD road-surface forecast for the nearest road-weather stations (SWSMOS/METRo model forecast, run ${run} — not a measurement and not an official warning):`, ru: `Прогноз состояния дорожного покрытия DWD для ближайших дорожных метеостанций (модельный прогноз SWSMOS/METRo, расчёт ${run} — не измерение и не официальное предупреждение):`, bg: `Прогноза на DWD за пътната настилка за най-близките пътни метеостанции (моделна прогноза SWSMOS/METRo, изчисление ${run} — не е измерване и не е официално предупреждение):`, uk: `Прогноз стану дорожнього покриття DWD для найближчих дорожніх метеостанцій (модельний прогноз SWSMOS/METRo, розрахунок ${run} — не вимірювання й не офіційне попередження):`, ro: `Prognoza DWD pentru carosabil la cele mai apropiate stații meteo rutiere (prognoză de model SWSMOS/METRo, rularea ${run} — nu o măsurătoare și nu o avertizare oficială):`, tr: `En yakın yol hava durumu istasyonları için DWD yol yüzeyi tahmini (SWSMOS/METRo model tahmini, çalışma ${run} — ölçüm değildir, resmî uyarı değildir):` }));
  const lines = [head, ...picked.map((s) => stationLine(language, s, now))];
  if (anySlippery) {
    lines.push(pick(language, { de: "Eine prognostizierte Glätte-Klasse ist eine Modellvorhersage für diesen Punkt, keine amtliche Glättewarnung des DWD.", en: "A forecast slippery class is a model forecast for that point, not an official DWD ice warning.", ru: `Прогнозируемый класс скользкости — модельный прогноз для этой точки, а не официальное предупреждение DWD о гололёде.`, bg: `Прогнозираният клас хлъзгавост е моделна прогноза за тази точка, не официално предупреждение на DWD за поледица.`, uk: `Прогнозований клас слизькості — модельний прогноз для цієї точки, а не офіційне попередження DWD про ожеледицю.`, ro: `O clasă de alunecare prognozată este o prognoză de model pentru acel punct, nu o avertizare oficială DWD de polei.`, tr: `Tahmin edilen kaygan zemin sınıfı o nokta için bir model tahminidir, resmî DWD buzlanma uyarısı değildir.` }));
  }
  lines.push(pick(language, { de: "Jede Zeile gilt für den Standort der Station, nicht für die ganze Strecke.", en: "Each line is for the station's own location, not for the whole road.", ru: `Каждая строка относится к месту самой станции, а не ко всей дороге.`, bg: `Всеки ред се отнася до мястото на станцията, а не до целия път.`, uk: `Кожен рядок стосується місця самої станції, а не всієї дороги.`, ro: `Fiecare rând este pentru locul stației, nu pentru întregul drum.`, tr: `Her satır yolun tamamı için değil, istasyonun kendi konumu içindir.` }));
  return { text: lines.join("\n"), shown: true, anySlippery };
}

/** The families a road forecast credits: the stations' and the forecast hours'. */
export function roadFamilies(stations: readonly T.RoadForecastStation[] | undefined): Set<string> {
  return new Set((stations ?? []).flatMap((s) => [s.sourceFamily, s.forecastFamily]));
}
