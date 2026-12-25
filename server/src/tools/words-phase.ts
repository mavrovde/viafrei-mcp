/**
 * Works told in phases, each with its own time (API 2.26.0's `wordsPhase`, viafrei-api #553): the words of an entry are
 * those of one phase, so its times are said beside them and the whole works' apart. The words of a phase that has not
 * begun, or is over, say nothing of the road now: such an entry is never a closure in force.
 */
import type * as T from "../api/types.js";
import { berlinDateTime, pick, type Language } from "../presentation.js";

type Phased = Pick<T.RoadSituation, "validity" | "wordsPhase">;

/** When what the entry's words say begins: their phase's start where they are a phase's, else the entry's. */
export const wordsStart = (s: Phased): string | null => (s.wordsPhase === undefined ? s.validity.from : s.wordsPhase.from);

/** Whether the words are of a phase that is not in force: not begun yet, or over. */
export const phaseIdle = (s: Pick<T.RoadSituation, "wordsPhase">): boolean => s.wordsPhase !== undefined && s.wordsPhase.state !== "in_force";

/** Whether what the words say is still to come at `now`. */
export const wordsToCome = (s: Phased, now: Date): boolean => {
  if (s.wordsPhase?.state === "not_begun") return true;
  const from = wordsStart(s);
  return from !== null && Date.parse(from) > now.getTime();
};

/** "Bauphase 01.12.2026, 08:00 – 05.12.2026, 18:00, noch nicht begonnen". */
export function phaseWords(p: T.WordsPhase, language: Language): string {
  const [from, until] = [p.from, p.until].map((t) => (t === null ? null : berlinDateTime(t, language)));
  const span = from !== null && until !== null ? `${from} – ${until}`
    : from !== null ? pick(language, { de: `ab ${from}`, en: `from ${from}`, ru: `с ${from}`, bg: `от ${from}`, uk: `з ${from}`, ro: `de la ${from}`, tr: `${from} itibarıyla` })
    : until !== null ? pick(language, { de: `bis ${until}`, en: `until ${until}`, ru: `до ${until}`, bg: `до ${until}`, uk: `до ${until}`, ro: `până la ${until}`, tr: `${until} tarihine kadar` })
    : null;
  const name = pick(language, { de: "diese Bauphase", en: "this phase of the works", ru: "этот этап работ", bg: "този етап от ремонта", uk: "цей етап робіт", ro: "această fază a lucrărilor", tr: "çalışmanın bu aşaması" });
  const state = p.state === "in_force" ? pick(language, { de: "läuft", en: "in force", ru: "действует", bg: "в сила", uk: "діє", ro: "în vigoare", tr: "yürürlükte" })
    : p.state === "not_begun" ? pick(language, { de: "noch nicht begonnen", en: "not begun yet", ru: "ещё не начался", bg: "още не е започнал", uk: "ще не почався", ro: "încă neîncepută", tr: "henüz başlamadı" })
    : pick(language, { de: "beendet", en: "over", ru: "завершён", bg: "приключил", uk: "завершений", ro: "încheiată", tr: "sona erdi" });
  return `${name}: ${[span, state].filter((x) => x !== null).join(", ")}`;
}

/** An entry's time as its line says it (`whole`, "" for none): of works told in phases the phase's beside its words, then the whole works' as such. */
export function withPhase(p: T.WordsPhase | undefined, whole: string, language: Language): string {
  if (p === undefined) return whole;
  const all = pick(language, { de: "gesamte Arbeiten", en: "the whole works", ru: "все работы", bg: "целият ремонт", uk: "усі роботи", ro: "toate lucrările", tr: "çalışmanın tamamı" });
  return [phaseWords(p, language), ...(whole === "" ? [] : [`${all}: ${whole}`])].join("; ");
}

/** The phase as data; nothing for works told as a whole. */
export const phaseData = (s: { wordsPhase?: T.WordsPhase }): { wordsPhase?: T.WordsPhase } => (s.wordsPhase === undefined ? {} : { wordsPhase: s.wordsPhase });
