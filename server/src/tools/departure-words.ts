/**
 * A departure board in today's words (departureLine, liveSuffix and the board's COPY;
 * lineLabel, modeWord, platformWord; isReplacementBus,
 * lineShown, shownDestination). One line per departure, read aloud:
 * "14:24 Bus 2 → Fulda Galerie, Steig C, +3 Min. (voraussichtlich 14:27)".
 */
import type { Attribution } from "../api/client.js";
import type * as T from "../api/types.js";
import { shortNameOf } from "../sources.js";
import { berlinTime, datedTime, localDay, sameBerlinDay, type Language, pick, whichOfTwo } from "../presentation.js";
import { dateFormat } from "../formatters.js";

type Mode = "rail" | "subway" | "tram" | "bus" | "ferry" | "other";

function MODE_WORDS(): Record<Mode, Record<Language, string>> {
  return {
  rail: { de: "Zug", en: "train", ru: `поезд`, bg: `влак`, uk: `потяг`, ro: `tren`, tr: `tren` },
  subway: { de: "U-Bahn", en: "metro", ru: `метро`, bg: `метро`, uk: `метро`, ro: `metrou`, tr: `metro` },
  tram: { de: "Tram", en: "tram", ru: `трамвай`, bg: `трамвай`, uk: `трамвай`, ro: `tramvai`, tr: `tramvay` },
  bus: { de: "Bus", en: "bus", ru: `автобус`, bg: `автобус`, uk: `автобус`, ro: `autobuz`, tr: `otobüs` },
  ferry: { de: "Fähre", en: "ferry", ru: `паром`, bg: `ферибот`, uk: `пором`, ro: `feribot`, tr: `feribot` },
  other: { de: "Fahrt", en: "service", ru: `рейс`, bg: `курс`, uk: `рейс`, ro: `cursă`, tr: `sefer` },
};
}

const modeOf = (m: string | null | undefined): Mode =>
  m === "sbahn" ? "rail" : m === "rail" || m === "subway" || m === "tram" || m === "bus" || m === "ferry" ? m : "other";

/** The word for a row, finer than the mode where the extended route type says more (today's modeWord). */
function modeWord(mode: Mode, routeType: number | null | undefined, language: Language): string {
  const t = routeType ?? Number.NaN;
  if (t === 101 || t === 102) return pick(language, { de: "Fernzug", en: "long-distance train", ru: `поезд дальнего следования`, bg: `влак за дълги разстояния`, uk: `потяг далекого сполучення`, ro: `tren de lung parcurs`, tr: `şehirlerarası tren` });
  if (t === 103 || t === 106) return pick(language, { de: "Regionalzug", en: "regional train", ru: `региональный поезд`, bg: `регионален влак`, uk: `регіональний потяг`, ro: `tren regional`, tr: `bölgesel tren` });
  if (t === 109) return "S-Bahn";
  if (t >= 200 && t <= 209) return pick(language, { de: "Fernbus", en: "coach", ru: `междугородний автобус`, bg: `междуградски автобус`, uk: `міжміський автобус`, ro: `autocar`, tr: `şehirlerarası otobüs` });
  if (t === 715) return pick(language, { de: "Rufbus", en: "on-demand bus", ru: `автобус по вызову`, bg: `автобус по заявка`, uk: `автобус за викликом`, ro: `autobuz la cerere`, tr: `çağrılı otobüs` });
  if (t === 1_501) return pick(language, { de: "Ruftaxi", en: "shared taxi", ru: `такси по вызову`, bg: `такси по заявка`, uk: `таксі за викликом`, ro: `taxi la cerere`, tr: `çağrılı taksi` });
  if (t >= 1_500 && t <= 1_599) return pick(language, { de: "Taxi", en: "taxi", ru: `такси`, bg: `такси`, uk: `таксі`, ro: `taxi`, tr: `taksi` });
  return MODE_WORDS()[mode][language];
}

const RAIL_LINE_NAME = /^(?:S|RE|RB|IRE|ICE|IC|EC|ECE|RJ|RJX|NJ|EN|FLX|MEX|TGV)\s?\d/u;
const REPLACEMENT_WORD = /(?:^|[^A-Za-z])(?:SEV(?:[^A-Za-z]|$)|Ersatz|Schienenersatz)/iu;
const EV_LINE = /^EV\s?\d/u;
const isBusRouteType = (t: number): boolean => t === 3 || t === 11 || (t >= 200 && t <= 209) || (t >= 700 && t <= 716) || t === 800;
const bare = (line: string): string => line.trim().replace(/^Bus\s+/u, "");

/** A rail replacement bus by the national rule (isReplacementBus, as lineLabel calls it). */
export function isReplacementRow(line: string, mode: Mode, routeType: number | null | undefined): boolean {
  if (routeType === 714) return true;
  const name = bare(line);
  const bus = mode === "bus";
  const otherwise = !bus;
  if (!otherwise && (REPLACEMENT_WORD.test(name) || EV_LINE.test(name))) return true;
  return bus && RAIL_LINE_NAME.test(name);
}

function replacementLineName(line: string): string {
  const name = bare(line);
  if (/^(?:SEV|Ersatzverkehr|Schienenersatzverkehr)$/iu.test(name)) return "";
  return name.replace(/^(?:SEV|Ersatzverkehr|Schienenersatzverkehr)[\s-]+(?=\S)/iu, "");
}

/** The line as a board prints it: the mode word in front unless the name already says that mode (today's lineLabel). */
export function lineLabel(line: string, mode: Mode, routeType: number | null | undefined, language: Language): string {
  const name = line.trim();
  const claims = RAIL_LINE_NAME.test(name) ? "rail" : /^U\s?\d/u.test(name) ? "subway" : null;
  if (name !== "" && isReplacementRow(name, mode, routeType)) {
    const word = pick(language, { de: "SEV-Bus", en: "rail replacement bus", ru: `автобус взамен поезда`, bg: `автобус вместо влак`, uk: `автобус замість потяга`, ro: `autobuz înlocuitor de tren`, tr: `tren yerine otobüs` });
    const n = replacementLineName(name);
    return n === "" ? word : `${word} ${n}`;
  }
  if (!/\d/u.test(name)) return mode !== "other" && /^\p{L}{1,3}$/u.test(name) ? `${modeWord(mode, routeType, language)} ${name}` : name;
  if (mode !== "other" && claims === mode) return name;
  if (claims === "subway" && (mode === "tram" || mode === "rail")) return name;
  return `${modeWord(mode, routeType, language)} ${name}`;
}

/** `Gleis` or `Steig`, by mode (today's platformWord). */
const platformWord = (mode: Mode, language: Language): string => {
  const rails = mode === "rail" || mode === "subway" || mode === "tram";
  return pick(language, { de: rails ? "Gleis" : "Steig", en: rails ? "platform" : "stand", ru: rails ? "путь" : "посадочная площадка", bg: rails ? "коловоз" : "перон", uk: rails ? "колія" : "посадковий майданчик", ro: rails ? "linia" : "peronul", tr: rails ? "peron" : "durak yeri" });
};

/** What a row says of its train; a board of the railway gives no mode and no route type, its rows are all trains. */
type Named = Pick<T.Departure, "line"> & Partial<Pick<T.Departure, "category" | "mode" | "routeType" | "trainNumber">>;

const isLongDistance = (d: Named): boolean => d.routeType === 101 || d.routeType === 102;

/** A long-distance trip's train number, without DELFI's zero padding; "" for every other. */
function longDistanceNumber(d: Named): string {
  const n = isLongDistance(d) ? d.trainNumber?.trim() ?? "" : "";
  return /^\d+$/u.test(n) ? n.replace(/^0+/u, "") : n;
}

/**
 * A train by its kind and number ("ICE 377"): the kind is the API's category, which names no kind it does not know, else
 * the one a long-distance line brings ("IC 2"). Undefined where the row does not give both.
 */
export function trainName(d: Named): string | undefined {
  const long = longDistanceNumber(d);
  // A number that brings its own letters ("ICE 592") says the kind itself.
  if (long !== "" && !/^\d+$/u.test(long)) return long;
  const number = long !== "" ? long : (d.line ?? "").trim();
  const kind = /^\p{L}+$/u.exec((d.category ?? "").trim())?.[0] ?? (long === "" ? undefined : /^(?:ICE|IC|ECE|EC|RJX|RJ|NJ|EN|FLX|TGV)(?!\p{L})/u.exec((d.line ?? "").trim())?.[0]);
  const train = d.mode === undefined || modeOf(d.mode) === "rail";
  return train && kind !== undefined && /^\d+$/u.test(number) ? `${kind} ${number}` : undefined;
}

/**
 * A row's line: its train by name, else a long-distance trip's number, else the line. A line that is a number alone ("27")
 * names no kind: the number then stands as a long-distance train's (lineLabel).
 */
function lineShown(d: T.Departure): string {
  const number = longDistanceNumber(d);
  return trainName(d) ?? (number !== "" ? number : d.line ?? d.category ?? "");
}

/** The word for a train whose line and number nobody gives. */
export const trainWord = (language: Language): string => MODE_WORDS().rail[language];

/** Where a departure goes; one that names no destination says so, and a replacement stop named by a code that it is one (today's shownDestination). */
export function shownDestination(name: string | null, language: Language): string {
  if (name === null || name.trim() === "") return pick(language, { de: "Ziel nicht angegeben", en: "destination not given", ru: `пункт назначения не указан`, bg: `крайната дестинация не е посочена`, uk: `пункт призначення не вказано`, ro: `destinație neindicată`, tr: `varış yeri belirtilmemiş` });
  if (!/^\s*Ersatz(?:\s+\d+)+\s*$/u.test(name)) return name;
  return pick(language, { de: `Ersatzhaltestelle „${name.trim()}“`, en: `replacement stop "${name.trim()}"`, ru: `замещающая остановка «${name.trim()}»`, bg: `заместваща спирка „${name.trim()}“`, uk: `тимчасова зупинка «${name.trim()}»`, ro: `stație înlocuitoare „${name.trim()}”`, tr: `geçici durak "${name.trim()}"` });
}

/** A time beside now: with the day when it is another Berlin day (today's berlinTime(d, now)). */
export function timeBeside(iso: string, now: Date, language: Language): string {
  return sameBerlinDay(new Date(iso), now) ? berlinTime(iso) : datedTime(iso, language, now);
}

/** A board carries a live figure when one row has realtime or a no-forecast mark (today's anyLive). */
export const anyLive = (ds: readonly T.Departure[]): boolean => ds.some((d) => isLive(d) || d.noForecast === true || d.cancelled);

/** A row with a live figure: the API's flag, else a delay it carries. */
const isLive = (d: T.Departure): boolean => d.realtime ?? d.delayMin !== null;

/** The realtime state after a row, on a board with a live figure (today's liveSuffix). */
function liveSuffix(d: T.Departure, now: Date, language: Language): string {
  if (d.cancelled) return pick(language, { de: "fällt aus", en: "cancelled", ru: `отменён`, bg: `отменен`, uk: `скасовано`, ro: `anulat`, tr: `iptal` });
  if (!isLive(d)) return d.noForecast === true ? (pick(language, { de: "ohne Prognose", en: "no forecast", ru: `без прогноза`, bg: `без прогноза`, uk: `без прогнозу`, ro: `fără prognoză`, tr: `tahmin yok` })) : pick(language, { de: "Plan", en: "timetable", ru: `по расписанию`, bg: `по разписание`, uk: `за розкладом`, ro: `orar`, tr: `tarife` });
  if (d.delayMin === null) return pick(language, { de: "ohne Prognose", en: "no forecast", ru: `без прогноза`, bg: `без прогноза`, uk: `без прогнозу`, ro: `fără prognoză`, tr: `tahmin yok` });
  if (d.delayMin === 0) return pick(language, { de: "pünktlich", en: "on time", ru: `вовремя`, bg: `навреме`, uk: `вчасно`, ro: `la timp`, tr: `zamanında` });
  const expected = timeBeside(new Date(new Date(d.plannedAt).getTime() + d.delayMin * 60_000).toISOString(), now, language);
  if (d.delayMin > 0) return pick(language, { de: `+${d.delayMin} Min. (voraussichtlich ${expected})`, en: `+${d.delayMin} min (expected ${expected})`, ru: `+${d.delayMin} мин (ожидается ${expected})`, bg: `+${d.delayMin} мин (очаквано ${expected})`, uk: `+${d.delayMin} хв (очікується ${expected})`, ro: `+${d.delayMin} min (estimat ${expected})`, tr: `+${d.delayMin} dk (beklenen ${expected})` });
  return pick(language, { de: `${-d.delayMin} Min. früher (voraussichtlich ${expected})`, en: `${-d.delayMin} min early (expected ${expected})`, ru: `на ${-d.delayMin} мин раньше (ожидается ${expected})`, bg: `${-d.delayMin} мин по-рано (очаквано ${expected})`, uk: `на ${-d.delayMin} хв раніше (очікується ${expected})`, ro: `cu ${-d.delayMin} min mai devreme (estimat ${expected})`, tr: `${-d.delayMin} dk erken (beklenen ${expected})` });
}

/** " (auch NJ 493, NJ 421)": the further names of a train that DB lists under several numbers; "" for every other. */
export function alsoNamed(d: { otherNames?: readonly string[] }, language: Language): string {
  if (d.otherNames === undefined || d.otherNames.length === 0) return "";
  return ` (${pick(language, { de: "auch", en: "also", ru: "также", bg: "също", uk: "також", ro: "și", tr: "ayrıca" })} ${d.otherNames.join(", ")})`;
}

/** One departure (today's departureLine). `live` is the board's anyLive: a timetable-only board says no state. */
export function boardLine(d: T.Departure, live: boolean, now: Date, language: Language): string {
  const mode = modeOf(d.mode);
  const shown = lineShown(d);
  const label = trainName(d) ?? (shown.trim() === "" ? modeWord(mode, d.routeType, language) : lineLabel(shown, mode, d.routeType, language));
  const head = `${timeBeside(d.plannedAt, now, language)} ${label}${alsoNamed(d, language)} → ${shownDestination(d.destination, language)}`;
  const platform = d.platform === null || d.platform.trim() === "" ? null : d.platform.trim();
  const at = platform !== null ? `${head}, ${platformWord(mode, language)} ${platform}`
    : isReplacementRow(shown, mode, d.routeType) ? `${head}, ${pick(language, { de: "ab der Ersatzhaltestelle", en: "from the replacement bus stop", ru: `от замещающей остановки`, bg: `от заместващата спирка`, uk: `від тимчасової зупинки`, ro: `de la stația înlocuitoare`, tr: `geçici duraktan` })}` : head;
  return live ? `${at}, ${liveSuffix(d, now, language)}` : at;
}

/** The board's words (today's COPY of the board by stop and of the board around a place). */
export const BOARD = {
  de: {
    head: (stop: string, from: string, to: string, live: boolean) => `Abfahrten ab ${stop} — ${live ? "Fahrplan mit Echtzeit" : "Plandaten"}, ${from} bis ${to}:`,
    more: (n: number) => `… und ${n} weitere im Fenster.`,
    stopId: (id: string) => `Haltestellen-ID (für watch_situation, kind "station"): ${id}`,
    nearHead: (where: string, km: number, to: string) => `Die nächsten Haltestellen um ${where} (Umkreis ${km} km) mit ihren nächsten Abfahrten bis ${to}:`,
    nearNone: (to: string) => `  keine Abfahrt bis ${to}`,
    nearNote: (live: boolean) => live
      ? "Fahrplan mit Verspätungen und Ausfällen aus den Echtzeitdaten, wo sie vorliegen; „Plan“ ist eine Fahrplanzeit ohne Echtzeitangabe. Dieselben Haltestellen und Abfahrten zeigt die Ortsseite auf viafrei.de."
      : "Fahrplanzeiten (Plandaten). Dieselben Haltestellen und Abfahrten zeigt die Ortsseite auf viafrei.de.",
  },
  en: {
    head: (stop: string, from: string, to: string, live: boolean) => `Departures from ${stop} — ${live ? "timetable with realtime" : "timetable"}, ${from} to ${to}:`,
    more: (n: number) => `… and ${n} more in the window.`,
    stopId: (id: string) => `Stop id (for watch_situation, kind "station"): ${id}`,
    nearHead: (where: string, km: number, to: string) => `The nearest stops around ${where} (within ${km} km) with their next departures until ${to}:`,
    nearNone: (to: string) => `  no departure until ${to}`,
    nearNote: (live: boolean) => live
      ? "Timetable with delays and cancellations from the realtime data where held; \"timetable\" marks a planned time with no realtime figure. viafrei.de's place page shows the same stops and departures."
      : "Planned times (timetable). viafrei.de's place page shows the same stops and departures.",
  }, ru: { head: (stop: string, from: string, to: string, live: boolean) => `Отправления от ${stop} — ${live ? "расписание с данными в реальном времени" : "плановые данные"}, с ${from} до ${to}:`, more: (n: number) => `… и ещё ${n} в этом интервале.`, stopId: (id: string) => `ID остановки (для watch_situation, kind "station"): ${id}`, nearHead: (where: string, km: number, to: string) => `Ближайшие остановки вокруг ${where} (радиус ${km} км) с ближайшими отправлениями до ${to}:`, nearNone: (to: string) => ` нет отправлений до ${to}`, nearNote: (live: boolean) => live ? "Расписание с задержками и отменами из данных реального времени, где они есть; «по расписанию» — плановое время без данных реального времени. Те же остановки и отправления показывает страница места на viafrei.de." : "Плановое время (расписание). Те же остановки и отправления показывает страница места на viafrei.de.", }, bg: { head: (stop: string, from: string, to: string, live: boolean) => `Заминавания от ${stop} — ${live ? "разписание с данни в реално време" : "планови данни"}, от ${from} до ${to}:`, more: (n: number) => `… и още ${n} в този интервал.`, stopId: (id: string) => `ID на спирката (за watch_situation, kind "station"): ${id}`, nearHead: (where: string, km: number, to: string) => `Най-близките спирки около ${where} (радиус ${km} км) с най-близките им заминавания до ${to}:`, nearNone: (to: string) => ` няма заминаване до ${to}`, nearNote: (live: boolean) => live ? "Разписание със закъснения и отмени от данните в реално време, където ги има; „по разписание“ е планов час без данни в реално време. Същите спирки и заминавания показва страницата на мястото във viafrei.de." : "Планови часове (разписание). Същите спирки и заминавания показва страницата на мястото във viafrei.de.", }, uk: { head: (stop: string, from: string, to: string, live: boolean) => `Відправлення від ${stop} — ${live ? "розклад із даними в реальному часі" : "планові дані"}, з ${from} до ${to}:`, more: (n: number) => `… і ще ${n} у цьому інтервалі.`, stopId: (id: string) => `ID зупинки (для watch_situation, kind "station"): ${id}`, nearHead: (where: string, km: number, to: string) => `Найближчі зупинки навколо ${where} (радіус ${km} км) з найближчими відправленнями до ${to}:`, nearNone: (to: string) => ` немає відправлень до ${to}`, nearNote: (live: boolean) => live ? "Розклад із затримками та скасуваннями з даних реального часу, де вони є; «за розкладом» — планований час без даних реального часу. Ті самі зупинки й відправлення показує сторінка місця на viafrei.de." : "Плановий час (розклад). Ті самі зупинки й відправлення показує сторінка місця на viafrei.de.", }, ro: { head: (stop: string, from: string, to: string, live: boolean) => `Plecări din ${stop} — ${live ? "orar cu date în timp real" : "date de orar"}, ${from} – ${to}:`, more: (n: number) => `… și încă ${n} în acest interval.`, stopId: (id: string) => `ID-ul stației (pentru watch_situation, kind "station"): ${id}`, nearHead: (where: string, km: number, to: string) => `Cele mai apropiate stații din jurul ${where} (rază ${km} km), cu următoarele plecări până la ${to}:`, nearNone: (to: string) => ` nicio plecare până la ${to}`, nearNote: (live: boolean) => live ? "Orar cu întârzieri și anulări din datele în timp real, acolo unde există; „orar” marchează o oră planificată fără date în timp real. Pagina locului de pe viafrei.de arată aceleași stații și plecări." : "Ore planificate (orar). Pagina locului de pe viafrei.de arată aceleași stații și plecări.", }, tr: { head: (stop: string, from: string, to: string, live: boolean) => `${stop} kalkışları — ${live ? "anlık verili tarife" : "tarife verisi"}, ${from} – ${to}:`, more: (n: number) => `… ve bu aralıkta ${n} kalkış daha.`, stopId: (id: string) => `Durak kimliği (watch_situation için, kind "station"): ${id}`, nearHead: (where: string, km: number, to: string) => `${where} çevresindeki en yakın duraklar (yarıçap ${km} km) ve ${to} saatine kadarki sonraki kalkışları:`, nearNone: (to: string) => ` ${to} saatine kadar kalkış yok`, nearNote: (live: boolean) => live ? "Anlık verilerin bulunduğu yerlerde gecikme ve iptallerle tarife; \"tarife\" anlık verisi olmayan planlanmış bir saati gösterir. viafrei.de yer sayfası aynı durakları ve kalkışları gösterir." : "Planlanmış saatler (tarife). viafrei.de yer sayfası aynı durakları ve kalkışları gösterir.", },
} as const;

/** Today's berlinStamp: the Berlin date with the year, then the clock ("28.11.2026 00:00", "2026-11-28 00:00"). */
export function berlinStamp(iso: string, language: Language): string {
  const p = Object.fromEntries(dateFormat("en-GB", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${pick(language, { de: `${p["day"]}.${p["month"]}.${p["year"]}`, en: `${p["year"]}-${p["month"]}-${p["day"]}`, ru: localDay(iso, language, true), bg: localDay(iso, language, true), uk: localDay(iso, language, true), ro: localDay(iso, language, true), tr: localDay(iso, language, true) })} ${p["hour"]}:${p["minute"]}${whichOfTwo(new Date(iso))}`;
}

/**
 * Today's board note (its COPY note and noteLive): what the times are, and how far the loaded
 * timetable reaches, with its load time. Undefined while the API does not say the timetable's reach.
 */
export function boardNote(window: { timetableUntil?: string | null; timetableLoadedAt?: string | null }, live: boolean, language: Language): string | undefined {
  if (window.timetableUntil === undefined || window.timetableUntil === null) return undefined;
  const until = berlinStamp(window.timetableUntil, language);
  const loaded = window.timetableLoadedAt === undefined || window.timetableLoadedAt === null ? null : berlinStamp(window.timetableLoadedAt, language);
  if (language === "de") {
    const reach = `Der Fahrplan reicht derzeit bis ${until}${loaded === null ? "" : ` (Fahrplan geladen ${loaded})`}.`;
    return live
      ? `Verspätungen und Ausfälle aus den DELFI-Echtzeitdaten, wo sie vorliegen; mit „Plan“ markierte Zeiten sind Fahrplanzeiten ohne Echtzeitangabe. ${reach}`
      : `Nur Fahrplan, keine Echtzeit: Verspätungen, Ausfälle und Gleiswechsel sind hier nicht enthalten. ${reach}`;
  }
  if (language === "en") {
    const reach = `The timetable currently reaches ${until}${loaded === null ? "" : ` (timetable loaded ${loaded})`}.`;
    return live
      ? `Delays and cancellations from DELFI realtime data where held; times marked "timetable" are planned times with no realtime figure. ${reach}`
      : `Timetable only, no realtime: delays, cancellations and platform changes are not included here. ${reach}`;
  }
  const w = pick(language, {
    de: null, en: null,
    ru: { reach: `Расписание сейчас действует до ${until}${loaded === null ? "" : ` (расписание загружено ${loaded})`}.`, live: "Задержки и отмены — из данных реального времени DELFI, где они есть; время с пометкой «по расписанию» — плановое, без данных реального времени.", plan: "Только расписание, без данных реального времени: задержки, отмены и смены путей здесь не учтены." },
    bg: { reach: `Разписанието в момента важи до ${until}${loaded === null ? "" : ` (разписанието е заредено ${loaded})`}.`, live: "Закъснения и отмени от данните в реално време на DELFI, където ги има; часовете, отбелязани „по разписание“, са планови, без данни в реално време.", plan: "Само разписание, без данни в реално време: закъснения, отмени и смени на коловоз не са включени тук." },
    uk: { reach: `Розклад зараз діє до ${until}${loaded === null ? "" : ` (розклад завантажено ${loaded})`}.`, live: "Затримки й скасування — з даних реального часу DELFI, де вони є; час із позначкою «за розкладом» — плановий, без даних реального часу.", plan: "Лише розклад, без даних реального часу: затримки, скасування та зміни колій тут не враховано." },
    ro: { reach: `Orarul ajunge în prezent până la ${until}${loaded === null ? "" : ` (orar încărcat ${loaded})`}.`, live: "Întârzieri și anulări din datele în timp real DELFI, unde există; orele marcate „după orar” sunt planificate, fără date în timp real.", plan: "Doar orar, fără timp real: întârzierile, anulările și schimbările de linie nu sunt incluse aici." },
    tr: { reach: `Tarife şu anda ${until} tarihine kadar geçerli${loaded === null ? "" : ` (tarife yüklenme zamanı ${loaded})`}.`, live: "Gecikmeler ve iptaller, bulunduğu yerde DELFI anlık verilerinden; \"tarifeye göre\" işaretli saatler anlık veri olmayan planlı saatlerdir.", plan: "Yalnızca tarife, anlık veri yok: gecikmeler, iptaller ve peron değişiklikleri burada yer almaz." },
  })!;
  return `${live ? w.live : w.plan} ${w.reach}`;
}

type TimetableWindow = { from: string; until: string; timetableUntil?: string | null };

/** Whether no planned departure of the window is known: no timetable is loaded (null), or it ends by the window's start. */
export const noTimetable = (w: TimetableWindow): boolean => w.timetableUntil !== undefined && (w.timetableUntil === null || Date.parse(w.timetableUntil) <= Date.parse(w.from));

/**
 * What a board's window asks beyond the loaded timetable: from `timetableUntil` on no planned departure is known, so
 * nothing found there is never "nothing leaves". `departures`: the board's own; `beside`: whether others (coaches) are
 * listed after it. What is listed is known, so the sentence is then of what else leaves. Undefined where the timetable
 * covers the window, or the API does not say how far it reaches.
 */
export function beyondTimetable(window: TimetableWindow, stop: string, departures: readonly T.Departure[], beside: boolean, now: Date, language: Language): string | undefined {
  const end = window.timetableUntil;
  if (end === undefined || (end !== null && Date.parse(end) >= Date.parse(window.until))) return undefined;
  const listed = beside || departures.some((d) => end === null || Date.parse(d.plannedAt) >= Date.parse(end));
  const reach = end === null ? "" : berlinStamp(end, language);
  if (!noTimetable(window)) {
    const known = listed
      ? pick(language, { de: "nicht vollständig bekannt", en: "not fully known", ru: "известно не полностью", bg: "не е напълно известно", uk: "відомо не повністю", ro: "nu se știe în întregime", tr: "tam olarak bilinmiyor" })
      : pick(language, { de: "nicht bekannt", en: "not known", ru: "неизвестно", bg: "не е известно", uk: "невідомо", ro: "nu se știe", tr: "bilinmiyor" });
    return pick(language, {
      de: `Der geladene Fahrplan endet am ${reach}, vor dem Ende der gefragten Zeit: Was danach fährt, ist ${known}.`, en: `The loaded timetable ends at ${reach}, before the end of the time asked: what leaves after that is ${known}.`,
      ru: `Загруженное расписание заканчивается ${reach}, раньше конца запрошенного времени: что отправляется позже, ${known}.`, bg: `Зареденото разписание свършва на ${reach}, преди края на питаното време: какво заминава след това, ${known}.`,
      uk: `Завантажений розклад закінчується ${reach}, раніше кінця запитаного часу: що відправляється пізніше, ${known}.`, ro: `Orarul încărcat se termină la ${reach}, înainte de sfârșitul intervalului cerut: ce pleacă după aceea ${known}.`,
      tr: `Yüklü tarife ${reach} itibarıyla, sorulan sürenin sonundan önce bitiyor: bundan sonra ne kalktığı ${known}.`,
    });
  }
  const [from, to] = [timeBeside(window.from, now, language), timeBeside(window.until, now, language)];
  const why = end === null ? pick(language, {
    de: "Es ist kein Fahrplan geladen.", en: "No timetable is loaded.", ru: "Расписание не загружено.", bg: "Няма заредено разписание.", uk: "Розклад не завантажено.", ro: "Nu este încărcat niciun orar.", tr: "Yüklü tarife yok.",
  }) : pick(language, {
    de: `Für die Zeit von ${from} bis ${to} liegen keine Fahrplandaten vor: Der geladene Fahrplan endet am ${reach}.`, en: `No timetable data for ${from} to ${to}: the loaded timetable ends at ${reach}.`,
    ru: `Нет данных расписания на время с ${from} до ${to}: загруженное расписание заканчивается ${reach}.`, bg: `Няма данни от разписанието за времето от ${from} до ${to}: зареденото разписание свършва на ${reach}.`,
    uk: `Немає даних розкладу на час з ${from} до ${to}: завантажений розклад закінчується ${reach}.`, ro: `Nu există date de orar pentru intervalul ${from} – ${to}: orarul încărcat se termină la ${reach}.`,
    tr: `${from} – ${to} arası için tarife verisi yok: yüklü tarife ${reach} itibarıyla bitiyor.`,
  });
  const open = listed ? pick(language, {
    de: `Ob dann noch etwas anderes ab ${stop} fährt, ist nicht bekannt.`, en: `Whether anything else leaves ${stop} then is not known.`, ru: `Отправляется ли тогда ещё что-либо от ${stop}, неизвестно.`, bg: `Дали тогава заминава и нещо друго от ${stop}, не е известно.`,
    uk: `Чи відправляється тоді ще щось від ${stop}, невідомо.`, ro: `Nu se știe dacă atunci mai pleacă și altceva din ${stop}.`, tr: `O sırada ${stop} durağından başka bir şey kalkıp kalkmadığı bilinmiyor.`,
  }) : pick(language, {
    de: `Ob dann etwas ab ${stop} fährt, ist nicht bekannt.`, en: `Whether anything leaves ${stop} then is not known.`, ru: `Отправляется ли тогда что-либо от ${stop}, неизвестно.`, bg: `Дали тогава нещо заминава от ${stop}, не е известно.`,
    uk: `Чи відправляється тоді щось від ${stop}, невідомо.`, ro: `Nu se știe dacă atunci pleacă ceva din ${stop}.`, tr: `O sırada ${stop} durağından bir şey kalkıp kalkmadığı bilinmiyor.`,
  });
  return `${why} ${open}`;
}

/** Several names in a sentence: "A und B". */
export function namesList(names: readonly string[], language: Language): string {
  const and = pick(language, { de: " und ", en: " and ", ru: " и ", bg: " и ", uk: " і ", ro: " și ", tr: " ve " });
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")}${and}${names.at(-1)!}`;
}

/**
 * The share-alike sentence's subject on a board with a live figure: the realtime sources credited as share-alike, as
 * the API names them. Undefined where none is.
 */
export function liveShareAlikeSubject(language: Language, credits: readonly Attribution[], families: ReadonlySet<string>): string | undefined {
  const names = credits.filter((a) => a.shareAlike === true && families.has(a.family)).map((a) => shortNameOf(a.family, a));
  if (names.length === 0) return undefined;
  const from = namesList([...new Set(names)], language);
  return pick(language, {
    de: `Die Echtzeitangaben aus ${from}`, en: `The realtime figures from ${from}`, ru: `Данные реального времени из ${from}`, bg: `Данните в реално време от ${from}`,
    uk: `Дані реального часу з ${from}`, ro: `Datele în timp real din ${from}`, tr: `${from} kaynağından gelen anlık veriler`,
  });
}
