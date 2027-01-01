/**
 * One MCP server per session: the catalogue's tools and resources, answered from the ViaFrei API; the
 * prompts as the moved prompt module registers them. State lives in memory: the session's watches and
 * its truck-parking consent. Nothing here reads a database.
 */
import type { RefreshBudget } from "./refresh-budget.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  SubscribeRequestSchema,
  UnsubscribeRequestSchema,
  type CallToolResult,
  type ReadResourceResult,
} from "@modelcontextprotocol/sdk/types.js";
import type { ApiClient, DataMeta, NotedRead } from "./api/client.js";
import { ApiError } from "./api/client.js";
import { toolErrorCodeOf, type ToolErrorCode } from "./usage-names.js";
import type * as T from "./api/types.js";
import type { Catalogue } from "./catalogue.js";
import { log } from "./log.js";
import { apiFailure, apiLanguageOf, languageOf, pick, toolError, toolResult, withPlaceCredits } from "./presentation.js";
import { readPromptArgumentsFirst, registerPrompts } from "./prompts/index.js";
import { withCredits } from "./sources.js";
import { ACCEPT_TERMS_HEADER, statedTerms } from "./sid-consent.js";
import { SessionWatches, type ToolContext } from "./tools/context.js";
import { withCertainty } from "./tools/empty-answers.js";
import { HANDLERS } from "./tools/handlers.js";
import { asSummary } from "./tools/weather-words.js";
import { inputCheck } from "./validate.js";
import { ownName } from "./tools/place-name.js";
import { byName, isNamed, lookUp, OFFERED, offerName } from "./tools/named-place.js";
import { REFRESH_WAIT, type RefreshWait } from "./tools/trains.js";

export type ServerDeps = { readonly api: ApiClient; readonly catalogue: Catalogue; readonly refreshWait?: RefreshWait; readonly fuelAsks?: RefreshBudget;
  /** Terms the one person this server runs for has accepted (stdio only, stdio.ts); never set where others connect. */
  readonly acceptedTerms?: string | undefined };

const RULES_TOPICS: Readonly<Record<string, readonly string[]>> = {
  "viafrei://rules/driving-in-germany": ["speed", "alcohol", "winter", "equipment", "toll", "truck_ban"],
  "viafrei://rules/low-emission-zones": ["lez"],
  "viafrei://emergency": ["emergency"],
  "viafrei://rules/electric-driving": ["ev"],
};

/**
 * The reason code a tool error carries in `_meta.errorCode`, as the server this one replaces sets it: the usage
 * counters and the request log count an error by it, never by its text. A code the handler set is kept.
 */
/**
 * A crash's diagnosis for the "tool call failed" line: its message and the first frame of its stack, the path from the
 * package's own src/ or dist/ on. An API failure carries its kind instead: its message may repeat the request's words.
 */
export function crashOf(err: unknown): { message?: string; frame?: string } {
  if (!(err instanceof Error) || err instanceof ApiError) return {};
  const frames = (err.stack ?? "").split("\n").filter((l) => /^\s+at /u.test(l)).map((l) => l.trim());
  // The first frame in this package's own code, else the first frame there is (a native one).
  const own = frames.find((l) => /\/(?:src|dist)\//u.test(l) && !l.includes("/node_modules/"));
  const frame = own === undefined ? frames[0] : own.replace(/(\(?)(?:file:\/\/)?\/[^()]*\/((?:src|dist)\/)/u, (_m, paren: string, dir: string) => paren + dir);
  const message = err.message.length > CRASH_MESSAGE_MAX ? `${err.message.slice(0, CRASH_MESSAGE_MAX)}…` : err.message;
  return { message, ...(frame === undefined ? {} : { frame }) };
}

/** A crash message is cut here: a diagnosis, not a dump. */
export const CRASH_MESSAGE_MAX = 200;

export function withErrorCode(result: CallToolResult, code: ToolErrorCode): CallToolResult {
  if (result.isError !== true || toolErrorCodeOf(result) !== null) return result;
  return { ...result, _meta: { ...result._meta, errorCode: code } };
}

export function createServer(deps: ServerDeps): McpServer {
  const { catalogue } = deps;
  const server = new McpServer(
    { ...catalogue.serverInfo },
    { capabilities: catalogue.capabilities as never, instructions: catalogue.instructions },
  );
  registerPrompts(server);
  readPromptArgumentsFirst(server);

  const watches = new SessionWatches();
  /** The terms the person said yes to in this session; gone with it. */
  const saidYes = new Set<string>();
  const toolNames = new Set(catalogue.tools.map((t) => t.name));
  const checkInput = inputCheck(catalogue.tools);

  server.server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: catalogue.tools }));
  server.server.setRequestHandler(CallToolRequestSchema, async (request, extra): Promise<CallToolResult> => {
    const name = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const language = languageOf(args["language"]);
    const handler = HANDLERS[name];
    if (!toolNames.has(name) || handler === undefined) return withErrorCode(toolError(pick(language, { de: `Unbekanntes Werkzeug: ${name}`, en: `Unknown tool: ${name}`, ru: `Неизвестный инструмент: ${name}`, bg: `Непознат инструмент: ${name}`, uk: `Невідомий інструмент: ${name}`, ro: `Instrument necunoscut: ${name}`, tr: `Bilinmeyen araç: ${name}` }), "not_found"), "not_found");
    const refused = checkInput(name, args);
    if (refused !== null) return withErrorCode(refused, "invalid_input");
    // The connection's own setting: a header of this request, or the environment of a server the person runs over stdio.
    const stated = statedTerms(extra.requestInfo?.headers[ACCEPT_TERMS_HEADER] ?? deps.acceptedTerms);
    const reads: NotedRead[] = [];
    const ctx: ToolContext = {
      tool: name,
      api: deps.api.withLanguage(apiLanguageOf(language), language).noting(reads),
      refreshWait: deps.refreshWait ?? REFRESH_WAIT,
      language,
      watches,
      // The process's one budget (depsFromEnv); deps without one never ask for a fuel refresh.
      ...(deps.fuelAsks === undefined ? {} : { fuelAsks: deps.fuelAsks }),
      terms: { stated: new Set([...stated, ...saidYes]), accept: (offer) => { saidYes.add(offer.accept); } },
    };
    const started = Date.now();
    try {
      const result = await withPlaceCredits(() => withCredits(async () => withCertainty(await handler(args, ctx), args, reads, ctx)));
      log.info({ tool: name, ms: Date.now() - started, isError: result.isError === true }, "tool call");
      return result;
    } catch (err) {
      log.warn({ tool: name, ms: Date.now() - started, error: err instanceof Error ? err.name : "error", kind: err instanceof ApiError ? err.kind : null, ...crashOf(err) }, "tool call failed");
      if (err instanceof ApiError) return apiFailure(err, language, new Set(Object.keys(catalogue.tools.find((t) => t.name === name)?.inputSchema.properties ?? {})));
      return withErrorCode(toolError(pick(language, { de: "Bei dieser Anfrage ist ein Fehler aufgetreten.", en: "Something went wrong with this request.", ru: `При обработке этого запроса произошла ошибка.`, bg: `При обработката на това запитване възникна грешка.`, uk: `Під час обробки цього запиту сталася помилка.`, ro: `A apărut o eroare la această cerere.`, tr: `Bu istekte bir hata oluştu.` }), "internal"), "internal");
    }
  });

  server.server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: catalogue.resources }));
  server.server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({ resourceTemplates: catalogue.resourceTemplates }));
  server.server.setRequestHandler(SubscribeRequestSchema, async () => ({}));
  server.server.setRequestHandler(UnsubscribeRequestSchema, async () => ({}));
  server.server.setRequestHandler(ReadResourceRequestSchema, async (request): Promise<ReadResourceResult> => readResource(request.params.uri, deps.api, watches));
  return server;
}

const json = (uri: string, value: unknown): ReadResourceResult => ({ contents: [{ uri, mimeType: "application/json", text: JSON.stringify(value, null, 2) }] });

/**
 * What a watch's report says of its sources: the credits, licences and notes of what it holds. A weather watch gives
 * the warnings from a level up, with a hazard class beside the official words: a summary, credited as one.
 */
function watchCredits(meta: DataMeta): Record<string, unknown> {
  const weather = new Set((meta.attribution ?? []).filter((a) => a.domain === "weather").map((a) => a.family));
  const m = toolResult("", asSummary([meta], weather), meta.language === "en" ? "en" : "de")._meta as { attribution: string; license: string; asOf?: string; purposeNote?: string; conditionNote?: string };
  return {
    attribution: m.attribution, license: m.license, ...(m.asOf === undefined ? {} : { asOf: m.asOf }),
    ...(m.purposeNote === undefined ? {} : { purposeNote: m.purposeNote }), ...(m.conditionNote === undefined ? {} : { conditionNote: m.conditionNote }),
  };
}

/**
 * A place by its name, by the rule of the tools: the places the text names, else what the resolver knows by it, else an
 * honest no with the names to choose between, marked `outsideGermany` where the text names another country.
 */
async function placeRead(query: string, api: ApiClient): Promise<unknown> {
  const { data } = await byName<T.PlaceItem[]>(api, "listPlaces", { q: query, limit: 5 });
  const named = data.filter(isNamed);
  if (named.length > 0) return named;
  const found = await lookUp(query, { api, language: "de" });
  if (found.place !== undefined) return [{ ...(found.place.poi !== undefined && ownName(found.place.poi) === null ? { name: null, label: found.place.label } : { name: found.place.label ?? query }), kind: found.place.kind, location: found.place.at, districtCode: found.place.code ?? null }];
  const candidates = (found.suggestions.length > 0 ? found.suggestions : data).slice(0, OFFERED).map((p) => ({ ...offerName(p, "de"), kind: p.kind, location: p.location, districtCode: p.districtCode ?? null }));
  return { found: 0, query, ...(found.why === "ambiguous" ? { ambiguous: true } : {}), ...(found.why === "outside_germany" ? { outsideGermany: true } : {}), candidates };
}

export async function readResource(uri: string, api: ApiClient, watches: SessionWatches): Promise<ReadResourceResult> {
  if (uri === "viafrei://attribution") {
    const r = await api.get<T.SourceRow[]>("listSources", {});
    return { contents: [{ uri, mimeType: "text/plain", text: r.data.map((s) => `${s.family}: ${s.attribution} (${s.licence}, ${s.licenceUrl})`).join("\n") }] };
  }
  if (uri === "viafrei://coverage") {
    const [sources, places] = await Promise.all([api.get<T.SourceRow[]>("listSources", {}), api.get<T.PlacesCoverageData>("getPlacesCoverage", {})]);
    return json(uri, { sources: sources.data, places: places.data });
  }
  if (uri === "viafrei://status/feeds") return json(uri, (await api.get<T.SourceRow[]>("listSources", {})).data);
  if (uri === "viafrei://gazetteer") {
    const d = (await api.get<T.PlacesCoverageData>("getPlacesCoverage", {})).data;
    return json(uri, { kinds: d.kinds, lands: d.lands });
  }
  if (uri === "viafrei://addresses") return json(uri, (await api.get<T.PlacesCoverageData>("getPlacesCoverage", {})).data.addresses);
  if (uri === "viafrei://watches") return json(uri, watches.list());
  const topics = RULES_TOPICS[uri];
  if (topics !== undefined) {
    const reads = await Promise.all(topics.map((topic) => api.get<T.DrivingRulesData>("getDrivingRules", { topic })));
    const md = reads.map((r) => [`## ${r.data.title}`, ...r.data.rules.map((x) => `- ${x.text}${x.legalBasis === null ? "" : ` (${x.legalBasis})`}`), "", `_${r.data.disclaimer} (${r.data.reviewedOn})_`].join("\n")).join("\n\n");
    return { contents: [{ uri, mimeType: "text/markdown", text: md }] };
  }
  const watch = /^viafrei:\/\/watch\/(\d+)$/.exec(uri);
  if (watch !== null) {
    const w = watches.get(Number(watch[1]));
    if (w === undefined) throw new Error(`no watch ${watch[1]} in this conversation`);
    const r = await api.get<T.WatchData>("getWatch", { watch_id: w.watchId });
    return json(uri, { ...r.data, ...watchCredits(r.meta) });
  }
  const place = /^viafrei:\/\/place\/(.+)$/.exec(uri);
  if (place !== null) return json(uri, await placeRead(decodeURIComponent(place[1]!), api));
  throw new Error(`unknown resource ${uri}`);
}
