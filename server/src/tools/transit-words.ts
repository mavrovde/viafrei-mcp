/**
 * A region's realtime window and its service alerts, said from what API 2.0.4 carries (DisruptionData): the
 * share of observed trips late at least once with its counts and the source's own window, the trips skipping a
 * stop, the median worst delay, the untimed trips, the newest report, the counting and change-only notes, then
 * the alerts in force or why none can be said. Since API 2.1 also the minutes a trip must be late to count
 * (lateOverMin, the old platform's "more than 5 minutes") and the trend against the window before (previous),
 * as the old platform said them (#270). Not said, because the contract does not carry it: the delay reports
 * behind the counts and the trips cancelled here.
 */
import type * as T from "../api/types.js";
import { totalsOnlyException } from "../source-exceptions.js";
import { creditOf } from "../sources.js";
import { localDay, standTime, type Language, pick } from "../presentation.js";
import { TRANSIT_WORDS } from "./transit.js";
import { byMachine, machineNote, translated } from "./translations.js";

const count = (language: Language, n: number): string => Math.trunc(n).toString().replace(/\B(?=(\d{3})+(?!\d))/gu, pick(language, { de: ".", en: ",", ru: " ", bg: " ", uk: " ", ro: ".", tr: "." }));
const percent = (language: Language, f: number): string => `${Math.round(f * 100)}${pick(language, { de: " %", en: "%", ru: " %", bg: " %", uk: " %", ro: " %", tr: "%" })}`;
const counted = (language: Language, n: number, one: string, many: string): string => `${count(language, n)} ${n === 1 ? one : many}`;

/** The trips skipping a stop, after the head's parenthesis; "" for none. */
export function skippedNote(language: Language, skipping: number): string {
  if (skipping <= 0) return "";
  return pick(language, { de: `; außerdem ${count(language, skipping)} ${skipping === 1 ? "Fahrt lässt" : "Fahrten lassen"} mindestens einen Halt aus (Umleitung, gesperrte Haltestelle oder vorzeitiges Ende)`, en: `; in addition, ${count(language, skipping)} ${skipping === 1 ? "trip skips" : "trips skip"} at least one stop (a detour, a closed stop or a trip ending early)`, ru: `; кроме того, поездок, пропускающих хотя бы одну остановку (объезд, закрытая остановка или досрочное окончание): ${count(language, skipping)}`, bg: `; освен това ${count(language, skipping)} ${skipping === 1 ? "пътуване пропуска" : "пътувания пропускат"} поне една спирка (обход, затворена спирка или по-ранен край)`, uk: `; крім того, поїздок, що пропускають хоча б одну зупинку (об'їзд, закрита зупинка або дострокове завершення): ${count(language, skipping)}`, ro: `; în plus, ${count(language, skipping)} ${skipping === 1 ? "cursă sare" : "curse sar"} peste cel puțin o stație (ocolire, stație închisă sau cursă încheiată mai devreme)`, tr: `; ayrıca ${count(language, skipping)} sefer en az bir durağı atlıyor (güzergâh değişikliği, kapalı durak veya erken biten sefer)` });
}

/** The licence half only where the source's licence says so; any other realtime source counts trips over the region. */
export function perLineNote(language: Language, source: string): string {
  if (creditOf(source)?.totalsOnly ?? totalsOnlyException(source)) return TRANSIT_WORDS.perLine[language];
  return pick(language, { de: "Einzelne Linien, Fahrten oder Haltestellen beurteile ich mit diesen Verspätungszahlen nicht — sie werden nur als Summe über die Region ausgewertet.", en: "Individual lines, trips or stops are not judged from these delay figures — they are evaluated as a region-wide total only.", ru: `Отдельные линии, поездки или остановки я по этим данным о задержках не оцениваю — они обрабатываются только как сумма по региону.`, bg: `Отделни линии, пътувания или спирки не оценявам по тези данни за закъснения — те се обработват само като сума за региона.`, uk: `Окремі лінії, поїздки чи зупинки я за цими даними про затримки не оцінюю — вони обробляються лише як сума по регіону.`, ro: `Liniile, cursele sau stațiile individuale nu sunt evaluate din aceste cifre de întârziere — sunt evaluate doar ca total pe regiune.`, tr: `Tek tek hatlar, seferler veya duraklar bu gecikme verilerinden değerlendirilmez — yalnızca bölge geneli toplam olarak değerlendirilir.` });
}

/** "2 min", "less than a minute": the median of each trip's worst delay. */
function delayText(language: Language, s: number): string {
  if (s < 60) return pick(language, { de: "unter einer Minute", en: "less than a minute", ru: `менее минуты`, bg: `под минута`, uk: `менше хвилини`, ro: `sub un minut`, tr: `bir dakikadan az` });
  return `${Math.round(s / 60)} min`;
}

/** The old platform's share rule (PUNCTUALITY_MIN_TRIPS): fewer counted trips than this give no share for the region. */
export const SHARE_MIN_TRIPS = 30;
/** The old platform's coverage rule (PUNCTUALITY_MIN_COVERAGE): the counted trips must be at least this part of the reported ones. */
export const SHARE_MIN_COVERAGE = 0.5;
/** Two shares this many percentage points apart or less are "about the same" (the old platform's TREND_BAND_PP). */
export const TREND_BAND_PP = 3;
export type Trend = "better" | "unchanged" | "worse" | "unknown";
/** Why a window's share is not the region's (the old platform's PunctualityThin): too little of the region, or too few trips. */
export type Thin = "low_coverage" | "few_trips";

/** The counted trips' part of the reported ones (counted plus untimed); null when none was reported. */
export function coverageOf(p: T.DisruptionPunctuality): number | null {
  const reported = p.observed + p.untimed;
  return reported === 0 ? null : p.observed / reported;
}

/** The old platform's punctualityThin: coverage first, then the trip count; null when the share may be stated. */
export function thinOf(p: T.DisruptionPunctuality): Thin | null {
  const coverage = coverageOf(p);
  if (coverage !== null && coverage < SHARE_MIN_COVERAGE) return "low_coverage";
  return p.observed < SHARE_MIN_TRIPS ? "few_trips" : null;
}

/**
 * The window's head (the old platform's headlineSentence): the share late by more than the API's lateOverMin with its
 * counts, the window, the stops and the skipping trips; where the share is not the region's (thinOf), why, with the counts.
 */
function headline(language: Language, label: string, p: T.DisruptionPunctuality, window: string, stops: string): string {
  const late = count(language, p.late), observed = count(language, p.observed), m = p.lateOverMin, skipped = skippedNote(language, p.tripsSkippingStops);
  const thin = thinOf(p);
  if (thin === "low_coverage") {
    const reported = count(language, p.observed + p.untimed), coverage = percent(language, coverageOf(p) ?? 0), needed = percent(language, SHARE_MIN_COVERAGE);
    return pick(language, { de: `${label}: keine belastbare Quote für die Region — gezählt werden können nur ${observed} von ${reported} gemeldeten Fahrten ${window} (${coverage}; nötig sind mindestens ${needed}), davon ${late} mehr als ${m} Minuten zu spät${skipped}.`, en: `${label}: no reliable share for the region — only ${observed} of ${reported} reported trips ${window} can be counted (${coverage}; at least ${needed} is needed), of which ${late} were more than ${m} minutes late${skipped}.`, ru: `${label}: нет надёжной доли для региона — учесть можно только ${observed} из ${reported} поездок, о которых сообщено ${window} (${coverage}; нужно не менее ${needed}), из них опаздывали более чем на ${m} мин: ${late}${skipped}.`, bg: `${label}: няма надежден дял за региона — могат да се преброят само ${observed} от ${reported} съобщени пътувания ${window} (${coverage}; нужни са поне ${needed}), от тях ${late} са закъснели с повече от ${m} минути${skipped}.`, uk: `${label}: немає надійної частки для регіону — врахувати можна лише ${observed} з ${reported} поїздок, про які повідомлено ${window} (${coverage}; потрібно щонайменше ${needed}), з них запізнювалися більш ніж на ${m} хв: ${late}${skipped}.`, ro: `${label}: nicio pondere fiabilă pentru regiune — pot fi numărate doar ${observed} din ${reported} curse raportate ${window} (${coverage}; este nevoie de cel puțin ${needed}), dintre care ${late} au întârziat mai mult de ${m} minute${skipped}.`, tr: `${label}: bölge için güvenilir bir oran yok — ${window} bildirilen ${reported} seferden yalnızca ${observed} tanesi sayılabiliyor (${coverage}; en az ${needed} gerekli), bunların ${late} tanesi ${m} dakikadan fazla gecikti${skipped}.` });
  }
  if (thin === "few_trips") {
    const min = SHARE_MIN_TRIPS;
    return pick(language, { de: `${label}: zu wenige Fahrten für eine belastbare Quote — ${observed} statt mindestens ${min} ${window}, davon ${late} mehr als ${m} Minuten zu spät${skipped}.`, en: `${label}: too few trips for a reliable share — ${observed} instead of at least ${min} ${window}, of which ${late} were more than ${m} minutes late${skipped}.`, ru: `${label}: слишком мало поездок для надёжной доли — ${observed} вместо минимум ${min} ${window}, из них опаздывали более чем на ${m} мин: ${late}${skipped}.`, bg: `${label}: твърде малко пътувания за надежден дял — ${observed} вместо поне ${min} ${window}, от тях ${late} са закъснели с повече от ${m} минути${skipped}.`, uk: `${label}: замало поїздок для надійної частки — ${observed} замість щонайменше ${min} ${window}, з них запізнювалися більш ніж на ${m} хв: ${late}${skipped}.`, ro: `${label}: prea puține curse pentru o pondere fiabilă — ${observed} în loc de cel puțin ${min} ${window}, dintre care ${late} au întârziat mai mult de ${m} minute${skipped}.`, tr: `${label}: güvenilir bir oran için çok az sefer — ${window} en az ${min} yerine ${observed}, bunların ${late} tanesi ${m} dakikadan fazla gecikti${skipped}.` });
  }
  const pct = percent(language, p.late / p.observed);
  return pick(language, { de: `${label}: ${pct} der beobachteten Fahrten mehr als ${m} Minuten zu spät (${late} von ${observed} Fahrten ${window}${stops})${skipped}.`, en: `${label}: ${pct} of observed trips more than ${m} minutes late (${late} of ${observed} trips ${window}${stops})${skipped}.`, ru: `${label}: ${pct} наблюдаемых поездок опаздывали более чем на ${m} мин (${late} из ${observed} поездок ${window}${stops})${skipped}.`, bg: `${label}: ${pct} от наблюдаваните пътувания са закъснели с повече от ${m} минути (${late} от ${observed} пътувания ${window}${stops})${skipped}.`, uk: `${label}: ${pct} спостережених поїздок запізнювалися більш ніж на ${m} хв (${late} з ${observed} поїздок ${window}${stops})${skipped}.`, ro: `${label}: ${pct} din cursele observate au întârziat mai mult de ${m} minute (${late} din ${observed} curse ${window}${stops})${skipped}.`, tr: `${label}: gözlenen seferlerin ${pct} kadarı ${m} dakikadan fazla gecikti (${window} ${observed} seferden ${late} tanesi${stops})${skipped}.` });
}

/** Trips, not reports: what "late" means, with the API's lateOverMin (the old platform's countedNote). */
function countedNote(language: Language, m: number): string {
  return pick(language, { de: `Gezählt werden Fahrten, nicht Meldungen: eine Fahrt zählt als verspätet, wenn sie im Zeitfenster mindestens einmal mehr als ${m} Minuten zu spät gemeldet wurde — auch wenn sie danach wieder aufgeholt hat.`, en: `Trips are counted, not reports: a trip counts as late if it was reported more than ${m} minutes late at least once during the window, even if it caught up afterwards.`, ru: `Считаются поездки, а не сообщения: поездка считается опоздавшей, если в течение интервала о ней хотя бы раз сообщили об опоздании более чем на ${m} мин — даже если потом она нагнала.`, bg: `Броят се пътувания, не съобщения: пътуване се счита за закъсняло, ако поне веднъж в интервала е съобщено закъснение с повече от ${m} минути — дори да е наваксало след това.`, uk: `Рахуються поїздки, а не повідомлення: поїздка вважається такою, що запізнилася, якщо протягом інтервалу про неї хоча б раз повідомили про запізнення більш ніж на ${m} хв — навіть якщо потім вона надолужила.`, ro: `Se numără cursele, nu raportările: o cursă contează ca întârziată dacă a fost raportată cu o întârziere de peste ${m} minute cel puțin o dată în interval, chiar dacă a recuperat apoi.`, tr: `Bildirimler değil seferler sayılır: bir sefer, aralık içinde en az bir kez ${m} dakikadan fazla gecikmeli bildirildiyse, sonradan telafi etse bile gecikmiş sayılır.` });
}

/**
 * The trend against the window before, as the old platform judged it (its trendOf): none when the window before holds
 * no counted trip (the API's previous null or empty); `unknown` when this window's share is not the region's (thinOf,
 * `before` null) or the window before holds too few trips; else better, worse or unchanged by the band. With it the
 * window before's late share, as the sentence says it.
 */
export function trendOf(p: T.DisruptionPunctuality | null): { trend: Trend; before: number | null } | null {
  if (p === null || p.previous === null || p.previous.observed === 0) return null;
  if (thinOf(p) !== null) return { trend: "unknown", before: null };
  const before = p.previous.late / p.previous.observed;
  if (p.previous.observed < SHARE_MIN_TRIPS) return { trend: "unknown", before };
  const deltaPp = (p.late / p.observed - before) * 100;
  if (deltaPp > TREND_BAND_PP) return { trend: "worse", before };
  return { trend: deltaPp < -TREND_BAND_PP ? "better" : "unchanged", before };
}

/** The trend sentence, one per trend (the old platform's trendSentence and its no-share line); none without a trend. */
function trendLines(language: Language, p: T.DisruptionPunctuality): string[] {
  const t = trendOf(p);
  if (t === null) return [];
  if (t.before === null) return [pick(language, { de: "Trend: nicht vergleichbar — für dieses Zeitfenster gibt es keine belastbare Quote.", en: "Trend: not comparable — there is no reliable share for this window.", ru: `Тенденция: сравнить нельзя — для этого интервала нет надёжной доли.`, bg: `Тенденция: не може да се сравни — за този интервал няма надежден дял.`, uk: `Тенденція: порівняти не можна — для цього інтервалу немає надійної частки.`, ro: `Tendință: nu se poate compara — pentru acest interval nu există o pondere fiabilă.`, tr: `Eğilim: karşılaştırılamaz — bu aralık için güvenilir bir oran yok.` })];
  const { trend } = t;
  const w = p.windowMin;
  const before = percent(language, t.before);
  if (trend === "unknown") return [pick(language, { de: `Trend: nicht vergleichbar — für die ${w} Minuten davor liegen zu wenige Fahrten vor.`, en: `Trend: not comparable — too few trips for the ${w} minutes before.`, ru: `Тенденция: сравнить нельзя — за предыдущие ${w} мин слишком мало поездок.`, bg: `Тенденция: не може да се сравни — за предходните ${w} минути има твърде малко пътувания.`, uk: `Тенденція: порівняти не можна — за попередні ${w} хв замало поїздок.`, ro: `Tendință: nu se poate compara — prea puține curse în cele ${w} minute dinainte.`, tr: `Eğilim: karşılaştırılamaz — önceki ${w} dakika için çok az sefer var.` })];
  if (trend === "better") return [pick(language, { de: `Trend: besser als in den ${w} Minuten davor (${before}).`, en: `Trend: better than the ${w} minutes before (${before}).`, ru: `Тенденция: лучше, чем за предыдущие ${w} мин (${before}).`, bg: `Тенденция: по-добре от предходните ${w} минути (${before}).`, uk: `Тенденція: краще, ніж за попередні ${w} хв (${before}).`, ro: `Tendință: mai bine decât în cele ${w} minute dinainte (${before}).`, tr: `Eğilim: önceki ${w} dakikadan daha iyi (${before}).` })];
  if (trend === "worse") return [pick(language, { de: `Trend: schlechter als in den ${w} Minuten davor (${before}).`, en: `Trend: worse than the ${w} minutes before (${before}).`, ru: `Тенденция: хуже, чем за предыдущие ${w} мин (${before}).`, bg: `Тенденция: по-зле от предходните ${w} минути (${before}).`, uk: `Тенденція: гірше, ніж за попередні ${w} хв (${before}).`, ro: `Tendință: mai rău decât în cele ${w} minute dinainte (${before}).`, tr: `Eğilim: önceki ${w} dakikadan daha kötü (${before}).` })];
  return [pick(language, { de: `Trend: etwa wie in den ${w} Minuten davor (${before}).`, en: `Trend: about the same as the ${w} minutes before (${before}).`, ru: `Тенденция: примерно как за предыдущие ${w} мин (${before}).`, bg: `Тенденция: приблизително като предходните ${w} минути (${before}).`, uk: `Тенденція: приблизно як за попередні ${w} хв (${before}).`, ro: `Tendință: cam la fel ca în cele ${w} minute dinainte (${before}).`, tr: `Eğilim: önceki ${w} dakikayla aşağı yukarı aynı (${before}).` })];
}

/** The window's figures: the share with its counts, or that the window holds no counted trip. */
function windowLines(language: Language, label: string, data: T.DisruptionData): string[] {
  const p = data.punctuality;
  if (p === null || p.observed === 0) {
    // No punctuality read: no window was counted, so none is said. data.windowMin is only the window asked, echoed;
    // the source counts its own last 30 minutes (p.windowMin), never the asked one.
    const window = p === null ? "" : TRANSIT_WORDS.window(language, p.windowMin);
    // Nothing at all arrived: no realtime reports. Reports arrived (untimed trips, stops reporting) but none with a
    // delay to count: said so, never "no reports", which the next sentence would contradict.
    const arrived = p !== null && (p.untimed > 0 || p.stopsReporting > 0);
    const untimed = p === null || p.untimed === 0 ? "" : pick(language, { de: ` ${counted(language, p.untimed, "Fahrt wurde", "Fahrten wurden")} ohne zählbare Verspätung gemeldet.`, en: ` ${counted(language, p.untimed, "trip was", "trips were")} reported without a delay to count.`, ru: ` Поездок, о которых сообщено без учитываемой задержки: ${count(language, p.untimed)}.`, bg: ` ${counted(language, p.untimed, "пътуване е съобщено", "пътувания са съобщени")} без закъснение за броене.`, uk: ` Поїздок, про які повідомлено без врахованої затримки: ${count(language, p.untimed)}.`, ro: ` ${counted(language, p.untimed, "cursă a fost raportată", "curse au fost raportate")} fără o întârziere de numărat.`, tr: ` ${count(language, p.untimed)} sefer sayılacak bir gecikme olmadan bildirildi.` });
    const stops = p === null || p.stopsReporting === 0 ? "" : pick(language, { de: ` (Meldungen von ${counted(language, p.stopsReporting, "Haltestelle", "Haltestellen")})`, en: ` (reports from ${counted(language, p.stopsReporting, "stop", "stops")})`, ru: ` (сообщения от остановок: ${count(language, p.stopsReporting)})`, bg: ` (съобщения от ${counted(language, p.stopsReporting, "спирка", "спирки")})`, uk: ` (повідомлення від зупинок: ${count(language, p.stopsReporting)})`, ro: ` (raportări de la ${counted(language, p.stopsReporting, "stație", "stații")})`, tr: ` (${count(language, p.stopsReporting)} duraktan bildirim)` });
    const head = arrived
      ? pick(language, { de: `${label}: ${window} keine Fahrt mit einer Verspätungsmeldung, die sich zählen ließe${stops}.${untimed}`, en: `${label}: no trip with a delay report to count from this region ${window}${stops}.${untimed}`, ru: `${label}: ${window} нет ни одной поездки с сообщением о задержке, которую можно было бы учесть${stops}.${untimed}`, bg: `${label}: ${window} няма пътуване със съобщение за закъснение, което да може да се преброи${stops}.${untimed}`, uk: `${label}: ${window} немає жодної поїздки з повідомленням про затримку, яку можна було б урахувати${stops}.${untimed}`, ro: `${label}: nicio cursă cu o raportare de întârziere de numărat din această regiune ${window}${stops}.${untimed}`, tr: `${label}: ${window} bu bölgeden sayılacak gecikme bildirimi olan sefer yok${stops}.${untimed}` })
      : pick(language, { de: `${label}: ${window} keine Echtzeitmeldungen aus dem Nahverkehr dieser Region.`, en: `${label}: no public-transport realtime reports from this region ${window}.`, ru: `${label}: ${window} нет сообщений реального времени от общественного транспорта этого региона.`, bg: `${label}: ${window} няма съобщения в реално време от обществения транспорт на този регион.`, uk: `${label}: ${window} немає повідомлень реального часу від громадського транспорту цього регіону.`, ro: `${label}: niciun raport în timp real al transportului public din această regiune ${window}.`, tr: `${label}: ${window} bu bölgenin toplu taşımasından anlık bildirim yok.` });
    return [p === null ? head.replace(/: {2}/u, ": ").replace(/ \.$/u, ".") : head, TRANSIT_WORDS.changeOnly[language], TRANSIT_WORDS.perLine[language]];
  }
  const window = TRANSIT_WORDS.window(language, p.windowMin);
  const stops = p.stopsReporting > 0 ? pick(language, { de: `, Meldungen von ${counted(language, p.stopsReporting, "Haltestelle", "Haltestellen")}`, en: `, reports from ${counted(language, p.stopsReporting, "stop", "stops")}`, ru: `, сообщения от остановок: ${count(language, p.stopsReporting)}`, bg: `, съобщения от ${counted(language, p.stopsReporting, "спирка", "спирки")}`, uk: `, повідомлення від зупинок: ${count(language, p.stopsReporting)}`, ro: `, raportări de la ${counted(language, p.stopsReporting, "stație", "stații")}`, tr: `, ${count(language, p.stopsReporting)} duraktan bildirim` }) : "";
  const out = [headline(language, label, p, window, stops)];
  const facts: string[] = [];
  if (p.medianWorstDelaySeconds !== null) facts.push(pick(language, { de: `Median der größten Verspätung je Fahrt: ${delayText(language, p.medianWorstDelaySeconds)}`, en: `Median of each trip's worst delay: ${delayText(language, p.medianWorstDelaySeconds)}`, ru: `Медиана наибольшей задержки на поездку: ${delayText(language, p.medianWorstDelaySeconds)}`, bg: `Медиана на най-голямото закъснение на пътуване: ${delayText(language, p.medianWorstDelaySeconds)}`, uk: `Медіана найбільшої затримки на поїздку: ${delayText(language, p.medianWorstDelaySeconds)}`, ro: `Mediana celei mai mari întârzieri pe cursă: ${delayText(language, p.medianWorstDelaySeconds)}`, tr: `Sefer başına en büyük gecikmenin medyanı: ${delayText(language, p.medianWorstDelaySeconds)}` }));
  if (p.untimed > 0) facts.push(pick(language, { de: `${counted(language, p.untimed, "weitere Fahrt", "weitere Fahrten")} ohne zählbare Verspätung gemeldet`, en: `${counted(language, p.untimed, "further trip", "further trips")} reported without a delay to count`, ru: `ещё поездок без учитываемой задержки: ${count(language, p.untimed)}`, bg: `още ${counted(language, p.untimed, "пътуване", "пътувания")} без закъснение за броене`, uk: `ще поїздок без врахованої затримки: ${count(language, p.untimed)}`, ro: `încă ${counted(language, p.untimed, "cursă raportată", "curse raportate")} fără o întârziere de numărat`, tr: `sayılacak gecikme olmadan bildirilen ${count(language, p.untimed)} sefer daha` }));
  if (p.observedAt !== null) facts.push(pick(language, { de: `neueste gezählte Meldung ${standTime(p.observedAt, language)}`, en: `newest report counted ${standTime(p.observedAt, language)}`, ru: `новейшее учтённое сообщение ${standTime(p.observedAt, language)}`, bg: `най-новото преброено съобщение ${standTime(p.observedAt, language)}`, uk: `найновіше враховане повідомлення ${standTime(p.observedAt, language)}`, ro: `cea mai nouă raportare numărată ${standTime(p.observedAt, language)}`, tr: `sayılan en yeni bildirim ${standTime(p.observedAt, language)}` }));
  if (facts.length > 0) out.push(`${facts.join("; ").replace(/^./u, (c) => c.toUpperCase())}.`);
  out.push(countedNote(language, p.lateOverMin), ...trendLines(language, p));
  out.push(TRANSIT_WORDS.changeOnly[language], perLineNote(language, p.sourceFamily));
  return out;
}

/** An alert's headline: translated where the API has it, else as published; "" for none. */
export function alertHead(a: { header: string | null; headerTranslation?: T.MessageTranslation }, language: Language): string {
  const own = a.header?.trim() ?? "";
  return own === "" ? "" : translated(a.headerTranslation, language) ?? own;
}

/** "- RE 1, RB 2: Bauarbeiten (until 12.12., 18:00)": an alert's lines, its headline and when it ends. */
function alertLine(language: Language, a: T.DisruptionAlert): string {
  const head = alertHead(a, language) || pick(language, { de: "(ohne veröffentlichte Überschrift)", en: "(no headline published)", ru: `(заголовок не опубликован)`, bg: `(без публикувано заглавие)`, uk: `(заголовок не опубліковано)`, ro: `(niciun titlu publicat)`, tr: `(başlık yayımlanmadı)` });
  const until = a.inForceUntil === null ? "" : pick(language, { de: ` (bis ${standTime(a.inForceUntil, language)})`, en: ` (until ${standTime(a.inForceUntil, language)})`, ru: ` (до ${standTime(a.inForceUntil, language)})`, bg: ` (до ${standTime(a.inForceUntil, language)})`, uk: ` (до ${standTime(a.inForceUntil, language)})`, ro: ` (până la ${standTime(a.inForceUntil, language)})`, tr: ` (${standTime(a.inForceUntil, language)} tarihine kadar)` });
  return `- ${a.lines.length > 0 ? `${a.lines.join(", ")}: ` : ""}${head}${until}`;
}

/** The alerts in force, with how many there are when the list is cut; or why none is said. */
export function alertLines(language: Language, label: string, data: T.DisruptionData): string[] {
  const none = noAlertBlock(language, label, data);
  if (none !== undefined) return [none];
  const total = Math.max(data.alertsTotal, data.alerts.length);
  const cut = total > data.alerts.length ? pick(language, { de: `, ${data.alerts.length} davon hier`, en: `, ${data.alerts.length} of them here`, ru: `, из них здесь: ${data.alerts.length}`, bg: `, ${data.alerts.length} от тях тук`, uk: `, з них тут: ${data.alerts.length}`, ro: `, dintre care ${data.alerts.length} aici`, tr: `, bunların ${data.alerts.length} tanesi burada` }) : "";
  return [pick(language, { de: `${counted(language, total, "Störungsmeldung", "Störungsmeldungen")} in Kraft für ${label}${cut}:`, en: `${counted(language, total, "service alert", "service alerts")} in force for ${label}${cut}:`, ru: `Действующие сообщения о сбоях для ${label}: ${count(language, total)}${cut}:`, bg: `${counted(language, total, "съобщение за смущение", "съобщения за смущения")} в сила за ${label}${cut}:`, uk: `Чинні повідомлення про збої для ${label}: ${count(language, total)}${cut}:`, ro: `${counted(language, total, "avertizare de serviciu", "avertizări de serviciu")} în vigoare pentru ${label}${cut}:`, tr: `${label} için yürürlükte ${count(language, total)} aksaklık bildirimi${cut}:` }), ...data.alerts.map((a) => alertLine(language, a)), ...machineNote(data.alerts.some((a) => byMachine(a.headerTranslation, language)), language)];
}

/** A region's answer: the window's figures, a blank line, then the alerts. */
export function regionAnswer(language: Language, label: string, alertsLabel: string, data: T.DisruptionData): string {
  return [...windowLines(language, label, data), "", ...alertLines(language, alertsLabel, data)].join("\n");
}

/** No alert for the area within the lookback, and the day the last one came. */
function silentSince(language: Language, day: string, lookbackDays: number): string {
  const since = pick(language, { de: ` — die letzte kam am ${day.split("-").reverse().join(".")}`, en: ` — the last one arrived on ${day}`, ru: ` — последнее поступило ${localDay(`${day}T12:00:00Z`, language, true)}`, bg: ` — последното постъпи на ${localDay(`${day}T12:00:00Z`, language, true)}`, uk: ` — останнє надійшло ${localDay(`${day}T12:00:00Z`, language, true)}`, ro: ` — ultima a sosit la ${localDay(`${day}T12:00:00Z`, language, true)}`, tr: ` — sonuncusu ${localDay(`${day}T12:00:00Z`, language, true)} tarihinde geldi` });
  return pick(language, { de: `Keine der Meldungsquellen, die ich lese, hat in den letzten ${lookbackDays} Tagen eine Meldung für dieses Gebiet veröffentlicht${since}`, en: `none of the alert sources I read has published an alert for this area in the last ${lookbackDays} days${since}`, ru: `ни один из читаемых мной источников не опубликовал за последние ${lookbackDays} дн. сообщения для этой местности${since}`, bg: `нито един от източниците, които чета, не е публикувал съобщение за този район през последните ${lookbackDays} дни${since}`, uk: `жодне з джерел, які я читаю, не опублікувало за останні ${lookbackDays} дн. повідомлення для цієї місцевості${since}`, ro: `niciuna dintre sursele pe care le citesc nu a publicat o avertizare pentru această zonă în ultimele ${lookbackDays} zile${since}`, tr: `okuduğum kaynakların hiçbiri son ${lookbackDays} günde bu bölge için bildirim yayımlamadı${since}` });
}

/**
 * What "none in force" does not say. The API knows only that some source placed an alert in the Land lately (alertsCoverage),
 * not whose alerts it holds: a town's own operators may publish theirs where no source read here has them.
 */
function operatorsUnknown(language: Language): string {
  return pick(language, {
    de: "Das heißt nicht, dass der Verkehr dort störungsfrei läuft: Ob die örtlichen Verkehrsbetriebe ihre Meldungen an die Quellen geben, die ich lese, weiß ich nicht. Bitte beim Betreiber nachsehen.",
    en: "That does not mean services there run without disruption: I do not know whether the local transport operators give their alerts to the sources I read. Check with the operator.",
    ru: "Это не значит, что транспорт там работает без сбоев: я не знаю, передают ли местные перевозчики свои сообщения источникам, которые я читаю. Проверьте у перевозчика.",
    bg: "Това не означава, че транспортът там се движи без смущения: не знам дали местните превозвачи подават съобщенията си към източниците, които чета. Проверете при превозвача.",
    uk: "Це не означає, що транспорт там працює без збоїв: я не знаю, чи передають місцеві перевізники свої повідомлення джерелам, які я читаю. Перевірте у перевізника.",
    ro: "Asta nu înseamnă că transportul funcționează acolo fără perturbări: nu știu dacă operatorii locali își transmit avertizările către sursele pe care le citesc. Verificați la operator.",
    tr: "Bu, oradaki ulaşımın aksamadan işlediği anlamına gelmez: yerel işletmecilerin bildirimlerini okuduğum kaynaklara verip vermediğini bilmiyorum. İşletmeciden kontrol edin.",
  });
}

/** No alert in force: the feeds not current, no source covering the area (with its last day), or none in force; undefined when alerts are listed. */
export function noAlertBlock(language: Language, label: string, data: T.DisruptionData): string | undefined {
  if (data.alerts.length > 0) return undefined;
  if (data.alertsChecked !== true) return TRANSIT_WORDS.alertsNotCurrent(language, label);
  const cov = data.alertsCoverage ?? null;
  if (cov !== null && !cov.covered) {
    const times = cov.lands.map((l) => l.newestAlertSeenAt).filter((t): t is string => t !== null).sort();
    const newest = times.at(-1);
    const day = newest === undefined ? null : new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(newest));
    // Never seen says no more than that: a nationwide source may cover the area and have had nothing to say of it.
    const said = day === null
      ? pick(language, { de: "Keine der Meldungsquellen, die ich lese, hat je eine Störung für dieses Gebiet gemeldet", en: "no alert source I read has ever reported a disruption for this area", ru: "ни один из читаемых мной источников ещё ни разу не сообщал о сбое для этой местности", bg: "нито един от източниците, които чета, никога не е съобщавал за смущение за този район", uk: "жодне з джерел, які я читаю, ще ніколи не повідомляло про збій для цієї місцевості", ro: "niciuna dintre sursele pe care le citesc nu a raportat vreodată o perturbare pentru această zonă", tr: "okuduğum kaynakların hiçbiri bu bölge için şimdiye kadar hiç aksaklık bildirmedi" })
      : silentSince(language, day, cov.lookbackDays);
    return pick(language, { de: `Störungsmeldungen für ${label}: ${said}. Dass keine in Kraft ist, heißt hier also nichts — Umleitungen oder Sperrungen können trotzdem bestehen.`, en: `Service alerts for ${label}: ${said}, so "none in force" means nothing here — diversions or closures may still exist.`, ru: `Сообщения о сбоях для ${label}: ${said}. Поэтому «нет действующих» здесь ничего не значит — объезды или перекрытия всё равно могут быть.`, bg: `Съобщения за смущения за ${label}: ${said}. Затова „няма в сила“ тук не означава нищо — обходи или затваряния все пак може да има.`, uk: `Повідомлення про збої для ${label}: ${said}. Тому «немає чинних» тут нічого не означає — об'їзди чи перекриття все одно можуть бути.`, ro: `Avertizări de serviciu pentru ${label}: ${said}, deci „niciuna în vigoare” nu înseamnă nimic aici — ocolirile sau închiderile pot exista totuși.`, tr: `${label} için aksaklık bildirimleri: ${said}; bu yüzden "yürürlükte yok" burada bir şey ifade etmez — güzergâh değişiklikleri veya kapanmalar yine de olabilir.` });
  }
  const none = pick(language, { de: `Veröffentlichte Störungsmeldungen für ${label} (Umleitungen, gesperrte Haltestellen): derzeit keine in Kraft.`, en: `Published service alerts for ${label} (diversions, closed stops): none in force now.`, ru: `Опубликованные сообщения о сбоях для ${label} (объезды, закрытые остановки): сейчас действующих нет.`, bg: `Публикувани съобщения за смущения за ${label} (обходи, затворени спирки): в момента няма в сила.`, uk: `Опубліковані повідомлення про збої для ${label} (об'їзди, закриті зупинки): зараз чинних немає.`, ro: `Avertizări de serviciu publicate pentru ${label} (ocoliri, stații închise): niciuna în vigoare acum.`, tr: `${label} için yayımlanmış aksaklık bildirimleri (güzergâh değişiklikleri, kapalı duraklar): şu anda yürürlükte yok.` });
  return cov === null ? none : `${none} ${operatorsUnknown(language)}`;
}
