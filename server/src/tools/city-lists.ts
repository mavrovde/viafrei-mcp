/**
 * The lists cities publish of their own places, where a question asks for one of them: motorhome places and bicycle
 * parking (find_parking), taxi ranks, mobility stations, bicycle parking and services (find_nearby), mobility stations
 * (find_sharing) and the one-way street a coordinate lies on (describe_location). All are listRoadContext's kinds, each
 * within its own radius; only some cities publish such a list, so an empty one never says that there is nothing.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Envelope, LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { toolError, toolResult, type Language } from "../presentation.js";
import { streetKey } from "./asked-street.js";
import { cityListName, cityListWords } from "./city-list-words.js";
import { atParam, isResult, optionalRead, position, type Args, type ToolContext } from "./context.js";
import { contextEntry, creditedBy, entryStamp, fill, kindLines, kindsLeftOut, calledOf, SHOWN, words } from "./road-context.js";

export type CityLists = Envelope<T.RoadContextData>;

/** How far the API searches a list whose source states no distance of its own, in metres; it sends none for an empty kind. */
const USUAL_RADIUS_M = 500;

/** The kinds asked around a position, credited by their entries; undefined where they could not be read. */
export async function readCityLists(at: LatLon, kinds: readonly string[], ctx: ToolContext): Promise<CityLists | undefined> {
  const r = await optionalRead<T.RoadContextData>(ctx, "listRoadContext", { at: atParam(at), kinds, limit: SHOWN });
  if (r === undefined) return undefined;
  const listed = r.data.kinds.filter((k) => kinds.includes(k.kind)).map((k) => ({ ...k, items: k.items.slice(0, SHOWN) }));
  return { ...r, data: { ...r.data, kinds: listed }, meta: creditedBy(r.meta, new Set(listed.flatMap((k) => k.items.map((x) => x.sourceFamily)))) };
}

/** What was read of one kind: its entries, null where none is listed near, undefined where it could not be read or had no room. */
function listed(kind: string, lists: CityLists | undefined): T.RoadContextKind | null | undefined {
  if (lists === undefined) return undefined;
  return lists.data.kinds.find((x) => x.kind === kind) ?? (kindsLeftOut(lists.meta).includes(kind) ? undefined : null);
}

/**
 * The kinds asked, each with its entries, or that no list we hold has one near, or that it could not be read; and, once
 * after them, how far a kind with none was searched: a caller's radius_km does not reach these lists.
 */
export function cityListLines(kinds: readonly string[], lists: CityLists | undefined, language: Language): string[] {
  const w = cityListWords(language);
  const lines = kinds.flatMap((kind) => {
    const k = listed(kind, lists);
    return k ? kindLines(k, language) : [fill(k === null ? w.none : w.failed, { kind: cityListName(kind, language) ?? kind })];
  });
  return kinds.some((kind) => listed(kind, lists) === null) ? [...lines, w.searched] : lines;
}

/** The same as data: null for a kind that could not be read; `radiusKmUsed`: a caller's radius_km never widens the search. */
export function cityListsStructured(kinds: readonly string[], lists: CityLists | undefined): Record<string, unknown> {
  return Object.fromEntries(kinds.map((kind) => {
    const k = listed(kind, lists);
    if (k === undefined) return [kind, null];
    const found = k === null ? { radiusM: null, usualRadiusM: USUAL_RADIUS_M, total: 0, entries: [] } : { radiusM: k.radiusM, total: k.total, entries: k.items.map(contextEntry) };
    return [kind, { ...found, radiusKmUsed: false }];
  }));
}

/** find_parking for a motorhome or a bicycle: the cities' own places alone, for no car park says it takes either. */
export async function findCityParking(asked: "motorhome" | "bicycle", args: Args, ctx: ToolContext): Promise<CallToolResult> {
  const { language } = ctx;
  const w = cityListWords(language);
  if (args["road"] !== undefined) return toolError(w.needsPlace, "invalid_input");
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const kind = asked === "motorhome" ? "motorhome_parking" : "bike_parking";
  const lists = await readCityLists(pos.at, [kind], ctx);
  const place = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  return toolResult([fill(w.around, { place }), ...cityListLines([kind], lists, language)].join("\n"), lists === undefined ? [] : [lists.meta], language, {
    asOf: lists?.meta.asOf ?? lists?.meta.generatedAt ?? new Date().toISOString(),
    structured: { place, kind: asked, facilities: [], cityLists: cityListsStructured([kind], lists) },
  });
}

/** How far a listed one-way street may lie from a point whose nearest address is in it, in metres. */
const ON_STREET_M = 100;

/** The one-way street of that name at the point, in one line, with the lists kept to its credit; undefined where none is listed. */
export function oneWayHere(lists: CityLists | undefined, street: string | null | undefined, language: Language): { line: string; entry: Record<string, unknown>; meta: CityLists["meta"] } | undefined {
  if (lists === undefined || typeof street !== "string") return undefined;
  const x = lists.data.kinds.flatMap((k) => k.items).find((i) => i.name !== null && i.distanceM <= ON_STREET_M && streetKey(i.name) === streetKey(street));
  if (x === undefined) return undefined;
  const said = words(x, language);
  return {
    line: `- ${cityListWords(language).oneWay}: ${calledOf(x, language)}${said === null ? "" : `, ${said}`}${entryStamp(x, language)}`,
    entry: contextEntry(x), meta: creditedBy(lists.meta, new Set([x.sourceFamily])),
  };
}
