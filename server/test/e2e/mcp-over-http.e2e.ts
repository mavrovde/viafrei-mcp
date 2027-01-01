/**
 * End to end over Streamable HTTP: the built server (dist/http.js) against an API.
 *
 * - `npm run test:e2e:mock`: the API is Prism mocking test/fixtures/api-openapi.json with --errors, so a
 *   request the contract does not allow fails the call. Prism serves no /v1/openapi.json of its own, so the mocked
 *   contract declares it, answering the contract's operation ids (no proposed one, as today's API).
 * - The pre-release job sets E2E_API_URL (and E2E_API_KEY) to a real API built from the pinned image, and
 *   E2E_FACTS=1 to also check the answers' key facts against that API's own answers.
 *
 * Checks: initialize, tools/list byte-equal to catalogue.json (under the capture's documented
 * normalisation), and one tools/call per tool that answers without an error and with its attribution.
 * Against a real API the motorway a road case asks is one that API lists (the fixture world's own roads,
 * not a real-world name): the one with the most situations, read through listMotorways. So are the station
 * a station or stop case asks (a "… Bf" stop of listStations, a DB station first) and the region of
 * check_transit_disruption (that station's district code): the fixture world holds no "Köln Hbf", and a
 * name the API does not know is refused, as today's server refuses it.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { normaliseLikeCapture } from "../../src/catalogue.js";
import { TOOL_CASES } from "../tool-cases.js";
import { ApiClient, apiConfigFromEnv } from "../../src/api/client.js";
import type { DataMeta } from "../../src/api/client.js";
import type { PlaceItem, Station } from "../../src/api/types.js";

type MotorwayItem = { road: string; situations: number };

/** A case's arguments with the motorway it names replaced by `road` (the road tools and a road watch). */
function withRoad(args: Record<string, unknown>, road: string): Record<string, unknown> {
  const out = { ...args };
  if (Array.isArray(out["roads"])) out["roads"] = [road];
  if (typeof out["road"] === "string") out["road"] = road;
  if (out["kind"] === "road" && typeof out["key"] === "string") out["key"] = road;
  return out;
}

/** The fixture world's own names for a real-API run. */
type Fixture = { road: string; station: string; region: string };

/** A case's arguments with every real-world name replaced by the fixture world's (the road, the station, the region). */
function withFixture(args: Record<string, unknown>, f: Fixture): Record<string, unknown> {
  const out = withRoad(args, f.road);
  for (const key of ["station", "stop"]) if (typeof out[key] === "string") out[key] = f.station;
  if (typeof out["region"] === "string") out["region"] = f.region;
  return out;
}

const root = new URL("../../", import.meta.url).pathname;
const catalogue = JSON.parse(readFileSync(new URL("../../catalogue/catalogue.json", import.meta.url), "utf8"));
const children: ChildProcess[] = [];
/** The station the cases name (tool-cases.ts). */
const MOCKED_STATION = TOOL_CASES.find((c) => c.tool === "describe_station")!.args["station"] as string;

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const a = s.address();
      s.close(() => resolve(typeof a === "object" && a !== null ? a.port : 0));
    });
  });
}

async function waitFor(url: string, ms: number): Promise<void> {
  const until = Date.now() + ms;
  for (;;) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      if (r.status < 500 || r.status === 503) return;
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error(`${url} did not come up within ${ms} ms`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

function start(cmd: string, args: string[], env: Record<string, string>): ChildProcess {
  const c = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  c.stdout?.on("data", () => undefined);
  c.stderr?.on("data", (d: Buffer) => {
    if (process.env["E2E_VERBOSE"] === "1") process.stderr.write(d);
  });
  children.push(c);
  return c;
}

let mcpUrl = "";
let fixture: Fixture | undefined;
let session = "";
let id = 0;

async function rpc(method: string, params: unknown, notify = false): Promise<{ raw: string; body: { result?: Record<string, unknown>; error?: unknown } }> {
  const r = await fetch(mcpUrl, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(session === "" ? {} : { "mcp-session-id": session }) },
    body: JSON.stringify(notify ? { jsonrpc: "2.0", method, params } : { jsonrpc: "2.0", id: ++id, method, params }),
  });
  const sid = r.headers.get("mcp-session-id");
  if (sid !== null) session = sid;
  const text = await r.text();
  if (notify) return { raw: text, body: {} };
  const data = r.headers.get("content-type")?.includes("text/event-stream")
    ? text.split("\n").filter((l) => l.startsWith("data: ")).map((l) => l.slice(6)).find((l) => l.includes(`"id":${id}`)) ?? ""
    : text;
  return { raw: data, body: JSON.parse(data) };
}

/**
 * The contract Prism mocks: the API's document, with the /v1/openapi.json the API itself serves declared, its example the
 * operation ids; and its station search answering the station the cases name, a DB station. Prism gives one example
 * whatever is asked, and a station of another name is asked about, never answered for.
 */
function mockedContract(): string {
  const spec = JSON.parse(readFileSync(`${root}test/fixtures/api-openapi.json`, "utf8")) as { openapi: string; paths: Record<string, Record<string, unknown>> };
  const stations = (spec.paths["/v1/stations"]!["get"] as { responses: Record<string, { content: Record<string, { example?: { data: Station[] }; examples?: Record<string, { value: { data: Station[] } }> }> }> }).responses["200"]!.content["application/json"]!;
  for (const example of stations.example === undefined ? Object.values(stations.examples!).map((e) => e.value) : [stations.example]) Object.assign(example.data[0]!, { name: MOCKED_STATION, eva: "8001001", evaNumbers: ["8001001"] });
  const ids = Object.fromEntries(Object.entries(spec.paths).map(([path, item]) => [path, Object.fromEntries(Object.entries(item)
    .filter(([, op]) => typeof op === "object" && op !== null && "operationId" in op).map(([m, op]) => [m, { operationId: (op as { operationId: string }).operationId }]))]));
  const document = { description: "The API's own OpenAPI document.", content: { "application/json": { example: { openapi: spec.openapi, paths: ids } } } };
  const served = { ...spec, paths: { ...spec.paths, "/v1/openapi.json": { get: { operationId: "getOpenApiDocument", responses: { "200": document } } } } };
  const file = join(mkdtempSync(join(tmpdir(), "vf-e2e-")), "contract.json");
  writeFileSync(file, JSON.stringify(served));
  return file;
}

beforeAll(async () => {
  let apiUrl = process.env["E2E_API_URL"] ?? "";
  if (apiUrl === "") {
    const apiPort = await freePort();
    start(`${root}node_modules/.bin/prism`, ["mock", "--errors", "-h", "127.0.0.1", "-p", String(apiPort), mockedContract()], {});
    apiUrl = `http://127.0.0.1:${apiPort}`;
    await waitFor(`${apiUrl}/healthz`, 60_000);
  } else {
    const api = new ApiClient(apiConfigFromEnv({ VIAFREI_API_URL: apiUrl, VIAFREI_API_KEY: process.env["E2E_API_KEY"] }));
    const roads = (await api.get<MotorwayItem[]>("listMotorways", { limit: 100 })).data;
    const road = [...roads].sort((a, b) => b.situations - a.situations)[0]?.road;
    if (road === undefined) throw new Error("the API lists no motorway: the fixture world was not seeded");
    const stops = (await api.get<Station[]>("listStations", { q: "Bf", limit: 60 })).data;
    const withDistrict = stops.filter((s): s is Station & { name: string; districtCode: string } => typeof s.districtCode === "string" && s.name !== null);
    const stop = withDistrict.find((s) => s.eva !== null) ?? withDistrict[0];
    if (stop === undefined) throw new Error("the API lists no \"… Bf\" stop with a district: the fixture world was not seeded");
    fixture = { road, station: stop.name, region: stop.districtCode };
  }
  const port = await freePort();
  start(process.execPath, ["dist/http.js"], {
    PORT: String(port),
    HOST: "127.0.0.1",
    VIAFREI_API_URL: apiUrl,
    VIAFREI_API_KEY: process.env["E2E_API_KEY"] ?? "e2e-mock-key",
    LOG_LEVEL: "warn",
  });
  mcpUrl = `http://127.0.0.1:${port}/mcp`;
  await waitFor(`http://127.0.0.1:${port}/healthz`, 30_000);
}, 120_000);

afterAll(() => {
  for (const c of children) c.kill("SIGTERM");
});

describe("MCP over Streamable HTTP against the API", () => {
  it("initialize answers with the catalogue's server info and instructions", async () => {
    const r = await rpc("initialize", { protocolVersion: catalogue.protocolVersion, capabilities: {}, clientInfo: { name: "e2e", version: "0" } });
    expect(r.body.result?.["serverInfo"]).toEqual(catalogue.serverInfo);
    expect(r.body.result?.["instructions"]).toBe(catalogue.instructions);
    expect(session).not.toBe("");
    await rpc("notifications/initialized", {}, true);
  });

  it("tools/list is byte-equal to catalogue.json", async () => {
    const r = await rpc("tools/list", {});
    expect(JSON.stringify(normaliseLikeCapture(r.body.result?.["tools"]))).toBe(JSON.stringify(catalogue.tools));
  });

  for (const c of TOOL_CASES) {
    it(`tools/call ${c.tool}`, async () => {
      const r = await rpc("tools/call", { name: c.tool, arguments: fixture === undefined ? c.args : withFixture(c.args, fixture) });
      const result = r.body.result as { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown>; _meta?: { attribution?: string } };
      expect(result.isError, result.content[0]?.text).not.toBe(true);
      expect(typeof result._meta?.attribution).toBe("string");
      // The mock's station is answered for, not asked about.
      if (fixture === undefined && ("station" in c.args || "stop" in c.args)) expect(result.structuredContent ?? {}).not.toHaveProperty("candidates");
    });
  }

  // #294 B3, round Q81: the pinned API release answers the kinds of their own (the contract's enum, 2.1.2 on).
  it("tools/call find_nearby with pharmacy and cash_machine", async () => {
    const args = { lat: 50.943, lon: 6.959, categories: ["pharmacy", "cash_machine"], language: "de" };
    const r = await rpc("tools/call", { name: "find_nearby", arguments: fixture === undefined ? args : withFixture(args, fixture) });
    const result = r.body.result as { isError?: boolean; content: { text: string }[] };
    expect(result.isError, result.content[0]?.text).not.toBe(true);
  });

  it("tools/call stop_watch", async () => {
    const r = await rpc("tools/call", { name: "stop_watch", arguments: { watch_id: 1, language: "en" } });
    expect((r.body.result as { isError?: boolean }).isError).not.toBe(true);
  });

  /**
   * The real-API run only. An empty weather answer is given as "not known" where the API says its data was left out or
   * read in part (tools/certainty.ts). A code that stands there on every answer would make every such answer "not known":
   * then the key or the API is to be repaired, not the sentence. Prints the codes alone.
   */
  it.runIf(process.env["E2E_FACTS"] === "1")("key facts: the weather's reads say no doubt about data that is current", async () => {
    const api = new ApiClient(apiConfigFromEnv({ VIAFREI_API_URL: process.env["E2E_API_URL"], VIAFREI_API_KEY: process.env["E2E_API_KEY"] }));
    const town = { lat: 50.8747, lon: 6.1622 };
    const at = `${String(town.lat)},${String(town.lon)}`;
    const reads: [string, DataMeta][] = [
      ["getWeatherRisk", (await api.get("getWeatherRisk", { at })).meta], ["listStateWeatherWarnings", (await api.get("listStateWeatherWarnings", { state: "09" })).meta],
      ["describeLocation (in Germany)", (await api.get("describeLocation", { at })).meta], ["describeLocation (abroad)", (await api.get("describeLocation", { at: "48.8566,2.3522" })).meta],
    ];
    for (const [name, meta] of reads) process.stdout.write(`meta.warnings of ${name}: ${(meta.warnings ?? []).map((w) => w.code).join(", ") || "none"}\n`);
    const r = await rpc("tools/call", { name: "check_weather_warnings", arguments: { ...town, language: "en" } });
    const text = (r.body.result as { content: { text: string }[] }).content[0]?.text ?? "";
    // The licence conditions of the data stand before the answer.
    const unknown = text.split("\n").some((l) => l.startsWith("I cannot say"));
    const current = [reads[0]![1], reads[2]![1]].every((m) => (m.freshness ?? []).every((f) => f.stale !== true));
    expect(unknown && current, "a weather answer is \"not known\" though its data is current").toBe(false);
  });

  // The real-API run only: the answer carries the API's own first result, asked directly.
  it.runIf(process.env["E2E_FACTS"] === "1")("key facts: find_place and get_departures name what the API answers", async () => {
    const api = new ApiClient(apiConfigFromEnv({ VIAFREI_API_URL: process.env["E2E_API_URL"], VIAFREI_API_KEY: process.env["E2E_API_KEY"] }));
    const places = await api.get<PlaceItem[]>("listPlaces", { q: "Köln", limit: 1 });
    const place = await rpc("tools/call", { name: "find_place", arguments: { query: "Köln", language: "en" } });
    const placeText = (place.body.result as { content: { text: string }[] }).content[0]?.text ?? "";
    if (places.data[0] !== undefined) expect(placeText).toContain(places.data[0].name);
    const stop = fixture?.station ?? "Köln Hbf";
    const stations = await api.get<Station[]>("listStations", { q: stop, limit: 1 });
    const dep = await rpc("tools/call", { name: "get_departures", arguments: { stop, language: "en" } });
    const depText = (dep.body.result as { content: { text: string }[] }).content[0]?.text ?? "";
    expect(stations.data[0]?.name, `the API finds no station called "${stop}"`).toBeDefined();
    expect(depText).toContain(stations.data[0]!.name);
    expect((places.meta.attribution ?? []).length + (stations.meta.attribution ?? []).length).toBeGreaterThan(0);
  });
});
