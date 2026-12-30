import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ApiClient, ApiError, apiConfigFromEnv, DEFAULT_API_URL, problemCode, MESSAGE_READS } from "../src/api/client.js";
import { HttpResponse } from "msw";
import { OPERATIONS } from "../src/api/operations.js";
import { API_BASE, calls, handlerFor, mockServer, offering, problem, takeRefused } from "./api-mock.js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

describe("ApiClient", () => {
  const api = new ApiClient({ baseUrl: API_BASE, key: "k" });

  it("reads its configuration from generic env names", () => {
    expect(apiConfigFromEnv({})).toEqual({ baseUrl: DEFAULT_API_URL, key: null });
    expect(apiConfigFromEnv({ VIAFREI_API_PAGED_READ_MS: "2500" })).toMatchObject({ pagedReadMs: 2500 });
    for (const bad of ["0", "99", String(60_000 + 1), "2.5", "soon"]) expect(() => apiConfigFromEnv({ VIAFREI_API_PAGED_READ_MS: bad }), bad).toThrow(/VIAFREI_API_PAGED_READ_MS/u);
    expect(apiConfigFromEnv({ VIAFREI_API_PAGED_READ_MS: " " })).not.toHaveProperty("pagedReadMs");
    expect(["100", String(60_000)].map((v) => apiConfigFromEnv({ VIAFREI_API_PAGED_READ_MS: v }).pagedReadMs)).toEqual([100, 60_000]);
    for (const bad of ["0", "99", String(15_000 + 1), "2.5", "soon", "-200"]) expect(() => apiConfigFromEnv({ VIAFREI_API_OPTIONAL_READ_MS: bad }), bad).toThrow(/VIAFREI_API_OPTIONAL_READ_MS/u);
    expect(apiConfigFromEnv({ VIAFREI_API_OPTIONAL_READ_MS: " " })).not.toHaveProperty("optionalReadMs");
    expect(["100", String(15_000)].map((v) => apiConfigFromEnv({ VIAFREI_API_OPTIONAL_READ_MS: v }).optionalReadMs)).toEqual([100, 15_000]);
    expect(apiConfigFromEnv({ VIAFREI_API_URL: "http://127.0.0.1/", VIAFREI_API_KEY: " k " })).toEqual({ baseUrl: "http://127.0.0.1", key: "k" });
  });

  it("within: one limit for the whole read, its body and the wait for the list of operations too; what is known of the API is shared", async () => {
    const never = () => new Promise<never>(() => {});
    const failed = async (p: Promise<unknown>) => { const from = performance.now(); const e = await p.then(() => null, (x: unknown) => x); return { kind: e instanceof ApiError ? e.kind : e, ms: performance.now() - from }; };
    const slow = (fetch: typeof globalThis.fetch) => new ApiClient({ baseUrl: "http://127.0.0.1", key: "k", fetch });
    const stalled = new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode('{"data":')) });
    const half = slow(async (_, init) => { init!.signal!.addEventListener("abort", () => void 0); return new Response(stalled.pipeThrough(new TransformStream(), { signal: init!.signal! })); });
    for (const p of [() => half.within(60).get("listSources"), () => slow(never).within(60).withLanguage("en").get("listCoachDepartures", { at: "1,1" })]) {
      const r = await failed(p());
      expect(r.kind).toBe("unavailable");
      expect(r.ms).toBeLessThan(1_000);
    }
    mockServer.use(offering(["listCoachDepartures"]));
    const asked: string[] = [];
    const a = new ApiClient({ baseUrl: API_BASE, key: "k", fetch: (u, init) => { asked.push(new URL(String(u)).pathname); return fetch(u, init); } });
    for (let i = 0; i < 3; i++) await a.within(5_000).offers("listCoachDepartures");
    expect(asked).toEqual(["/v1/openapi.json"]);
  });

  it("sends listStations railway, the contract's own parameter, and never to an operation without it", () => {
    expect(api.url("listStations", { q: "Frankfurt", limit: 1, railway: "true" })).toBe(`${API_BASE}/v1/stations?q=Frankfurt&limit=1&railway=true`);
    expect(api.url("listStations", { q: "Frankfurt", railway: undefined })).toBe(`${API_BASE}/v1/stations?q=Frankfurt`);
    expect(api.url("listPlaces", { q: "Köln", railway: "true" })).toBe(`${API_BASE}/v1/places?q=K%C3%B6ln`);
  });

  it("the mock refuses a query parameter its operation does not declare, as the API does, and takes every declared one", async () => {
    const bad = await fetch(`${API_BASE}/v1/places?q=K&railway=true&zz=1`);
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { errors: unknown[] }).errors).toEqual([
      { parameter: "query.railway", code: "invalid", detail: "unknown parameter" },
      { parameter: "query.zz", code: "invalid", detail: "unknown parameter" },
    ]);
    const all = Object.fromEntries((OPERATIONS.listStations.query as readonly string[]).map((n) => [n, "1"]));
    expect((await fetch(`${API_BASE}/v1/stations?${new URLSearchParams(all).toString()}`)).status).toBe(200);
    // Declared, and still no value the contract allows: every request of a test is judged by it.
    expect(takeRefused()).toContainEqual(expect.stringMatching(/^listStations query\.railway: .*must be boolean/u));
  });

  it("fills path parameters and keeps only contract query parameters", () => {
    expect(api.url("listStationDepartures", { stationId: "a b", limit: 3, bogus: "x" })).toBe(`${API_BASE}/v1/stations/a%20b/departures?limit=3`);
    expect(api.url("listChargingOptions", { at: "1,2", conditions: ["free", "24h"] })).toBe(`${API_BASE}/v1/charging-options?at=1%2C2&conditions=free%2C24h`);
  });

  it("percent-encodes a path id with spaces and slashes, as API 2.0.4 takes a road situation's id exactly as listed", () => {
    expect(api.url("getRoadSituation", { situationId: "BY/A9 Nord:1" })).toBe(`${API_BASE}/v1/road-situations/BY%2FA9%20Nord%3A1`);
  });

  it("leaves out an empty list as it leaves out an empty string: the API answers `name=` 400 empty value", () => {
    expect(api.url("listChargingOptions", { at: "1,2", conditions: [] })).toBe(`${API_BASE}/v1/charging-options?at=1%2C2`);
    expect(api.url("listChargingOptions", { at: "1,2", conditions: [""] })).toBe(`${API_BASE}/v1/charging-options?at=1%2C2`);
    expect(api.url("listChargingOptions", { at: "1,2", conditions: "" })).toBe(`${API_BASE}/v1/charging-options?at=1%2C2`);
  });

  it("the mock answers an empty query value 400 empty value, as API 2.0.4 does, and a call with an empty list reaches it without one", async () => {
    const bad = await fetch(`${API_BASE}/v1/places?q=`);
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { errors: unknown[] }).errors).toEqual([{ parameter: "query.q", code: "invalid", detail: "empty value" }]);
    await expect(api.get("listChargingOptions", { at: "52.52,13.405", conditions: [] })).resolves.toHaveProperty("data");
  });

  it("sends the key and returns the envelope", async () => {
    const r = await api.get<unknown[]>("listPlaces", { q: "Köln" });
    expect(Array.isArray(r.data)).toBe(true);
    expect(calls[0]?.headers.get("x-api-key")).toBe("k");
  });

  it("maps problems to kinds", async () => {
    for (const [status, kind] of [[401, "not_configured"], [403, "refused"], [404, "not_offered"], [410, "not_offered"], [400, "invalid"], [429, "rate_limited"], [503, "unavailable"]] as const) {
      mockServer.use(handlerFor("listPlaces", () => problem(status, "x")));
      await expect(api.get("listPlaces", { q: "xy" })).rejects.toMatchObject({ kind, status });
    }
    // Not found is the API's own word for a thing that is not there, of its own type; anything else is its own state.
    for (const [answer, kind] of [
      [() => problem(404, "not-found", "No station with this id."), "not_found"], [() => problem(410, "gone"), "not_found"], [() => problem(404, "feature-disabled"), "not_offered"],
      [() => problem(404, "not-found", "Nothing exists at this path."), "not_offered"], [() => problem(400, "invalid-parameter", "x", ["body.source"]), "not_offered"],
      [() => problem(400, "invalid-parameter", "x", ["body.subject.eva"]), "invalid"],
    ] as const) {
      mockServer.use(handlerFor("listPlaces", answer));
      await expect(api.get("listPlaces", { q: "xy" })).rejects.toMatchObject({ kind });
    }
  });

  it("tells a refusal under load from the key's rate or quota by the problem type only, never by a header", async () => {
    const refusal = (status: number, code: string, headers: Record<string, string>) => () =>
      HttpResponse.json({ type: `https://api.viafrei.de/problems/${code}`, title: code, status, detail: code, retryable: true, retryAfter: 3 }, { status, headers: { "content-type": "application/problem+json", "retry-after": "3", ...headers } });
    const policy = { "ratelimit-policy": '"burst";q=60;w=60' };
    for (const [status, code, headers, kind] of [
      [429, "overloaded", policy, "unavailable"],
      [503, "overloaded", policy, "unavailable"],
      // A quota refusal without its RateLimit field is still the quota: the type decides.
      [429, "quota-exceeded", policy, "rate_limited"],
      [429, "rate-limited", { ...policy, ratelimit: '"burst";r=0;t=3' }, "rate_limited"],
      [503, "upstream-unavailable", {}, "unavailable"],
    ] as const) {
      mockServer.use(handlerFor("listPlaces", refusal(status, code, headers)));
      const err = await api.get("listPlaces", { q: "xy" }).catch((e: unknown) => e);
      expect(err).toMatchObject({ kind, status });
      expect(problemCode((err as ApiError).problem)).toBe(code);
    }
    expect([problemCode(null), problemCode({ type: "about:blank" }), problemCode({})]).toEqual(["", "", ""]);
  });

  it("makes no request without a key", async () => {
    await expect(new ApiClient({ baseUrl: API_BASE, key: null }).get("listPlaces", { q: "xy" })).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(0);
  });

  it("sends a write operation's JSON body with the key", async () => {
    const r = await api.post<{ source: string }>("createRefresh", { source: "train-board-de", subject: { eva: "8001001" } });
    expect(r.data.source).toBe("fuel-prices-de");
    expect(calls.map((c) => c.operationId)).toEqual(["createRefresh"]);
    expect(calls[0]!.headers.get("content-type")).toBe("application/json");
  });

  it("the operation table is generated from the pinned contract", () => {
    execFileSync(process.execPath, [new URL("../scripts/gen-operations.mjs", import.meta.url).pathname, "--check"]);
  });

  // api.pin names the API release the pre-release job runs against. The fixture says itself which releases its parts
  // are from: none may be newer than that one, or a part only the head of a named viafrei-api pull request.
  it("the contract fixture is of releases no newer than the one api.pin names, or of a named API pull request head", () => {
    const pin = /^api_version=(\d+\.\d+\.\d+)$/m.exec(readFileSync(new URL("../api.pin", import.meta.url), "utf8"))?.[1];
    const spec = JSON.parse(readFileSync(new URL("./fixtures/api-openapi.json", import.meta.url), "utf8")) as { "x-source": { comment: string; commit: string } };
    expect(pin).toBe("2.37.0");
    const { comment, commit } = spec["x-source"];
    const order = (v: string): number => v.split(".").reduce((n, x) => n * 1_000 + Number(x), 0);
    const parts = [...comment.matchAll(/at the release tag v(\d+\.\d+\.\d+)/gu)].map((m) => order(m[1]!));
    expect((parts.length > 0 && Math.max(...parts) <= order(pin!)) || (/at the head of its pull request \d+/u.test(comment) && /^[0-9a-f]{40}$/u.test(commit))).toBe(true);
  });

  it("asks for a tool call's language with the contract's lang parameter, where the operation takes it", () => {
    const en = api.withLanguage("en");
    expect(en.url("listPlaces", { q: "Köln" })).toBe(`${API_BASE}/v1/places?q=K%C3%B6ln&lang=en`);
    expect(en.url("getMeta")).toBe(`${API_BASE}/v1/meta`);
    expect(api.url("listPlaces", { q: "Köln" })).toBe(`${API_BASE}/v1/places?q=K%C3%B6ln`);
    // The publishers' messages in the reader's language, only from a read that has them in it; kept under a time limit.
    const uk = api.withLanguage("de", "uk");
    for (const c of [uk, uk.within(50)]) {
      expect(c.url("listPlaces", { q: "Ulm" })).toBe(`${API_BASE}/v1/places?q=Ulm&lang=de`);
      expect(c.url("listTransitDisruptions", { area: "05315" })).toBe(`${API_BASE}/v1/transit-disruptions?area=05315&lang=uk`);
    }
    expect(en.url("listTransitDisruptions", { area: "05315" })).toContain("lang=en");
    expect(api.url("listTransitDisruptions", { area: "05315" })).not.toContain("lang=");
  });

  it("the reads asked in seven languages are among those the API's release answers in them", () => {
    // `lang` of these operations takes the site's languages in api/openapi.json of viafrei-api v2.25.1; any other read
    // refuses a language but de and en with a 400.
    const answered = ["getGermanyNow", "listLorryRules", "listMotorwayAlong", "getMotorwayAround", "getMotorwayConditions", "listMotorwayParking", "listMotorwayPlans", "listParkingBays", "listParkingOptions", "listPlaceCards", "listRoadConditions", "listRoadContext", "listRoadSituations", "listStateRoadConditions", "listStateServiceAlerts", "listStationFacilities", "getStationPage", "listStopBoards", "listTransitDisruptions"];
    expect([...MESSAGE_READS].filter((op) => !answered.includes(op))).toEqual([]);
    expect([...MESSAGE_READS].sort()).toEqual(["getMotorwayConditions", "getStationPage", "listRoadConditions", "listStateRoadConditions", "listStationFacilities", "listTransitDisruptions"]);
  });
});
