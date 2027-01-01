/**
 * What towns and road authorities publish beside parking and closures, in words: coach places, on-street bays and
 * loading bays in find_parking; the winter service, detours, traffic cameras, loading bays and the rest of
 * listRoadContext in check_road_status. Every entry is a place or a plan, never a state of the road now: a detour is
 * a route published or signed for a closure, and the answer says so. A kind or a variant not known here is listed by
 * its name and its distance, never dropped.
 */
import { nameUnknown } from "./place-name.js";
import type { DataMeta, Envelope, LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { localeOf, localDay, standTime, type Language } from "../presentation.js";
import { cityListName, cityListWords } from "./city-list-words.js";
import { bayCoverage, bayRules, bayRulesText, bayVehicles, bayVehiclesText, loadingBayWords, publisherText, quoted } from "./bay-terms.js";
import { atParam, optionalRead, type ToolContext } from "./context.js";
import { streetKey } from "./asked-street.js";
import { roadContextWords, type Plural, type RoadContextWords } from "./road-context-words.js";
import { wordOf } from "./closed-list.js";
import { numberFormat, pluralRules } from "../formatters.js";

/** An on-street bay of listParkingOptions: a kind not known here too, but none of the cities' lists, which are read by themselves. */
const isBay = (x: T.ParkingContextItem): boolean => x.kind !== "coach_parking" && cityListName(x.kind, "en") === undefined;

/** How many entries of each kind an answer names; the counts say how many there are. */
export const SHOWN = 3;
/** The most entries of a kind the API answers: read where a question names a street, so the street is found among them. */
const MOST = 20;
/** A detour may be named by every street of its way: an answer names its beginning. */
const NAME_CHARS = 160;
/** The radius listParkingOptions states for its on-street bays, in metres. */
const BAY_RADIUS_M = 300;
/** The radius it states for its coach places, in metres. */
const COACH_PLACE_RADIUS_M = 2000;

/** The lists read beside find_parking's sites; the last two answer a question of their own (kind), so here the nearest stands for them. */
export const PARKING_LISTS = ["loading_zone", "residents_parking", "parking_zone", "parking_ticket", "motorhome_parking", "bike_parking"] as const;
export const PARKING_ASIDE = ["motorhome_parking", "bike_parking"] as const;
/** The kinds another tool answers in full: beside a road question their nearest entry stands for them. */
export const ROAD_ASIDE = ["residents_parking", "parking_zone", "parking_ticket", "motorhome_parking", "bike_parking", "bike_service", "taxi_rank", "mobility_station", "ticket_machine", "ticket_office"] as const;
/** The kinds that are areas: a distance of nought says the place lies in one. */
const ZONES = ["residents_parking", "parking_zone"] as const;
const isOneOf = (kinds: readonly string[], kind: string): boolean => kinds.includes(kind);
const ONE_WAY = "one_way_street";
/** The kind of the streets the winter service clears. */
const WINTER = "winter_service";
/** A kind with its entries; `radiusM` is null where the read it came with states none. */
type ListedKind = Omit<T.RoadContextKind, "radiusM"> & { radiusM: number | null };
/** What was read around a place, and of the street asked where the question names one. */
export type RoadContextRead = Envelope<T.RoadContextData> & { readonly street?: AskedStreet; readonly oneWay?: AskedStreet };

export const fill = (s: string, v: Readonly<Record<string, string | number>>): string => s.replace(/\{(\w+)\}/gu, (_, k: string) => String(v[k]));
export const counted = (p: Plural, n: number, language: Language, v: Readonly<Record<string, string | number>> = {}): string =>
  fill(p[pluralRules(localeOf(language)).select(n)] ?? p.other, { n: number(n, language), ...v });
export const number = (n: number, language: Language): string => numberFormat(localeOf(language), { maximumFractionDigits: 1 }).format(n);
/** "240 m", "1,3 km"; a whole kilometre without its zero; the units in the answer's script. */
export function distance(m: number, language: Language): string {
  const cyrillic = language === "ru" || language === "bg" || language === "uk";
  return m < 1000 ? `${Math.round(m)} ${cyrillic ? "м" : "m"}` : `${number(m / 1000, language)} ${cyrillic ? "км" : "km"}`;
}
const figure = (facts: T.ContextFacts, key: string): number | null => (typeof facts?.[key] === "number" ? facts[key] : null);
const short = (s: string): string => (s.length <= NAME_CHARS ? s : `${s.slice(0, NAME_CHARS).replace(/\s+\S*$/u, "")} …`);
/**
 * An entry's name without its own detail at the end: a city that calls a loading bay by its kind and its rule, and gives
 * the rule as the detail too, would have it said twice.
 */
function ownName({ name, detail }: { name: string | null; detail?: string | null }): string | null {
  const said = detail?.trim() ?? "";
  if (name?.endsWith(said) !== true) return name;
  const rest = name.slice(0, -said.length).replace(/[\s:,;–-]+$/u, "");
  return rest === "" ? name : rest;
}
export const nameOf = (x: { name: string | null; ref?: string | null; detail?: string | null }): string | null => short([x.ref, ownName(x)].filter((s) => s !== null && s !== undefined && s !== "").join(" ") || x.detail || "") || null;
/** An entry as its line says it: its kind stands above it, so of one without a name that alone is said. */
export const calledOf = (x: { name: string | null; ref?: string | null; detail?: string | null }, language: Language): string => nameOf(x) ?? nameUnknown(language);
/** A phrase of the word list as a sentence of its own. */
const sentence = (s: string, language: Language): string => `${s.slice(0, 1).toLocaleUpperCase(localeOf(language))}${s.slice(1).replace(/\.$/u, "")}.`;
export const line = (name: string, parts: readonly (string | null)[]): string => `- ${name} — ${parts.filter((p) => p !== null && p !== "").join(", ")}`;

type Dated = { publishedSeenAt?: string; lastReadAt?: string; providerUpdatedAt?: string | null };
/**
 * An entry's dates in brackets: its publisher's own, where the API states one, and the day we last read it from its source.
 * `publishedSeenAt` is such a day of ours and no date of the publisher's, so it is never said as the data's own.
 */
export function entryStamp(x: Dated, language: Language): string {
  const read = x.lastReadAt ?? x.publishedSeenAt;
  const said = [
    typeof x.providerUpdatedAt === "string" ? `${cityListWords(language).stated} ${localDay(x.providerUpdatedAt, language, true)}` : null,
    read === undefined ? null : `${roadContextWords(language).readOn} ${localDay(read, language, true)}`,
  ].filter((d) => d !== null);
  return said.length === 0 ? "" : ` (${said.join(", ")})`;
}

/** The dates of a list as it says them: once behind its head (`all`) where they are the same for every entry, else behind each entry that has one (`of`). */
type Stamps = { readonly all: string; readonly of: (x: Dated) => string };
function stampsOf(items: readonly Dated[], language: Language): Stamps {
  const of = (x: Dated): string => entryStamp(x, language);
  const said = new Set(items.map(of));
  return said.size === 1 ? { all: [...said][0]!, of: () => "" } : { all: "", of };
}

/** The publisher's words of an entry, quoted; none where they are already said in full as its name. */
export const words = (x: { name: string | null; ref: string | null; detail: string | null }, language: Language): string | null => (nameOf(x) === x.detail ? null : quoted(x.detail, language));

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
    case "loading_zone": return [w.use[x.variant ?? ""] ?? w.use.other ?? null, words(x, language), say("length_m", loadingBayWords(language).length, "m"), x.facts?.["emission_free_only"] === true ? loadingBayWords(language).emissionFree : null];
    case "pedestrian_zone_access": return [w.sign[x.variant ?? ""] ?? null];
    case "traffic_signal": return [x.variant === "acoustic" ? w.acoustic : null];
    case "border_crossing": return [x.variant === "ferry" ? w.ferry : null, typeof x.facts?.["far_side"] === "string" ? `→ ${x.facts["far_side"]}` : null];
    case "signal_installation": return [];
    // A list a source brings with it: its publisher's words say what the entry is.
    default: return [words(x, language)];
  }
}

/**
 * The sentences a kind needs beside its entries: what a detour is, by the state the API gives each entry, so a kind of
 * detour not known here is not taken for a closure either; of a state not known here only that the signs on site decide.
 */
function cautions({ kind, items }: ListedKind, w: RoadContextWords, language: Language): string[] {
  const byKind = kind === "detour" ? w.planned : kind === "motorway_detour" ? w.standby : kind === "loading_zone" || kind === "pedestrian_zone_access" ? w.onSite : null;
  if (kind === "residents_parking") return [cityListWords(language).residents];
  if (kind === "motorhome_parking") return [w.noOccupancy, w.onSite];
  if (kind === "bike_parking") return [w.noOccupancy];
  if (kind === "parking_zone" || kind === "parking_ticket") return [w.onSite];
  const said = items.slice(0, SHOWN).map((x) => (x.detourState == null ? byKind : wordOf({ standby: w.standby, dated: w.planned } satisfies Record<T.DetourState, string>, x.detourState) ?? w.onSite));
  return [...new Set(said)].filter((s) => s !== null);
}

/** A kind's own counted phrase; else our name for a city's list, or its source's, with the radius and the count. */
function kindHead(k: ListedKind, w: RoadContextWords, language: Language): string {
  if (k.radiusM === null) return `${cityListName(k.kind, language) ?? k.kind} (${number(k.total, language)})`;
  const d = distance(k.radiusM, language);
  const own = k.name ?? "";
  const name = cityListName(k.kind, language) ?? (own === "" ? undefined : `${own.slice(0, 1).toLocaleUpperCase("de")}${own.slice(1)}`);
  const phrase = Object.hasOwn(w.near, k.kind) ? w.near[k.kind] : undefined;
  return phrase !== undefined || name === undefined ? counted(phrase ?? w.near.other, k.total, language, { d }) : fill(cityListWords(language).head, { kind: name, d, n: number(k.total, language) });
}

/** How far an entry is; of a zone the place lies in, that it does. */
const away = (kind: string, x: T.RoadContextItem, language: Language): string =>
  x.distanceM === 0 && isOneOf(ZONES, kind) ? cityListWords(language).inside : distance(x.distanceM, language);

/** One kind: its count and radius, its nearest entries with their dates, and what a reader must know of it. */
export function kindLines(k: ListedKind, language: Language): string[] {
  const w = roadContextWords(language);
  const items = k.items.slice(0, SHOWN);
  const stamps = stampsOf(items, language);
  return [
    `${kindHead(k, w, language)}${stamps.all}:`,
    ...items.map((x) => line(calledOf(x, language), [...factsOf(k.kind, x, w, language), away(k.kind, x, language)]) + stamps.of(x)),
    ...cautions(k, w, language).map((s) => sentence(s, language)),
  ];
}

/** What the streets of the winter service say of the street asked: its own entry, or that it is not among those read. */
export type AskedStreet = { name: string; entry: T.RoadContextItem | null; read: number; total: number };

/** Whether the street asked is among the one-way streets read; its own entry says it where it is. */
function oneWayLines(s: AskedStreet | undefined, language: Language): string[] {
  return s === undefined || s.entry !== null ? [] : [fill(cityListWords(language).notOneWay, { street: s.name, read: number(s.read, language), total: number(s.total, language) })];
}

function askedLines(s: AskedStreet | undefined, w: RoadContextWords, language: Language): string[] {
  if (s === undefined || s.entry !== null) return [];
  return [fill(s.read < s.total ? w.noWinterRead : w.noWinter, { street: s.name, read: number(s.read, language), total: number(s.total, language) })];
}

/** The kinds the API had no room to read, as its warning names them; a kind without a warning was looked for. */
export function kindsLeftOut(meta: DataMeta): string[] {
  const said = (meta.warnings ?? []).filter((x) => x.code === "kinds_left_out").map((x) => x.detail ?? "").join(" ");
  // The warning is a sentence with the kinds' words in it: only words we have a name for are taken out of it.
  return [...new Set(said.split(/\W+/u))].filter((word) => cityListName(word, "en") !== undefined);
}

function leftOutLines(r: RoadContextRead, language: Language): string[] {
  const kinds = kindsLeftOut(r.meta).map((k) => cityListName(k, language));
  return kinds.length === 0 ? [] : [fill(cityListWords(language).leftOut, { kinds: kinds.join("; ") })];
}

/**
 * The block in check_road_status: each kind with its count, its radius and its nearest entries, dated by its own reading.
 * The lists another tool answers in full stand last: where the answer is cut, they go before a camera does.
 */
export function roadContextText(r: RoadContextRead, language: Language): string {
  const w = roadContextWords(language);
  const { kinds, cameras } = r.data;
  return [
    `${w.title}${r.meta.asOf ? ` (${w.asOf} ${standTime(r.meta.asOf, language)})` : ""}:`,
    ...kinds.filter((k) => !isOneOf(ROAD_ASIDE, k.kind)).flatMap((k) => [...kindLines(k, language), ...(k.kind === WINTER ? askedLines(r.street, w, language) : []), ...(k.kind === ONE_WAY ? oneWayLines(r.oneWay, language) : [])]),
    ...(kinds.some((k) => k.kind === WINTER) ? [] : askedLines(r.street, w, language)),
    ...(cameras.total === 0 ? [] : [`${counted(w.near["cameras"] ?? w.near.other, cameras.total, language, { d: distance(cameras.radiusM, language) })}:`,
      ...cameras.items.slice(0, SHOWN).map((x) => line(x.label?.trim() || nameUnknown(language), [distance(x.distanceM, language)]))]),
    ...leftOutLines(r, language),
    ...kinds.filter((k) => isOneOf(ROAD_ASIDE, k.kind)).flatMap((k) => kindLines(k, language)),
  ].join("\n");
}

/** An entry of a city's list as data, with its dates; `inside`: the place asked lies in it. */
export const contextEntry = (x: T.RoadContextItem): Record<string, unknown> => ({
  name: x.name ?? x.ref, variant: x.variant, ...publisherText(x.detail), distanceM: x.distanceM, source: x.sourceFamily,
  providerUpdatedAt: x.providerUpdatedAt ?? null, lastReadAt: x.lastReadAt ?? x.publishedSeenAt ?? null,
});

/** The block's entries as data, for a client that reads the structured answer. */
export const roadContextStructured = ({ data: d, meta, street, oneWay }: RoadContextRead): Record<string, unknown> => ({
  ...(street === undefined ? {} : { askedStreet: { name: street.name, inWinterService: street.entry === null ? null : true, priority: street.entry?.variant ?? null, streetsRead: street.read, streetsHeld: street.total } }),
  ...(oneWay === undefined ? {} : { askedOneWay: { name: oneWay.name, listed: oneWay.entry === null ? null : true, streetsRead: oneWay.read, streetsHeld: oneWay.total } }),
  ...(kindsLeftOut(meta).length === 0 ? {} : { kindsNotRead: kindsLeftOut(meta) }),
  kinds: d.kinds.map((k) => ({ kind: k.kind, radiusM: k.radiusM, total: k.total, entries: k.items.slice(0, SHOWN).map((x) => ({ name: x.name ?? x.ref, variant: x.variant, ...(k.kind === "loading_zone" || cityListName(k.kind, "en") !== undefined ? publisherText(x.detail) : {}), distanceM: x.distanceM, validTo: x.validTo, source: x.sourceFamily, providerUpdatedAt: x.providerUpdatedAt ?? null, lastReadAt: x.lastReadAt ?? x.publishedSeenAt ?? null })) })),
  cameras: { radiusM: d.cameras.radiusM, total: d.cameras.total, entries: d.cameras.items.slice(0, SHOWN).map((x) => ({ name: x.label, distanceM: x.distanceM, source: x.sourceFamily })) },
});

/**
 * listRoadContext around a position, where the API offers it; undefined where it holds nothing there or the read failed:
 * the question itself is answered without it. The credits are those of the entries answered. A street the question
 * names comes first among the streets of the winter service, whatever its priority; where it is not among those read,
 * that is said, also where none is held. It comes first among the one-way streets too, and is said to be missing where
 * some are listed. Of the kinds `aside` only the nearest entry is kept.
 */
export async function readRoadContext(at: LatLon, ctx: ToolContext, kinds: readonly string[] | undefined, aside: readonly string[], street?: string): Promise<RoadContextRead | undefined> {
  const r = await optionalRead<T.RoadContextData>(ctx, "listRoadContext", { at: atParam(at), kinds, limit: street === undefined ? SHOWN : MOST });
  if (r === undefined) return undefined;
  const cameras = kinds === undefined ? r.data.cameras : { ...r.data.cameras, total: 0, items: [] };
  const asked = street === undefined ? undefined : ofStreet(street, r.data.kinds, WINTER);
  const oneWay = street === undefined || !r.data.kinds.some((k) => k.kind === ONE_WAY) ? undefined : ofStreet(street, r.data.kinds, ONE_WAY);
  if (r.data.kinds.length === 0 && cameras.total === 0 && asked === undefined && kindsLeftOut(r.meta).length === 0) return undefined;
  const own = [asked?.entry, oneWay?.entry];
  const listed = r.data.kinds.map((k) => ({ ...k, items: [...k.items.filter((x) => own.includes(x)), ...k.items.filter((x) => !own.includes(x))].slice(0, isOneOf(aside, k.kind) ? 1 : SHOWN) }));
  const shown = { ...cameras, items: cameras.items.slice(0, SHOWN) };
  const families = new Set([...listed.flatMap((k) => k.items), ...shown.items].map((x) => x.sourceFamily));
  return { ...r, data: { ...r.data, kinds: listed, cameras: shown }, meta: creditedBy(r.meta, families), ...(asked === undefined ? {} : { street: asked }), ...(oneWay === undefined ? {} : { oneWay }) };
}

function ofStreet(name: string, kinds: readonly T.RoadContextKind[], kind: string): AskedStreet {
  const list = kinds.find((k) => k.kind === kind);
  const entry = list?.items.find((x) => x.name !== null && streetKey(x.name) === streetKey(name)) ?? null;
  return { name: entry?.name ?? name, entry, read: list?.items.length ?? 0, total: list?.total ?? 0 };
}

/** The credits of the families answered; every one where a family has none of its own, so none is ever lost. */
export function creditedBy(meta: DataMeta, families: ReadonlySet<string>): DataMeta {
  const all = meta.attribution ?? [];
  return [...families].every((f) => all.some((a) => a.family === f)) ? { ...meta, attribution: all.filter((a) => families.has(a.family)) } : meta;
}

/** The cities' lists of the parking read that the lists' own read did not give, the nearest entry of each. */
function listsBeside(items: readonly T.ParkingContextItem[], loading: T.RoadContextData | undefined): ListedKind[] {
  const read = new Set(loading?.kinds.map((k) => k.kind));
  const kinds = [...new Set(items.map((x) => x.kind))].filter((k) => cityListName(k, "en") !== undefined && !read.has(k));
  return kinds.map((kind) => {
    const own = items.filter((x) => x.kind === kind);
    return { kind, radiusM: null, total: own[0]!.kindTotal, items: own.slice(0, 1).map((x) => ({ ...x, detourState: null, validTo: null })) };
  });
}

/**
 * The blocks in find_parking: the town's coach places and its on-street bays, as listParkingOptions gives them, and the
 * lists of PARKING_LISTS; each with its dates (`stampsOf`). listParkingOptions may name some of those lists too: they are
 * said from the lists' own read, and from this one where that failed or had none (`listsBeside`); never taken for a bay.
 */
export function parkingContextLines(items: readonly T.ParkingContextItem[], loading: T.RoadContextData | undefined, language: Language): string[] {
  const w = roadContextWords(language);
  const coaches = items.filter((x) => x.kind === "coach_parking");
  const bays = items.filter((x) => isBay(x));
  const out: string[] = [];
  if (coaches.length > 0) {
    const stamps = stampsOf(coaches, language);
    out.push(`${w.coachHead}${stamps.all}:`, ...coaches.map((x) => {
      const n = figure(x.facts, "coaches");
      return line(calledOf(x, language), [w.coach[x.variant ?? ""] ?? null, n === null ? null : counted(w.coaches, n, language), words(x, language), distance(x.distanceM, language)]) + stamps.of(x);
    }), sentence(w.onSite, language));
  }
  if (bays.length > 0) {
    const { kindTotal, kindVariants } = bays[0]!;
    // The most frequent rule first; the loading bays are named whatever their number.
    const rules = Object.entries(kindVariants ?? {}).sort((a, b) => Number(b[0] === "loading") - Number(a[0] === "loading") || b[1] - a[1])
      .map(([rule, n]) => `${w.rule[rule] ?? w.rule.other ?? rule}: ${number(n, language)}`);
    const stamps = stampsOf(bays, language);
    out.push(`${w.bayHead}: ${counted(w.inRadius, kindTotal, language, { m: BAY_RADIUS_M })}${rules.length === 0 ? "" : ` (${rules.join(", ")})`}${stamps.all}`, ...bays.map((x) => {
      const max = figure(x.facts, "max_minutes");
      return line(calledOf(x, language), [...bayRulesText(x, w, language), max === null ? null : fill(w.maxStay, { min: max }), bayVehiclesText(x.facts, language), distance(x.distanceM, language)]) + stamps.of(x);
    }), sentence(w.noOccupancy, language), bayCoverage(language), sentence(w.onSite, language));
  }
  for (const k of [...(loading?.kinds ?? []), ...listsBeside(items, loading)]) out.push(...kindLines(k, language));
  return out;
}

/**
 * The same entries as data: each block with its radius, its count and the caution the text says (`note`), each entry with
 * the day it was last read from its source; a block nothing is held for is left out.
 */
export function parkingContextStructured(items: readonly T.ParkingContextItem[], loading: RoadContextRead | undefined, language: Language): Record<string, unknown> {
  const note = sentence(roadContextWords(language).onSite, language);
  const entry = (x: { distanceM: number; sourceFamily: string; publishedSeenAt?: string; providerUpdatedAt?: string | null }): Record<string, unknown> => ({ distanceM: x.distanceM, source: x.sourceFamily, publishedSeenAt: x.publishedSeenAt ?? null, providerUpdatedAt: x.providerUpdatedAt ?? null });
  const own = (x: { name: string | null; ref: string | null; detail: string | null }): string | null => nameOf(x);
  const coaches = items.filter((x) => x.kind === "coach_parking");
  const bays = items.filter((x) => isBay(x));
  const zones = (loading?.data.kinds ?? []).filter((k) => k.kind === "loading_zone");
  const lists = [...(loading?.data.kinds ?? []).filter((k) => k.kind !== "loading_zone"), ...listsBeside(items, loading?.data)];
  return {
    ...(coaches.length === 0 ? {} : { coachPlaces: { radiusM: COACH_PLACE_RADIUS_M, total: coaches[0]!.kindTotal, note, entries: coaches.map((x) => ({ name: own(x), use: x.variant, coaches: figure(x.facts, "coaches"), ...publisherText(x.detail), ...entry(x) })) } }),
    ...(bays.length === 0 ? {} : { streetBays: {
      radiusM: BAY_RADIUS_M, total: bays[0]!.kindTotal, rules: bays[0]!.kindVariants, occupancyPublished: false, note: `${bayCoverage(language)} ${note}`,
      entries: bays.map((x) => ({ name: own(x), kind: x.kind, rule: x.variant, certainTimesOnly: typeof x.facts?.["when_1"] === "string", rules: bayRules(x, language), maxMinutes: figure(x.facts, "max_minutes"), vehicles: bayVehicles(x.facts), ...entry(x) })),
    } }),
    ...(zones.length === 0 ? {} : { loadingBays: { asOf: loading?.meta.asOf ?? null, note, kinds: zones.map((k) => ({ kind: k.kind, radiusM: k.radiusM, total: k.total, entries: k.items.slice(0, SHOWN).map((x) => ({ name: own(x), use: x.variant, ...publisherText(x.detail), lengthM: figure(x.facts, "length_m"), emissionFreeOnly: typeof x.facts?.["emission_free_only"] === "boolean" ? x.facts["emission_free_only"] : null, ...entry(x) })) })) } }),
    ...(lists.length === 0 ? {} : { cityLists: Object.fromEntries(lists.map((k) => [k.kind, { radiusM: k.radiusM, total: k.total, entries: k.items.map(contextEntry) }])) }),
  };
}
