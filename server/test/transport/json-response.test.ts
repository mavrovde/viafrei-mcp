/**
 * the empty-stream report, owner decision: every client is answered by stream (SSE) on POST /mcp, as before; a client whose
 * Accept asks for application/json only gets ONE JSON document per POST, an opt-in beside the default. The
 * session's GET stream and the legacy /sse door are unchanged.
 */
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import { fetch as undiciFetch } from "undici";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { API_BASE, calls, exampleOf, handlerFor, mockServer, problem } from "../api-mock.js";
import { TEST_KEY, textOf } from "../harness.js";
import { ApiClient } from "../../src/api/client.js";
import { log } from "../../src/log.js";
import { loadCatalogue } from "../../src/catalogue.js";
import { createMcpApp, type RequestLogLine, wantsJsonOnly } from "../../src/app.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => { mockServer.resetHandlers(); calls.length = 0; });
afterAll(() => mockServer.close());

const appFetch = undiciFetch as unknown as typeof fetch;

async function serve(requestLog?: (line: RequestLogLine) => void): Promise<{ base: string; stop: () => Promise<void> }> {
  const deps = { api: new ApiClient({ baseUrl: API_BASE, key: TEST_KEY }), catalogue: loadCatalogue() };
  const { app } = createMcpApp({ ...(requestLog === undefined ? {} : { requestLog }), deps, allowedOrigins: [], allowedHosts: [], maxBodyKb: 64, sessionTtlMs: 60_000, sessionSweepMs: 60_000, health: () => ({ ok: true }), ready: () => Promise.resolve("ok") });
  const server: Server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, stop: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }) };
}

const BOTH = "application/json, text/event-stream";
const post = (base: string, body: unknown, headers: Record<string, string> = {}) =>
  appFetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: BOTH, ...headers }, body: JSON.stringify(body) });
/** The result of an SSE answer: the data line of its message event. */
const sseResult = async (r: Response): Promise<string> => (await r.text()).split("\n").filter((l) => l.startsWith("data: ")).map((l) => l.slice(6)).join("");
const INIT = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } };

const termsBody = () => {
  const body = exampleOf<{ meta: Record<string, unknown> }>("listParkingOptions");
  return { ...body, data: ((body as unknown as { data: unknown }).data as Record<string, unknown>[]).map((p) => ({ ...p, termsRequired: true, occupancy: null })), meta: { ...body.meta, terms: [{ parameter: "accept_terms", accept: "sid-terms-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] }] } };
};
const at = { lat: 52.52, lon: 13.405 };

describe("Streamable HTTP: stream answers by default, JSON on an explicit Accept (the empty-stream report)", () => {
  it("the default client (Accept both) gets text/event-stream on initialize, tools/list and tools/call", async () => {
    const { base, stop } = await serve();
    try {
      const init = await post(base, INIT);
      expect([init.status, init.headers.get("content-type")]).toEqual([200, expect.stringMatching(/^text\/event-stream/u)]);
      expect(await sseResult(init)).toContain('"serverInfo"');
      const h = { "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
      expect((await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h)).status).toBe(202);
      const list = await post(base, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, h);
      expect(list.headers.get("content-type")).toMatch(/^text\/event-stream/u);
      expect(await sseResult(list)).toContain('"tools"');
      const call = await post(base, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "find_place", arguments: { query: "Köln", language: "en" } } }, h);
      expect(call.headers.get("content-type")).toMatch(/^text\/event-stream/u);
      expect(await sseResult(call)).toContain("1. Matfienland");
    } finally {
      await stop();
    }
  });

  it("a client whose Accept is application/json only gets one JSON document per POST, with the session id", async () => {
    const { base, stop } = await serve();
    try {
      const json = { accept: "application/json" };
      const init = await post(base, INIT, json);
      expect([init.status, init.headers.get("content-type")]).toEqual([200, expect.stringMatching(/^application\/json/u)]);
      expect((await init.json() as { id: number }).id).toBe(1);
      const sid = init.headers.get("mcp-session-id")!;
      expect(sid).toMatch(/^[0-9a-f-]{36}$/u);
      const h = { ...json, "mcp-session-id": sid, "mcp-protocol-version": "2025-06-18" };
      expect((await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h)).status).toBe(202);
      const list = await post(base, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, h);
      expect([list.status, list.headers.get("content-type"), list.headers.get("mcp-session-id")]).toEqual([200, expect.stringMatching(/^application\/json/u), sid]);
      expect((await list.json() as { result: { tools: unknown[] } }).result.tools).toHaveLength(loadCatalogue().tools.length);
      const call = await post(base, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "find_place", arguments: { query: "Köln", language: "en" } } }, h);
      expect([call.status, call.headers.get("content-type")]).toEqual([200, expect.stringMatching(/^application\/json/u)]);
      expect(JSON.stringify(await call.json())).toContain("1. Matfienland");
      // The session stays JSON when a later POST lists both types.
      const again = await post(base, { jsonrpc: "2.0", id: 4, method: "tools/list", params: {} }, { ...h, accept: BOTH });
      expect(again.headers.get("content-type")).toMatch(/^application\/json/u);
      await again.body?.cancel();
    } finally {
      await stop();
    }
  });

  it("a stream session stays a stream: a later JSON-only POST is the SDK's 406, as before", async () => {
    const { base, stop } = await serve();
    try {
      const init = await post(base, INIT);
      await init.body?.cancel();
      const h = { "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
      await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h);
      const list = await post(base, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, { ...h, accept: "application/json" });
      expect(list.status).toBe(406);
      await list.body?.cancel();
    } finally {
      await stop();
    }
  });

  it("wantsJsonOnly: application/json without text/event-stream or a wildcard covering it", () => {
    expect([undefined, "", BOTH, "application/json", "Application/JSON; q=1", "application/json, */*", "application/json, text/*", "text/event-stream", "application/json;q=0.9,text/event-stream;q=0.1"].map(wantsJsonOnly))
      .toEqual([false, false, false, true, true, false, false, false, false]);
  });

  it("the SDK client works end to end over the default stream, and the session's GET stream is still opened (409 on a second)", async () => {
    const { base, stop } = await serve();
    try {
      const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { fetch: appFetch });
      const client = new Client({ name: "t", version: "0" });
      await client.connect(transport);
      expect(textOf(await client.callTool({ name: "find_place", arguments: { query: "Köln", language: "en" } }))).toContain("1. Matfienland");
      const second = await appFetch(`${base}/mcp`, { headers: { "mcp-session-id": transport.sessionId!, accept: "text/event-stream" } });
      expect(second.status).toBe(409);
      await second.body?.cancel();
      await client.close();
    } finally {
      await stop();
    }
  });

  /** Every way in: a stream session, a JSON-only session, the legacy door; the client says it can be asked. */
  const RAW = { jsonrpc: "2.0", id: 2, method: "tools/call" };
  const asks = (args: Record<string, unknown>) => ({ ...RAW, params: { name: "find_parking", arguments: { ...at, lorry_occupancy: true, language: "en", ...args } } });
  const passed = () => calls.splice(0).map((c) => c.url.searchParams.get("accept_terms")).find((v) => v !== null) ?? null;
  it("a yes said in the conversation holds for its session, on a stream and in JSON answers; another session has none", async () => {
    mockServer.use(handlerFor("listParkingOptions", () => HttpResponse.json(termsBody())));
    const { base, stop } = await serve();
    try {
      for (const accept of [BOTH, "application/json"]) {
        const open = async () => {
          const init = await post(base, { ...INIT, params: { ...INIT.params, capabilities: { elicitation: {} } } }, { accept });
          await init.text();
          const h = { accept, "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
          await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h);
          return async (args: Record<string, unknown>) => (await post(base, asks(args), h)).text();
        };
        const mine = await open(), other = await open();
        const first = await mine({});
        expect(first).toContain("only if you accept ViaFrei's terms of use, section 2");
        expect(first).not.toContain("elicitation/create");
        expect(passed()).toBeNull();
        await mine({ accept_terms: "sid-terms-1" });
        expect(passed()).toBe("sid-terms-1");
        expect(await mine({})).not.toContain("Do you accept");
        expect(passed()).toBe("sid-terms-1");
        expect(await other({})).toContain("Do you accept");
        expect(passed()).toBeNull();
      }
    } finally {
      await stop();
    }
  });

  it("the terms stated in the connection's header: no question, and only for the request that carries it", async () => {
    mockServer.use(handlerFor("listParkingOptions", () => HttpResponse.json(termsBody())));
    const { base, stop } = await serve();
    try {
      const init = await post(base, INIT, { accept: "application/json" });
      const h = { accept: "application/json", "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
      await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h);
      const stated = await (await post(base, asks({}), { ...h, "X-ViaFrei-Accept-Terms": "sid-terms-1" })).text();
      expect(stated).toContain("Truck-parking occupancy");
      expect(stated).not.toContain("Do you accept");
      expect(passed()).toBe("sid-terms-1");
      expect(await (await post(base, asks({}), h)).text()).toContain("Do you accept");
      expect(passed()).toBeNull();
    } finally {
      await stop();
    }
  });

  it("no log line holds an acceptance, from the header or the argument, given, wrong or beside a failure", async () => {
    const lines: unknown[] = [];
    for (const level of ["trace", "debug", "info", "warn", "error", "fatal"] as const) vi.spyOn(log, level).mockImplementation((...a: unknown[]) => { lines.push(a); });
    const { base, stop } = await serve((line) => lines.push(line));
    try {
      const init = await post(base, INIT, { accept: "application/json" });
      const h = { accept: "application/json", "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
      for (const answer of [() => HttpResponse.json(termsBody()), () => problem(503, "overloaded"), () => problem(400, "terms-not-accepted"), () => HttpResponse.error()]) {
        mockServer.use(handlerFor("listParkingOptions", answer));
        for (const value of ["sid-terms-1", "sid-terms-9"]) {
          await (await post(base, asks({}), { ...h, "x-viafrei-accept-terms": value })).text();
          await (await post(base, asks({ accept_terms: value }), h)).text();
        }
      }
      expect(lines.length).toBeGreaterThanOrEqual(32);
      expect(JSON.stringify(lines, (_, v: unknown) => (v instanceof Error ? { ...v, message: v.message, stack: v.stack } : v))).not.toMatch(/sid-terms|accept.terms/iu);
    } finally {
      vi.restoreAllMocks();
      await stop();
    }
  });

  it("the legacy /sse door is unchanged: its stream opens and tools answer through it", async () => {
    const { base, stop } = await serve();
    try {
      const client = new Client({ name: "t", version: "0" });
      await client.connect(new SSEClientTransport(new URL(`${base}/sse`), { fetch: appFetch }));
      expect((await client.listTools()).tools).toHaveLength(loadCatalogue().tools.length);
      await client.close();
    } finally {
      await stop();
    }
  });
});
