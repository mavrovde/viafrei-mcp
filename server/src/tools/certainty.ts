/**
 * What "nothing found" may be taken for. An empty list says "none" only where the data is current, was read in full,
 * and covers the place: the API marks what is old (meta.freshness), what it could not read
 * (meta.warnings), and a point that may lie abroad (describeLocation). Every tool that says "none" asks here.
 */
import type { DataMeta, LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { pick, standTime, type Language } from "../presentation.js";
import { atParam, type ToolContext } from "./context.js";

const warned = (meta: DataMeta, codes: readonly string[]): boolean => (meta.warnings ?? []).some((w) => codes.includes(w.code));
/** A source that could answer did not: rows may be missing, and a verdict was not judged. (One withheld under the key's licence is no state of the data: it is so every day.) */
const inPart = (meta: DataMeta): boolean => warned(meta, ["partial"]);

/** Why an answer's data does not show the present state: old, since when (null: never known current), or read only in part. */
export type Doubt = { readonly why: "old"; readonly since: string | null } | { readonly why: "part" };

/** The doubt about an answer's data; undefined where it is current and whole. `families`: the ones the answer rests on, all of them where not given. */
export function doubtOf(meta: DataMeta, families?: ReadonlySet<string>): Doubt | undefined {
  const old = (meta.freshness ?? []).filter((f) => f.stale === true && (families === undefined || families.has(f.family)));
  if (old.length > 0) {
    const times = old.map((f) => f.dataAsOf ?? null);
    return { why: "old", since: times.includes(null) ? null : times.sort()[0]! };
  }
  // An answer given again from an earlier read is as old as that read.
  if (warned(meta, ["served_stale"])) return { why: "old", since: meta.generatedAt === "" ? null : meta.generatedAt };
  return inPart(meta) ? { why: "part" } : undefined;
}

/** The doubt as half a sentence, to stand after a colon. */
export function doubtWords(doubt: Doubt, language: Language, now: Date = new Date()): string {
  if (doubt.why === "part") {
    return pick(language, { de: "ein Teil der Daten war nicht abrufbar", en: "a part of the data could not be read", ru: "часть данных не удалось получить", bg: "част от данните не можа да бъде прочетена", uk: "частину даних не вдалося отримати", ro: "o parte din date nu a putut fi citită", tr: "verilerin bir bölümü okunamadı" });
  }
  if (doubt.since === null) {
    return pick(language, { de: "seit wann die Daten veraltet sind, ist nicht bekannt", en: "the data is out of date, since when is not known", ru: "данные устарели, с какого времени — неизвестно", bg: "данните са остарели, откога — не е известно", uk: "дані застаріли, відколи — невідомо", ro: "datele sunt învechite, nu se știe de când", tr: "veriler güncel değil, ne zamandan beri bilinmiyor" });
  }
  const at = standTime(doubt.since, language, now);
  return pick(language, { de: `die Daten sind veraltet, ihr letzter Stand ist ${at}`, en: `the data is out of date, last known current at ${at}`, ru: `данные устарели, последнее известное состояние — ${at}`, bg: `данните са остарели, последното им известно състояние е от ${at}`, uk: `дані застаріли, останній відомий стан — ${at}`, ro: `datele sunt învechite, ultima stare cunoscută este din ${at}`, tr: `veriler güncel değil, bilinen son durum ${at}` });
}

/** Whether a point lies in Germany, as far as the API says: a "no" read without all its sources was not judged. */
export async function whereabouts(at: LatLon, ctx: ToolContext): Promise<{ readonly lies: "inside" | "maybe_outside" | "unknown"; readonly meta: DataMeta }> {
  const { data, meta } = await ctx.api.get<T.LocationData>("describeLocation", { at: atParam(at) });
  return { lies: data.mayLieOutsideGermany ? "maybe_outside" : inPart(meta) ? "unknown" : "inside", meta };
}
