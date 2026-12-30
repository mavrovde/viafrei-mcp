/**
 * Works told in phases, each with its own time (API 2.26.0's `wordsPhase`, viafrei-api #553): the words of an entry are
 * those of one phase, so its times are said beside them and the whole works' apart. The words of a phase that has not
 * begun, or is over, say nothing of the road now: such an entry is never a closure in force.
 */
import type * as T from "../api/types.js";
import { berlinDateTime, pick, type Language } from "../presentation.js";
import { wordOf } from "./closed-list.js";

export type Phased = { validity: { from: string | null; until: string | null }; wordsPhase?: T.WordsPhase };

/** A stated time in milliseconds; NaN for none, which is neither before nor after any other. */
const instant = (t: string | null): number => Date.parse(t as string);

/**
 * How a phase stands at `now`. The API's answer is kept for minutes and its `state` with it, so the clock may put a
 * phase in force that was read as still to come, but never takes one out that was read as in force: at its end the next
 * phase may start that minute, and only the next reading knows it. Such a phase stands until the whole works end
 * (`worksUntil`) or the API says it has ended.
 */
export function phaseState(p: T.WordsPhase, worksUntil: string | null, now: Date): T.WordsPhase["state"] {
  const t = now.getTime();
  if (instant(worksUntil) <= t) return "ended";
  if (p.state === "in_force") return "in_force";
  if (instant(p.until) <= t) return "ended";
  if (instant(p.from) > t) return "not_begun";
  // begun by its start, and not past its end: only where one of them is open does the state decide
  return p.from === null || (p.state === "ended" && p.until === null) ? p.state : "in_force";
}
const stateOf = (s: Phased, now: Date): T.WordsPhase["state"] | undefined => (s.wordsPhase === undefined ? undefined : phaseState(s.wordsPhase, s.validity.until, now));

/** Whether a phase in force has reached its own end: which phase follows, if any, the next reading says. */
const endReached = (p: T.WordsPhase, state: T.WordsPhase["state"], now: Date): boolean => state === "in_force" && instant(p.until) <= now.getTime();

/** When what the entry's words say begins: their phase's start where they are a phase's, else the entry's. */
export const wordsStart = (s: Phased): string | null => (s.wordsPhase === undefined ? s.validity.from : s.wordsPhase.from);

/** Whether the words are of a phase that is not in force at `now`: not begun yet, or over. */
export const phaseIdle = (s: Phased, now: Date): boolean => ["not_begun", "ended"].includes(stateOf(s, now) ?? "");

/** Whether what the words say is still to come at `now`. */
export const wordsToCome = (s: Phased, now: Date): boolean => (s.wordsPhase === undefined ? instant(s.validity.from) > now.getTime() : stateOf(s, now) === "not_begun");

/** "Bauphase 01.12.2026, 08:00 – 05.12.2026, 18:00, noch nicht begonnen". */
export function phaseWords(p: T.WordsPhase, worksUntil: string | null, language: Language, now: Date): string {
  const at = phaseState(p, worksUntil, now);
  const [from, until] = [p.from, p.until].map((t) => (t === null ? null : berlinDateTime(t, language)));
  const span = from !== null && until !== null ? `${from} – ${until}`
    : from !== null ? pick(language, { de: `ab ${from}`, en: `from ${from}`, ru: `с ${from}`, bg: `от ${from}`, uk: `з ${from}`, ro: `de la ${from}`, tr: `${from} itibarıyla` })
    : until !== null ? pick(language, { de: `bis ${until}`, en: `until ${until}`, ru: `до ${until}`, bg: `до ${until}`, uk: `до ${until}`, ro: `până la ${until}`, tr: `${until} tarihine kadar` })
    : null;
  const name = pick(language, { de: "diese Bauphase", en: "this phase of the works", ru: "этот этап работ", bg: "този етап от ремонта", uk: "цей етап робіт", ro: "această fază a lucrărilor", tr: "çalışmanın bu aşaması" });
  // A state not known here says nothing beside the phase's own times.
  const states: Record<T.PhaseState, string> = {
    in_force: pick(language, { de: "läuft", en: "in force", ru: "действует", bg: "в сила", uk: "діє", ro: "în vigoare", tr: "yürürlükte" }),
    not_begun: pick(language, { de: "noch nicht begonnen", en: "not begun yet", ru: "ещё не начался", bg: "още не е започнал", uk: "ще не почався", ro: "încă neîncepută", tr: "henüz başlamadı" }),
    ended: pick(language, { de: "beendet", en: "over", ru: "завершён", bg: "приключил", uk: "завершений", ro: "încheiată", tr: "sona erdi" }),
  };
  const state = endReached(p, at, now) ? pick(language, {
    de: "Ende dieser Bauphase erreicht, die nächste ist noch nicht gelesen", en: "end of this phase reached, the next one has not been read yet", ru: "срок этого этапа истёк, следующий ещё не прочитан", bg: "краят на този етап е достигнат, следващият още не е прочетен",
    uk: "строк цього етапу минув, наступний ще не прочитано", ro: "sfârșitul acestei faze a fost atins, următoarea nu a fost încă citită", tr: "bu aşamanın sonuna gelindi, bir sonraki henüz okunmadı",
  }) : wordOf(states, at);
  return `${name}: ${[span, state].filter((x) => x != null).join(", ")}`;
}

/** An entry's time as its line says it (`whole`, "" for none): of works told in phases the phase's beside its words, then the whole works' as such. */
export function withPhase({ wordsPhase: p, validity }: Phased, whole: string, language: Language, now = new Date()): string {
  if (p === undefined) return whole;
  const all = pick(language, { de: "gesamte Arbeiten", en: "the whole works", ru: "все работы", bg: "целият ремонт", uk: "усі роботи", ro: "toate lucrările", tr: "çalışmanın tamamı" });
  return [phaseWords(p, validity.until, language, now), ...(whole === "" ? [] : [`${all}: ${whole}`])].join("; ");
}

/** The phase as data, its state as of now and whether its end is reached with the next phase not read; nothing for works told as a whole. */
export function phaseData(s: Phased, now = new Date()): { wordsPhase?: T.WordsPhase & { nextPhaseUnread?: true } } {
  if (s.wordsPhase === undefined) return {};
  const state = phaseState(s.wordsPhase, s.validity.until, now);
  return { wordsPhase: { ...s.wordsPhase, state, ...(endReached(s.wordsPhase, state, now) ? { nextPhaseUnread: true } : {}) } };
}
