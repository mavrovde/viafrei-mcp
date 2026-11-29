/**
 * the empty-stream report: a Streamable HTTP session's POST answers are ONE JSON document (enableJsonResponse), never a held
 * SSE stream; the session's GET stream and the legacy /sse door keep working, and the SID consent question,
 * which the SDK cannot send inside a JSON answer, goes on the GET stream, or is not asked when none is open.
 */
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import { fetch as undiciFetch } from "undici";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { API_BASE, calls, exampleOf, handlerFor, mockServer } from "../api-mock.js";
import { TEST_KEY, textOf } from "../harness.js";
import { ApiClient } from "../../src/api/client.js";
import { loadCatalogue } from "../../src/catalogue.js";
import { createMcpApp } from "../../src/app.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => { mockServer.resetHandlers(); calls.length = 0; });
afterAll(() => mockServer.close());

const appFetch = undiciFetch as unknown as typeof fetch;

async function serve(): Promise<{ base: string; stop: () => Promise<void> }> {
  const deps = { api: new ApiClient({ baseUrl: API_BASE, key: TEST_KEY }), catalogue: loadCatalogue() };
  const { app } = createMcpApp({ deps, allowedOrigins: [], allowedHosts: [], maxBodyKb: 64, sessionTtlMs: 60_000, sessionSweepMs: 60_000, health: () => ({ ok: true }), ready: () => Promise.resolve({ ok: true }) });
  const server: Server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, stop: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }) };
}

const post = (base: string, body: unknown, headers: Record<string, string> = {}) =>
  appFetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify(body) });
const INIT = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } };

const termsBody = () => {
  const body = exampleOf<{ meta: Record<string, unknown> }>("listParkingOptions");
  return { ...body, meta: { ...body.meta, terms: [{ parameter: "accept_terms", accept: "sid-terms-1", id: "sid", version: "1", inForceFrom: "2026-04-10", providerTerms: "https://viafrei.de/terms#sid", texts: [] }] } };
};
const at = { lat: 52.52, lon: 13.405 };

describe("Streamable HTTP answers JSON, not a stream (the empty-stream report)", () => {
  it("initialize, tools/list and tools/call each answer application/json, one document with the session id", async () => {
    const { base, stop } = await serve();
    try {
      const init = await post(base, INIT);
      expect([init.status, init.headers.get("content-type")]).toEqual([200, expect.stringMatching(/^application\/json/u)]);
      expect((await init.json() as { id: number; result: { serverInfo: unknown } }).id).toBe(1);
      const sid = init.headers.get("mcp-session-id")!;
      expect(sid).toMatch(/^[0-9a-f-]{36}$/u);
      const h = { "mcp-session-id": sid, "mcp-protocol-version": "2025-06-18" };
      const note = await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h);
      expect(note.status).toBe(202);
      const list = await post(base, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, h);
      expect([list.status, list.headers.get("content-type"), list.headers.get("mcp-session-id")]).toEqual([200, expect.stringMatching(/^application\/json/u), sid]);
      expect((await list.json() as { result: { tools: unknown[] } }).result.tools).toHaveLength(loadCatalogue().tools.length);
      const call = await post(base, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "find_place", arguments: { query: "Köln", language: "en" } } }, h);
      expect([call.status, call.headers.get("content-type")]).toEqual([200, expect.stringMatching(/^application\/json/u)]);
      expect(JSON.stringify(await call.json())).toContain("1. Matfienland");
    } finally {
      await stop();
    }
  });

  it("the SDK client still works end to end, and the session's GET stream is still opened (409 on a second)", async () => {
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

  it("the SID consent question reaches the client on the GET stream, and its answer is used", async () => {
    mockServer.use(handlerFor("listParkingOptions", () => HttpResponse.json(termsBody())));
    const { base, stop } = await serve();
    try {
      const client = new Client({ name: "t", version: "0" }, { capabilities: { elicitation: {} } });
      let asked = 0;
      client.setRequestHandler(ElicitRequestSchema, () => { asked++; return { action: "accept", content: { accept: true } }; });
      const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { fetch: appFetch });
      await client.connect(transport);
      // The client opens its GET stream after initialize; wait until the session holds it (a 409 on a second).
      for (let i = 0; i < 50; i++) {
        const second = await appFetch(`${base}/mcp`, { headers: { "mcp-session-id": transport.sessionId!, accept: "text/event-stream" } });
        await second.body?.cancel();
        if (second.status === 409) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      const r = await client.callTool({ name: "find_parking", arguments: { ...at, kind: "truck", language: "en" } });
      expect(asked).toBe(1);
      expect(calls.some((c) => c.url.searchParams.get("accept_terms") === "sid-terms-1")).toBe(true);
      expect((r._meta as { conditionNote?: string }).conditionNote).toContain("Truck-parking occupancy");
      await client.close();
    } finally {
      await stop();
    }
  });

  it("with no GET stream open the question is not sent: no wait, the occupancy withheld, accept_terms never passed", async () => {
    mockServer.use(handlerFor("listParkingOptions", () => HttpResponse.json(termsBody())));
    const { base, stop } = await serve();
    try {
      const init = await post(base, { ...INIT, params: { ...INIT.params, capabilities: { elicitation: {} } } });
      const h = { "mcp-session-id": init.headers.get("mcp-session-id")!, "mcp-protocol-version": "2025-06-18" };
      await post(base, { jsonrpc: "2.0", method: "notifications/initialized" }, h);
      const started = Date.now();
      const call = await post(base, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "find_parking", arguments: { ...at, kind: "truck", language: "en" } } }, h);
      expect(call.headers.get("content-type")).toMatch(/^application\/json/u);
      expect(Date.now() - started).toBeLessThan(5e3);
      expect(JSON.stringify(await call.json())).not.toContain("\"isError\":true");
      expect(calls.every((c) => !c.url.searchParams.has("accept_terms"))).toBe(true);
    } finally {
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
