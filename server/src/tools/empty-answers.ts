/**
 * One step after every tool that lists what stands around a place: what its empty list may be taken for. The reads of
 * a call are noted as they are made (ApiClient.noting), so no tool says it by itself; a new read of rows gets its
 * case in `rowsOf`:
 *
 * - a point that may lie outside Germany: what ViaFrei holds ends there, and "none" is said of the coverage;
 * - data that is old or was read in part: that nothing is there is not known;
 * - a whole Land asked in a tool that looks around one point: the radius and the point are said.
 *
 * The weather's answers do the same in their own words (checkWeatherWarnings), and so are not in the table.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { OperationId } from "../api/operations.js";
import { ApiError, type DataMeta, type LatLon, type NotedRead } from "../api/client.js";
import { pick, toolResult, type Language } from "../presentation.js";
import { doubtOf, doubtWords, whereabouts } from "./certainty.js";
import { OPTIONAL_READ_MS, str, type Args, type ToolContext } from "./context.js";
import { landOfPlace } from "./region.js";
import { aroundText } from "./weather-words.js";

type Data = Record<string, unknown>;
const length = (v: unknown): number => (Array.isArray(v) ? v.length : 0);

/** How many rows a read brought that says what stands around a place; undefined for one that says nothing of it (a search by name, coaches and stations, which stand abroad too). */
function rowsOf(op: OperationId, data: unknown): number | undefined {
  const d = (data ?? {}) as Data;
  switch (op) {
    case "listFuelOptions": case "listChargingOptions": case "listParkingOptions": case "listPois": return length(data);
    case "listHydrogenOptions": return length(d["stations"]);
    // Stations with nothing to rent are counted, not listed.
    case "listSharingOptions": return Math.max(length(d["stations"]), typeof d["stationsInRadius"] === "number" ? d["stationsInRadius"] : 0);
    case "listParkingBays": return length(d["bays"]);
    case "listSpeedCameras": { const { official, osm } = d as { official?: unknown; osm?: unknown }; return length(official) + length(osm); }
    case "listRoadConditions": case "getMotorwayConditions": case "listStateRoadConditions": return length(d["situations"]);
    case "listStopBoards": return length(d["stops"]);
    case "listCityTraffic": return length(d["states"]) + length(d["counts"]);
    case "listRoadContext": return length((d["cameras"] as Data | null | undefined)?.["items"]) + (Array.isArray(d["kinds"]) ? d["kinds"] : []).reduce((n: number, k: Data) => n + length(k["items"]), 0);
    // Each part is a list; a need holds the places found for it.
    case "listNearby": return Object.values(d).filter(Array.isArray).flat().reduce((n: number, x: Data) => n + ("places" in x ? length(x["places"]) : 1), 0);
    default: return undefined;
  }
}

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
  const own = reads.flatMap((r) => { const rows = rowsOf(r.op, r.data); return rows === undefined ? [] : [{ ...r, rows, at: pointOf(r) }]; });
  const near = own.filter((r) => r.at !== undefined);
  // What is answered for the German region nearest a point, or by German rules for it, holds no list that could be empty.
  const german = reads.filter((r) => (r.op === "getDrivingRules" && pointOf(r) !== undefined) || (ctx.tool === "check_transit_disruption" && r.op === "describeLocation"));
  // A Land's middle point is searched around only by a tool that has no read for the whole of it. Berlin, Hamburg and
  // Bremen are towns too, and their middle is the town's.
  const circle = near.find((r) => r.at !== undefined);
  const land = place?.kind === "state" && circle !== undefined && landOfPlace({ kind: place.kind, code: place.districtCode, name: place.name ?? "" }, language)?.town !== true ? aroundMiddle(language, place.name ?? "", circle.at!, kmOf(circle)) : undefined;
  const said = land === undefined ? result : led(result, land);
  // A later page with nothing on it follows one that had rows.
  if (str(args["cursor"]) !== undefined) return said;
  const nothing = own.length > 0 && own.every((r) => r.rows === 0);
  const at = near.every((r) => r.rows === 0) && (place?.districtCode ?? null) === null ? near[0]?.at ?? german.map(pointOf)[0] : undefined;
  if (at !== undefined) {
    // The answer is there already: a check that fails or takes long leaves it standing, and says that it was not made.
    const { lies, meta } = await whereabouts(at, { ...ctx, api: ctx.api.within(ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS) }, reads).catch((err: unknown) => {
      if (err instanceof ApiError) return { lies: "unknown", meta: undefined } as const;
      throw err;
    });
    if (lies === "maybe_outside") {
      const abroad = toolResult(outside(language, aroundText(place?.label ?? null, at)), [meta], language, { structured: { mayLieOutsideGermany: true } });
      // The alerts of the nearest German region are no answer for it; what a road asked beside the point brought is one.
      return ctx.tool === "check_transit_disruption" ? abroad : credited(led(said, textOf(abroad), { mayLieOutsideGermany: true }), abroad);
    }
    if (lies === "unknown" && near.length > 0) return led(said, notKnown(language, doubtWords({ why: "place" }, language)), { degraded: true });
  }
  // One read of several that is old or was read in part leaves the empty answer open.
  const doubt = nothing ? own.map((r) => doubtOf(r.meta, undefined, false, ["partial"])).find((d) => d !== undefined) : undefined;
  return doubt === undefined ? said : led(said, notKnown(language, doubtWords(doubt, language)), { degraded: true });
}

/** The radius of a read in kilometres: as the API says it applied it, else as asked. */
function kmOf(read: { params: NotedRead["params"]; data: unknown; meta: DataMeta }): number | null {
  const applied = (read.data as { radiusM?: unknown } | null)?.radiusM ?? read.params["radius_m"];
  return typeof applied === "number" ? applied / 1000 : null;
}
