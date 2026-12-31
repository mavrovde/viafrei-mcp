/**
 * One step after every tool that lists what stands around a place: what its empty list may be taken for. The reads of
 * a call are noted as they are made (ApiClient.noting), so no tool says it by itself, and no read has to be
 * named here:
 *
 * - a point that may lie outside Germany: what ViaFrei holds ends there, and "none" is said of the coverage;
 * - data that is old or was read in part: that nothing is there is not known;
 * - a whole Land asked in a tool that looks around one point: the radius and the point are said.
 *
 * The weather's answers do the same in their own words (checkWeatherWarnings), and so are not judged here.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { OperationId } from "../api/operations.js";
import { ApiError, type DataMeta, type LatLon, type NotedRead } from "../api/client.js";
import type { Board } from "../api/types.js";
import { pick, toolResult, type Language } from "../presentation.js";
import { doubtOf, doubtWords, whereabouts } from "./certainty.js";
import { OPTIONAL_READ_MS, str, type Args, type ToolContext } from "./context.js";
import { noTimetable } from "./departure-words.js";
import { landOfPlace } from "./region.js";
import { aroundText } from "./weather-words.js";

/**
 * The reads that look a place, a road's name or a source up, bring one thing asked by its own id, start a refresh, or are
 * judged by their own tool: none of them is a list that could be empty.
 */
export const LOOKUPS: ReadonlySet<OperationId> = new Set<OperationId>(["resolvePlace", "listPlaces", "getPlacesCoverage", "describeLocation", "listSources", "getDrivingRules", "getWeatherRisk", "listStateWeatherWarnings",
  "listMotorways", "getFuelStation", "getChargingSite", "getRoadSituation", "getStationPage", "createRefresh", "getRefresh"]);

/**
 * How many rows an answer lists, whatever read it is: an entry of a list that names its source or its distance, at any
 * depth. An entry that is neither (a part of the answer, a count, a lamp's reason) is looked into. A board's rows are
 * its departures: a stop where nothing leaves is an empty board, not a row.
 */
export function rowsIn(value: unknown): number {
  if (Array.isArray(value)) return value.reduce((n: number, x: unknown) => n + (x !== null && typeof x === "object" && !("departures" in x) && ["sourceFamily", "sourceFamilies", "distanceM"].some((k) => k in x) ? 1 : rowsIn(x)), 0);
  if (value === null || typeof value !== "object") return 0;
  const board = (value as { departures?: unknown }).departures;
  if (Array.isArray(board)) return board.length;
  // Sharing stations with nothing to rent are counted, not listed.
  const counted = (value as { stationsInRadius?: unknown }).stationsInRadius;
  return Object.values(value).reduce((n: number, x) => n + rowsIn(x), 0) || (typeof counted === "number" ? counted : 0);
}

/** Whether an answer around a point found a stop there, with departures or without: the point is covered then. */
const stopsIn = (data: unknown): boolean => ((data as { stops?: unknown[] } | null)?.stops?.length ?? 0) > 0;

/**
 * The reads whose rows are the answer. The station search is one only where it is the answer itself: a stop it found is
 * where the board was read, "no stop near" is the end of it.
 */
function answering<R extends { op: OperationId; rows: number }>(own: readonly R[]): readonly R[] {
  if (!own.some((r) => r.op === "listStations" && r.rows > 0)) return own;
  const rest = own.filter((r) => r.op !== "listStations");
  return rest.length === 0 ? own : rest;
}

/** A tool that says by itself that it does not know: how far a train board was read, or that no timetable holds the time asked. */
const saidItself = (r: CallToolResult, reads: readonly NotedRead[]): boolean => ["incomplete", "readUntil", "dbTimetables"].some((k) => k in (r.structuredContent ?? {}))
  || reads.some((x) => x.op === "listStationDepartures" && noTimetable((x.data as Board).window));

const pointOf = (read: NotedRead): LatLon | undefined => {
  const [lat, lon] = String(read.params["at"] ?? "").split(",").map(Number);
  return lat === undefined || lon === undefined || Number.isNaN(lat) || Number.isNaN(lon) ? undefined : { lat, lon };
};

const outside = (language: Language, around: string): string => pick(language, {
  de: `${around} liegt möglicherweise außerhalb Deutschlands. Meine Daten gelten nur für Deutschland; was ich dort finde oder nicht finde, sagt nichts über den Ort.`,
  en: `${around} may lie outside Germany. My data covers Germany only; what I find or do not find there says nothing about the place.`,
  ru: `${around}: эта точка, возможно, находится за пределами Германии. Мои данные охватывают только Германию; то, что я там нахожу или не нахожу, ничего не говорит об этом месте.`,
  bg: `${around}: тази точка може да е извън Германия. Данните ми обхващат само Германия; това, което намирам или не намирам там, не казва нищо за мястото.`,
  uk: `${around}: ця точка, можливо, лежить за межами Німеччини. Мої дані охоплюють лише Німеччину; те, що я там знаходжу чи не знаходжу, нічого не говорить про це місце.`,
  ro: `${around}: acest punct se poate afla în afara Germaniei. Datele mele acoperă numai Germania; ce găsesc sau nu găsesc acolo nu spune nimic despre loc.`,
  tr: `${around}: bu nokta Almanya dışında olabilir. Verilerim yalnızca Almanya'yı kapsar; orada bulduklarım ya da bulamadıklarım o yer hakkında bir şey söylemez.`,
});

const notKnown = (language: Language, why: string): string => pick(language, {
  de: `Ob dort wirklich nichts ist, kann ich nicht sagen: ${why}.`, en: `I cannot say whether there is really nothing: ${why}.`, ru: `Я не могу сказать, действительно ли там ничего нет: ${why}.`, bg: `Не мога да кажа дали там наистина няма нищо: ${why}.`,
  uk: `Я не можу сказати, чи там справді нічого немає: ${why}.`, ro: `Nu pot spune dacă acolo chiar nu este nimic: ${why}.`, tr: `Orada gerçekten bir şey olup olmadığını söyleyemem: ${why}.`,
});

/** A Land asked where one point is searched around. */
function aroundMiddle(language: Language, land: string, at: LatLon, km: number | null): string {
  const point = `${at.lat.toFixed(3)}, ${at.lon.toFixed(3)}`;
  return km === null ? pick(language, {
    de: `${land} ist ein ganzes Land: Gesucht habe ich nur um seinen Mittelpunkt (${point}). Für eine andere Gegend bitte einen Ort nennen.`, en: `${land} is a whole Land: I searched only around its middle point (${point}). Name a town for another part of it.`,
    ru: `${land} — целая земля: я искал только вокруг её центральной точки (${point}). Для другой местности назовите город.`, bg: `${land} е цяла провинция: търсих само около средната ѝ точка (${point}). За друга част посочете град.`,
    uk: `${land} — ціла земля: я шукав лише навколо її центральної точки (${point}). Для іншої місцевості назвіть місто.`, ro: `${land} este un land întreg: am căutat numai în jurul punctului său central (${point}). Pentru altă zonă indicați o localitate.`,
    tr: `${land} bir eyaletin tamamıdır: yalnızca orta noktasının (${point}) çevresinde aradım. Başka bir bölge için bir yer adı verin.`,
  }) : pick(language, {
    de: `${land} ist ein ganzes Land: Gesucht habe ich nur im Umkreis von ${km} km um seinen Mittelpunkt (${point}). Für eine andere Gegend bitte einen Ort nennen.`, en: `${land} is a whole Land: I searched only within ${km} km of its middle point (${point}). Name a town for another part of it.`,
    ru: `${land} — целая земля: я искал только в радиусе ${km} км от её центральной точки (${point}). Для другой местности назовите город.`, bg: `${land} е цяла провинция: търсих само в радиус от ${km} км около средната ѝ точка (${point}). За друга част посочете град.`,
    uk: `${land} — ціла земля: я шукав лише в радіусі ${km} км від її центральної точки (${point}). Для іншої місцевості назвіть місто.`, ro: `${land} este un land întreg: am căutat numai pe o rază de ${km} km în jurul punctului său central (${point}). Pentru altă zonă indicați o localitate.`,
    tr: `${land} bir eyaletin tamamıdır: yalnızca orta noktasının (${point}) ${km} km çevresinde aradım. Başka bir bölge için bir yer adı verin.`,
  });
}

const textOf = (r: CallToolResult): string => (r.content[0]?.type === "text" ? r.content[0].text : "");
/** An answer with lines before its own, and what they say in its structured part. */
function led(r: CallToolResult, lines: string, structured: Record<string, unknown> = {}): CallToolResult {
  return { ...r, content: [{ type: "text", text: `${lines}\n\n${textOf(r)}` }, ...r.content.slice(1)], ...(r.structuredContent === undefined && Object.keys(structured).length === 0 ? {} : { structuredContent: { ...r.structuredContent, ...structured } }) };
}

/** An answer with the credit of another that is said in it, first as that is. */
function credited(r: CallToolResult, by: CallToolResult): CallToolResult {
  const lines = [by, r].map((x) => x._meta?.["attribution"]).filter((x): x is string => typeof x === "string" && x !== "");
  const attribution = [...new Set(lines)].join(" · ");
  return { ...r, _meta: { ...r._meta, attribution }, structuredContent: { ...r.structuredContent, attribution } };
}

/** The place a call's text was resolved to, when it was. */
type Place = { name?: string; label?: string | null; kind?: string; districtCode?: string | null; location?: LatLon };

/** The tool's answer, with what its empty list may be taken for (the head of this file). */
export async function withCertainty(result: CallToolResult, args: Args, reads: readonly NotedRead[], ctx: ToolContext): Promise<CallToolResult> {
  if (result.isError === true) return result;
  const { language } = ctx;
  const place = reads.filter((r) => r.op === "resolvePlace").map((r) => r.data as Place | null).findLast((p) => p !== null) ?? undefined;
  const own = reads.filter((r) => !LOOKUPS.has(r.op)).map((r) => ({ ...r, rows: rowsIn(r.data) + rowsIn(r.beside), at: pointOf(r) }));
  const near = own.filter((r) => r.at !== undefined);
  // What is answered for the German region nearest a point, or by German rules for it, holds no list that could be empty.
  const german = reads.filter((r) => (r.op === "getDrivingRules" && pointOf(r) !== undefined) || (ctx.tool === "check_transit_disruption" && r.op === "describeLocation"));
  // A road's own entries sorted by a place beside it: no read is made there, but the place was looked up.
  const besideRoad = own.some((r) => r.op === "getMotorwayConditions") ? place?.location : undefined;
  // A Land's middle point is searched around only by a tool that has no read for the whole of it. Berlin, Hamburg and
  // Bremen are towns too, and their middle is the town's.
  const circle = [...near].sort((a, b) => (kmOf(b) ?? 0) - (kmOf(a) ?? 0))[0];
  const land = place?.kind === "state" && circle !== undefined && landOfPlace({ kind: place.kind, code: place.districtCode, name: place.name ?? "" }, language)?.town !== true ? aroundMiddle(language, place.name ?? "", circle.at!, kmOf(circle)) : undefined;
  const said = land === undefined ? result : led(result, land);
  // A later page with nothing on it follows one that had rows.
  if (str(args["cursor"]) !== undefined) return said;
  const judged = answering(own);
  const nothing = judged.length > 0 && judged.every((r) => r.rows === 0);
  const at = near.every((r) => r.rows === 0 && !stopsIn(r.data)) && (place?.districtCode ?? null) === null ? near[0]?.at ?? german.map(pointOf)[0] ?? besideRoad : undefined;
  if (at !== undefined) {
    // The answer is there already: a check that fails or takes long leaves it standing, and says that it was not made.
    const { lies, meta } = await whereabouts(at, { ...ctx, api: ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS) }, reads).catch((err: unknown) => {
      if (err instanceof ApiError) return { lies: "unknown", meta: undefined } as const;
      throw err;
    });
    if (lies === "maybe_outside") {
      const abroad = toolResult(outside(language, aroundText(place?.label ?? null, at)), [meta], language, { structured: { mayLieOutsideGermany: true } });
      return credited(led(said, textOf(abroad), { mayLieOutsideGermany: true }), abroad);
    }
    if (lies === "unknown" && near.length > 0) return led(said, notKnown(language, doubtWords({ why: "place" }, language)), { degraded: true });
  }
  // One read of several that is old or was read in part leaves the empty answer open.
  const doubt = nothing && !saidItself(result, judged) ? judged.map((r) => doubtOf(r.meta, undefined, false, ["partial"])).find((d) => d !== undefined) : undefined;
  return doubt === undefined ? said : led(said, notKnown(language, doubtWords(doubt, language)), { degraded: true });
}

/** The radius of a read in kilometres: as the API says it applied it, else as asked. */
function kmOf(read: { params: NotedRead["params"]; data: unknown; meta: DataMeta }): number | null {
  const applied = (read.data as { radiusM?: unknown } | null)?.radiusM ?? read.params["radius_m"];
  return typeof applied === "number" ? applied / 1000 : null;
}
