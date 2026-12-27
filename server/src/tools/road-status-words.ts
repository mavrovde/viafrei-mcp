/**
 * check_road_status's answer for a road asked by its number, in today's words (headLine,
 * itemLines, tailLines, the road-status COPY and strategyLine), from the proposed `roadStatus` the API is asked to
 * send: the tally of the window, the page's entries, the rest counted, the sources that answered with their
 * Stand, the Autobahn GmbH's traffic guidance, and why planned works are answered by road.
 */
import type { Language } from "../presentation.js";
import { berlinTime, localDay, pick, roDe } from "../presentation.js";
import type * as T from "../api/types.js";
import { cutOrWhole, factWords, inTheMessage, KIND } from "./handlers.js";
import { translated, translatedQuote, translator } from "./translations.js";
import { phaseData, withPhase } from "./words-phase.js";
import type { DataMeta } from "../api/client.js";

/** Today's MAX_LIMIT: one answer holds at most this many entries. */
export const ROAD_STATUS_MAX = 11;

/** Today's dayText: the Berlin day ("2026-11-26", "26.11.2026"). */
export function dayText(iso: string, language: Language): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  if (language === "de") return `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
  return language === "en" ? day : localDay(`${day}T12:00:00Z`, language, true);
}

const n = (k: number, one: string, many: string): string => `${k} ${k === 1 ? one : many}`;
/** As n, in Romanian. */
const nRo = (k: number, one: string, many: string): string => n(k, one, `${roDe(k)}${many}`);
const names = (language: Language, xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${pick(language, { de: "und", en: "and", ru: `и`, bg: `и`, uk: `і`, ro: `și`, tr: `ve` })} ${xs[xs.length - 1]!}`;

/**
 * The verdict a "is the A7 open?" asks for, said before the tally (round 2.7.8 Q6 gave the counts and no verdict):
 * a closure in the window is "partly closed" ("within the window" where the window reaches past now) (a section or a junction, never the whole road), a restriction alone
 * "open with restrictions", neither "open as far as reported" — the publishers' reports, not a guarantee.
 */
export function roadVerdict(c: Pick<T.RoadStatus["counts"], "closed" | "restricted">, language: Language, windowed = false): string {
  // A window beyond now counts what is planned in it too: the verdict says so, never "closed" for a closure next week.
  if (c.closed > 0) return windowed ? pick(language, { de: "im Zeitraum teilweise gesperrt", en: "partly closed within the window", ru: `в этот период частично перекрыта`, bg: `в периода частично затворен`, uk: `у цей період частково перекрита`, ro: `parțial închis în interval`, tr: `zaman aralığında kısmen kapalı` }) : pick(language, { de: "teilweise gesperrt", en: "partly closed", ru: `частично перекрыта`, bg: `частично затворен`, uk: `частково перекрита`, ro: `parțial închis`, tr: `kısmen kapalı` });
  if (c.restricted > 0) return windowed ? pick(language, { de: "offen, im Zeitraum mit Einschränkungen", en: "open, with restrictions within the window", ru: `открыта, в этот период с ограничениями`, bg: `отворен, в периода с ограничения`, uk: `відкрита, у цей період з обмеженнями`, ro: `deschis, cu restricții în interval`, tr: `açık, zaman aralığında kısıtlamalı` }) : pick(language, { de: "offen, mit Einschränkungen", en: "open, with restrictions", ru: `открыта, с ограничениями`, bg: `отворен, с ограничения`, uk: `відкрита, з обмеженнями`, ro: `deschis, cu restricții`, tr: `açık, kısıtlamalı` });
  return pick(language, { de: "offen, soweit gemeldet", en: "open as far as reported", ru: `открыта, насколько сообщается`, bg: `отворен, доколкото е съобщено`, uk: `відкрита, наскільки повідомлено`, ro: `deschis, din câte se raportează`, tr: `bildirildiği kadarıyla açık` });
}

/** Today's head line: the verdict, then the tally, its publishers, the window. */
export function roadStatusHead(road: string, s: T.RoadStatus, language: Language): string {
  const c = s.counts;
  const list = pick(language, { de: [n(c.closed, "Sperrung", "Sperrungen"), n(c.restricted, "Einschränkung", "Einschränkungen"), n(c.planned, "geplante Arbeitsstelle", "geplante Arbeitsstellen"),
      ...(c.current > 0 ? [`${n(c.current, "laufende Arbeitsstelle", "laufende Arbeitsstellen")} laut ${names(language, c.currentBy)}`] : [])], en: [n(c.closed, "closure", "closures"), n(c.restricted, "restriction", "restrictions"), `${c.planned} planned roadworks ${c.planned === 1 ? "site" : "sites"}`,
      ...(c.current > 0 ? [`${c.current} current roadworks ${c.current === 1 ? "site" : "sites"} per ${names(language, c.currentBy)}`] : [])], ru: [`перекрытий: ${c.closed}`, `ограничений: ${c.restricted}`, `плановых дорожных работ: ${c.planned}`, ...(c.current > 0 ? [`текущих дорожных работ: ${c.current} по данным ${names(language, c.currentBy)}`] : [])], bg: [n(c.closed, "затваряне", "затваряния"), n(c.restricted, "ограничение", "ограничения"), n(c.planned, "планиран ремонт", "планирани ремонта"), ...(c.current > 0 ? [`${n(c.current, "текущ ремонт", "текущи ремонта")} според ${names(language, c.currentBy)}`] : [])], uk: [`перекриттів: ${c.closed}`, `обмежень: ${c.restricted}`, `планових дорожніх робіт: ${c.planned}`, ...(c.current > 0 ? [`поточних дорожніх робіт: ${c.current} за даними ${names(language, c.currentBy)}`] : [])], ro: [nRo(c.closed, "închidere", "închideri"), nRo(c.restricted, "restricție", "restricții"), nRo(c.planned, "lucrare planificată", "lucrări planificate"), ...(c.current > 0 ? [`${nRo(c.current, "lucrare în curs", "lucrări în curs")} conform ${names(language, c.currentBy)}`] : [])], tr: [`${c.closed} kapanma`, `${c.restricted} kısıtlama`, `${c.planned} planlı yol çalışması`, ...(c.current > 0 ? [`${names(language, c.currentBy)} verisine göre ${c.current} süren yol çalışması`] : [])] });
  const window = s.windowEnd === null ? pick(language, { de: "Zeitraum: jetzt", en: "window: right now", ru: `период: сейчас`, bg: `период: сега`, uk: `період: зараз`, ro: `interval: acum`, tr: `zaman aralığı: şu an` }) : pick(language, { de: `Zeitraum bis ${dayText(s.windowEnd, language)}`, en: `window until ${dayText(s.windowEnd, language)}`, ru: `период до ${dayText(s.windowEnd, language)}`, bg: `период до ${dayText(s.windowEnd, language)}`, uk: `період до ${dayText(s.windowEnd, language)}`, ro: `interval până la ${dayText(s.windowEnd, language)}`, tr: `${dayText(s.windowEnd, language)} tarihine kadar` });
  return `${road}: ${roadVerdict(c, language, s.windowEnd !== null)} — ${list.join(", ")} — ${window}.`;
}

/** A listed item's times as a situation's, for its phase: the whole works end with the measure where it states that. */
const phasedItem = (i: Pick<T.RoadStatusItem, "from" | "to" | "measureTo" | "wordsPhase">) => ({ validity: { from: i.from, until: i.measureTo ?? i.to }, ...(i.wordsPhase === undefined ? {} : { wordsPhase: i.wordsPhase }) });

/** Today's entry line: the label, the road where it is named, the publisher's words, the facts, the span. */
export function roadStatusItem(i: T.RoadStatusItem, language: Language): string {
  const end = i.to;
  const backwards = i.from !== null && end !== null && new Date(end).getTime() < new Date(i.from).getTime();
  const span = [i.from === null ? "" : dayText(i.from, language), end === null || backwards ? "" : dayText(end, language)].filter((x) => x !== "").join("–");
  const whole = i.measureTo === null ? "" : pick(language, { de: `Gesamtmaßnahme bis ${dayText(i.measureTo, language)}`, en: `whole measure until ${dayText(i.measureTo, language)}`, ru: `вся мера до ${dayText(i.measureTo, language)}`, bg: `цялата мярка до ${dayText(i.measureTo, language)}`, uk: `уся міра до ${dayText(i.measureTo, language)}`, ro: `întreaga măsură până la ${dayText(i.measureTo, language)}`, tr: `tüm önlem ${dayText(i.measureTo, language)} tarihine kadar` });
  const dates = withPhase(phasedItem(i), [span, whole].filter((x) => x !== "").join(", "), language);
  const facts = language === "de" || i.facts === null ? [] : factWords(i.facts, language);
  const shown = i.shown === "" ? (i.withheld === true ? `: ${inTheMessage(language)}` : "") : i.by !== undefined ? `: ${translatedQuote(i.shown, i.by === "machine", language)}` : `: ${pick(language, { de: i.shown, en: `Provider text (German): "${i.shown}"`, ru: `Текст поставщика (на немецком): «${i.shown}»`, bg: `Текст на доставчика (на немски): „${i.shown}“`, uk: `Текст постачальника (німецькою): «${i.shown}»`, ro: `Textul furnizorului (în germană): „${i.shown}”`, tr: `Sağlayıcı metni (Almanca): "${i.shown}"` })}`;
  return `• ${i.label}${i.namedRoad ? ` ${i.road}` : ""}${shown}${facts.length === 0 ? "" : ` — ${facts.join(", ")}`}${dates === "" ? "" : ` (${dates})`}`;
}

/** Today's "… N more" line: by road, one answer holds at most ROAD_STATUS_MAX. */
export function roadStatusMore(hidden: number, closures: number, canRaise: boolean, language: Language): string | null {
  if (hidden <= 0) return null;
  const m = ROAD_STATUS_MAX;
  return pick(language, { de: `… ${hidden} ${hidden === 1 ? "weiterer Eintrag" : "weitere Einträge"}${closures > 0 ? `, davon ${n(closures, "Sperrung", "Sperrungen")}` : ""}; `
      + (canRaise ? `mit einem höheren limit (max ${m}) abrufen oder mit place eingrenzen (road und place zusammen).` : `eine Antwort fasst höchstens ${m} — mit place eingrenzen (road und place zusammen), den Zeitraum verkürzen oder eine einzelne Straße abfragen.`), en: `… ${hidden} more ${hidden === 1 ? "entry" : "entries"}${closures > 0 ? `, ${closures} of them ${closures === 1 ? "a closure" : "closures"}` : ""}; `
      + (canRaise ? `ask again with a higher limit (max ${m}) or narrow it with a place (road and place together).` : `one answer holds at most ${m} — narrow it with a place (road and place together), shorten the window or ask about a single road.`), ru: `… ещё записей: ${hidden}${closures > 0 ? `, из них перекрытий: ${closures}` : ""}; ` + (canRaise ? `запросите снова с большим limit (макс. ${m}) или уточните через place (road и place вместе).` : `один ответ вмещает не более ${m} — уточните через place (road и place вместе), сократите период или спросите об одной дороге.`), bg: `… още ${hidden} ${hidden === 1 ? "запис" : "записа"}${closures > 0 ? `, от тях ${n(closures, "затваряне", "затваряния")}` : ""}; ` + (canRaise ? `попитайте отново с по-голям limit (макс. ${m}) или стеснете с place (road и place заедно).` : `един отговор побира най-много ${m} — стеснете с place (road и place заедно), скъсете периода или попитайте за един път.`), uk: `… ще записів: ${hidden}${closures > 0 ? `, з них перекриттів: ${closures}` : ""}; ` + (canRaise ? `запитайте знову з більшим limit (макс. ${m}) або уточніть через place (road і place разом).` : `одна відповідь вміщує не більше ${m} — уточніть через place (road і place разом), скоротіть період або запитайте про одну дорогу.`), ro: `… încă ${hidden} ${hidden === 1 ? "intrare" : `${roDe(hidden)}intrări`}${closures > 0 ? `, dintre care ${nRo(closures, "închidere", "închideri")}` : ""}; ` + (canRaise ? `întrebați din nou cu un limit mai mare (max ${m}) sau restrângeți cu un place (road și place împreună).` : `un răspuns cuprinde cel mult ${m} — restrângeți cu un place (road și place împreună), scurtați intervalul sau întrebați despre un singur drum.`), tr: `… ${hidden} kayıt daha${closures > 0 ? `, bunların ${closures} tanesi kapanma` : ""}; ` + (canRaise ? `daha yüksek bir limit (en fazla ${m}) ile yeniden sorun veya place ile daraltın (road ve place birlikte).` : `bir yanıt en fazla ${m} kayıt içerir — place ile daraltın (road ve place birlikte), zaman aralığını kısaltın veya tek bir yolu sorun.`) });
}

/** Whose words a guidance is quoted in: the operator's own, or a translation of them. */
function guidanceBy(by: "machine" | "table" | "german" | undefined, language: Language): string {
  if (by === "german" && language === "en") return "the Autobahn GmbH's own words, in German";
  if (by === "machine") return pick(language, { de: "maschinelle Übersetzung der Worte der Autobahn GmbH", en: "machine translation of the Autobahn GmbH's German words", ru: "машинный перевод слов Autobahn GmbH с немецкого", bg: "машинен превод на думите на Autobahn GmbH от немски", uk: "машинний переклад слів Autobahn GmbH з німецької", ro: "traducere automată din germană a cuvintelor Autobahn GmbH", tr: "Autobahn GmbH'nin Almanca ifadesinin makine çevirisi" });
  if (by === "table") return pick(language, { de: "Übersetzung der Worte der Autobahn GmbH", en: "the Autobahn GmbH's German words, translated", ru: "слова Autobahn GmbH, перевод с немецкого", bg: "думите на Autobahn GmbH, превод от немски", uk: "слова Autobahn GmbH, переклад з німецької", ro: "cuvintele Autobahn GmbH, traduse din germană", tr: "Autobahn GmbH'nin ifadesi, Almancadan çeviri" });
  return pick(language, { de: "Worte der Autobahn GmbH", en: "the Autobahn GmbH's own words", ru: "слова Autobahn GmbH на немецком", bg: "думите на Autobahn GmbH на немски", uk: "слова Autobahn GmbH німецькою", ro: "cuvintele Autobahn GmbH, în germană", tr: "Autobahn GmbH'nin Almanca ifadesi" });
}

/**
 * A guidance's title and words in one language: on an English answer the operator's own English, and in any language but
 * German the API's translation for what is left, only when nothing stays German beside it; else the operator's German as
 * a whole, so that no word is lost. `by`: who translated, "german" for the German on an answer in another language,
 * undefined for the operator's own words in the answer's language.
 */
export function guidanceWords(g: T.RoadGuidance, language: Language): { title: string | null; words: string | null; by?: "machine" | "table" | "german" } {
  if (language === "de") return { title: g.title, words: g.words };
  const stated = (x: string | null): x is string => x !== null && x.trim() !== "";
  const part = (german: string | null, english: string | null, t: T.MessageTranslation | undefined): { text: string | null; by?: "machine" | "table" } | undefined => {
    if (language === "en" && stated(english)) return { text: english };
    if (!stated(german)) return { text: null };
    const [text, by] = [translated(t, language), translator(t, language)];
    return text === undefined || by === undefined ? undefined : { text, by };
  };
  const title = part(g.title, g.titleEn, g.titleTranslation);
  const words = part(g.words, g.wordsEn, g.wordsTranslation);
  if (title === undefined || words === undefined) return { title: g.title, words: g.words, by: "german" };
  const by = [title.by, words.by].includes("machine") ? "machine" : title.by ?? words.by;
  return { title: title.text, words: words.text, ...(by === undefined ? {} : { by }) };
}

/** Today's strategyLine for guidance: the publisher's title and words, its own English on an English answer. */
export function guidanceLine(g: T.RoadGuidance, language: Language): string {
  const until = g.until === null ? "" : pick(language, { de: ` bis ${berlinTime(g.until)}`, en: ` until ${berlinTime(g.until)}`, ru: ` до ${berlinTime(g.until)}`, bg: ` до ${berlinTime(g.until)}`, uk: ` до ${berlinTime(g.until)}`, ro: ` până la ${berlinTime(g.until)}`, tr: ` ${berlinTime(g.until)} saatine kadar` });
  const place = [g.from, g.to].filter((x, i, ends): x is string => x !== null && x.trim() !== "" && ends.indexOf(x) === i).join(" – ");
  const where = `${until})${place === "" ? "" : pick(language, { de: ` bei ${place}`, en: ` at ${place}`, ru: ` у ${place}`, bg: ` при ${place}`, uk: ` біля ${place}`, ro: ` la ${place}`, tr: ` ${place} yakınında` })}${g.via === null ? "" : pick(language, { de: `: über ${g.via}`, en: `: via ${g.via}`, ru: `: через ${g.via}`, bg: `: през ${g.via}`, uk: `: через ${g.via}`, ro: `: prin ${g.via}`, tr: `: ${g.via} üzerinden` })}`;
  const { title, words, by } = guidanceWords(g, language);
  const quoted = [title, words === title ? null : words].filter((x): x is string => x !== null && x.trim() !== "").map((w) => (pick(language, { de: `„${w}“`, en: `"${w}"`, ru: `«${w}»`, bg: `„${w}“`, uk: `«${w}»`, ro: `„${w}”`, tr: `"${w}"` })));
  const said = quoted.length === 0 ? "" : `: ${quoted.join(" — ")}${language === "de" ? "" : ` (${guidanceBy(by, language)})`}`;
  return pick(language, { de: `• Verkehrslenkung der Autobahn GmbH (strategisches Routing, geschaltet${where}${said}. Empfehlung der Autobahn GmbH, keine Routenempfehlung von ViaFrei.`, en: `• Traffic guidance by the Autobahn GmbH (strategic routing, switched on${where}${said}. The Autobahn GmbH's recommendation, not a route of ViaFrei's.`, ru: `• Управление движением Autobahn GmbH (стратегическая маршрутизация, включено${where}${said}. Рекомендация Autobahn GmbH, а не маршрут ViaFrei.`, bg: `• Управление на движението от Autobahn GmbH (стратегическо пренасочване, включено${where}${said}. Препоръка на Autobahn GmbH, не маршрут на ViaFrei.`, uk: `• Керування рухом Autobahn GmbH (стратегічна маршрутизація, увімкнено${where}${said}. Рекомендація Autobahn GmbH, а не маршрут ViaFrei.`, ro: `• Dirijarea traficului de către Autobahn GmbH (rutare strategică, activată${where}${said}. Recomandarea Autobahn GmbH, nu o rută ViaFrei.`, tr: `• Autobahn GmbH trafik yönlendirmesi (stratejik yönlendirme, açık${where}${said}. Autobahn GmbH'nin önerisidir, ViaFrei'nin rotası değildir.` });
}

/** The whole answer's body: head, entries, the rest, the sources that answered, the guidance, the by-road note. */
export function roadStatusText(road: string, s: T.RoadStatus, language: Language, now: Date = new Date()): string {
  const answered = s.sourcesAnswered.map((x) => (x.asOf === null ? x.label : `${x.label} — ${pick(language, { de: "Stand", en: "As of", ru: `По состоянию на`, bg: `Към`, uk: `Станом на`, ro: `Situația la`, tr: `Veri zamanı` })} ${standOf(x.asOf, language, now)}`)).join("; ");
  return [
    roadStatusHead(road, s, language),
    ...s.items.map((i) => roadStatusItem(i, language)),
    roadStatusMore(s.hidden, s.hiddenClosures, s.canRaise, language),
    pick(language, { de: `Geantwortet haben: ${answered}.`, en: `Sources that answered: ${answered}.`, ru: `Ответили: ${answered}.`, bg: `Отговориха: ${answered}.`, uk: `Відповіли: ${answered}.`, ro: `Surse care au răspuns: ${answered}.`, tr: `Yanıt veren kaynaklar: ${answered}.` }),
    ...s.guidance.map((g) => guidanceLine(g, language)),
    s.plannedByRoad ? pick(language, { de: "Geplante Arbeitsstellen werden nach Straße und Abschnitt geführt — die Planungsdaten enthalten keine Koordinaten, deshalb wird hier nach Straße geantwortet und nicht nach Umkreis.", en: "Planned roadworks are filed by road and section — the planning data carries no coordinates at all, so this is answered by road rather than by radius.", ru: `Плановые дорожные работы ведутся по дороге и участку — в данных планирования вообще нет координат, поэтому ответ дан по дороге, а не по радиусу.`, bg: `Планираните ремонти се водят по път и участък — данните за планиране изобщо нямат координати, затова отговорът е по път, а не по радиус.`, uk: `Планові дорожні роботи ведуться за дорогою й ділянкою — у даних планування взагалі немає координат, тому відповідь дано за дорогою, а не за радіусом.`, ro: `Lucrările planificate sunt evidențiate pe drum și tronson — datele de planificare nu au deloc coordonate, așa că răspunsul este pe drum, nu pe rază.`, tr: `Planlı yol çalışmaları yol ve kesime göre kaydedilir — planlama verilerinde hiç koordinat yok, bu yüzden yanıt yarıçapa göre değil yola göre verilir.` }) : null,
  ].filter((x): x is string => x !== null).join("\n");
}

/** Today's asOfLabel time: the clock today, the day beside it otherwise. */
function standOf(iso: string, language: Language, now: Date): string {
  const same = dayText(iso, "en") === dayText(now.toISOString(), "en");
  return same ? berlinTime(iso) : `${pick(language, { de: dayText(iso, "de").slice(0, 6), en: dayText(iso, "en"), ru: localDay(iso, language, false), bg: localDay(iso, language, false), uk: localDay(iso, language, false), ro: localDay(iso, language, false), tr: localDay(iso, language, false) })} ${berlinTime(iso)}`;
}

/** A planned or current works entry is named by its bucket; any other by the term the API calls it. */
const BUCKET: Record<Language, Record<string, string>> = {
  de: { planned: "Geplante Arbeitsstelle", current: "Laufende Arbeitsstelle", programme: "Arbeitsstelle eines Bauprogramms" },
  en: { planned: "Planned roadworks (geplante Arbeitsstelle)", current: "Current roadworks (laufende Arbeitsstelle)", programme: "Works programme site (Bauprogramm)" }, ru: { planned: "Плановые дорожные работы (geplante Arbeitsstelle)", current: "Текущие дорожные работы (laufende Arbeitsstelle)", programme: "Объект строительной программы (Bauprogramm)" }, bg: { planned: "Планиран ремонт (geplante Arbeitsstelle)", current: "Текущ ремонт (laufende Arbeitsstelle)", programme: "Обект от строителна програма (Bauprogramm)" }, uk: { planned: "Планові дорожні роботи (geplante Arbeitsstelle)", current: "Поточні дорожні роботи (laufende Arbeitsstelle)", programme: "Об'єкт будівельної програми (Bauprogramm)" }, ro: { planned: "Lucrări planificate (geplante Arbeitsstelle)", current: "Lucrări în curs (laufende Arbeitsstelle)", programme: "Șantier al unui program de lucrări (Bauprogramm)" }, tr: { planned: "Planlı yol çalışması (geplante Arbeitsstelle)", current: "Süren yol çalışması (laufende Arbeitsstelle)", programme: "Yapım programı şantiyesi (Bauprogramm)" },
};

/** A source's name as its attribution line opens ("Arbeitsstellen: Bundesanstalt für Straßen- und Verkehrswesen (BASt)"), its family when none. */
export function sourceName(family: string, meta: DataMeta): string {
  const text = meta.attribution?.find((a) => a.family === family)?.text;
  if (text === undefined) return family;
  const cut = [" via ", " | ", ", ", " — "].map((m) => text.indexOf(m)).filter((i) => i > 0);
  return (cut.length === 0 ? text : text.slice(0, Math.min(...cut))).trim();
}

/** The publisher a source's name holds ("Arbeitsstellen: Bundesanstalt … (BASt)" → "Bundesanstalt … (BASt)"): the tally names who counted, not the dataset. */
export function publisherOf(name: string): string {
  const colon = name.indexOf(": ");
  // "Die Autobahn GmbH des Bundes" and "Autobahn GmbH des Bundes" are one publisher: a leading article is not its name.
  return (colon < 0 ? name : name.slice(colon + 2)).trim().replace(/^(?:Die|Der|Das)\s+/u, "");
}

/** A source named in the "answered" line, quoted: its name carries a colon of its own. */
const quoted = (name: string, language: Language): string => (pick(language, { de: `„${name}“`, en: `"${name}"`, ru: `«${name}»`, bg: `„${name}“`, uk: `«${name}»`, ro: `„${name}”`, tr: `"${name}"` }));

/** API 2.0.4's roadStatus read into the answer's words: the publishers named, each entry's label and provider text. */
export function roadStatusOf(s: T.ApiRoadStatus, meta: DataMeta, language: Language): T.RoadStatus {
  const item = (i: T.ApiRoadStatusItem): T.RoadStatusItem => {
    // The road operator's entry: its title, the junction, its description; another publisher's: its message as published.
    const german = i.segments > 0
      ? [[i.title, i.subtitle].filter((x): x is string => x !== null && x.trim() !== "").join(" · "), i.description.join(" ")].filter((x) => x.trim() !== "").join(" — ")
      : i.detail ?? i.place ?? i.title ?? "";
    // The operator's description has no translation, so an entry with one stays German as a whole; its subtitle is a place.
    const t = i.segments > 0 ? (i.description.join("").trim() === "" ? i.titleTranslation : undefined)
      : i.detail !== null ? i.detailTranslation : i.place !== null ? i.placeTranslation : i.titleTranslation;
    const own = german === "" ? undefined : translated(t, language);
    const words = own === undefined ? german : i.segments > 0 ? [own, i.subtitle].filter((x) => x !== null && x.trim() !== "").join(" · ") : own;
    const cut = (text: string): string | undefined => cutOrWhole(text, i.sourceFamily, undefined, meta.attribution?.find((a) => a.family === i.sourceFamily));
    const [shown, by, original] = [cut(words), translator(own === undefined ? undefined : t, language), cut(german)];
    return {
      label: BUCKET[language][i.status] ?? KIND()[language][i.term] ?? i.term,
      road: i.road, namedRoad: i.segments === 0, shown: shown ?? "",
      // A message that may not be cut and is too long for an entry: nothing of it, not its place either.
      ...(shown === undefined ? { withheld: true } : {}),
      ...(shown === undefined || by === undefined ? {} : { by, ...(original === undefined ? {} : { original }) }),
      facts: null, from: i.from, to: i.to, measureTo: i.measureTo, ...(i.wordsPhase === undefined ? {} : { wordsPhase: i.wordsPhase }),
    };
  };
  return {
    counts: { closed: s.counts.closed, restricted: s.counts.restricted, planned: s.counts.planned, current: s.counts.current, currentBy: [...new Set(s.counts.currentFamilies.map((f) => publisherOf(sourceName(f, meta))))] },
    windowEnd: s.windowEnd,
    items: s.items.map(item),
    hidden: s.hidden, hiddenClosures: s.hiddenClosures, canRaise: s.canRaise,
    sourcesAnswered: s.sourcesAnswered.map((x) => ({ label: quoted(sourceName(x.sourceFamily, meta), language), asOf: x.asOf })),
    guidance: s.guidance.map((g) => ({ title: g.title, titleEn: g.titleEnglish, words: g.words, wordsEn: g.wordsEnglish, ...(g.titleTranslation === undefined ? {} : { titleTranslation: g.titleTranslation }), ...(g.wordsTranslation === undefined ? {} : { wordsTranslation: g.wordsTranslation }), from: g.from, to: g.to, via: g.via, until: g.until })),
    plannedByRoad: s.plannedWorksHaveNoCoordinates,
  };
}

/** The entries and the guidance as data: the words the text says, and of a translation the publisher's German beside them. */
export function roadStatusData(s: T.RoadStatus, language: Language): { entries: Record<string, unknown>[]; guidance: Record<string, unknown>[] } {
  return {
    entries: s.items.map((i) => ({
      label: i.label, road: i.road, text: i.shown === "" ? null : i.shown, ...(i.by === undefined ? {} : { textOriginal: i.original ?? null, textMachineTranslated: i.by === "machine" }),
      from: i.from, until: i.to, ...phaseData(phasedItem(i)),
    })),
    guidance: s.guidance.map((g) => {
      const { title, words, by } = guidanceWords(g, language);
      return { title, words, ...(by === undefined || by === "german" ? {} : { titleOriginal: g.title, wordsOriginal: g.words, machineTranslated: by === "machine" }), from: g.from, to: g.to, via: g.via, until: g.until };
    }),
  };
}
