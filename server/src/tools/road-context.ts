/**
 * What towns and road authorities publish beside parking and closures, in words: coach places, on-street bays and
 * loading bays in find_parking; the winter service, detours, traffic cameras, loading bays and the rest of
 * listRoadContext in check_road_status. Every entry is a place or a plan, never a state of the road now: a detour is
 * a route published or signed for a closure, and the answer says so. A kind or a variant not known here is listed by
 * its name and its distance, never dropped.
 */
import type { DataMeta, Envelope, LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { localeOf, localDay, standTime, type Language } from "../presentation.js";
import { atParam, optionalRead, type ToolContext } from "./context.js";
import { roadContextWords, type Plural, type RoadContextWords } from "./road-context-words.js";

/** How many entries of each kind an answer names; the counts say how many there are. */
const SHOWN = 3;
/** A detour may be named by every street of its way: an answer names its beginning. */
const NAME_CHARS = 160;
/** The radius listParkingOptions states for its on-street bays, in metres. */
const BAY_RADIUS_M = 300;

const fill = (s: string, v: Readonly<Record<string, string | number>>): string => s.replace(/\{(\w+)\}/gu, (_, k: string) => String(v[k]));
const counted = (p: Plural, n: number, language: Language, v: Readonly<Record<string, string | number>> = {}): string =>
  fill(p[new Intl.PluralRules(localeOf(language)).select(n)] ?? p.other, { n: number(n, language), ...v });
const number = (n: number, language: Language): string => new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 1 }).format(n);
/** "240 m", "1,3 km"; a whole kilometre without its zero; the units in the answer's script. */
function distance(m: number, language: Language): string {
  const cyrillic = language === "ru" || language === "bg" || language === "uk";
  return m < 1000 ? `${Math.round(m)} ${cyrillic ? "м" : "m"}` : `${number(m / 1000, language)} ${cyrillic ? "км" : "km"}`;
}
const figure = (facts: T.ContextFacts, key: string): number | null => (typeof facts?.[key] === "number" ? facts[key] : null);
const short = (s: string): string => (s.length <= NAME_CHARS ? s : `${s.slice(0, NAME_CHARS).replace(/\s+\S*$/u, "")} …`);
const nameOf = (x: { name: string | null; ref?: string | null; detail?: string | null }): string => short([x.ref, x.name].filter((s) => s !== null && s !== undefined && s !== "").join(" ") || x.detail || "–");
/** A phrase of the word list as a sentence of its own. */
const sentence = (s: string, language: Language): string => `${s.slice(0, 1).toLocaleUpperCase(localeOf(language))}${s.slice(1).replace(/\.$/u, "")}.`;
const line = (name: string, parts: readonly (string | null)[]): string => `- ${name} — ${parts.filter((p) => p !== null && p !== "").join(", ")}`;

/** What is said of one entry beyond its name, by its kind. */
function factsOf(kind: string, x: T.RoadContextItem, w: RoadContextWords, language: Language): (string | null)[] {
  const say = (key: string, words: string, name: string, inKm = false): string | null => {
    const n = figure(x.facts, key);
    return n === null ? null : fill(words, { [name]: inKm ? distance(n * 1000, language) : number(n, language) });
  };
  switch (kind) {
    case "winter_service": return [w.winter[x.variant ?? ""] ?? null];
    case "detour": case "motorway_detour": return [
      kind === "detour" ? (w.detourFor[x.variant ?? ""] ?? w.detourFor.other ?? null) : null,
      say("extra_km", w.longer, "km", true), say("extra_min", w.minutes, "min"), say("max_height_m", w.height, "m"), say("max_weight_t", w.weight, "t"),
      x.validTo === null ? null : fill(w.until, { date: localDay(`${x.validTo}T12:00:00Z`, language, true) }),
    ];
    case "loading_zone": return [w.use[x.variant ?? ""] ?? w.use.other ?? null];
    case "pedestrian_zone_access": return [w.sign[x.variant ?? ""] ?? null];
    case "traffic_signal": return [x.variant === "acoustic" ? w.acoustic : null];
    case "border_crossing": return [x.variant === "ferry" ? w.ferry : null, typeof x.facts?.["far_side"] === "string" ? `→ ${x.facts["far_side"]}` : null];
    default: return [];
  }
}

/**
 * The sentences a kind needs beside its entries: what a detour is, by the state the API gives each entry, so a kind of
 * detour not known here is not taken for a closure either; and that the signs on site decide.
 */
function cautions({ kind, items }: T.RoadContextKind, w: RoadContextWords): string[] {
  const byKind = kind === "detour" ? w.planned : kind === "motorway_detour" ? w.standby : kind === "loading_zone" || kind === "pedestrian_zone_access" ? w.onSite : null;
  const said = items.slice(0, SHOWN).map((x) => (x.detourState === "standby" ? w.standby : x.detourState ? w.planned : byKind));
  return [...new Set(said)].filter((s) => s !== null);
}

function kindLines(k: T.RoadContextKind, w: RoadContextWords, language: Language): string[] {
  return [
    `${counted(w.near[k.kind] ?? w.near.other, k.total, language, { d: distance(k.radiusM, language) })}:`,
    ...k.items.slice(0, SHOWN).map((x) => line(nameOf(x), [...factsOf(k.kind, x, w, language), distance(x.distanceM, language)])),
    ...cautions(k, w).map((s) => sentence(s, language)),
  ];
}

/** The block in check_road_status: each kind with its count, its radius and its nearest entries, dated by its own reading. */
export function roadContextText(r: Envelope<T.RoadContextData>, language: Language): string {
  const w = roadContextWords(language);
  const { kinds, cameras } = r.data;
  return [
    `${w.title}${r.meta.asOf ? ` (${w.asOf} ${standTime(r.meta.asOf, language)})` : ""}:`,
    ...kinds.flatMap((k) => kindLines(k, w, language)),
    ...(cameras.total === 0 ? [] : [`${counted(w.near["cameras"] ?? w.near.other, cameras.total, language, { d: distance(cameras.radiusM, language) })}:`,
      ...cameras.items.slice(0, SHOWN).map((x) => line(x.label ?? "–", [distance(x.distanceM, language)]))]),
  ].join("\n");
}

/** The block's entries as data, for a client that reads the structured answer. */
export const roadContextStructured = (d: T.RoadContextData): Record<string, unknown> => ({
  kinds: d.kinds.map((k) => ({ kind: k.kind, radiusM: k.radiusM, total: k.total, entries: k.items.slice(0, SHOWN).map((x) => ({ name: x.name ?? x.ref, variant: x.variant, distanceM: x.distanceM, validTo: x.validTo, source: x.sourceFamily })) })),
  cameras: { radiusM: d.cameras.radiusM, total: d.cameras.total, entries: d.cameras.items.slice(0, SHOWN).map((x) => ({ name: x.label, distanceM: x.distanceM, source: x.sourceFamily })) },
});

/**
 * listRoadContext around a position, where the API offers it; undefined where it holds nothing there or the read failed:
 * the question itself is answered without it. The credits are those of the entries answered.
 */
export async function readRoadContext(at: LatLon, ctx: ToolContext, kinds?: readonly string[]): Promise<Envelope<T.RoadContextData> | undefined> {
  const r = await optionalRead<T.RoadContextData>(ctx, "listRoadContext", { at: atParam(at), kinds, limit: SHOWN });
  if (r === undefined) return undefined;
  const cameras = kinds === undefined ? r.data.cameras : { ...r.data.cameras, total: 0, items: [] };
  if (r.data.kinds.length === 0 && cameras.total === 0) return undefined;
  const families = new Set([...r.data.kinds.flatMap((k) => k.items), ...cameras.items].map((x) => x.sourceFamily));
  return { ...r, data: { ...r.data, cameras }, meta: creditedBy(r.meta, families) };
}

/** The credits of the families answered; every one where a family has none of its own, so none is ever lost. */
function creditedBy(meta: DataMeta, families: ReadonlySet<string>): DataMeta {
  const all = meta.attribution ?? [];
  return [...families].every((f) => all.some((a) => a.family === f)) ? { ...meta, attribution: all.filter((a) => families.has(a.family)) } : meta;
}

/** The blocks in find_parking: the town's coach places and its on-street bays, as listParkingOptions gives them, and the loading bays. */
export function parkingContextLines(items: readonly T.ParkingContextItem[], loading: T.RoadContextData | undefined, language: Language): string[] {
  const w = roadContextWords(language);
  const coaches = items.filter((x) => x.kind === "coach_parking");
  const bays = items.filter((x) => x.kind !== "coach_parking");
  const out: string[] = [];
  if (coaches.length > 0) {
    out.push(`${w.coachHead}:`, ...coaches.map((x) => {
      const n = figure(x.facts, "coaches");
      return line(nameOf(x), [w.coach[x.variant ?? ""] ?? null, n === null ? null : counted(w.coaches, n, language), distance(x.distanceM, language)]);
    }), sentence(w.onSite, language));
  }
  if (bays.length > 0) {
    const { kindTotal, kindVariants } = bays[0]!;
    // The most frequent rule first; the loading bays are named whatever their number.
    const rules = Object.entries(kindVariants ?? {}).sort((a, b) => Number(b[0] === "loading") - Number(a[0] === "loading") || b[1] - a[1])
      .map(([rule, n]) => `${w.rule[rule] ?? w.rule.other ?? rule}: ${number(n, language)}`);
    out.push(`${w.bayHead}: ${counted(w.inRadius, kindTotal, language, { m: BAY_RADIUS_M })}${rules.length === 0 ? "" : ` (${rules.join(", ")})`}`, ...bays.map((x) => {
      const max = figure(x.facts, "max_minutes");
      return line(nameOf(x), [w.rule[x.variant ?? ""] ?? w.rule.other ?? null, typeof x.facts?.["when_1"] === "string" ? w.times : null, max === null ? null : fill(w.maxStay, { min: max }), distance(x.distanceM, language)]);
    }), sentence(w.noOccupancy, language), sentence(w.onSite, language));
  }
  for (const k of loading?.kinds ?? []) out.push(...kindLines(k, w, language));
  return out;
}
