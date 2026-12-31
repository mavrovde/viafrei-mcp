/**
 * An API whose answers are as long as they can be: the contract's own examples, every list as long as the request's limit
 * allows (the parameter's default, else its most), road messages with the text of a long one. For what an answer costs, not for what it says.
 */
import { readFileSync } from "node:fs";

type Json = Record<string, unknown>;
type Op = { operationId?: string; parameters?: { name?: string; schema?: { default?: number; maximum?: number } }[]; responses?: Record<string, { content?: Record<string, { example?: Json; examples?: Record<string, { value: Json }> }> }> };
const SPEC = JSON.parse(readFileSync(new URL("./fixtures/api-openapi.json", import.meta.url), "utf8")) as { paths: Record<string, Record<string, Op>> };

const OPS = Object.entries(SPEC.paths).flatMap(([path, item]) => Object.entries(item).filter(([, op]) => op.operationId !== undefined).map(([method, op]) => {
  const content = (op.responses?.["200"] ?? op.responses?.["202"])?.content?.["application/json"];
  const limit = op.parameters?.find((p) => p.name === "limit")?.schema;
  return { id: op.operationId!, method: method.toUpperCase(), path: new RegExp(`^${path.replace(/\{[^}]+\}/gu, "[^/]+")}$`, "u"), limit: limit?.default ?? limit?.maximum ?? 20, example: content?.example ?? Object.values(content?.examples ?? {})[0]?.value };
}));

const MESSAGE = "Baustelle zwischen Anschlussstelle Alpha und Kreuz Beta. Die Fahrstreifen sind verengt, es gilt eine Höchstgeschwindigkeit von 80 km/h. Beginn: 02.12.2026 um 08:00 Uhr, Ende: 30.01.2027 um 17:00 Uhr. ";
const KINDS = ["roadworks", "roadworks", "closure", "jam", "hazard", "roadworks", "restriction", "accident"];
const day = (n: number): string => new Date(Date.now() + n * 86_400_000).toISOString();

function row(of: unknown, i: number, road: string): unknown {
  if (of === null || typeof of !== "object") return of;
  const x = structuredClone(of) as Json;
  for (const k of ["id", "eventKey", "stopId"]) if (typeof x[k] === "string") x[k] = `${x[k]}-${String(i)}`;
  return "headline" in x && "validity" in x ? {
    ...x, road, kind: KINDS[i % KINDS.length], headline: `${road} | Alpha - Kreuz Beta ${String(i)}`, headlineBy: "publisher", description: `${MESSAGE.repeat(2)}${String(i)}`, blocked: i % 8 === 2, directionText: "Gamma", delayMin: i % 8 === 3 ? 12 : null, lengthM: 900, severity: "high",
    validity: { from: day(-20 - (i % 9)), fromLocal: day(-20), until: day(12 + (i % 11)), untilLocal: day(12) },
  } : x;
}
const long = (v: unknown, n: number, road: string): unknown =>
  (Array.isArray(v) && v.length > 0 && typeof v[0] === "object" ? Array.from({ length: Math.max(v.length, n) }, (_, i) => row(v[i % v.length], i, road)) : v);
/** Lists that are one entry a kind or a source, however much there is. */
const SHORT = new Set(["lampReasons", "counts", "sourceStamps", "districts"]);

/** Such an answer to a request, as text; undefined where the contract has none. */
function largeAnswer(method: string, url: URL): string | undefined {
  const op = OPS.find((o) => o.method === method && o.path.test(url.pathname));
  if (op?.example === undefined) return undefined;
  const { data, meta } = structuredClone(op.example) as { data: unknown; meta: Json };
  const n = Math.min(Number(url.searchParams.get("limit") ?? op.limit), 200), road = /\/motorways\/([^/]+)/u.exec(url.pathname)?.[1] ?? "A4";
  const grown = Array.isArray(data) ? long(data, n, road)
    : data === null || typeof data !== "object" ? data : Object.fromEntries(Object.entries(data).map(([k, v]) => [k, SHORT.has(k) ? v : long(v, n, road)]));
  // A road's messages go on for a second page.
  const page = /RoadConditions$|MotorwayConditions$/u.test(op.id) ? { page: { ...(meta["page"] as Json | undefined), ...(url.searchParams.has("cursor") ? { hasMore: false, nextCursor: null } : { hasMore: true, nextCursor: "p2" }) } } : {};
  return JSON.stringify({ ...op.example, data: grown, meta: { ...meta, ...page } });
}

/** `fetch` of that API. */
export const largeApi: typeof fetch = async (input, init) => {
  const text = largeAnswer(init?.method ?? "GET", new URL(input instanceof Request ? input.url : String(input)));
  const headers = { "content-type": "application/json" };
  return text === undefined ? new Response('{"type":"https://api.viafrei.de/problems/not-found","title":"none","status":404}', { status: 404, headers }) : new Response(text, { status: 200, headers });
};
