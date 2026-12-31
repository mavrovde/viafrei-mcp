/**
 * What a city or Land states of its roadworks beyond words and dates (API 2.28.0's `workFacts`, viafrei-api #546): the
 * width left, the weight and speed limit, the closed lanes and paths, the hours of work, the stretch, the reason and the
 * publisher's page. A figure not published is not said. The hours are the publisher's words, Berlin time: they are said
 * as the hours of work, never as "closed now".
 */
import type * as T from "../api/types.js";
import { localeOf, pick, type Language } from "../presentation.js";
import { byMachine, translated } from "./translations.js";
import { phaseIdle, wordsToCome, type Phased } from "./words-phase.js";
import { wordOf } from "./closed-list.js";
import { numberFormat } from "../formatters.js";

/** The explanation is said to this length in a line; the structured data holds it whole. */
const EXPLAINED_CHARS = 200;

const quote = (text: string, language: Language): string => {
  const said = text.replace(/["„“”‟«»]/gu, "'").replace(/\s+/gu, " ").trim();
  return pick(language, { de: `„${said}“`, en: `"${said}"`, ru: `«${said}»`, bg: `„${said}“`, uk: `«${said}»`, ro: `„${said}”`, tr: `"${said}"` });
};
const cut = (s: string): string => (s.length <= EXPLAINED_CHARS ? s : `${s.slice(0, EXPLAINED_CHARS).replace(/\s+\S*$/u, "")} …`);

/** The publisher's words under their label: the translation where the API gives one, else the German, said to be German. */
function own(label: string, text: string | null, t: T.MessageTranslation | undefined, language: Language, short: (s: string) => string): string[] {
  if (text === null || text.trim() === "") return [];
  const done = translated(t, language);
  if (done !== undefined) return [`${label}: ${quote(short(done), language)}`];
  const german = pick(language, { de: "auf Deutsch", en: "in German", ru: "на немецком", bg: "на немски", uk: "німецькою", ro: "în germană", tr: "Almanca" });
  return [`${label}${language === "de" ? "" : ` (${german})`}: ${quote(short(text), language)}`];
}

/** A closed path in words, of works still to come as one that will be closed; one the list does not hold (open enumeration) is not named by its code. */
function pathWords(language: Language, toCome: boolean): Readonly<Record<string, string>> {
  if (toCome) {
    return pick(language, {
      de: { carriageway: "Fahrbahn wird gesperrt", footway: "Gehweg wird gesperrt", cycleway: "Radweg wird gesperrt" },
      en: { carriageway: "carriageway will be closed", footway: "footway will be closed", cycleway: "cycle path will be closed" },
      ru: { carriageway: "проезжая часть будет закрыта", footway: "тротуар будет закрыт", cycleway: "велодорожка будет закрыта" },
      bg: { carriageway: "платното ще бъде затворено", footway: "тротоарът ще бъде затворен", cycleway: "велоалеята ще бъде затворена" },
      uk: { carriageway: "проїзну частину буде закрито", footway: "тротуар буде закрито", cycleway: "велодоріжку буде закрито" },
      ro: { carriageway: "carosabilul va fi închis", footway: "trotuarul va fi închis", cycleway: "pista de biciclete va fi închisă" },
      tr: { carriageway: "taşıt yolu kapatılacak", footway: "yaya yolu kapatılacak", cycleway: "bisiklet yolu kapatılacak" },
    });
  }
  return pick(language, {
    de: { carriageway: "Fahrbahn gesperrt", footway: "Gehweg gesperrt", cycleway: "Radweg gesperrt" },
    en: { carriageway: "carriageway closed", footway: "footway closed", cycleway: "cycle path closed" },
    ru: { carriageway: "проезжая часть закрыта", footway: "тротуар закрыт", cycleway: "велодорожка закрыта" },
    bg: { carriageway: "платното е затворено", footway: "тротоарът е затворен", cycleway: "велоалеята е затворена" },
    uk: { carriageway: "проїзну частину закрито", footway: "тротуар закрито", cycleway: "велодоріжку закрито" },
    ro: { carriageway: "carosabil închis", footway: "trotuar închis", cycleway: "pistă de biciclete închisă" },
    tr: { carriageway: "taşıt yolu kapalı", footway: "yaya yolu kapalı", cycleway: "bisiklet yolu kapalı" },
  });
}

/** Whether the works limit a vehicle's width or weight. */
const limitsVehicles = (s: Pick<T.RoadSituation, "workFacts">): boolean => typeof s.workFacts?.remainingWidthM === "number" || typeof s.workFacts?.maxWeightT === "number";

/** What a vehicle's driver asks of a place, each part in its own order: what `leads` (closures and jams), then the works that limit a width or weight, then the rest. */
export function forVehicle<R extends Pick<T.RoadSituation, "workFacts">>(rows: readonly R[], leads: (s: R) => boolean): R[] {
  const rank = (s: R): number => (leads(s) ? 0 : limitsVehicles(s) ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

/** Under a list whose publisher states facts of works, once: a width or weight not said is not published, which is no "no limit". */
export function limitsUnsaid(rows: readonly Pick<T.RoadSituation, "workFacts">[], language: Language): string[] {
  if (!rows.some((s) => (s.workFacts ?? null) !== null)) return [];
  return [pick(language, {
    de: "Wo keine Breite oder kein Gewicht steht, ist nichts veröffentlicht; eine Grenze kann es trotzdem geben.",
    en: "Where no width or no weight is stated, none is published; there may still be a limit.",
    ru: "Где не указаны ширина или вес, они не опубликованы; ограничение всё равно возможно.",
    bg: "Където не е посочена ширина или тегло, такива не са публикувани; въпреки това може да има ограничение.",
    uk: "Де не вказано ширину або вагу, їх не опубліковано; обмеження все одно можливе.",
    ro: "Unde nu este indicată o lățime sau o greutate, nu s-a publicat niciuna; o limită poate exista totuși.",
    tr: "Genişlik veya ağırlık belirtilmeyen yerde bu bilgi yayımlanmamıştır; yine de bir sınır olabilir.",
  })];
}

/** Whether works have begun: a path is closed now only while they last. */
export type WorksState = "to_come" | "now" | "over";
export function worksNow(s: Phased, now: Date): WorksState {
  if (wordsToCome(s, now)) return "to_come";
  return phaseIdle(s, now) || Date.parse(s.validity.until ?? "") <= now.getTime() ? "over" : "now";
}

/** A published length in words; none where it is not published. */
function lengthOf(s: { lengthM: number | null }, language: Language): string[] {
  if (s.lengthM === null || s.lengthM <= 0) return [];
  const v = numberFormat(localeOf(language), { maximumFractionDigits: 2 }).format(s.lengthM);
  return [pick(language, { de: `${v} m lang`, en: `${v} m long`, ru: `длина ${v} м`, bg: `дължина ${v} м`, uk: `довжина ${v} м`, ro: `lungime ${v} m`, tr: `${v} m uzunluğunda` })];
}

/** What a row states no fact of. */
const NO_FACTS = (): T.WorkFacts => ({ remainingWidthM: null, maxWeightT: null, speedLimitKmh: null, hoursText: null, from: null, to: null, closedPaths: null, explanation: null, publisherPage: null });

/** A row's facts; those of a row that states its closed lanes alone are none but these. */
const factsOf = (s: Pick<T.RoadSituation, "workFacts" | "lanes">): T.WorkFacts | null => s.workFacts ?? (typeof s.lanes?.closed === "number" ? NO_FACTS() : null);

/**
 * The facts of a row of works, in the order a driver needs them; none where the publisher states none. A publisher that
 * states the lanes and nothing else is heard too (2026-12-25: a closed lane on the L96 was never named).
 */
export function workFactsText(s: Pick<T.RoadSituation, "workFacts" | "lanes" | "lengthM">, language: Language, state: WorksState = "now"): string[] {
  const f = factsOf(s);
  if (f === null) return [];
  const n = (x: number): string => numberFormat(localeOf(language), { maximumFractionDigits: 2 }).format(x);
  const figure = (x: number | null | undefined, say: (v: string) => string): string[] => (typeof x === "number" && x > 0 ? [say(n(x))] : []);
  const total = s.lanes?.total ?? null;
  const paths = pathWords(language, state === "to_come");
  const [from, to] = [f.from?.trim() ?? "", f.to?.trim() ?? ""];
  const one = from === to ? from : `${from}${to}`;
  const stretch = from !== "" && to !== "" && from !== to
    ? pick(language, { de: `von ${from} bis ${to}`, en: `from ${from} to ${to}`, ru: `от ${from} до ${to}`, bg: `от ${from} до ${to}`, uk: `від ${from} до ${to}`, ro: `de la ${from} până la ${to}`, tr: `${from} ile ${to} arasında` })
    : pick(language, { de: `bei ${one}`, en: `at ${one}`, ru: `у ${one}`, bg: `при ${one}`, uk: `біля ${one}`, ro: `la ${one}`, tr: `${one} yakınında` });
  return [
    ...figure(f.remainingWidthM, (v) => pick(language, { de: `Restbreite ${v} m`, en: `${v} m of width left`, ru: `оставшаяся ширина ${v} м`, bg: `оставаща ширина ${v} м`, uk: `залишкова ширина ${v} м`, ro: `lățime rămasă ${v} m`, tr: `kalan genişlik ${v} m` })),
    ...figure(f.maxWeightT, (v) => pick(language, { de: `höchstens ${v} t`, en: `at most ${v} t`, ru: `не более ${v} т`, bg: `най-много ${v} т`, uk: `не більше ${v} т`, ro: `cel mult ${v} t`, tr: `en fazla ${v} t` })),
    ...figure(f.speedLimitKmh, (v) => pick(language, { de: `Tempo ${v}`, en: `speed limit ${v} km/h`, ru: `ограничение ${v} км/ч`, bg: `ограничение ${v} км/ч`, uk: `обмеження ${v} км/год`, ro: `limită ${v} km/h`, tr: `hız sınırı ${v} km/sa` })),
    // what is closed is said of works that last or are to come, never of those that are over
    ...figure(state === "over" ? null : s.lanes?.closed, (v) => (total === null
      ? pick(language, { de: `gesperrte Fahrstreifen: ${v}`, en: `lanes closed: ${v}`, ru: `закрыто полос: ${v}`, bg: `затворени ленти: ${v}`, uk: `закрито смуг: ${v}`, ro: `benzi închise: ${v}`, tr: `kapalı şerit: ${v}` })
      : pick(language, { de: `gesperrte Fahrstreifen: ${v} von ${total}`, en: `lanes closed: ${v} of ${total}`, ru: `закрыто полос: ${v} из ${total}`, bg: `затворени ленти: ${v} от ${total}`, uk: `закрито смуг: ${v} з ${total}`, ro: `benzi închise: ${v} din ${total}`, tr: `kapalı şerit: ${v} / ${total}` }))),
    ...(state === "over" ? [] : (f.closedPaths ?? [])).flatMap((p) => paths[p] ?? []),
    ...lengthOf(s, language),
    ...(one === "" ? [] : [stretch]),
    ...own(pick(language, { de: "Arbeitszeiten laut Herausgeber", en: "hours of work as published", ru: "часы работ по данным источника", bg: "часове на работа според източника", uk: "години робіт за даними джерела", ro: "programul lucrărilor conform sursei", tr: "kaynağa göre çalışma saatleri" }), f.hoursText, f.hoursTextTranslation, language, (x) => x),
    ...own(pick(language, { de: "Erläuterung", en: "explanation", ru: "пояснение", bg: "обяснение", uk: "пояснення", ro: "explicație", tr: "açıklama" }), f.explanation, f.explanationTranslation, language, cut),
    ...(f.publisherPage === null ? [] : [`${pick(language, { de: "Seite des Herausgebers", en: "publisher's page", ru: "страница источника", bg: "страница на източника", uk: "сторінка джерела", ro: "pagina sursei", tr: "kaynağın sayfası" })}: ${f.publisherPage}`]),
  ];
}

type Sectioned = Pick<T.RoadSituation, "sections" | "kind" | "validity">;

/** How far works lie from the asked place: the nearest of their sections; undefined for a read without distances. */
export function nearestM(s: Pick<T.RoadSituation, "sections" | "distanceM">): number | undefined {
  return typeof s.distanceM === "number" ? Math.min(s.distanceM, ...(s.sections ?? []).map((x) => x.distanceM)) : undefined;
}

/**
 * Works their publisher states in several sections, told once: how many, what is alike in all of them (their place,
 * facts and times) once, and then each with only what differs and how far it is. Sections of which all that is alike,
 * such as the two directions of one stretch, are said together with their number. `when` words a section's times where
 * they are not the entry's own, `far` its distance. Nothing for works of one row.
 */
export function sectionsText(s: Sectioned, language: Language, now: Date, when: (v: T.RoadSection["validity"]) => string, far: (m: number) => string): string[] {
  const sections = s.sections ?? [];
  if (sections.length < 2) return [];
  const mixed = sections.some((x) => x.kind !== sections[0]!.kind);
  const shut = pick(language, { de: "gesperrt", en: "closed", ru: "закрыто", bg: "затворено", uk: "закрито", ro: "închis", tr: "kapalı" });
  const open = pick(language, { de: "nicht voll gesperrt", en: "not fully closed", ru: "закрыто не полностью", bg: "не е изцяло затворено", uk: "закрито не повністю", ro: "nu este închis complet", tr: "tamamen kapalı değil" });
  const closed: Record<T.RoadKind, string> = { closure: shut, roadworks: open, jam: open, accident: open, hazard: open, restriction: open, weather: open, recommendation: open, other: open };
  const onePlace = sections.every((x) => x.place !== null && x.place === sections[0]!.place);
  const each = sections.map((x) => [
    // a section with no length says its place, which else repeats it; a place they all share is said once
    ...(x.place !== null && (onePlace || x.lengthM === null) ? [x.place] : []),
    ...(mixed ? [wordOf(closed, x.kind)].filter((w) => w !== undefined) : []),
    ...workFactsText(x, language, worksNow(x, now)),
    ...(factsOf(x) === null ? lengthOf(x, language) : []),
    ...(x.validity.from === s.validity.from && x.validity.until === s.validity.until ? [] : [when(x.validity)]),
  ]);
  const alike = each[0]!.filter((w) => each.every((words) => words.includes(w)));
  const said = new Map<string, number>();
  sections.forEach((x, i) => {
    const words = [...each[i]!.filter((w) => !alike.includes(w)), far(x.distanceM)].join(", ");
    said.set(words, (said.get(words) ?? 0) + 1);
  });
  const list = `${alike.length === 0 ? "" : ` (${pick(language, { de: "alle", en: "all", ru: "все", bg: "всички", uk: "усі", ro: "toate", tr: "tümü" })}: ${alike.join(", ")})`}: ${[...said].map(([words, n]) => (n === 1 ? words : `${n} × ${words}`)).join("; ")}`;
  const n = sections.length;
  return [pick(language, { de: `${n} Abschnitte${list}`, en: `${n} sections${list}`, ru: `участков: ${n}${list}`, bg: `участъци: ${n}${list}`, uk: `ділянок: ${n}${list}`, ro: `${n} tronsoane${list}`, tr: `${n} kesim${list}` })];
}

/** The sections as data, each whole; nothing for works of one row. */
export function sectionsData(s: Pick<T.RoadSituation, "sections">): Record<string, unknown> {
  if (s.sections === undefined) return {};
  return { sections: s.sections.map((x) => ({ id: x.id, kind: x.kind, severity: x.severity, place: x.place, from: x.validity.from, until: x.validity.until, distanceM: x.distanceM, lengthM: x.lengthM, lanesClosed: x.lanes?.closed ?? null, lanesTotal: x.lanes?.total ?? null, ...workFactsData(x) })) };
}

/** Whether a fact said is a machine's translation, which a list then says once. */
export const workFactsMachine = (s: Pick<T.RoadSituation, "workFacts" | "sections">, language: Language): boolean => [s, ...(s.sections ?? [])].some((x) => factsMachine(x, language));
const factsMachine = (s: Pick<T.RoadSituation, "workFacts">, language: Language): boolean => byMachine(s.workFacts?.hoursTextTranslation, language) || byMachine(s.workFacts?.explanationTranslation, language);

/** The facts as data, the publisher's words whole and in German; nothing for a row without them. */
export function workFactsData(s: Pick<T.RoadSituation, "workFacts" | "lanes">): Record<string, unknown> {
  const f = factsOf(s);
  if (f === null) return {};
  return { works: {
    remainingWidthM: f.remainingWidthM, maxWeightT: f.maxWeightT, speedLimitKmh: f.speedLimitKmh, lanesClosed: s.lanes?.closed ?? null, lanesTotal: s.lanes?.total ?? null,
    closedPaths: f.closedPaths, stretchFrom: f.from, stretchTo: f.to, hoursOfWork: f.hoursText, explanation: f.explanation, publisherPage: f.publisherPage,
  } };
}
