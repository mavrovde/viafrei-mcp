/**
 * The typed ViaFrei API client: the one source of every answer the MCP server gives. The base URL and the key come from the environment (VIAFREI_API_URL,
 * VIAFREI_API_KEY); the operations, their paths and parameter names come from the contract
 * (`test/fixtures/api-openapi.json`, through the generated `operations.ts`), so no path is spelled by hand.
 * A proposed operation (`test/fixtures/api-proposed.json`, in no released API yet) is asked only once the API's own
 * OpenAPI document lists it: that document is read once per process and API, kept for DISCOVERY_TTL_MS, and while it
 * does not list the operation no request for it is sent (the API counts every unknown path, a 404 or 405, against the
 * key from API 2.0.4, so a probe on every call would run the server into 429s). While the document cannot be read, a tool takes
 * the released operations, as the server did before the proposals; the failed read is logged at warn, once per read.
 */
import { log } from "../log.js";
import { noteCredits } from "../sources.js";
import { OPERATIONS, type OperationId } from "./operations.js";

export const DEFAULT_API_URL = "https://api.viafrei.de";

export type ApiConfig = {
  readonly baseUrl: string;
  readonly key: string | null;
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
  /** The whole time a read of several pages may take; past it the pages read are the answer. */
  readonly pagedReadMs?: number;
  /** The whole time a read an answer can do without may take; past it the answer is given without it. */
  readonly optionalReadMs?: number;
  /** How far a road question about a place looks, where it is not the default (tools/reach.ts). */
  readonly roadReachKm?: Partial<RoadReach>;
  /** How far from a town's centre its main station may stand, in metres (tools/named-place.ts). */
  readonly townReachM?: number;
  /** How long the API's list of sources is used before it is read again, in seconds (sources.ts). */
  readonly sourcesRefreshS?: number;
};
/** Kilometres around a place, by what it is. */
export type RoadReach = { readonly point: number; readonly town: number; readonly city: number; readonly area: number };

/** VIAFREI_ROAD_REACH_KM ("town=5,city=8"): each part once, 1 to 50 km (the API's bound); anything else is refused at boot. */
function roadReachFromEnv(setting: string): Partial<RoadReach> {
  const out: Partial<Record<keyof RoadReach, number>> = {};
  for (const part of setting.split(",")) {
    const [, name, km] = /^\s*(point|town|city|area)=(\d{1,2})\s*$/u.exec(part) ?? [];
    if (name === undefined || Number(km) < 1 || Number(km) > 50 || out[name as keyof RoadReach] !== undefined) {
      throw new Error("VIAFREI_ROAD_REACH_KM must be point, town, city or area, each at most once, as name=kilometres from 1 to 50, comma-separated");
    }
    out[name as keyof RoadReach] = Number(km);
  }
  return out;
}

export function apiConfigFromEnv(env: Record<string, string | undefined> = process.env): ApiConfig {
  const key = env["VIAFREI_API_KEY"]?.trim() ?? "";
  const timeout = Number(env["VIAFREI_API_TIMEOUT_MS"] ?? "");
  const paged = env["VIAFREI_API_PAGED_READ_MS"]?.trim() ?? "";
  if (paged !== "" && !(Number.isInteger(Number(paged)) && Number(paged) >= 100 && Number(paged) <= 60_000)) throw new Error("VIAFREI_API_PAGED_READ_MS must be a whole number of milliseconds, from 100 ms to 60 s");
  const optional = env["VIAFREI_API_OPTIONAL_READ_MS"]?.trim() ?? "";
  if (optional !== "" && !(/^\d+$/u.test(optional) && Number(optional) >= 100 && Number(optional) <= 15_000)) throw new Error("VIAFREI_API_OPTIONAL_READ_MS must be a whole number of milliseconds, from 100 ms to 15 s");
  const refresh = env["VIAFREI_SOURCES_REFRESH_S"]?.trim() ?? "";
  if (refresh !== "" && !(/^\d+$/u.test(refresh) && Number(refresh) >= 10 && Number(refresh) <= 86_400)) throw new Error("VIAFREI_SOURCES_REFRESH_S must be a whole number of seconds, from 10 to 86400");
  const reach = env["VIAFREI_ROAD_REACH_KM"]?.trim() ?? "";
  const town = env["VIAFREI_TOWN_REACH_M"]?.trim() ?? "";
  if (town !== "" && !(/^\d+$/u.test(town) && Number(town) >= 1_000 && Number(town) <= 50_000)) throw new Error("VIAFREI_TOWN_REACH_M must be a whole number of metres, from 1000 to 50000");
  return {
    baseUrl: (env["VIAFREI_API_URL"]?.trim() || DEFAULT_API_URL).replace(/\/+$/, ""),
    key: key === "" ? null : key,
    ...(Number.isFinite(timeout) && timeout > 0 ? { timeoutMs: timeout } : {}),
    ...(paged === "" ? {} : { pagedReadMs: Number(paged) }),
    ...(optional === "" ? {} : { optionalReadMs: Number(optional) }),
    ...(reach === "" ? {} : { roadReachKm: roadReachFromEnv(reach) }),
    ...(town === "" ? {} : { townReachM: Number(town) }),
    ...(refresh === "" ? {} : { sourcesRefreshS: Number(refresh) }),
  };
}

/** Contract types: the fields the renderers read, as `openapi.json` names them. */
export type LatLon = { readonly lat: number; readonly lon: number };
export type Attribution = {
  readonly family: string;
  readonly domain?: string;
  readonly publisher?: string;
  readonly text: string;
  readonly licence?: string;
  readonly licenceUrl?: string | null;
  readonly shareAlike?: boolean;
  readonly shareAlikeOffer?: string | null;
  readonly termsUrl?: string | null;
  /** Asked of the API, not stated yet: the source register's id of the family. */
  readonly registerId?: string;
  /** Asked of the API, not stated yet: how a sentence names the source. */
  readonly shortName?: string;
  /** Asked of the API, not stated yet: its messages may be shown only whole. */
  readonly unabridged?: boolean;
  /** Asked of the API, not stated yet: its licence allows totals over a region only. */
  readonly totalsOnly?: boolean;
};
export type Notes = { readonly condition: readonly string[]; readonly purpose: readonly string[] };
export type DataWarning = { readonly code: string; readonly detail?: string };
export type TermsBody = { readonly lang: string; readonly binding: boolean; readonly heading: string; readonly body: string; readonly url: string };
export type TermsOffer = {
  readonly parameter: "accept_terms";
  readonly accept: string;
  readonly id: string;
  readonly version: string;
  readonly inForceFrom: string;
  readonly providerTerms: string;
  readonly texts: readonly TermsBody[];
};
export type FreshnessEntry = {
  readonly family: string; readonly dataAsOf: string | null; readonly ageS?: number | null; readonly stale?: boolean; readonly staleAfterS?: number;
  /** Proposed: when the family's feed was last asked, also when it answered "unchanged" (listSources' SourceStamp). */
  readonly lastCheckedAt?: string | null;
};
export type DataMeta = {
  readonly requestId: string;
  readonly generatedAt: string;
  readonly language: string;
  readonly asOf?: string | null;
  readonly freshness?: readonly FreshnessEntry[];
  readonly attribution?: readonly Attribution[];
  readonly notes?: Notes;
  /** The notes by the family each belongs to; a note of the answer itself is in `notes` alone. */
  readonly notesByFamily?: Readonly<Record<string, Notes>>;
  readonly warnings?: readonly DataWarning[];
  readonly terms?: readonly TermsOffer[];
  readonly page?: { readonly limit?: number; readonly hasMore?: boolean; readonly nextCursor?: string | null; readonly total?: number };
  readonly [k: string]: unknown;
};
export type Envelope<D> = { readonly data: D; readonly meta: DataMeta };
/** listFuelOptions answers beside its data the stations OpenStreetMap maps without a price. */
export type FuelEnvelope<D, S> = Envelope<D> & { readonly osmWithoutPrice?: readonly S[] };

export type Problem = {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly code?: string;
  readonly retryable?: boolean;
  readonly retryAfter?: number;
  readonly terms?: readonly TermsOffer[];
  readonly [k: string]: unknown;
};

/**
 * Why the API gave no answer. `not_found` alone says something of the thing asked: the API looked, and it is not there.
 * `not_offered` is the API's own state: the operation, or the live source behind it, is switched off, not registered or
 * not known to this release. Which of them an answer is, failureOf decides, and nothing else reads a status or a kind
 * to say that a thing is not known (saysUnknown, orUnknown, refusesValue).
 */
export type ApiFailure = "not_configured" | "not_found" | "not_offered" | "invalid" | "refused" | "rate_limited" | "unavailable";

export class ApiError extends Error {
  constructor(readonly kind: ApiFailure, message: string, readonly status: number | null = null, readonly problem: Problem | null = null,
    /** Which of the tool's arguments each parameter of the refused request was made of, where the names differ (asArguments). */
    readonly made: Readonly<Record<string, string>> = {}) {
    super(message);
    this.name = "ApiError";
  }
}

/** Whether the API answered that the thing asked is not there. The only ground for a sentence that it is not known. */
export const saysUnknown = (err: unknown): err is ApiError => err instanceof ApiError && err.kind === "not_found";

/** For a read's catch: null where the API says the thing is not there; every other failure is thrown on. */
export function orUnknown(err: unknown): null {
  if (saysUnknown(err)) return null;
  throw err;
}

/** For the catch of a read another one can stand in for: undefined where the API does not offer it or holds nothing there. */
export function orInstead(err: unknown): undefined {
  if (saysUnknown(err) || (err instanceof ApiError && err.kind === "not_offered")) return undefined;
  throw err;
}

/** What a 400 refuses: each parameter by its own name ("eva" of "body.subject.eva"; "" where none is named), and the API's reason. */
export function refusals(problem: Problem | null): { parameter: string; why: string }[] {
  const errors: unknown = problem?.["errors"];
  return (Array.isArray(errors) ? (errors as readonly unknown[]) : []).map((e) => {
    const { parameter, detail } = (e ?? {}) as { parameter?: unknown; detail?: unknown };
    return { parameter: typeof parameter === "string" ? parameter.split(".").pop()! : "", why: typeof detail === "string" ? detail : "" };
  });
}

/** Whether the API refuses the value given for one of these parameters; a refusal of anything else says nothing of it. */
export const refusesValue = (err: unknown, ...parameters: readonly string[]): err is ApiError =>
  err instanceof ApiError && err.kind === "invalid" && refusals(err.problem).some((r) => parameters.includes(r.parameter));

export type ParamValue = string | number | boolean | readonly string[] | undefined | null;
const MADE_OF: unique symbol = Symbol("made of");
type Made = { readonly [MADE_OF]?: Readonly<Record<string, string>> };
export type Params = Readonly<Record<string, ParamValue>> & Made;
/**
 * Stands among a request's parameters and is never sent: which argument of the tool a parameter was made of, where the
 * two have different names ({ from: "when" }). A refusal then names the argument the person can change.
 */
export const asArguments = (made: Readonly<Record<string, string>>): Made => ({ [MADE_OF]: made });

/** The API's own OpenAPI document, the address getMeta's `openapi` names: which operations this API offers. */
export const OPENAPI_PATH = "/v1/openapi.json";
/** How long the API's list of operations is trusted before it is read again. */
export const DISCOVERY_TTL_MS = 10 * 60_000;
/** How long a failed read of that list is said again, without a request, before it is read again. */
export const DISCOVERY_RETRY_MS = 15_000;

type Discovery = { at: number; offered?: ReadonlySet<string>; failure?: ApiError; pending?: Promise<ReadonlySet<string>> };
/** Per API (its config, which every language's client shares): what its document lists, or why it could not be read. */
let discoveries = new WeakMap<ApiConfig, Discovery>();
/** Forget every API's list of operations (tests that change what the mock API offers). */
export function forgetDiscovery(): void {
  discoveries = new WeakMap();
}

/**
 * A failed read of the document: its own kind, except a 404, which here means the document was not served (not that
 * an operation is not offered) and so is never read as "not offered".
 */
const discoveryFailure = (err: unknown): ApiError => {
  const e = err instanceof ApiError ? err : new ApiError("unavailable", "the ViaFrei API did not answer its OpenAPI document");
  const message = `the ViaFrei API's list of operations (${OPENAPI_PATH}) could not be read: ${e.message}`;
  return new ApiError(e.kind === "not_found" || e.kind === "not_offered" ? "unavailable" : e.kind, message, e.status, e.problem);
};

/** `lat,lon` as the contract's `at` parameter spells it. */
export const atParam = (p: LatLon): string => `${Number(p.lat.toFixed(6))},${Number(p.lon.toFixed(6))}`;

/**
 * The reads whose publishers' messages, or whose driving rules, the API gives in every language of an answer; every other
 * read knows German and English alone and refuses another. The API's own texts in these reads are German for German, else
 * English. An API before the release that gives a read's texts so refuses the language too: get then asks as of the others.
 * Not among them, though the API answers it in every language: listRoadContext. Its translated text (detailTranslation) is
 * the rule of a loading bay, which binds as the publisher wrote it and is quoted so (quoted in tools/bay-terms.ts).
 */
export const MESSAGE_READS: ReadonlySet<OperationId> = new Set<OperationId>(["getMotorwayConditions", "listRoadConditions", "listStateRoadConditions", "listTransitDisruptions", "getStationPage", "listStationFacilities", "getDrivingRules"]);

/** A read a tool call made and what it brought (ApiClient.noting); `beside`: the lists some answers carry next to their data. */
export type NotedRead = { readonly op: OperationId; readonly params: Params; readonly data: unknown; readonly beside: unknown; readonly meta: DataMeta };

export class ApiClient {
  private readonly doFetch: typeof fetch;
  private readonly timeoutMs: number;
  /**
   * `lang`: the language of the answers' texts (source notes, rules texts, notices), sent as the contract's `lang`
   * query parameter to every operation that takes it; undefined leaves it to the API (German).
   * `messages`: the language the publishers' messages are asked in, by the reads that have them (MESSAGE_READS).
   * `limitMs`: the whole time one read may take (within).
   * `reads`: where the reads that were answered are noted (noting).
   */
  constructor(readonly config: ApiConfig, readonly lang?: "de" | "en", private readonly limitMs?: number, readonly messages: string | undefined = lang, private readonly reads?: NotedRead[]) {
    this.doFetch = config.fetch ?? ((input, init) => fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  /** The same client, asking for its answers' texts in `lang` and the publishers' messages in `messages` (one tool call's language). */
  withLanguage(lang: "de" | "en", messages: string = lang): ApiClient {
    return new ApiClient(this.config, lang, this.limitMs, messages, this.reads);
  }

  /** The same client, noting each read it is answered in `reads`: those of one tool call. */
  noting(reads: NotedRead[]): ApiClient {
    return new ApiClient(this.config, this.lang, this.limitMs, this.messages, reads);
  }

  /**
   * The same client, each read given at most `ms` in all (and never more than its own time limit), a wait for the API's
   * list of operations among them. The configuration stays the same object, so what is known of the API is shared.
   */
  within(ms: number): ApiClient {
    return new ApiClient(this.config, this.lang, Math.max(1, Math.min(this.limitMs ?? this.timeoutMs, Math.floor(ms))), this.messages, this.reads);
  }

  /** The request URL of an operation, with its path parameters filled and its query in contract order. */
  url(op: OperationId, params: Params = {}): string {
    const spec = OPERATIONS[op];
    let path: string = spec.path;
    for (const name of spec.pathParams as readonly string[]) {
      const v = params[name];
      if (v === undefined || v === null || v === "") throw new ApiError("invalid", `${op} needs ${name}`);
      path = path.replace(`{${name}}`, encodeURIComponent(String(v)));
    }
    const q = new URLSearchParams();
    for (const name of spec.query as readonly string[]) {
      const v = name === "lang" ? (params[name] ?? (MESSAGE_READS.has(op) ? this.messages : this.lang)) : params[name];
      if (v === undefined || v === null) continue;
      // An empty list is skipped as "" is: the API answers an empty query value (`name=`) 400 "empty value".
      const value = Array.isArray(v) ? v.join(",") : String(v);
      if (value === "") continue;
      q.set(name, value);
    }
    const qs = q.toString();
    return `${this.config.baseUrl}${path}${qs === "" ? "" : `?${qs}`}`;
  }

  async get<D>(op: OperationId, params: Params = {}): Promise<Envelope<D>> {
    const answer = await this.send<D>(op, params, undefined).catch((err: unknown) => {
      if (!MESSAGE_READS.has(op) || this.messages === this.lang || !refusesValue(err, "lang")) throw err;
      return this.send<D>(op, { ...params, lang: this.lang }, undefined);
    });
    if (this.reads !== undefined) {
      const { data, meta, ...beside } = answer;
      this.reads.push({ op, params, data, beside, meta });
    }
    return answer;
  }

  /**
   * Whether the API offers an operation: a contract operation always; a proposed one only when the API's own document
   * lists it. A failed read of the document throws (rate_limited, unavailable, …): it is reported, never "not offered".
   */
  async offers(op: OperationId): Promise<boolean> {
    if (!("proposed" in OPERATIONS[op])) return true;
    return (await this.offered()).has(op);
  }

  private offered(): Promise<ReadonlySet<string>> {
    const now = Date.now();
    const d = discoveries.get(this.config);
    if (d?.pending !== undefined) return d.pending;
    if (d?.offered !== undefined && now - d.at < DISCOVERY_TTL_MS) return Promise.resolve(d.offered);
    if (d?.failure !== undefined && now - d.at < DISCOVERY_RETRY_MS) return Promise.reject(d.failure);
    const pending = this.readOperations().then(
      (offered) => {
        discoveries.set(this.config, { at: Date.now(), offered });
        return offered;
      },
      (err: unknown) => {
        const failure = discoveryFailure(err);
        discoveries.set(this.config, { at: Date.now(), failure });
        log.warn({ kind: failure.kind, status: failure.status, document: OPENAPI_PATH }, "the API's list of operations could not be read; proposed operations are not asked, the released ones answer");
        throw failure;
      },
    );
    discoveries.set(this.config, { at: now, pending });
    return pending;
  }

  /** The operation ids the API's own OpenAPI document lists. */
  private async readOperations(): Promise<ReadonlySet<string>> {
    const res = await this.fetchJson(`${this.config.baseUrl}${OPENAPI_PATH}`, "GET", undefined, "the OpenAPI document");
    const paths = res.json !== null && typeof res.json === "object" ? (res.json as { paths?: unknown }).paths : undefined;
    if (!res.ok || paths === null || typeof paths !== "object") throw failureOf("the OpenAPI document", res.status, res.json, res.ok);
    const ids = new Set<string>();
    for (const item of Object.values(paths as Record<string, unknown>)) {
      if (item === null || typeof item !== "object") continue;
      for (const op of Object.values(item as Record<string, unknown>)) {
        const { operationId: id } = (op ?? {}) as { operationId?: unknown };
        if (typeof id === "string") ids.add(id);
      }
    }
    return ids;
  }

  /** A write operation of the contract (createRefresh), with its JSON body. */
  async post<D>(op: OperationId, body: unknown, params: Params = {}): Promise<Envelope<D>> {
    return this.send<D>(op, params, body);
  }

  private async send<D>(op: OperationId, params: Params, body: unknown): Promise<Envelope<D>> {
    if (this.config.key === null && op !== "getHealth" && op !== "getReadiness" && op !== "getMeta") {
      throw new ApiError("not_configured", "the ViaFrei API key is not configured (VIAFREI_API_KEY); no request was made");
    }
    const url = this.url(op, params);
    // A proposed operation the API's document does not list, or while the document cannot be read (that failure is
    // logged where it is read): not offered, unsent, so the released path answers.
    const started = performance.now();
    if (!(await this.inTime(this.offers(op).catch(() => false), op))) throw new ApiError("not_offered", `${op} is not offered by this API (not in ${OPENAPI_PATH}); no request was made`);
    const res = await this.fetchJson(url, OPERATIONS[op].method, body, op, this.limitMs === undefined ? this.timeoutMs : Math.max(1, Math.floor(this.limitMs - (performance.now() - started))));
    const json = res.json;
    if (res.ok) {
      if (json === null || typeof json !== "object" || !("data" in json)) throw new ApiError("unavailable", `${op} answered ${res.status} without a body`, res.status);
      noteCredits((json as Envelope<D>).meta);
      return json as Envelope<D>;
    }
    const failure = failureOf(op, res.status, json, false);
    throw new ApiError(failure.kind, failure.message, failure.status, failure.problem, params[MADE_OF]);
  }

  /** A wait inside this client's own limit; the wait itself goes on for the reads that share it. */
  private async inTime<R>(wait: Promise<R>, op: OperationId): Promise<R> {
    if (this.limitMs === undefined) return wait;
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new ApiError("unavailable", `${op} was not asked in time`)), this.limitMs); });
    return Promise.race([wait, late]).finally(() => clearTimeout(timer));
  }

  private async fetchJson(url: string, method: string, body: unknown, what: string, timeoutMs = this.timeoutMs): Promise<{ ok: boolean; status: number; json: unknown }> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (this.config.key !== null) headers["x-api-key"] = this.config.key;
    if (body !== undefined) headers["content-type"] = "application/json";
    let res: Response;
    let text: string;
    try {
      res = await this.doFetch(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      // The body is under the same limit: one that stops half-way is no answer either.
      text = await res.text();
    } catch (err) {
      throw new ApiError("unavailable", `the ViaFrei API did not answer ${what}: ${err instanceof Error ? err.name : "error"}`);
    }
    let json: unknown = null;
    try {
      json = text === "" ? null : JSON.parse(text);
    } catch {
      json = null;
    }
    return { ok: res.status >= 200 && res.status < 300, status: res.status, json };
  }
}

/**
 * A problem's type as its code: the last path segment of its type URI (`…/problems/quota-exceeded` →
 * `quota-exceeded`); "" for a problem without a type, or `about:blank`.
 */
export function problemCode(problem: Problem | null): string {
  const type = typeof problem?.type === "string" ? problem.type : "";
  return type === "" || type === "about:blank" ? "" : (type.split("/").pop() ?? "");
}

/** The API's sentence for a path it has no operation at, of the same type as a thing that is not there. */
const NO_SUCH_PATH = "Nothing exists at this path.";

/**
 * The API's failure as its kind: the status read, the problem body's detail said. A refusal under load
 * (`overloaded`, a 429 or a 503) is the API being unavailable for a moment, not the key's budget: it is told by
 * the problem type only (API 2.0.4 sends it RateLimit-Policy but no RateLimit field; a header is never read).
 * A 429 of any other type, also on a path the API answers 404 or 405 for (API 2.0.4 counts those against the
 * key), is the key's rate or quota (rate_limited).
 * A 410 (a station or charging site closed for good) is not found, as before the API told it from a 404. Only a 404 or
 * 410 of the API's own type for it is: feature-disabled, a path this release does not know, and a 404 with no type of
 * the API's (a proxy's page) say nothing of the thing asked. Nor does a 400 that refuses the live source we name.
 */
function failureOf(what: string, status: number, json: unknown, ok: boolean): ApiError {
  if (ok) return new ApiError("unavailable", `${what} answered ${status} without a body`, status);
  const problem = json !== null && typeof json === "object" ? (json as Problem) : null;
  const detail = problem?.detail ?? problem?.title ?? `HTTP ${status}`;
  const kind: ApiFailure =
    problemCode(problem) === "overloaded" ? "unavailable"
    : status === 401 ? "not_configured"
    : status === 403 ? "refused"
    : status === 404 || status === 410 ? (["not-found", "gone"].includes(problemCode(problem)) && detail !== NO_SUCH_PATH ? "not_found" : "not_offered")
    : status === 400 || status === 422 ? (refusals(problem).map((r) => r.parameter).includes("source") ? "not_offered" : "invalid")
    : status === 429 ? "rate_limited"
    : "unavailable";
  return new ApiError(kind, `${what}: ${detail}`, status, problem);
}
