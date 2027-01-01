/**
 * A city's measured traffic in check_road_status for a place (listCityTraffic): per source the state of the streets it
 * measures (how many sections in each state, the nearest that do not flow), and the newest count of each counting site
 * beside the usual count of its hour.
 *
 * Never said: that traffic is free where a source lists only what does not flow; a street name the publisher does not
 * give; a comparison where the history is too short (the line says so); a count without its interval; a sum of two
 * sites, for one vehicle passes several. An answer that holds nothing here says nothing about the traffic: no block.
 */
import { nameUnknown, ownName } from "./place-name.js";
import type { Envelope, LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { berlinTime, localeOf, pick, standTime, type Language } from "../presentation.js";
import { cityTrafficWords, type CityTrafficWords } from "./city-traffic-words.js";
import { atParam, optionalRead, type ToolContext } from "./context.js";
import { counted, creditedBy, distance, fill, line, number } from "./road-context.js";
import { roadContextWords } from "./road-context-words.js";
import { numberFormat } from "../formatters.js";

/** The most sections that do not flow an answer names per source; the counts cover every one. */
const SECTIONS = 5;
const MINUTE_MS = 60_000;
/** `at`: what the answer calls the point it was read around. */
export type CityTrafficRead = Envelope<T.CityTrafficData> & { readonly at: string | null };

/** listCityTraffic around a position; undefined where the API does not offer it, the read failed or nothing is measured there. */
export async function readCityTraffic(at: LatLon, label: string | null, ctx: ToolContext): Promise<CityTrafficRead | undefined> {
  const r = await optionalRead<T.CityTrafficData>(ctx, "listCityTraffic", { at: atParam(at), limit: SECTIONS });
  if (r === undefined || r.data.states.length + r.data.counts.length === 0) return undefined;
  const families = new Set([...r.data.states.map((s) => s.sourceFamily), ...r.data.counts.flatMap((c) => c.sourceFamilies)]);
  return { data: r.data, meta: creditedBy(r.meta, families), at: label };
}

/** Whether a source measures a jam there now. */
export const jamMeasured = (r: CityTrafficRead): boolean => r.data.states.some((s) => s.counts.some((c) => c.level === "congested" || c.level === "standstill"));

/** A state in the answer's words: the publisher's where it says more than the five levels, else the level's; its German for a level not known. */
const stateWord = (x: { level: string; word: string }, w: CityTrafficWords): string => w.own[x.word] ?? w.levels[x.level] ?? x.word;

const kmh = (language: Language): string => pick(language, { de: "km/h", en: "km/h", ru: "км/ч", bg: "км/ч", uk: "км/год", ro: "km/h", tr: "km/sa" });

function stateLines(s: T.CityTrafficState, r: CityTrafficRead, w: CityTrafficWords, language: Language): string[] {
  const head = `${fill(w.head, { km: number(r.data.radiusM / 1000, language) })}${r.at === null ? "" : ` (${r.at})`}, ${roadContextWords(language).asOf} ${standTime(s.measuredUtc, language)}`;
  if (s.counts.length === 0 && s.listsAll) return [`${head}: ${w.noneListed}`];
  return [
    `${head}${s.counts.length === 0 ? "" : ` — ${w.segments}: ${s.counts.map((c) => `${number(c.count, language)} × ${stateWord(c, w)}`).join(", ")}`}:`,
    ...s.segments.map((x) => line(x.street ?? w.streetClass[x.streetClassCode ?? ""] ?? w.unnamed, [
      stateWord(x, w), x.speed === null ? null : `${number(x.speed, language)} ${kmh(language)}`,
      x.since === null ? null : fill(w.since, { t: standTime(x.since, language) }), distance(x.distanceM, language),
    ])),
    ...(s.listsAll ? [] : [w.noFree]),
  ];
}

/** The minutes a site was counted in; null when nothing is counted now. */
const minutes = (c: T.CityCount): number | null => (c.countedFrom === null || c.countedTo === null ? null : Math.round((Date.parse(c.countedTo) - Date.parse(c.countedFrom)) / MINUTE_MS));

/** What was counted and in which interval, which is its age; or that a direction, or everything, is missing. */
function countedText(c: T.CityCount, w: CityTrafficWords["counts"], language: Language): string {
  const during = minutes(c);
  const when = during === null ? "" : ` (${standTime(c.countedFrom!, language)}–${berlinTime(c.countedTo!)})`;
  if (c.vehicles === null) return `${c.directions.some((d) => d.vehicles !== null) ? w.noTotal : w.noCount}${when}`;
  const v = counted(w.total, c.vehicles, language);
  return `${during === null ? v : counted(w.during, during, language, { v })}${c.heavyVehicles === null ? "" : `, ${counted(w.heavy, c.heavyVehicles, language)}`}${when}`;
}

/** Where a counter stands: its name and its street, or the one of them that is known. */
function countedAt(c: T.CityCount, language: Language): string {
  const name = ownName(c);
  return [name, c.street === null || name?.includes(c.street) === true ? null : c.street].filter((x) => x !== null).join(", ") || nameUnknown(language);
}

/** The count as a share of the usual one, the usual one alone, or why there is none. */
function usualText(c: T.CityCount, w: CityTrafficWords["counts"], language: Language): string | null {
  const u = c.usual;
  if (u === null) return w.missing[c.usualMissing ?? ""] ?? null;
  const usual = number(u.vehicles, language);
  // A monthly profile's month is its age.
  const month = u.month === null ? [] : [u.month.split("-").reverse().join("/")];
  if (c.vehicles === null || c.percentOfUsual === null) return `${w.usually} ${usual} (${[w.days[u.dayKind], `${u.fromTime}–${u.toTime}`, ...month].filter((x) => x !== undefined).join(", ")})`;
  return fill(w.share, { p: numberFormat(localeOf(language), { style: "percent" }).format(c.percentOfUsual / 100), u: [usual, ...month].join(", ") });
}

function directionsText(c: T.CityCount, w: CityTrafficWords["counts"], language: Language): string | null {
  const said = c.directions.flatMap((d) => {
    const to = w.compass[d.directionCode ?? ""];
    const name = language === "de" && d.direction !== null ? d.direction : to === undefined ? null : `→ ${to}`;
    return d.vehicles === null || name === null ? [] : [`${name} ${number(d.vehicles, language)}${d.usualVehicles === null ? "" : ` (${w.usually} ${number(d.usualVehicles, language)})`}`];
  });
  return said.length === 0 ? null : `${w.byDirection}: ${said.join(", ")}`;
}

function countLines(d: T.CityTrafficData, w: CityTrafficWords["counts"], language: Language): string[] {
  if (d.counts.length === 0) return [];
  return [
    `${w.head}:`,
    ...d.counts.map((c) => `${line(countedAt(c, language), [distance(c.distanceM, language)])}: ${[countedText(c, w, language), usualText(c, w, language), directionsText(c, w, language)].filter((x) => x !== null).join("; ")}`),
    ...(d.countsTotal > d.counts.length ? [`${fill(w.more, { n: number(d.countsTotal - d.counts.length, language) })}.`] : []),
    ...(d.counts.some((c) => c.usual?.basis === "recorded_counts") ? [w.median] : []),
    ...(d.counts.some((c) => minutes(c) === 15) ? [w.caveat] : []),
  ];
}

/** The block in check_road_status: each source's measured state with its time, then the counting sites. */
export function cityTrafficText(r: CityTrafficRead, language: Language): string {
  const w = cityTrafficWords(language);
  return [...r.data.states.flatMap((s) => stateLines(s, r, w, language)), ...countLines(r.data, w.counts, language)].join("\n");
}

/** The same as data; `publisherWord` is the publisher's German. */
export function cityTrafficStructured({ data: d, at }: CityTrafficRead): Record<string, unknown> {
  return {
    around: at, radiusM: d.radiusM,
    states: d.states.map((s) => ({
      source: s.sourceFamily, measuredAt: s.measuredUtc, listsFreeSections: s.listsAll, notFlowing: s.notFlowing, counts: s.counts.map((c) => ({ state: c.level, publisherWord: c.word, sections: c.count })),
      sections: s.segments.map((x) => ({ street: x.street, streetClass: x.streetClassCode, state: x.level, publisherWord: x.word, speedKmh: x.speed, since: x.since, distanceM: x.distanceM })),
    })),
    countingSites: d.counts.map((c) => ({
      name: ownName(c), street: c.street, distanceM: c.distanceM, countedFrom: c.countedFrom, countedTo: c.countedTo, vehicles: c.vehicles, heavyVehicles: c.heavyVehicles,
      usual: c.usual === null ? null : { vehicles: c.usual.vehicles, basis: c.usual.basis, dayKind: c.usual.dayKind, fromTime: c.usual.fromTime, toTime: c.usual.toTime, month: c.usual.month, days: c.usual.days },
      usualMissing: c.usualMissing, percentOfUsual: c.percentOfUsual,
      directions: c.directions.map((x) => ({ direction: x.direction, towards: x.directionCode, vehicles: x.vehicles, usualVehicles: x.usualVehicles })), sources: c.sourceFamilies,
    })),
    countingSitesTotal: d.countsTotal,
  };
}
