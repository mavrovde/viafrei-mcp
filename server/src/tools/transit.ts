/**
 * check_transit_disruption: a region's realtime window, its trend and its service alerts (transit-words.ts), from what
 * API 2.1 carries; a line asked alone, its alerts anywhere. Never a bare "no disruptions" where trips are late
 * or where the alert feeds could not be asked.
 */
import { asArguments } from "../api/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { toolError, toolResult, type Language, pick, roDe } from "../presentation.js";
import { num, placeMissing, str, type Handler } from "./context.js";
import { kmText } from "./nearby.js";
import { regionOf, type Region } from "./region.js";
import { alertHead, alertLines, coverageOf, regionAnswer, thinOf, trendOf } from "./transit-words.js";
import { byMachine } from "./translations.js";


/** Verbatim from today's server (changeOnlyNote, perLineNote for DELFI, windowPhrase, townNote, alertBlock). */
export const TRANSIT_WORDS = {
  changeOnly: {
    de: "Die Quelle meldet nur Änderungen: die Zahlen beruhen auf den Fahrten, deren Verspätung sich im Zeitfenster bewegt hat, nicht auf allen Fahrten. Wenig Meldungen heißt daher nicht automatisch \"alles pünktlich\".",
    en: "The source reports changes only: these figures cover the trips whose delay moved during the window, not every trip. Few reports therefore does not by itself mean \"everything on time\".", ru: `Источник сообщает только об изменениях: цифры основаны на поездках, задержка которых менялась в интервале, а не на всех поездках. Поэтому мало сообщений само по себе не значит «всё вовремя».`, bg: `Източникът съобщава само промени: цифрите се основават на пътуванията, чието закъснение се е променило в интервала, а не на всички пътувания. Затова малко съобщения само по себе си не означава „всичко е навреме“.`, uk: `Джерело повідомляє лише про зміни: цифри ґрунтуються на поїздках, затримка яких змінювалася в інтервалі, а не на всіх поїздках. Тому мало повідомлень саме по собі не означає «усе вчасно».`, ro: `Sursa raportează doar schimbările: cifrele acoperă cursele a căror întârziere s-a schimbat în interval, nu toate cursele. Puține raportări nu înseamnă deci de la sine „totul la timp”.`, tr: `Kaynak yalnızca değişiklikleri bildiriyor: rakamlar tüm seferleri değil, gecikmesi aralık içinde değişen seferleri kapsar. Bu yüzden az bildirim tek başına "her şey zamanında" anlamına gelmez.`,
  },
  perLine: {
    de: "Einzelne Linien, Fahrten oder Haltestellen kann ich mit diesen Verspätungszahlen nicht beurteilen — die Echtzeitdaten kommen ohne Linienbezug, und ihre Lizenz erlaubt nur Summen über die Region.",
    en: "Individual lines, trips or stops cannot be judged from these delay figures — the realtime data arrives with no line reference, and its licence permits region-wide totals only.", ru: `Отдельные линии, поездки или остановки я по этим данным о задержках оценить не могу — данные реального времени поступают без привязки к линиям, а их лицензия разрешает только суммы по региону.`, bg: `Отделни линии, пътувания или спирки не мога да оценя по тези данни за закъснения — данните в реално време идват без връзка с линия, а лицензът им позволява само суми за региона.`, uk: `Окремі лінії, поїздки чи зупинки я за цими даними про затримки оцінити не можу — дані реального часу надходять без прив'язки до ліній, а їхня ліцензія дозволяє лише суми по регіону.`, ro: `Liniile, cursele sau stațiile individuale nu pot fi evaluate din aceste cifre de întârziere — datele în timp real sosesc fără referință la linie, iar licența lor permite doar totaluri pe regiune.`, tr: `Tek tek hatlar, seferler veya duraklar bu gecikme verilerinden değerlendirilemez — anlık veriler hat bilgisi olmadan gelir ve lisansları yalnızca bölge geneli toplamlara izin verir.`,
  },
  window: (language: Language, minutes: number): string => pick(language, { de: `in den letzten ${minutes} Minuten`, en: `in the last ${minutes} minutes`, ru: `за последние ${minutes} мин`, bg: `през последните ${minutes} минути`, uk: `за останні ${minutes} хв`, ro: `în ultimele ${minutes} ${roDe(minutes)}minute`, tr: `son ${minutes} dakikada` }),
  placed: (language: Language, m: number): string => pick(language, { de: ` (nächstgelegene Region zum Punkt, Mittelpunkt ${kmText(m, language)} entfernt)`, en: ` (nearest region to the point, centre ${kmText(m, language)} away)`, ru: ` (ближайший к точке регион, центр в ${kmText(m, language)})`, bg: ` (най-близкият до точката регион, центърът е на ${kmText(m, language)})`, uk: ` (найближчий до точки регіон, центр за ${kmText(m, language)})`, ro: ` (cea mai apropiată regiune de punct, centrul la ${kmText(m, language)})`, tr: ` (noktaya en yakın bölge, merkezi ${kmText(m, language)} uzaklıkta)` }),
  town: (language: Language, town: string): string => pick(language, { de: ` (der Kreis, in dem ${town} liegt — die Daten sind je Kreis erfasst)`, en: ` (the district ${town} lies in — the data is filed per district)`, ru: ` (район, в котором находится ${town} — данные собираются по районам)`, bg: ` (окръгът, в който се намира ${town} — данните се водят по окръзи)`, uk: ` (район, у якому розташоване ${town} — дані збираються за районами)`, ro: ` (districtul în care se află ${town} — datele sunt înregistrate pe district)`, tr: ` (${town} şehrinin bulunduğu ilçe — veriler ilçe bazında tutulur)` }),
  alertsNotCurrent: (language: Language, label: string): string => pick(language, { de: `Störungsmeldungen für ${label}: Die Meldungsquellen sind gerade nicht aktuell, daher kann ich nicht sagen, ob Umleitungen oder Sperrungen gemeldet sind.`, en: `Service alerts for ${label}: the alert feeds are not current right now, so I cannot say whether any diversions or closures are published.`, ru: `Сообщения о сбоях для ${label}: источники сообщений сейчас не актуальны, поэтому я не могу сказать, сообщается ли об объездах или перекрытиях.`, bg: `Съобщения за смущения за ${label}: източниците на съобщения в момента не са актуални, затова не мога да кажа дали са съобщени обходи или затваряния.`, uk: `Повідомлення про збої для ${label}: джерела повідомлень зараз не актуальні, тому я не можу сказати, чи повідомлено про об'їзди або перекриття.`, ro: `Avertizări de serviciu pentru ${label}: sursele de avertizări nu sunt actuale acum, deci nu pot spune dacă sunt publicate ocoliri sau închideri.`, tr: `${label} için aksaklık bildirimleri: bildirim kaynakları şu anda güncel değil, bu yüzden güzergâh değişikliği veya kapanma bildirilip bildirilmediğini söyleyemem.` }),
  unknownRegion: (language: Language, q: string): string => pick(language, { de: `"${q}" kenne ich als Region nicht. Die Daten sind auf Kreisebene gemeldet — bitte ein Bundesland, eine kreisfreie Stadt oder den Kreis nennen (z. B. "Bayern", "Köln", "Landkreis Fulda").`, en: `I do not know "${q}" as a region. The data is filed at Kreis level — name a Bundesland, a city or the Kreis (for example "Bayern", "Köln", "Landkreis Fulda").`, ru: `«${q}» как регион мне не известно. Данные ведутся на уровне районов (Kreis) — назовите федеральную землю (Bundesland), город или район (например "Bayern", "Köln", "Landkreis Fulda").`, bg: `Не познавам „${q}“ като регион. Данните се водят на ниво окръг (Kreis) — посочете федерална провинция (Bundesland), град или окръг (например "Bayern", "Köln", "Landkreis Fulda").`, uk: `«${q}» як регіон мені не відоме. Дані ведуться на рівні районів (Kreis) — назвіть федеральну землю (Bundesland), місто або район (наприклад "Bayern", "Köln", "Landkreis Fulda").`, ro: `Nu cunosc „${q}” ca regiune. Datele sunt înregistrate la nivel de district (Kreis) — numiți un land (Bundesland), un oraș sau districtul (de exemplu "Bayern", "Köln", "Landkreis Fulda").`, tr: `"${q}" bölge olarak bilmiyorum. Veriler ilçe (Kreis) düzeyinde tutulur — bir eyalet (Bundesland), şehir veya ilçe söyleyin (örneğin "Bayern", "Köln", "Landkreis Fulda").` }),
} as const;

export const checkTransitDisruption: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const line = str(args["line"]);
  if (line === undefined && str(args["region"]) === undefined && (num(args["lat"]) === undefined || num(args["lon"]) === undefined)) return placeMissing(ctx);
  const where = await regionOf(args, ctx);
  if (where.refusal !== undefined) return where.refusal;
  if (where.code === undefined && line === undefined) {
    const region = str(args["region"]);
    return region === undefined ? toolResult(pick(language, { de: "Diese Region kenne ich nicht.", en: "I do not know this region.", ru: `Этот регион мне не известен.`, bg: `Не познавам този регион.`, uk: `Цей регіон мені не відомий.`, ro: `Nu cunosc această regiune.`, tr: `Bu bölgeyi bilmiyorum.` }), where.metas, language) : toolError(TRANSIT_WORDS.unknownRegion(language, region), "not_found", "region");
  }
  const r = await ctx.api.get<T.DisruptionData>("listTransitDisruptions", { area: where.code, line, window_min: num(args["window_min"]), ...asArguments({ area: "region" }) });
  const metas = [r.meta, ...where.metas];
  const lineLabel = line === undefined ? undefined : pick(language, { de: `Linie ${line}`, en: `line ${line}`, ru: `линия ${line}`, bg: `линия ${line}`, uk: `лінія ${line}`, ro: `linia ${line}`, tr: `hat ${line}` });
  // A line alone is read now: its Stand is the read's own time, never a timetable time the API's asOf may carry (#270, round Q98).
  if (where.code === undefined) return toolResult(lineAnswer(language, lineLabel ?? "", r.data).join("\n"), metas, language, { asOf: r.meta.generatedAt });
  // A region asked by its bare code is said by the name the API gives it; a point's region with its centre's distance.
  const name = where.label === undefined || /^[0-9]+$/u.test(where.label) ? r.data.punctuality?.name ?? where.label ?? where.code : where.label;
  const label = `${name}${where.distanceM === undefined ? "" : TRANSIT_WORDS.placed(language, where.distanceM)}${where.town === undefined ? "" : TRANSIT_WORDS.town(language, where.town)}`;
  const alertsLabel = lineLabel === undefined ? label : `${name}, ${lineLabel}`;
  const answer = regionAnswer(language, label, alertsLabel, r.data);
  return toolResult(lineLabel === undefined ? answer : [answer, ...timetableNote(language, lineLabel, r.data)].join("\n"), metas, language, { structured: transitStructured(where.code, name, line, r.data, language) });
};

/**
 * The region's window as the text says it: the late share only where it is the region's (`thin` and its reason where
 * it is not: too little of the reported trips counted, or fewer than thirty, the text's "no reliable share"; the
 * counted part of the reported trips as `coverage`), the minutes past which a trip counts late, the window before and
 * the trend the text says (null where it says none), and the alerts listed and their total, never fewer than listed (transit-words.ts, as the text says it);
 * `alertsCovered` false where no source read had an alert for the region lately, so an empty list says nothing.
 */
function transitStructured(code: string, name: string, line: string | undefined, d: T.DisruptionData, language: Language): Record<string, unknown> {
  const p = d.punctuality;
  const observed = p?.observed ?? 0;
  const before = p?.previous ?? null;
  const thinReason = p === null ? null : thinOf(p);
  // Of a headline the text says translated, the publisher's German too.
  const translatedAlerts = d.alerts.flatMap((a) => (alertHead(a, language) === (a.header?.trim() ?? "") ? [] : [{ headline: alertHead(a, language), headlineOriginal: a.header, headlineMachineTranslated: byMachine(a.headerTranslation, language) }]));
  return {
    region: { code, name }, line: line ?? null, windowMinutes: p?.windowMin ?? null, lateThresholdMinutes: p?.lateOverMin ?? null,
    tripsObserved: observed, tripsLate: p?.late ?? 0, lateShare: p === null || thinReason !== null ? null : p.late / observed, thin: p === null || thinReason !== null, thinReason, coverage: p === null ? null : coverageOf(p),
    previous: before === null ? null : { tripsObserved: before.observed, tripsLate: before.late, lateShare: before.observed === 0 ? null : before.late / before.observed },
    trend: trendOf(p)?.trend ?? null,
    tripsSkippingStops: p?.tripsSkippingStops ?? 0, untimed: p?.untimed ?? 0, stopsReporting: p?.stopsReporting ?? 0,
    medianWorstDelaySeconds: p?.medianWorstDelaySeconds ?? null, observedAt: p?.observedAt ?? null,
    alertsChecked: d.alertsChecked === true, alertsCovered: d.alertsCoverage?.covered ?? null, alertsListed: d.alerts.length, alertsTotal: Math.max(d.alertsTotal, d.alerts.length),
    ...(translatedAlerts.length === 0 ? {} : { translatedAlerts }),
  };
}

/**
 * A line asked with no area: its alerts anywhere, or why none is said, whether the timetable knows it, and that its
 * punctuality is not said, with the region's figures offered instead (#270, round Q98: "Ist die RB33 pünktlich?" got
 * the alerts alone, never that a line's punctuality is not available).
 */
function lineAnswer(language: Language, label: string, data: T.DisruptionData): string[] {
  return [...alertLines(language, label, data), ...timetableNote(language, label, data), linePunctualityNote(language, label)];
}

/** "Pünktlichkeit (Linie RB33): Einzelne Linien … nur als Summe über die Region …", then where the region's figures are. */
export function linePunctualityNote(language: Language, label: string): string {
  return pick(language, {
    de: `Pünktlichkeit (${label}): Einzelne Linien, Fahrten oder Haltestellen kann ich mit den Verspätungszahlen nicht beurteilen — sie werden nur als Summe über die Region ausgewertet. Die Verspätungszahlen der Region, in der die Linie fährt, nenne ich, wenn Sie die Region angeben (Bundesland, Stadt oder Kreis, z. B. "Köln").`,
    en: `Punctuality (${label}): individual lines, trips or stops cannot be judged from the delay figures — they are evaluated as a region-wide total only. Name the region the line runs in (a Bundesland, city or Kreis, for example "Köln") and I give that region's delay figures.`,
    ru: `Пунктуальность (${label}): отдельные линии, поездки или остановки я по данным о задержках оценить не могу — они обрабатываются только как сумма по региону. Назовите регион, где ходит линия (федеральную землю, город или район, например "Köln"), и я назову данные о задержках этого региона.`,
    bg: `Точност (${label}): отделни линии, пътувания или спирки не мога да оценя по данните за закъснения — те се обработват само като сума за региона. Посочете региона, в който се движи линията (федерална провинция, град или окръг, например "Köln"), и ще дам данните за закъснения на този регион.`,
    uk: `Пунктуальність (${label}): окремі лінії, поїздки чи зупинки я за даними про затримки оцінити не можу — вони обробляються лише як сума по регіону. Назвіть регіон, де курсує лінія (федеральну землю, місто або район, наприклад "Köln"), і я назву дані про затримки цього регіону.`,
    ro: `Punctualitate (${label}): liniile, cursele sau stațiile individuale nu pot fi evaluate din cifrele de întârziere — sunt evaluate doar ca total pe regiune. Numiți regiunea în care circulă linia (un land, un oraș sau un district, de exemplu "Köln") și vă dau cifrele de întârziere ale acelei regiuni.`,
    tr: `Dakiklik (${label}): tek tek hatlar, seferler veya duraklar gecikme verilerinden değerlendirilemez — yalnızca bölge geneli toplam olarak değerlendirilir. Hattın geçtiği bölgeyi söyleyin (bir eyalet, şehir veya ilçe, örneğin "Köln"), o bölgenin gecikme verilerini vereyim.`,
  });
}

/** The timetable's word on the line asked, only when it was there to ask and knows no such line. */
function timetableNote(language: Language, label: string, data: T.DisruptionData): string[] {
  const t = data.line ?? null;
  if (t === null || !t.checked || t.inTimetable) return [];
  return [pick(language, { de: `Eine ${label} steht in keinem Fahrplan, den ich lese — bitte den Liniennamen prüfen.`, en: `No ${label} is in any timetable I read — check the line name.`, ru: `${label} нет ни в одном расписании, которое я читаю — проверьте название линии.`, bg: `${label} не е в нито едно разписание, което чета — проверете името на линията.`, uk: `${label} немає в жодному розкладі, який я читаю — перевірте назву лінії.`, ro: `Nicio ${label} nu apare în orarele pe care le citesc — verificați numele liniei.`, tr: `${label} okuduğum hiçbir tarifede yok — hat adını kontrol edin.` })];
}
