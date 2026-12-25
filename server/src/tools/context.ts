import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { RefreshBudget } from "../refresh-budget.js";
import type { ApiClient, Attribution, DataMeta, Envelope, LatLon, Params, TermsOffer } from "../api/client.js";
import { ApiError, atParam } from "../api/client.js";
import type { OperationId } from "../api/operations.js";
import type { LocationData, PlaceItem, PlacesCoverageData, ResolvedPlace } from "../api/types.js";
import { creditPlace, toolError, type Language } from "../presentation.js";
import { dominantTown, inQualifier, LAENDER, landCodeOf, NAMESAKES_SHOWN, namesakeAnswer, namesakes, qualifiedName, townsCalled } from "./find-place.js";
import { placeWordsOf } from "./place-words.js";
import type { RefreshWait } from "./trains.js";

/** The watches of one MCP session: the catalogue's integer ids mapped to the API's watch ids, in memory. */
export class SessionWatches {
  private next = 1;
  private readonly byId = new Map<number, { watchId: string; uri: string; kind: string; key: string }>();
  /** The words each watch was asked for in, for stop_watch's subject match; never in the resource list. */
  private readonly saidById = new Map<number, string>();
  add(w: { watchId: string; uri: string; kind: string; key: string }, said?: string): number {
    const id = this.next++;
    this.byId.set(id, w);
    if (said !== undefined) this.saidById.set(id, said);
    return id;
  }
  get(id: number) {
    return this.byId.get(id);
  }
  find(pred: (w: { watchId: string; uri: string; kind: string; key: string }) => boolean): number | undefined {
    for (const [id, w] of this.byId) if (pred(w)) return id;
    return undefined;
  }
  said(id: number): string | undefined {
    return this.saidById.get(id);
  }
  remove(id: number): boolean {
    this.saidById.delete(id);
    return this.byId.delete(id);
  }
  list() {
    return [...this.byId].map(([id, w]) => ({ id, ...w }));
  }
}

export type ToolContext = {
  /** The tool called: its own words for a missing or unknown place (place-words.ts). */
  readonly tool?: string;
  readonly api: ApiClient;
  /** How long a train board waits for the API's live refresh to settle. */
  readonly refreshWait: RefreshWait;
  readonly language: Language;
  readonly watches: SessionWatches;
  /** At most one fuel refresh ask per place per 30 min (stale fuel prices); none = never ask. */
  readonly fuelAsks?: RefreshBudget;
  /** The terms the person states as accepted, by name: in their connection's setting, or by a yes in this session, which `accept` keeps. */
  readonly terms?: { readonly stated: ReadonlySet<string>; readonly accept: (offer: TermsOffer) => void };
};

export type Args = Readonly<Record<string, unknown>>;
export type Handler = (args: Args, ctx: ToolContext) => Promise<CallToolResult>;

/** How long a read an answer can do without may take, where the setting is not given. */
export const OPTIONAL_READ_MS = 2_500;

/** A read the answer can do without: undefined where the API does not offer it, refuses it or is not done in time. */
export async function optionalRead<D>(ctx: ToolContext, op: OperationId, params: Params): Promise<Envelope<D> | undefined> {
  try {
    return await ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS).get<D>(op, params);
  } catch (err) {
    if (err instanceof ApiError) return undefined;
    throw err;
  }
}

export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
export const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : undefined);
export const strs = (v: unknown): string[] | undefined => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : undefined);
export const radiusM = (km: unknown): number | undefined => (num(km) === undefined ? undefined : Math.round(num(km)! * 1000));

/** Where a tool asks about, what the answer calls it, and the place's own name, official key and kind where the search names them. */
export type Position = { at: LatLon; label: string | null; name?: string; code?: string | null | undefined; kind?: string };

const NEED_PLACE: Record<Language, string> = {
  de: "Bitte einen Ort (place) oder Koordinaten (lat und lon) angeben.",
  en: "Please give a place (place) or coordinates (lat and lon).", ru: `Укажите, пожалуйста, место (place) или координаты (lat и lon).`, bg: `Моля, посочете място (place) или координати (lat и lon).`, uk: `Вкажіть, будь ласка, місце (place) або координати (lat і lon).`, ro: `Vă rugăm să indicați un loc (place) sau coordonate (lat și lon).`, tr: `Lütfen bir yer (place) veya koordinat (lat ve lon) belirtin.`,
};
const NO_PLACE: Record<Language, (q: string) => string> = {
  de: (q) => `Den Ort „${q}“ kenne ich nicht. Bitte genauer angeben oder Koordinaten nennen.`,
  en: (q) => `I do not know the place "${q}". Please be more specific or give coordinates.`, ru: (q) => `Место «${q}» мне неизвестно. Уточните, пожалуйста, или укажите координаты.`, bg: (q) => `Не познавам мястото „${q}“. Моля, уточнете или посочете координати.`, uk: (q) => `Місце «${q}» мені невідоме. Уточніть, будь ласка, або вкажіть координати.`, ro: (q) => `Nu cunosc locul „${q}”. Vă rugăm să fiți mai precis sau să indicați coordonate.`, tr: (q) => `"${q}" adlı yeri bilmiyorum. Lütfen daha açık yazın veya koordinat verin.`,
};

/** A missing place in the tool's own words, coded as today's server codes it. */
export function placeMissing(ctx: ToolContext): CallToolResult {
  const words = ctx.tool === undefined ? undefined : placeWordsOf(ctx.tool);
  if (words === undefined) return toolError(NEED_PLACE[ctx.language], "invalid_input", "place_missing");
  return toolError(words.missing[ctx.language], "invalid_input", "place_missing");
}

export function placeUnknown(ctx: ToolContext, q: string): CallToolResult {
  const words = ctx.tool === undefined ? undefined : placeWordsOf(ctx.tool);
  const unknown = words?.unknown;
  if (unknown === undefined) return toolError(NO_PLACE[ctx.language](q), "not_found");
  return toolError(unknown[ctx.language](q), "not_found");
}

/** Verbatim from today's server (geo/place.ts HOUSE_NUMBER_COPY). */
const HOUSE_NUMBER_COPY = {
  de: "Ich finde Orte, Haltestellen und Autobahnen — keine Hausnummern. Bitte den Ort oder die Haltestelle nennen.",
  en: "I can find places, stations and motorways, not house numbers. Please name the place or the station.", ru: `Я нахожу населённые пункты, остановки и автомагистрали, но не номера домов. Назовите, пожалуйста, место или остановку.`, bg: `Намирам населени места, спирки и магистрали, но не номера на сгради. Моля, посочете мястото или спирката.`, uk: `Я знаходжу населені пункти, зупинки й автомагістралі, але не номери будинків. Назвіть, будь ласка, місце або зупинку.`, ro: `Găsesc localități, stații și autostrăzi, nu numere de casă. Vă rugăm să numiți locul sau stația.`, tr: `Yerleri, durakları ve otoyolları bulabilirim, kapı numaralarını değil. Lütfen yeri veya durağı belirtin.`,
} as const;

/** "Hauptstraße 12, Fulda", "Marienplatz 8": a word, then a number of up to four digits; never a motorway ("A 7"). */
export function looksLikeHouseNumber(query: string): boolean {
  return /[a-zäöüß.]\s*\d{1,4}\s*[a-z]?\s*(,|$)/iu.test(query.trim()) && !/^\s*[ab]\s*\d{1,3}\s*$/iu.test(query.trim());
}

/** How many candidates a name is asked with: enough to hold the official Gemeinde beside its GeoNames namesake. */
export const PLACE_CANDIDATES = 10;

const fold = (x: string): string => x.normalize("NFC").toLocaleLowerCase("de");

/**
 * The place a name resolves to, as today's resolver (a Gemeinde of its official key first): of the
 * search's candidates the municipality of exactly that name that has an official key of its own, else the search's first. Its
 * credit is that row's source only; where the answer's credits name no source of that row's family, every credit
 * of the answer is kept (a credit is never dropped because the families disagree).
 */
export function pickPlace(q: string, found: { data: readonly PlaceItem[]; meta: { attribution?: readonly Attribution[] } }): PlaceItem | undefined {
  const official = found.data.find((p) => p.kind === "municipality" && /^\d{8}$/u.test(p.ags ?? "") && fold(p.name) === fold(q.trim()));
  const pick = official ?? found.data[0];
  if (pick !== undefined) {
    const all = found.meta.attribution ?? [];
    const own = all.filter((a) => a.family === pick.sourceFamily);
    creditPlace(own.length > 0 ? own : all);
  }
  return pick;
}

/**
 * resolvePlace: the API says which one place the text names and how the answer calls it (today's resolver, which
 * is the API's job, not the MCP's). Undefined, and the place search read as before, when the API answers 404 or
 * names no place for the text, or one `accepts` turns down.
 */
export async function resolvePlace(q: string, ctx: ToolContext, accepts: (kind: string, code: string | null | undefined) => boolean = () => true): Promise<Position | undefined> {
  try {
    const r = await ctx.api.get<ResolvedPlace>("resolvePlace", { q });
    if (r.data === null || !accepts(r.data.kind, r.data.districtCode)) return undefined;
    creditPlace(r.meta.attribution ?? []);
    return { at: r.data.location, label: r.data.label, name: r.data.name, code: r.data.districtCode, kind: r.data.kind };
  } catch (err) {
    if (err instanceof ApiError && err.kind === "not_found") return undefined;
    throw err;
  }
}

/**
 * The position a tool asks about: lat/lon as given, else the place name resolved through the API's place search.
 * A tool listed with ignorePlace answers a place given alone as no place; `beside` reads it all the same, where the
 * place stands beside the tool's own argument (check_autobahn_traffic's roads, #289 AC 7).
 */
export async function position(args: Args, ctx: ToolContext, placeKey = "place", unknown?: (q: string) => CallToolResult, beside = false): Promise<Position | CallToolResult> {
  const lat = num(args["lat"]);
  const lon = num(args["lon"]);
  if (lat !== undefined && lon !== undefined) return { at: { lat, lon }, label: null };
  const q = !beside && ctx.tool !== undefined && placeWordsOf(ctx.tool)?.ignorePlace === true ? undefined : str(args[placeKey]);
  if (q === undefined) return placeMissing(ctx);
  // Today's resolver (geo/place.ts looksLikeHouseNumber) refuses a street and house number in one sentence where
  // no address data is held, rather than calling the place unknown; where addresses are loaded, the search goes on.
  if (looksLikeHouseNumber(q) && (await ctx.api.get<PlacesCoverageData>("getPlacesCoverage", {})).data.addresses.length === 0) {
    return toolError(HOUSE_NUMBER_COPY[ctx.language], "invalid_input");
  }
  const resolved = await resolvePlace(q, ctx);
  if (resolved !== undefined) return resolved;
  // A shared name asked with its Land or Kreis ("Neustadt, Thüringen"): the namesakes there; one is answered at once.
  const qualified = qualifiedName(q);
  if (qualified !== null) {
    // A Land asked is the API's state filter (2.1.1): its namesakes are read there, not cut by the limit elsewhere.
    const base = await ctx.api.get<PlaceItem[]>("listPlaces", { q: qualified.base, limit: PLACE_CANDIDATES, state: landCodeOf(qualified.qualifier) });
    const there = inQualifier(namesakes(qualified.base, base.data), qualified.qualifier);
    if (there.length > 1) return namesakeAnswer(q, await keyed(there, ctx), base.meta, ctx.language);
    if (there.length === 1) {
      pickPlace(qualified.base, { data: there, meta: base.meta });
      return { at: there[0]!.location, label: there[0]!.name, name: there[0]!.name, code: there[0]!.ags ?? there[0]!.districtCode, kind: there[0]!.kind };
    }
  }
  const found = await ctx.api.get<PlaceItem[]>("listPlaces", { q, limit: PLACE_CANDIDATES });
  // The resolver named no one place: where several towns carry exactly this name, the question must say which.
  const towns = namesakes(q, found.data);
  if (towns.length > 1) return await townOf(q, towns, found.meta, ctx);
  // A bare word the search's first rows hold one town of (Q50 "Neustadt" beside its stations): the towns of that
  // name and those going on from it ("Neustadt an der Weinstraße") are read too, and asked about where several are alike.
  // Read only where the first rows were a full page: a shorter one already holds every match.
  if (qualified === null && /^[^\s\d,]+$/u.test(q.trim())) {
    const first = townsCalled(q, found.data);
    if (first.length > 1) return await townOf(q, first, found.meta, ctx);
    if (found.data.length >= PLACE_CANDIDATES) {
      const more = await ctx.api.get<PlaceItem[]>("listPlaces", { q, kind: "municipality", limit: PLACE_CANDIDATES });
      const called = townsCalled(q, [...towns, ...more.data]);
      if (called.length > 1) return await townOf(q, called, more.meta, ctx);
    }
  }
  const first = pickPlace(q, found);
  if (first === undefined) return (await townCentre(q, ctx)) ?? (unknown === undefined ? placeUnknown(ctx, q) : unknown(q));
  return { at: first.location, label: first.name, name: first.name, code: first.ags ?? first.districtCode, kind: first.kind };
}

/** Several towns of a name: the one far larger is meant (dominantTown), else the person is asked which (namesakeAnswer). */
async function townOf(q: string, towns: readonly PlaceItem[], meta: DataMeta, ctx: ToolContext): Promise<Position | CallToolResult> {
  const big = dominantTown(towns);
  if (big === undefined) return namesakeAnswer(q, await keyed(towns, ctx), meta, ctx.language);
  pickPlace(q, { data: [big], meta });
  return { at: big.location, label: big.name, name: big.name, code: big.ags ?? big.districtCode, kind: big.kind };
}

/**
 * The namesakes to be listed, each with its Kreis and its official key (so its Land): a row the search holds without
 * a key (a GeoNames point, round Q50 "Neustadt": 47.912, 8.214 listed with no Kreis and no Land, #291 AC 1) takes
 * the district the API's location read places its point in. A Kreis named for its own kind ("Region Hannover",
 * "Rhein-Sieg-Kreis") is kept as named, another is "Kreis <name>", as the search names a Landkreis; a district
 * that is the point's municipality itself is a kreisfreie Stadt.
 */
async function keyed(towns: readonly PlaceItem[], ctx: ToolContext): Promise<PlaceItem[]> {
  return Promise.all(towns.map(async (p, i) => {
    if (i >= NAMESAKES_SHOWN || (p.districtCode ?? null) !== null) return p;
    // One lookup that fails leaves its candidate as the search gave it; the others and the question still stand.
    let d: LocationData;
    try {
      d = (await ctx.api.get<LocationData>("describeLocation", { at: atParam(p.location) })).data;
    } catch (e) {
      if (e instanceof ApiError) return p;
      throw e;
    }
    const district = d.district;
    const code = district?.code ?? null;
    if (district === null || code === null) return p;
    return { ...p, districtCode: code, kreis: kreisNamed(district.name, code, d.municipality?.code ?? null) };
  }));
}

/**
 * How a namesake's Kreis is said: a kreisfreie Stadt where the town's official key is its Kreis's key and "000"
 * (München 09162000 in 09162), by the key, not the name, since a Landkreis seat shares its Kreis's name (Stade,
 * Fulda, Gießen); a name that says Kreis or Region already (Rhein-Sieg-Kreis, Region Hannover) as named; else
 * "Kreis" and the name.
 */
export function kreisNamed(name: string, districtCode: string, municipalityCode: string | null): string {
  if (municipalityCode !== null && municipalityCode === `${districtCode}000`) return "kreisfreie Stadt";
  return /kreis|region/iu.test(name) ? name : `Kreis ${name}`;
}

/** Verbatim from today's server (place.ts CENTRE_NOTE): what was measured from, and what was not found. */
export const CENTRE_NOTE: Record<Language, (thing: string) => string> = {
  de: (thing) => ` (gemessen ab der Ortsmitte — „${thing}“ finde ich dort nicht)`,
  en: (thing) => ` (measured from the town centre — I found no "${thing}" there)`, ru: (thing) => ` (расстояние от центра населённого пункта — «${thing}» я там не нашёл)`, bg: (thing) => ` (измерено от центъра на населеното място — „${thing}“ не намерих там)`, uk: (thing) => ` (відстань від центру населеного пункту — «${thing}» я там не знайшов)`, ro: (thing) => ` (măsurat din centrul localității — nu am găsit acolo „${thing}”)`, tr: (thing) => ` (yerleşim merkezinden ölçüldü — orada "${thing}" bulamadım)`,
};

/** Words that name a town's centre itself (today's CENTRE_WORDS): the centre is then the answer, nothing missed. */
const isCentre = (thing: string): boolean => /^(city|centre|center|city\s+centre|city\s+center|downtown|zentrum|innenstadt|stadtmitte|stadtzentrum|ortsmitte|ortskern|stadtkern)$/iu.test(thing);

/** Whether a place's kind is one people live in: a stop, a station or a motorway named by the same words is no town. */
const isTown = (kind: string): boolean => ["municipality", "locality", "district"].includes(kind);

/** The Land a part of a text names, in any of the languages; a city that is a Land (Berlin, Hamburg, Bremen) is read as the town. */
function landNamed(part: string): string | undefined {
  const asked = fold(part);
  const code = Object.entries(LAENDER()).find(([, names]) => Object.values(names).some((n) => fold(n) === asked))?.[0];
  return code === undefined || ["02", "04", "11"].includes(code) ? undefined : code;
}

const isGermany = (part: string): boolean => ["deutschland", "germany", "германия", "німеччина", "germania", "almanya"].includes(fold(part));

/**
 * What a text says beside its town, the towns it may name, the likeliest first, and the Land it says they lie in.
 * After a comma stands the town ("Leipziger Straße 1, 36037 Fulda"; the other way round, "Fulda, Hauptstraße 5", it is
 * the part without a number); without one, what follows the house number does. A Land or the country at its side says
 * where the town lies and is not the town itself ("Hauptstraße 5, Fulda, Hessen"); beside a street alone the Land's
 * word may be a town in that Land ("Hauptstraße 5, Brandenburg": Brandenburg an der Havel), and is asked last; a
 * postcode or a road's number beside it ("A 10, Brandenburg") is no street. None where the text has neither.
 */
export function namedTowns(q: string): { towns: { town: string; thing: string }[]; land?: string } {
  const all = q.split(",").map((p) => p.trim()).filter((p) => p !== "");
  const land = all.length > 1 ? all.map(landNamed).find((l) => l !== undefined) : undefined;
  const parts = all.length > 1 ? all.filter((p) => landNamed(p) === undefined && !isGermany(p)) : all;
  const after = parts.length === 1 ? /^(.*\p{L}\.?\s*\d{1,4}(?:\s?[a-z])?)\s+((?:\d{5}\s+)?\p{L}.*)$/iu.exec(parts[0]!) : null;
  const said = after === null ? parts : [after[1]!, after[2]!];
  if (said.length < 2 && all.length < 2) return { towns: [] };
  const towns = said.map((p, i) => ({ town: p.replace(/\b\d{5}\b/u, "").trim(), thing: said.filter((_, k) => k !== i).join(", ") }))
    .filter((r) => r.town !== "" && !/\d/u.test(r.town)).reverse().slice(0, TOWN_READINGS);
  if (land === undefined) return { towns };
  const word = all.find((p) => landNamed(p) === land)!;
  const alone = said.length > 0 && towns.every((r) => isStreet(r.town)) && !said.some((p) => /\b\d{5}\b|^(?:A|B|L|K|St|E)\s?\d/iu.test(p));
  return { towns: alone ? [...towns, { town: word, thing: said.join(", ") }] : towns, land };
}

/** A word that makes a part of a text a street or a square, never a town. */
const isStreet = (part: string): boolean => /(?:stra(?:ß|ss)e|str\.?|weg|platz|allee|gasse|ring|damm|ufer|chaussee)$/iu.test(part);

/** The towns of a name in a search's rows: those of exactly it, else those whose name goes on from it ("Halle (Saale)"). */
function townsOf(town: string, rows: readonly PlaceItem[]): PlaceItem[] {
  const exact = namesakes(town, rows);
  return exact.length > 0 ? exact : townsCalled(town, rows);
}

/**
 * The centre of the town a text names beside a street or a thing that was not found there, its label saying so. The
 * town asked for wins over a place elsewhere that is called like the street (2026-12-25: "Leipziger Straße 1,
 * St. Wendel" was answered at a bus stop "Leipziger Straße" in Hameln). A name several towns share is asked about, and
 * so is a text of two towns and no street ("Köln, Burg"), unless one of them is far larger.
 */
async function namedTownCentre(q: string, ctx: ToolContext): Promise<Position | CallToolResult | undefined> {
  const { towns: named, land } = namedTowns(q);
  const search = (town: string) => ctx.api.get<PlaceItem[]>("listPlaces", { q: town, kind: "municipality", limit: PLACE_CANDIDATES, ...(land === undefined ? {} : { state: land }) });
  if (named.length > 1 && !/\d/u.test(q) && !named.some((r) => isStreet(r.town))) {
    const read = await Promise.all(named.map(async (r) => ({ ...r, found: await search(r.town) })));
    const held = read.map((r) => ({ ...r, rows: townsOf(r.town, r.found.data) })).filter((r) => r.rows.length > 0);
    if (held.length > 1) {
      const rows = held.flatMap((r) => r.rows);
      const big = dominantTown(rows);
      const meta = { ...held[0]!.found.meta, attribution: held.flatMap((r) => r.found.meta.attribution ?? []) };
      if (big === undefined) return namesakeAnswer(q, await keyed(rows, ctx), meta, ctx.language, true);
      pickPlace(big.name, { data: [big], meta });
      return atCentre(positionOf(big), big.name, held.find((r) => r.rows.includes(big))!.thing, ctx);
    }
  }
  for (const { town, thing } of named) {
    const one = await resolvePlace(town, ctx, (kind, code) => isTown(kind) && (land === undefined || (code ?? "").startsWith(land)));
    if (one !== undefined) return atCentre(one, one.name ?? town, thing, ctx);
    const found = await search(town);
    const towns = townsOf(town, found.data);
    if (towns.length === 0) continue;
    const pos = towns.length > 1 ? await townOf(town, towns, found.meta, ctx) : positionOf(pickPlace(town, { data: towns, meta: found.meta })!);
    return isResult(pos) ? pos : atCentre(pos, pos.name ?? town, thing, ctx);
  }
  return undefined;
}

const positionOf = (p: PlaceItem): Position => ({ at: p.location, label: p.name, name: p.name, code: p.ags ?? p.districtCode, kind: p.kind });

/** A town's own point, its label saying it is the centre and what was not found there; a word for the centre itself missed nothing. */
const atCentre = (p: Position, name: string, thing: string, ctx: ToolContext): Position => ({ ...p, label: thing === "" || isCentre(thing) ? name : `${name}${CENTRE_NOTE[ctx.language](thing)}` });

/**
 * "<town> <thing>" that the place search does not hold as a whole ("Köln Hbf" where no such stop is loaded):
 * the town's own point, the longest leading words first, its label saying it is the centre and what was not
 * found — as today's server answers it (#674). A town the text names after a comma or a house number comes first
 * (namedTownCentre); of an address the leading words are a town's only when they are its very name. Undefined when
 * no part is a town.
 */
const TOWN_READINGS = 3;

export async function townCentre(q: string, ctx: ToolContext): Promise<Position | CallToolResult | undefined> {
  const named = await namedTownCentre(q, ctx);
  if (named !== undefined) return named;
  const address = q.includes(",") || looksLikeHouseNumber(q);
  const words = q.split(/\s+/u);
  // At most TOWN_READINGS searches: a town is its first few words, never a long sentence's.
  for (let n = Math.min(words.length - 1, TOWN_READINGS); n >= 1; n--) {
    const town = words.slice(0, n).join(" ");
    const thing = words.slice(n).join(" ");
    const found = await ctx.api.get<PlaceItem[]>("listPlaces", { q: town, limit: PLACE_CANDIDATES });
    const first = pickPlace(town, { data: address ? townsCalled(town, found.data) : found.data.filter((p) => isTown(p.kind)), meta: found.meta });
    if (first === undefined) continue;
    return atCentre(positionOf(first), first.name, thing, ctx);
  }
  return undefined;
}

export const isResult = (v: unknown): v is CallToolResult => typeof v === "object" && v !== null && "content" in v;

export { atParam };
