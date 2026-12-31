import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { RefreshBudget } from "../refresh-budget.js";
import type { ApiClient, Attribution, DataMeta, Envelope, LatLon, Params, TermsOffer } from "../api/client.js";
import { ApiError, atParam } from "../api/client.js";
import type { OperationId } from "../api/operations.js";
import type { PlaceItem, PlacesCoverageData, Poi as PoiRow, SuggestedPlace } from "../api/types.js";
import { pick, toolError, type Language } from "../presentation.js";
import { LAENDER, onePerPlace } from "./find-place.js";
import { byName, isRoadAlone, lookUp, NO_META, taken, unnamedAnswer, whichOne, type Named, type Offered } from "./named-place.js";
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
export async function optionalRead<D>(ctx: ToolContext, op: OperationId, params: Params, ms = ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS): Promise<Envelope<D> | undefined> {
  try {
    return await ctx.api.within(ms).get<D>(op, params);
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
export type Position = { at: LatLon; label: string | null; name?: string; code?: string | null | undefined; kind?: string; /** What the place of interest named is and states. */ poi?: PoiRow };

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

function ROAD_NO_PLACE(q: string, language: Language): string {
  return pick(language, {
  de: `„${q}“ ist eine Straße, kein Ort. Bitte eine Stadt oder eine Anschlussstelle an ihr nennen, oder lat und lon.`,
  en: `"${q}" is a road, not a place. Please name a town or an exit on it, or give lat and lon.`,
  ru: `«${q}» — это дорога, а не место. Назовите город или съезд на ней либо укажите lat и lon.`,
  bg: `„${q}“ е път, а не място. Посочете град или изход по него или дайте lat и lon.`,
  uk: `«${q}» — це дорога, а не місце. Назвіть місто або з'їзд на ній чи вкажіть lat і lon.`,
  ro: `„${q}” este un drum, nu un loc. Indicați un oraș sau o ieșire de pe el ori lat și lon.`,
  tr: `"${q}" bir yol, yer değil. Lütfen üzerindeki bir şehri ya da çıkışı veya lat ve lon değerlerini verin.`,
});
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

const fold = (x: string): string => x.normalize("NFC").toLocaleLowerCase("de");

/**
 * The position a tool asks about: lat/lon as given, else the place the text names, as the API says (named-place.ts). A
 * text that names none is answered so: another country, a question between the names offered, or, where the API has
 * nothing to offer, the centre of a town the text names beside what was not found, else that the place is not known.
 * A tool listed with ignorePlace answers a place given alone as no place; `beside` reads it all the same, where the
 * place stands beside the tool's own argument (check_autobahn_traffic's roads, #289 AC 7).
 */
export async function position(args: Args, ctx: ToolContext, placeKey = "place", unknown?: (q: string) => CallToolResult, beside = false): Promise<Position | CallToolResult> {
  const lat = num(args["lat"]);
  const lon = num(args["lon"]);
  if (lat !== undefined && lon !== undefined) return { at: { lat, lon }, label: null };
  const q = !beside && ctx.tool !== undefined && placeWordsOf(ctx.tool)?.ignorePlace === true ? undefined : str(args[placeKey]);
  if (q === undefined) return placeMissing(ctx);
  // A road runs through many towns: it is no point to look around, whatever the search would make of its number.
  if (isRoadAlone(q)) return toolError(ROAD_NO_PLACE(q, ctx.language), "invalid_input");
  // Today's resolver (geo/place.ts looksLikeHouseNumber) refuses a street and house number in one sentence where
  // no address data is held, rather than calling the place unknown; where addresses are loaded, the search goes on.
  if (looksLikeHouseNumber(q) && (await ctx.api.get<PlacesCoverageData>("getPlacesCoverage", {})).data.addresses.length === 0) {
    return toolError(HOUSE_NUMBER_COPY[ctx.language], "invalid_input");
  }
  const found = await lookUp(q, ctx);
  if (found.place !== undefined) return taken(found);
  return unnamedAnswer(q, found, ctx.language) ?? (await townCentre(q, ctx)) ?? (unknown === undefined ? placeUnknown(ctx, q) : unknown(q));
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

/** The towns a name is: the one it names, or those it names alike; none is said by no row. */
type Towns = { readonly one?: Named; readonly rows: readonly Offered[]; readonly metas: readonly DataMeta[] };

/**
 * The towns of a part of a text, by its very name. The resolver says it, but for two things it is not asked: the towns
 * of one Land, and the town of a name it gives to something else ("Brandenburg", the Land; a stop). There the place
 * search is read, and only its places the API marks as named by the text count.
 */
async function townsNamed(town: string, land: string | undefined, ctx: ToolContext): Promise<Towns> {
  // The API reads no name of one letter.
  if (town.length < 2) return { rows: [], metas: [] };
  const found = await lookUp(town, ctx);
  if (found.place !== undefined) {
    const { at, kind, code, name } = found.place;
    if (isTown(kind ?? "") && (land === undefined || (code ?? "").startsWith(land))) return { one: found, rows: [{ name: name ?? town, kind: kind ?? "", location: at, districtCode: code ?? null }], metas: [{ ...NO_META, attribution: found.credits }] };
  } else if (land === undefined) {
    return found.why === "ambiguous" ? { rows: found.suggestions, metas: [found.meta] } : { rows: [], metas: [] };
  }
  const { data, meta } = await byName<PlaceItem[]>(ctx.api, "listPlaces", { q: town, kind: "municipality", limit: 10, ...(land === undefined ? {} : { state: land }) });
  const rows = onePerPlace(data.filter((p) => p.match === "exact"));
  const only = rows.length === 1 ? rows[0]! : undefined;
  return {
    ...(only === undefined ? {} : { one: { place: { at: only.location, label: only.name, name: only.name, code: only.ags ?? only.districtCode, kind: only.kind }, credits: creditsOf(only, meta.attribution ?? []) } }),
    rows: rows.map((p) => ({ name: p.kreis === undefined ? p.name : `${p.name} (${p.kreis})`, kind: p.kind, location: p.location, districtCode: p.districtCode ?? null, kreis: p.kreis ?? null })), metas: [meta],
  };
}

/** A row's own credit; every credit of the read where none names its source (a credit is never dropped because the families disagree). */
function creditsOf(p: PlaceItem, all: readonly Attribution[]): readonly Attribution[] {
  const own = all.filter((a) => a.family === p.sourceFamily);
  return own.length > 0 ? own : all;
}

/** A town's own point, its label saying it is the centre and what was not found there; a word for the centre itself missed nothing. */
function atCentre(town: Named, thing: string, ctx: ToolContext): Position {
  const p = taken(town);
  return { ...p, label: thing === "" || isCentre(thing) ? p.name ?? p.label : `${p.name}${CENTRE_NOTE[ctx.language](thing)}` };
}

const TOWN_READINGS = 3;

/**
 * The centre of the town a text names beside a street or a thing that was not found there, its label saying so
 * ("Köln Hbf" where no such stop is loaded, #674). The town said after a comma or a house number comes first, then the
 * text's leading words, the longest first; each counts only as a town's very name. A name several towns share is asked
 * about, and so is a text of two towns and no street ("Köln, Burg"). Undefined when no part is a town.
 */
export async function townCentre(q: string, ctx: ToolContext): Promise<Position | CallToolResult | undefined> {
  const { towns: said, land } = namedTowns(q);
  const which = (asked: string, t: Towns): CallToolResult => whichOne(asked, t.rows, t.metas, ctx.language, "alike");
  if (said.length > 1 && !/\d/u.test(q) && !said.some((r) => isStreet(r.town))) {
    const held = (await Promise.all(said.map(async (r) => ({ ...r, ...(await townsNamed(r.town, land, ctx)) })))).filter((r) => r.rows.length > 0);
    if (held.length > 1) return whichOne(q, held.flatMap((r) => r.rows), held.flatMap((r) => r.metas), ctx.language, "several");
    if (held[0] !== undefined) return held[0].one === undefined ? which(held[0].town, held[0]) : atCentre(held[0].one, held[0].thing, ctx);
  } else {
    for (const { town, thing } of said) {
      const t = await townsNamed(town, land, ctx);
      if (t.one !== undefined) return atCentre(t.one, thing, ctx);
      if (t.rows.length > 0) return which(town, t);
    }
  }
  const words = q.split(/\s+/u);
  // At most TOWN_READINGS readings: a town is its first few words, never a long sentence's.
  for (let n = Math.min(words.length - 1, TOWN_READINGS); n >= 1; n--) {
    const town = words.slice(0, n).join(" ").replace(/,$/u, "");
    const t = await townsNamed(town, undefined, ctx);
    if (t.one !== undefined) return atCentre(t.one, words.slice(n).join(" "), ctx);
    if (t.rows.length > 0) return which(town, t);
  }
  return undefined;
}

export const isResult = (v: unknown): v is CallToolResult => typeof v === "object" && v !== null && "content" in v;

export { atParam };
