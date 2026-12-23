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
import type { ApiClient, DataMeta } from "./api/client.js";
import { ApiError, type ApiFailure } from "./api/client.js";
import { toolErrorCodeOf, type ToolErrorCode } from "./usage-names.js";
import type * as T from "./api/types.js";
import type { Catalogue } from "./catalogue.js";
import { log } from "./log.js";
import { apiFailure, apiLanguageOf, languageOf, pick, toolError, toolResult, withPlaceCredits } from "./presentation.js";
import { readPromptArgumentsFirst, registerPrompts } from "./prompts/index.js";
import { withCredits } from "./sources.js";
import { ElicitResultSchema, SID_CONSENT_TIMEOUT_MS, Consents } from "./sid-consent.js";
import { SessionWatches, type ToolContext } from "./tools/context.js";
import { HANDLERS } from "./tools/handlers.js";
import { asSummary } from "./tools/weather-words.js";
import { inputCheck } from "./validate.js";
import { REFRESH_WAIT, type RefreshWait } from "./tools/trains.js";

/**
 * Whether a server→client request made during a tool call can reach the client (the empty-stream report). "request": on the
 * call's own stream (every stream session, the legacy SSE door). "none": the call is answered as one JSON
 * document (a JSON-only session, the stateless path), where the SDK sends nothing tied to the call before its
 * answer, so the question is not sent and counts as unsupported at once, never a 120 s wait.
 */
export type AskPath = "request" | "none";
export type ServerDeps = { readonly api: ApiClient; readonly catalogue: Catalogue; readonly refreshWait?: RefreshWait; readonly askPath?: () => AskPath; readonly fuelAsks?: RefreshBudget };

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

/** Each API failure's reason code. */
export const API_FAILURE_CODE: Readonly<Record<ApiFailure, ToolErrorCode>> = {
  not_found: "not_found",
  invalid: "invalid_input",
  rate_limited: "limit_reached",
  not_configured: "unavailable",
  refused: "unavailable",
  unavailable: "unavailable",
};

export function createServer(deps: ServerDeps): McpServer {
  const { catalogue } = deps;
  const server = new McpServer(
    { ...catalogue.serverInfo },
    { capabilities: catalogue.capabilities as never, instructions: catalogue.instructions },
  );
  registerPrompts(server);
  readPromptArgumentsFirst(server);

  const watches = new SessionWatches();
  const consent = new Consents(() => server.server.getClientCapabilities());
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
    const ctx: ToolContext = {
      tool: name,
      api: deps.api.withLanguage(apiLanguageOf(language)),
      refreshWait: deps.refreshWait ?? REFRESH_WAIT,
      language,
      watches,
      // The process's one budget (depsFromEnv); deps without one never ask for a fuel refresh.
      ...(deps.fuelAsks === undefined ? {} : { fuelAsks: deps.fuelAsks }),
      askConsent: (lang, offer) => {
        // JSON response mode drops a request tied to the call (the SDK writes nothing until the answer): no send.
        const send = (deps.askPath?.() ?? "request") === "none" ? undefined
          : (params: Parameters<typeof server.server.elicitInput>[0]) => extra.sendRequest({ method: "elicitation/create", params }, ElicitResultSchema, { timeout: SID_CONSENT_TIMEOUT_MS });
        return consent.ask(lang, send, offer);
      },
    };
    const started = Date.now();
    try {
      const result = await withPlaceCredits(() => withCredits(() => handler(args, ctx)));
      log.info({ tool: name, ms: Date.now() - started, isError: result.isError === true }, "tool call");
      return result;
    } catch (err) {
      log.warn({ tool: name, ms: Date.now() - started, error: err instanceof Error ? err.name : "error", kind: err instanceof ApiError ? err.kind : null, ...crashOf(err) }, "tool call failed");
      if (err instanceof ApiError) return withErrorCode(apiFailure(err, language), API_FAILURE_CODE[err.kind]);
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
  if (place !== null) return json(uri, (await api.get<T.PlaceItem[]>("listPlaces", { q: decodeURIComponent(place[1]!), limit: 5 })).data);
  throw new Error(`unknown resource ${uri}`);
}
