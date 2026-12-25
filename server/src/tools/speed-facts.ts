/**
 * What a town states of a place where it checks the speed beyond where it is (API 2.26.0, viafrei-api #547): why, how
 * often and what it counted, always with the period, its page, and the office that answers questions. A count tells of
 * its period alone, never that a camera stands there now; a value not published is left out, never a nought.
 */
import type * as T from "../api/types.js";
import { localeOf, pick, type Language } from "../presentation.js";
import { calendarDay } from "./calendar-day.js";

type Counts = NonNullable<T.SpeedCamera["counts"]>;

function countWords(language: Language): Readonly<Record<"checks" | "vehicles" | "violations" | "cases", string>> {
  return pick(language, {
    de: { checks: "Kontrollen", vehicles: "gemessene Fahrzeuge", violations: "Verstöße", cases: "Fälle" },
    en: { checks: "checks", vehicles: "vehicles measured", violations: "violations", cases: "cases" },
    ru: { checks: "проверок", vehicles: "измерено автомобилей", violations: "нарушений", cases: "дел о нарушениях" },
    bg: { checks: "проверки", vehicles: "измерени превозни средства", violations: "нарушения", cases: "образувани случаи" },
    uk: { checks: "перевірок", vehicles: "виміряно автомобілів", violations: "порушень", cases: "справ про порушення" },
    ro: { checks: "controale", vehicles: "vehicule măsurate", violations: "încălcări", cases: "cazuri" },
    tr: { checks: "denetim", vehicles: "ölçülen araç", violations: "ihlal", cases: "işlem açılan olay" },
  });
}

/** The period of a count: "2024" for a whole calendar year, else its first and last day. */
function period(c: Counts, language: Language): string {
  const year = c.from.slice(0, 4);
  if (c.from === `${year}-01-01` && c.to === `${year}-12-31`) return year;
  return c.from === c.to ? calendarDay(c.from, language) : `${calendarDay(c.from, language)} – ${calendarDay(c.to, language)}`;
}

/** "Fälle: 13.071 (2024)"; null where nothing is counted. */
export function countsText(counts: T.SpeedCamera["counts"], language: Language): string | null {
  if (counts === undefined || counts === null) return null;
  const words = countWords(language);
  const n = new Intl.NumberFormat(localeOf(language));
  const said = (["checks", "vehicles", "violations", "cases"] as const).flatMap((k) => (counts[k] === null ? [] : [`${words[k]}: ${n.format(counts[k])}`]));
  return said.length === 0 ? null : `${said.join(", ")} (${period(counts, language)})`;
}

/** Why the town checks there, in its own German words. */
export function reasonText(reason: string | null | undefined, language: Language): string | null {
  const own = reason?.trim() ?? "";
  if (own === "") return null;
  return pick(language, {
    de: `Grund laut Stadt: „${own}“`, en: `the town's reason, in German: "${own}"`, ru: `причина, указанная городом, на немецком: «${own}»`, bg: `причина според града, на немски: „${own}“`,
    uk: `причина, вказана містом, німецькою: «${own}»`, ro: `motivul indicat de oraș, în germană: „${own}”`, tr: `şehrin belirttiği neden, Almanca: "${own}"`,
  });
}

/** The one page all of `rows` name, which is then said once below them; null where they name none or several. */
export function sharedPage(rows: readonly T.SpeedCamera[]): string | null {
  const pages = [...new Set(rows.map((x) => x.publisherUrl ?? null))];
  return pages.length === 1 ? pages[0]! : null;
}

const pageLine = (url: string, language: Language): string =>
  `${pick(language, { de: "Seite der Stadt", en: "The town's page", ru: "Страница города", bg: "Страница на града", uk: "Сторінка міста", ro: "Pagina orașului", tr: "Şehrin sayfası" })}: ${url}`;

/** A row's own page, where the rows name several. */
export const rowPage = (x: T.SpeedCamera, shared: string | null, language: Language): string | null =>
  (shared !== null || (x.publisherUrl ?? null) === null ? null : pageLine(x.publisherUrl!, language));

/**
 * What stands once below the official rows: that a statistic or a record of past checks is no camera of today, the
 * page they share, and each office once with the town it answers for, however many rows name it.
 */
export function speedListNotes(rows: readonly T.SpeedCamera[], language: Language): string[] {
  const past = rows.some((x) => x.basis === "yearly_statistic" || x.basis === "check_log") ? [pick(language, {
    de: "Einträge mit Zahlen sind Orte, an denen die Stadt im genannten Zeitraum gemessen hat; das heißt nicht, dass dort jetzt ein Messgerät steht.",
    en: "Entries with figures are places where the town measured in the period named; that does not mean a camera stands there now.",
    ru: "Записи с цифрами — это места, где город проводил измерения в указанный период; это не значит, что камера стоит там сейчас.",
    bg: "Записите с числа са места, на които градът е измервал през посочения период; това не означава, че там сега има камера.",
    uk: "Записи з числами — це місця, де місто проводило вимірювання у вказаний період; це не означає, що камера стоїть там зараз.",
    ro: "Înregistrările cu cifre sunt locuri în care orașul a măsurat în perioada indicată; asta nu înseamnă că acolo se află acum un radar.",
    tr: "Rakam içeren kayıtlar, şehrin belirtilen dönemde ölçüm yaptığı yerlerdir; bu, orada şu anda radar olduğu anlamına gelmez.",
  })] : [];
  const page = sharedPage(rows);
  const offices = new Map<string, string>();
  for (const x of rows) {
    const contact = [x.office?.phone ?? null, x.office?.email ?? null].filter((c) => c !== null && c.trim() !== "").join(", ");
    if (contact !== "") offices.set(`${x.municipality ?? ""}\u0000${contact}`, `${pick(language, {
      de: "Auskunft der Stadt", en: "The town's office for questions", ru: "Справки в администрации города", bg: "Справки в общината", uk: "Довідки в адміністрації міста", ro: "Informații de la primărie", tr: "Şehrin bilgi birimi",
    })}${x.municipality === null ? "" : ` (${x.municipality})`}: ${contact}`);
  }
  return [...past, ...(page === null ? [] : [pageLine(page, language)]), ...offices.values()];
}
