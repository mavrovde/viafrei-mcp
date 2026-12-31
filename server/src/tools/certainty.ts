/**
 * What "nothing found" may be taken for. An empty list says "none" only where the data is current, was read in full,
 * and covers the place: the API marks what is old (meta.freshness), what it could not read
 * (meta.warnings), and a point that may lie abroad (describeLocation). Every tool that says "none" asks here.
 */
import type { DataMeta, LatLon, NotedRead } from "../api/client.js";
import type * as T from "../api/types.js";
import { pick, standTime, type Language } from "../presentation.js";
import { atParam, type ToolContext } from "./context.js";

const warned = (meta: DataMeta, codes: readonly string[]): boolean => (meta.warnings ?? []).some((w) => codes.includes(w.code));
/** A source that could answer did not (`partial`) or was left out (`withheld`, which the API also writes where an area could not be read): rows may be missing, and a verdict was not judged. */
const PARTS: readonly string[] = ["partial", "withheld"];
const inPart = (meta: DataMeta): boolean => warned(meta, PARTS);

/** Why an answer's data does not show the present state: old, since when (null: never known current); read only in part; a list cut at its limit; a point not known to lie in Germany. */
export type Doubt = { readonly why: "old"; readonly since: string | null } | { readonly why: "part" | "cut" | "place" };

/**
 * The families an answer's rows can come from: those given, else all it credits but the weather's and the places', which
 * stand beside the rows (a lamp, a town's name) and bring none.
 */
function judged(meta: DataMeta, families: ReadonlySet<string> | undefined): NonNullable<DataMeta["freshness"]> {
  const beside = new Set((meta.attribution ?? []).filter((a) => a.domain === "weather" || a.domain === "places").map((a) => a.family));
  return (meta.freshness ?? []).filter((f) => (families === undefined ? !beside.has(f.family) : families.has(f.family)));
}

/**
 * The doubt about an answer's data; undefined where it is current and whole. An empty answer credits every source of the
 * country that was asked, and one of them is always behind: the data is out of date only where all of them are, since
 * the last of them was current. `families`: the ones the answer rests on; `cut`: the API says it left rows out;
 * `parts`: the codes that mean "read in part" (where a source is left out by its terms every day, `withheld` is none).
 */
export function doubtOf(meta: DataMeta, families?: ReadonlySet<string>, cut = false, parts = PARTS): Doubt | undefined {
  const sources = judged(meta, families);
  if (sources.length > 0 && sources.every((f) => f.stale === true)) {
    return { why: "old", since: sources.map((f) => f.dataAsOf ?? null).filter((x): x is string => x !== null).sort().at(-1) ?? null };
  }
  // An answer given again from an earlier read is as old as that read.
  if (warned(meta, ["served_stale"])) return { why: "old", since: meta.generatedAt === "" ? null : meta.generatedAt };
  if (warned(meta, parts)) return { why: "part" };
  return cut ? { why: "cut" } : undefined;
}

/** The doubt as half a sentence, to stand after a colon. */
export function doubtWords(doubt: Doubt, language: Language, now: Date = new Date()): string {
  if (doubt.why === "place") {
    return pick(language, { de: "ob der Punkt in Deutschland liegt, ließ sich gerade nicht prüfen", en: "whether the point lies in Germany could not be checked just now", ru: "сейчас не удалось проверить, находится ли точка в Германии", bg: "в момента не можа да се провери дали точката е в Германия", uk: "зараз не вдалося перевірити, чи лежить точка в Німеччині", ro: "momentan nu s-a putut verifica dacă punctul se află în Germania", tr: "noktanın Almanya'da olup olmadığı şu anda kontrol edilemedi" });
  }
  if (doubt.why === "cut") {
    return pick(language, { de: "die Liste ist an ihrer Obergrenze abgeschnitten", en: "the list was cut at its limit", ru: "список обрезан по достижении предела", bg: "списъкът е отрязан при достигане на границата", uk: "список обрізано після досягнення межі", ro: "lista a fost tăiată la limita ei", tr: "liste üst sınırında kesildi" });
  }
  if (doubt.why !== "old") {
    return pick(language, { de: "ein Teil der Daten war nicht abrufbar", en: "a part of the data could not be read", ru: "часть данных не удалось получить", bg: "част от данните не можа да бъде прочетена", uk: "частину даних не вдалося отримати", ro: "o parte din date nu a putut fi citită", tr: "verilerin bir bölümü okunamadı" });
  }
  if (doubt.since === null) {
    return pick(language, { de: "seit wann die Daten veraltet sind, ist nicht bekannt", en: "the data is out of date, since when is not known", ru: "данные устарели, с какого времени — неизвестно", bg: "данните са остарели, откога — не е известно", uk: "дані застаріли, відколи — невідомо", ro: "datele sunt învechite, nu se știe de când", tr: "veriler güncel değil, ne zamandan beri bilinmiyor" });
  }
  const at = standTime(doubt.since, language, now);
  return pick(language, { de: `die Daten sind veraltet, ihr letzter Stand ist ${at}`, en: `the data is out of date, last known current at ${at}`, ru: `данные устарели, последнее известное состояние — ${at}`, bg: `данните са остарели, последното им известно състояние е от ${at}`, uk: `дані застаріли, останній відомий стан — ${at}`, ro: `datele sunt învechite, ultima stare cunoscută este din ${at}`, tr: `veriler güncel değil, bilinen son durum ${at}` });
}

/** Whether a point lies in Germany, as far as the API says: a "no" read without all its sources was not judged. A read of the point the call already made is taken. */
export async function whereabouts(at: LatLon, ctx: ToolContext, reads: readonly NotedRead[] = []): Promise<{ readonly lies: "inside" | "maybe_outside" | "unknown"; readonly meta: DataMeta }> {
  const made = reads.find((r) => r.op === "describeLocation" && r.params["at"] === atParam(at));
  const { data, meta } = made === undefined ? await ctx.api.get<T.LocationData>("describeLocation", { at: atParam(at) }) : { data: made.data as T.LocationData, meta: made.meta };
  return { lies: data.mayLieOutsideGermany ? "maybe_outside" : inPart(meta) ? "unknown" : "inside", meta };
}
