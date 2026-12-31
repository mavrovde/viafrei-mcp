/**
 * MSW handlers for every operation of the API contract (test/fixtures/api-openapi.json, with the proposed operations of
 * api-proposed.json merged in), each answering
 * the contract's first 200 example (201 for a write that has no 200, createRefresh). A test overrides one only for its special case (empty, 404, 429,
 * terms not accepted). Unmatched requests fail the test (`onUnhandledRequest: "error"`), so a handler
 * that asks an operation the contract lacks shows up at once. A query parameter the operation does not declare
 * is refused with 400, as the API's own parameter check answers it ("unknown parameter"), before any handler runs.
 */
import { afterEach, expect } from "vitest";
import { judge, type Contract } from "./contract.js";
import { readFileSync } from "node:fs";
import { http, HttpResponse, type RequestHandler } from "msw";
import { setupServer } from "msw/node";
import { getResponse } from "msw";

export const API_BASE = "http://127.0.0.1";

type Op = { operationId: string; method: string; path: string; status: number; example: unknown; responses: Record<string, unknown>; query: readonly string[]; proposed: boolean };
type Param = { name?: string; in?: string; $ref?: string };

type Spec = {
  components?: { parameters?: Record<string, Param> };
  paths: Record<string, Record<string, { operationId?: string; parameters?: Param[]; responses?: Record<string, { content?: Record<string, { examples?: Record<string, { value: unknown }>; example?: unknown }> }> }>>;
};
/** The API's own document, as the API serves it at /v1/openapi.json. */
const API_SPEC = JSON.parse(readFileSync(new URL("./fixtures/api-openapi.json", import.meta.url), "utf8")) as Spec;
/** The proposed operations (x-proposed): in no released API yet. */
const PROPOSED = JSON.parse(readFileSync(new URL("./fixtures/api-proposed.json", import.meta.url), "utf8")) as Pick<Spec, "paths">;
/** The contract the mock answers: the API's document with the proposed operations merged in, as gen-operations.mjs merges them. */
export const SPEC: Spec = { ...API_SPEC, paths: { ...API_SPEC.paths, ...PROPOSED.paths } };

/** The contract's word on a request: of the API release api.pin names, which the hosted server asks. */
const CONTRACT = judge(JSON.parse(readFileSync(new URL("./fixtures/api-requests.json", import.meta.url), "utf8")) as Contract);
/** The requests of the test under way that the contract refuses: none may be left when it ends, whatever the test looks at. */
const refusedRequests: string[] = [];
/** Those requests, for a test that asks wrongly on purpose. */
export const takeRefused = (): string[] => refusedRequests.splice(0);
afterEach(() => expect(takeRefused(), "the server asked the API what its contract does not allow").toEqual([]));

const resolve = (p: Param): Param => (p.$ref === undefined ? p : (SPEC.components?.parameters?.[p.$ref.split("/").pop() ?? ""] ?? p));
const queryOf = (...lists: (Param[] | undefined)[]): string[] => lists.flatMap((l) => l ?? []).map(resolve).filter((p) => p.in === "query").map((p) => p.name ?? "");

export const OPS: Op[] = Object.entries(SPEC.paths).flatMap(([path, item]) =>
  Object.entries(item)
    .filter(([, op]) => typeof op === "object" && op !== null && typeof op.operationId === "string")
    .map(([method, op]) => {
      const status = op.responses?.["200"] === undefined && op.responses?.["201"] !== undefined ? 201 : 200;
      const content = op.responses?.[String(status)]?.content?.["application/json"];
      const example = content?.example ?? (content?.examples === undefined ? undefined : Object.values(content.examples)[0]?.value);
      const shared = (item as { parameters?: Param[] }).parameters;
      return { operationId: op.operationId!, method, path, status, example, responses: op.responses ?? {}, query: queryOf(shared, op.parameters), proposed: (op as { "x-proposed"?: boolean })["x-proposed"] === true };
    }),
);

export const opById = (id: string): Op => {
  const op = OPS.find((o) => o.operationId === id);
  if (op === undefined) throw new Error(`no operation ${id} in the contract`);
  return op;
};

export const mswPath = (p: string): string => `${API_BASE}${p.replace(/\{([^}]+)\}/g, ":$1")}`;

/** Today's API on a path it does not offer: 404, a problem body. */
export const notOffered = (path: string) => HttpResponse.json({ type: "about:blank", status: 404, title: "Not Found", detail: `no operation at ${path}` }, { status: 404, headers: { "content-type": "application/problem+json" } });

/**
 * The reads whose `withheld` says that the answer was not judged in full: the contract's examples carry it (their key
 * holds no licence), the test world's key holds every source.
 */
const JUDGED: readonly string[] = ["getWeatherRisk", "listStateWeatherWarnings", "describeLocation"];
/** A copy of an operation's example, as the test world's key is answered. */
function heldExample(op: Op): unknown {
  const ex = structuredClone(op.example) as { data?: { mayLieOutsideGermany?: boolean }; meta?: { warnings?: { code: string }[] } };
  // The points the tests ask lie in Germany; a test of one abroad says so.
  if (op.operationId === "describeLocation" && ex.data !== undefined) ex.data.mayLieOutsideGermany = false;
  if (JUDGED.includes(op.operationId) && ex.meta !== undefined) ex.meta.warnings = (ex.meta.warnings ?? []).filter((w) => w.code !== "withheld");
  return ex;
}

/** The example body of an operation, deep-copied so a test may change it. */
export const exampleOf = <T = { data: unknown; meta: Record<string, unknown> }>(id: string): T => {
  const ex = heldExample(opById(id)) as { data: unknown[] };
  return (id === "listStations" ? { ...ex, data: [structuredClone(DB_STATION), ...ex.data.slice(1)] } : ex) as T;
};

/**
 * What an answer can do without and reads beside its own: a test that is about one serves it. Unserved it is not there
 * (404); it is noted in `calls` like any other, so a read nobody wants is seen.
 */
const BESIDE: readonly string[] = ["listCoachDepartures", "listRoadContext", "listCityTraffic", "listMotorwayCarParks"];

/** Every request the mock answered, for assertions on which operation was asked with which query. */
export const calls: { operationId: string; url: URL; headers: Headers }[] = [];
/** Every read of the API's OpenAPI document (kept apart from `calls`: it is read once per process and API). */
export const documentReads: URL[] = [];

/**
 * The API's OpenAPI document listing the proposed operations `offered` (none by default, as today's API), or a
 * failure of that read (`respond`).
 */
export function offering(offered: readonly string[] = [], respond?: () => Response): RequestHandler {
  return http.get(`${API_BASE}/v1/openapi.json`, ({ request }) => {
    documentReads.push(new URL(request.url));
    return respond === undefined ? apiDocument(offered) : respond();
  });
}

/**
 * The API's /v1/openapi.json answer: its own document, with the proposed operations `offered` as a later API would list
 * them.
 */
export function apiDocument(offered: readonly string[]): Response {
  const proposed = Object.fromEntries(Object.entries(PROPOSED.paths).filter(([, item]) => Object.values(item).some((op) => offered.includes(op.operationId ?? ""))));
  return HttpResponse.json({ ...API_SPEC, paths: { ...API_SPEC.paths, ...proposed } }, { headers: { "content-type": "application/vnd.oai.openapi+json;version=3.1" } });
}

/**
 * The API's own notes as it gives them: one per family credited, German for `de` and none asked, English for every other
 * language (meta.language says which), in meta.notes and by family.
 */
export function speaking(): RequestHandler[] {
  return OPS.filter((op) => op.example !== undefined && !op.proposed && !BESIDE.includes(op.operationId)).map((op) => handlerFor(op.operationId, (url) => {
    const body = heldExample(op) as { meta?: Record<string, unknown> };
    const language = ["de", null].includes(url.searchParams.get("lang")) ? "de" : "en";
    const families = ((body.meta?.["attribution"] ?? []) as { family: string }[]).map((a) => a.family);
    const of = (f: string, kind: string) => (language === "de" ? `<${f}> ${kind} auf Deutsch.` : `<${f}> ${kind} in English.`);
    if (body.meta !== undefined) {
      Object.assign(body.meta, {
        language, notes: { condition: families.map((f) => of(f, "condition")), purpose: families.map((f) => of(f, "purpose")) },
        notesByFamily: Object.fromEntries(families.map((f) => [f, { condition: [of(f, "condition")], purpose: [of(f, "purpose")] }])),
      });
    }
    return HttpResponse.json(body, { status: op.status });
  }));
}

/**
 * A road's or a Land's answer to one kind asked, as the API filters it: a closure is under its own kind there, never
 * among the roadworks, so an answer served for both reads holds each row, and counts it, once.
 */
async function ofKind(id: string, url: URL, answer: Response): Promise<Response> {
  const kinds = url.searchParams.get("kinds");
  if (answer.status !== 200 || !["getMotorwayConditions", "listStateRoadConditions"].includes(id) || (kinds !== "closure" && kinds !== "roadworks")) return answer;
  type Body = { data: { situations: { kind: string }[]; counts?: { sourceFamily: string; situations: number }[] }; meta: { page?: { total?: number } } };
  const { data, meta } = (await answer.clone().json()) as Body;
  const kept = data.situations.filter((s) => (s.kind === "closure") === (kinds === "closure"));
  const dropped = data.situations.length - kept.length;
  if (kinds === "closure") return HttpResponse.json({ data: { ...data, situations: kept, counts: [] }, meta: { ...meta, page: { limit: 100, hasMore: false, nextCursor: null } } });
  const counts = data.counts?.map((c, i) => (i === 0 ? { ...c, situations: c.situations - dropped } : c));
  const page = meta.page?.total === undefined ? meta.page : { ...meta.page, total: meta.page.total - dropped };
  return HttpResponse.json({ data: { ...data, situations: kept, ...(counts === undefined ? {} : { counts }) }, meta: { ...meta, page } });
}

export const handlerFor = (id: string, respond?: (url: URL, request: Request) => Response | Promise<Response>): RequestHandler => rawHandlerFor(id, respond, ofKind);

/** The first station of the station search's last answer, for the resolver to agree with. */
let stationsAnswered: { name: string; location: unknown } | undefined;
async function noted(id: string, answer: Response): Promise<Response> {
  if (id === "listStations") stationsAnswered = answer.ok ? ((await answer.clone().json()) as { data: { name: string; location: unknown }[] }).data[0] : undefined;
  return answer;
}

/** Notes what the contract refuses in a request; the test under way fails on it when it ends. */
async function judged(id: string, url: URL, request: Request, params: Readonly<Record<string, unknown>> = {}): Promise<void> {
  const decoded = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, decodeURIComponent(String(v))]));
  const faults = CONTRACT.request(id, url.searchParams, decoded, opById(id).method === "post" ? await request.clone().json() : undefined);
  // A cursor is the API's own word handed back: a test names its pages as it likes.
  refusedRequests.push(...faults.filter((f) => f.parameter !== "query.cursor").map((f) => `${id} ${f.parameter}: ${f.detail} (${url.pathname}${url.search})`));
}

/** handlerFor without the kinds' filter, for a case that serves each read its own rows. */
export function rawHandlerFor(id: string, respond?: (url: URL, request: Request) => Response | Promise<Response>, filter: typeof ofKind = async (_id, _url, answer) => answer): RequestHandler {
  const op = opById(id);
  const method = op.method as "get" | "post";
  return http[method](mswPath(op.path), async ({ request, params }) => {
    const url = new URL(request.url);
    const beside = respond === undefined && BESIDE.includes(id);
    calls.push({ operationId: id, url, headers: request.headers });
    const unknown = [...new Set(url.searchParams.keys())].filter((k) => !op.query.includes(k));
    if (unknown.length > 0) return unknownParameters(url.pathname, unknown);
    const empty = [...new Set(url.searchParams.keys())].filter((k) => url.searchParams.getAll(k).some((v) => v === ""));
    if (empty.length > 0) return unknownParameters(url.pathname, empty, "empty value");
    await judged(id, url, request, params);
    if (respond !== undefined) return noted(id, await filter(id, url, await respond(url, request.clone())));
    // A proposed operation is answered as today's API answers it: not offered (404); its document does not list it.
    if (op.proposed || beside) return notOffered(op.path);
    if (op.example === undefined) return HttpResponse.json({ status: 500, title: "no example" }, { status: 500 });
    return filter(id, url, HttpResponse.json(heldExample(op) as Record<string, unknown>, { status: op.status }));
  });
}

/**
 * The API's answer to a query parameter its operation does not declare, or (API 2.0.4) to one sent with an empty
 * value (`name=`): one error per such parameter.
 */
export const unknownParameters = (instance: string, names: readonly string[], detail = "unknown parameter"): Response =>
  HttpResponse.json(
    { type: "https://api.viafrei.de/problems/invalid-parameter", title: "Invalid parameter", status: 400, detail: "One or more parameters are invalid.", instance, retryable: false, errors: names.map((n) => ({ parameter: `query.${n}`, code: "invalid", detail })) },
    { status: 400, headers: { "content-type": "application/problem+json" } },
  );

/** `refused`: the parameters a 400 names. */
export const problem = (status: number, code: string, detail = code, refused?: readonly string[]): Response =>
  HttpResponse.json({ type: `https://api.viafrei.de/problems/${code}`, title: code, status, detail, code, retryable: status === 429 || status >= 500, ...(refused === undefined ? {} : { errors: refused.map((parameter) => ({ parameter, code: "invalid", detail })) }) }, { status, headers: { "content-type": "application/problem+json" } });

/**
 * The contract's listStations example (API 1.1.x) holds two bus stops and no DB station. The test world (the default
 * handler and exampleOf) keeps the DB station the earlier contract's example led with, so a station name resolves to
 * one with EVA numbers as on prod; every other field is the contract's example.
 */
export const DB_STATION = {
  id: "1:de:01002:9001", name: "Schömpingbach Hbf", location: { lat: 48.388148, lon: 7.518214 }, stopCode: "de:01002:9001",
  eva: "8001001", evaNumbers: ["8001001", "8001002", "8001003"], districtCode: "01002", modes: [], distanceM: null, sourceFamily: "delfi_static",
};
const stationsWorld = handlerFor("listStations", () => HttpResponse.json(exampleOf<Record<string, unknown>>("listStations")));


/**
 * resolvePlace answers as the API resolves a name (2.37.0): over the place search's rows for it (listPlaces, the handler
 * a test set or the contract's example), the official Gemeinde of exactly that name first, else the first row the search
 * does not mark as only similar, its label the row's name, its districtCode the Gemeinde's own key where the row has
 * one, credited by that row's source (every credit where none names its family). Where the search holds none, data is
 * null, meta.unresolved says not_found and the similar rows are meta.suggestions. So a test states its place once, in
 * the place search, and both reads agree. A text the station search was asked for just before is a station's name: its
 * place is where that station stands, and none where the search held none. The inner read is not counted in `calls`.
 */
const resolveWorld = http.get(mswPath("/v1/places/resolve"), async ({ request }) => {
    const url = new URL(request.url);
    calls.push({ operationId: "resolvePlace", url, headers: request.headers });
    const unknown = [...new Set(url.searchParams.keys())].filter((k) => !opById("resolvePlace").query.includes(k));
    if (unknown.length > 0) return unknownParameters(url.pathname, unknown);
    await judged("resolvePlace", url, request);
    const n = calls.length;
    const q = url.searchParams.get("q") ?? "";
    const before = calls.at(-2);
    if (before?.operationId === "listStations" && before.url.searchParams.get("q") === q) {
      const station = stationsAnswered;
      if (station === undefined) return HttpResponse.json({ data: null, meta: { ...exampleOf("resolvePlace").meta, attribution: [], unresolved: "not_found", suggestions: [] } });
      return HttpResponse.json({ data: { name: station.name, label: station.name, kind: "station_area", location: station.location, districtCode: null, state: null, kreis: null, alternatives: [] }, meta: { ...exampleOf("resolvePlace").meta, attribution: [] } });
    }
    const res = await getResponse(mockServer.listHandlers() as RequestHandler[], new Request(`${API_BASE}/v1/places?q=${encodeURIComponent(q)}&limit=10${url.searchParams.has("lang") ? `&lang=${url.searchParams.get("lang")}` : ""}`));
    calls.splice(n);
    if (res === undefined || !res.ok) return res ?? notOffered("/v1/places/resolve");
    const body = (await res.json()) as { data: { name: string; kind: string; sourceFamily: string; location: unknown; districtCode?: string | null; ags?: string | null; match?: string }[]; meta: { attribution?: { family: string }[] } };
    const fold = (x: string) => x.normalize("NFC").toLocaleLowerCase("de");
    const similar = (p: { match?: string }): boolean => p.match === "similar";
    const pick = body.data.find((p) => p.kind === "municipality" && p.sourceFamily === "bkg_gvisys" && fold(p.name) === fold(q.trim())) ?? body.data.find((p) => !similar(p));
    const all = body.meta.attribution ?? [];
    const none = { unresolved: "not_found", suggestions: body.data.filter(similar).map((p) => ({ name: p.name, kind: p.kind, location: p.location, districtCode: p.ags ?? p.districtCode ?? null })) };
    // The contract's example place is a Land; asked by another name it stands for the town that was meant.
    const kind = pick?.kind === "state" && pick.name === exampleOf<{ data: { name: string }[] }>("listPlaces").data[0]!.name && fold(pick.name) !== fold(q.trim()) ? "municipality" : pick?.kind;
    const own = pick === undefined ? [] : all.filter((a) => a.family === pick.sourceFamily);
    return HttpResponse.json({ data: pick === undefined ? null : { name: pick.name, label: pick.name, kind, location: pick.location, districtCode: pick.ags ?? pick.districtCode ?? null, alternatives: [] }, meta: { ...body.meta, ...(pick === undefined ? none : { unresolved: null, suggestions: [] }), attribution: own.length > 0 ? own : all } });
  });

export const mockServer = setupServer(offering(), ...OPS.map((o) => (o.operationId === "listStations" ? stationsWorld : o.operationId === "resolvePlace" ? resolveWorld : handlerFor(o.operationId))));
