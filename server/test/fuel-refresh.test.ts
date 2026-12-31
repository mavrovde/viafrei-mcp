/**
 * stale fuel prices: held fuel prices older than 30 min ask the API's live refresher (createRefresh,
 * fuel-prices-de) for the place, at most once per place per 30 min; the answer is the held prices and says the
 * refresh was asked. Fixtures only: the contract mock answers every call.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { API_BASE, calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { FUEL_REFRESH_CAP, FUEL_REFRESH_PER_MINUTE, FUEL_REFRESH_PRUNE_AT, FUEL_REFRESH_WINDOW_MS, RefreshBudget } from "../src/refresh-budget.js";
import { depsFromEnv } from "../src/deps.js";
import { log } from "../src/log.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => { mockServer.resetHandlers(); calls.length = 0; vi.useRealTimers(); });
afterAll(() => mockServer.close());

const NOW = new Date("2026-11-29T10:00:00Z");
const at = { lat: 52.52, lon: 13.405 };
type Body = { data: Record<string, unknown>[]; meta: Record<string, unknown> };

/** listFuelOptions answers the example station with its e10 price reported `ageMin` minutes ago. */
function prices(ageMin: number): void {
  mockServer.use(handlerFor("listFuelOptions", () => {
    const ex = exampleOf<Body>("listFuelOptions");
    const reportedAt = new Date(NOW.getTime() - ageMin * 60e3).toISOString();
    const row = ex.data[0]!;
    return HttpResponse.json({ ...ex, data: [{ ...row, prices: [{ fuel: "e10", priceEur: 1.633, reportedAt, reportedAtLocal: reportedAt, current: ageMin < 60 }] }] });
  }));
}
/** The bodies createRefresh was posted, in order. */
const bodies: unknown[] = [];
function refresh(state: string, reused = false): void {
  bodies.length = 0;
  mockServer.use(handlerFor("createRefresh", () => HttpResponse.json({ data: { id: "r1", source: "fuel-prices-de", state, createdAt: NOW.toISOString(), settledAt: null, reason: null, reused, queue: null }, meta: exampleOf<Body>("createRefresh").meta }, { status: 201 })));
  // Registered last, so it is asked first: it records the body and lets the contract handler answer.
  mockServer.use(http.post(`${API_BASE}/v1/refreshes`, async ({ request }) => { bodies.push(await request.clone().json()); return undefined; }));
}
async function ask(tool: string, budget: RefreshBudget | undefined, language: "de" | "en" = "en", where = at): Promise<CallToolResult> {
  const { client, close } = await connect(budget === undefined ? {} : { fuelAsks: budget });
  try {
    return (await client.callTool({ name: tool, arguments: { ...where, language } })) as CallToolResult;
  } finally {
    await close();
  }
}
const asks = () => calls.filter((c) => c.operationId === "createRefresh");
const SAID = { en: "I have asked for new prices for this area. They are usually here within a few minutes, later when many areas are asked at once;", de: "Ich habe neue Preise für diese Gegend angefragt. Meist sind sie in wenigen Minuten da, bei vielen Anfragen später;" };

describe("fuel prices older than 30 min are refreshed (stale fuel prices)", () => {
  for (const tool of ["find_cheapest_fuel", "find_fuel_station"] as const) {
    it(`${tool}: an old price asks once for the place, answers the held prices and says so; a second ask within 30 min does not`, async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(NOW);
      prices(31);
      refresh("pending");
      const budget = new RefreshBudget();
      const r = await ask(tool, budget);
      expect(asks()).toHaveLength(1);
      expect(bodies).toEqual([{ source: "fuel-prices-de", subject: { at: "pt:52.52,13.405" } }]);
      expect(textOf(r)).toContain("1.633");
      expect(textOf(r)).toContain(SAID.en);
      // The same place a street away, 29 min later: no second ask, nothing said.
      vi.setSystemTime(new Date(NOW.getTime() + 29 * 60e3));
      const again = await ask(tool, budget, "de", { lat: 52.521, lon: 13.404 });
      expect(asks()).toHaveLength(1);
      expect(textOf(again)).not.toContain(SAID.de);
      // Past the window the place is asked again.
      vi.setSystemTime(new Date(NOW.getTime() + 31 * 60e3));
      expect(textOf(await ask(tool, budget, "de"))).toContain(SAID.de);
      expect(asks()).toHaveLength(2);
    });
  }
  it("a price 29 min old asks nothing; a refusal or an API error says nothing; no budget never asks", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    prices(29);
    expect(textOf(await ask("find_cheapest_fuel", new RefreshBudget()))).not.toContain(SAID.en);
    expect(asks()).toHaveLength(0);
    prices(120);
    refresh("refused");
    expect(textOf(await ask("find_cheapest_fuel", new RefreshBudget()))).not.toContain(SAID.en);
    expect(asks()).toHaveLength(1);
    mockServer.use(handlerFor("createRefresh", () => HttpResponse.json({ error: { code: "rate_limited", message: "slow down" } }, { status: 429 })));
    expect(textOf(await ask("find_fuel_station", new RefreshBudget()))).not.toContain(SAID.en);
    calls.length = 0;
    expect(textOf(await ask("find_cheapest_fuel", undefined))).not.toContain(SAID.en);
    expect(asks()).toHaveLength(0);
  });
  for (const tool of ["find_cheapest_fuel", "find_fuel_station"] as const) {
    it(`${tool}: each refresh state is said as it is (refreshed: read again; failed: said; none_due and reused: nothing)`, async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(NOW);
      // The first read holds a price two hours old; a read after the refresh holds the new one.
      const sequence = (afterRefresh: number) => {
        let n = 0;
        mockServer.use(handlerFor("listFuelOptions", () => {
          const ex = exampleOf<Body>("listFuelOptions");
          const fresh = n++ > 0;
          const reportedAt = new Date(NOW.getTime() - (fresh ? 1 : 120) * 60e3).toISOString();
          return HttpResponse.json({ ...ex, data: [{ ...ex.data[0]!, prices: [{ fuel: "e10", priceEur: fresh ? afterRefresh : 1.633, reportedAt, reportedAtLocal: reportedAt, current: fresh }] }] });
        }));
      };
      const reads = () => calls.filter((c) => c.operationId === "listFuelOptions").length;
      sequence(1.555);
      refresh("refreshed");
      let r = textOf(await ask(tool, new RefreshBudget()));
      expect(r).toContain("1.555");
      expect(r).not.toContain("1.633");
      expect(r).not.toContain(SAID.en);
      calls.length = 0;
      sequence(1.555);
      refresh("refreshed", true);
      r = textOf(await ask(tool, new RefreshBudget()));
      expect([r.includes("1.633"), r.includes(SAID.en), r.includes("did not answer")]).toEqual([true, false, false]);
      // A refresh another ask made is not read again here.
      expect(reads()).toBe(1);
      sequence(1.555);
      refresh("none_due");
      r = textOf(await ask(tool, new RefreshBudget()));
      expect([r.includes("1.633"), r.includes(SAID.en), r.includes("did not answer")]).toEqual([true, false, false]);
      sequence(1.555);
      refresh("failed");
      r = textOf(await ask(tool, new RefreshBudget(), "de"));
      expect(r).toContain("1,633");
      expect(r).toContain("Die Preisquelle hat auf die Aktualisierung nicht geantwortet; die Preise oben sind die zuletzt gemeldeten.");
      sequence(1.555);
      refresh("failed");
      expect(textOf(await ask(tool, new RefreshBudget()))).toContain("The price source did not answer the refresh; the prices above are the last reported.");
    });
  }
  it("a refresh the API refuses is logged at warn with the API's problem code and the parameter it named, never the position", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    const warns: { fields: Record<string, unknown>; message: string }[] = [];
    const spy = vi.spyOn(log, "warn").mockImplementation(((fields: Record<string, unknown>, message: string) => { warns.push({ fields, message }); }) as never);
    try {
      prices(120);
      // The API's answer to every fuel ask from 2026-11-27 to 11-30: the subject's position refused.
      mockServer.use(handlerFor("createRefresh", () => HttpResponse.json({
        type: "https://api.viafrei.de/problems/invalid-parameter", title: "Invalid parameter", status: 400,
        detail: "The source does not admit this subject; see errors.", instance: "/v1/refreshes", requestId: "r", retryable: false,
        errors: [{ parameter: "body.subject.at", code: "invalid", detail: "expected string to match pattern ^(ags:[0-9]{8}|anchor:[0-9]{1,6})$" }],
      }, { status: 400, headers: { "content-type": "application/problem+json" } })));
      expect(textOf(await ask("find_cheapest_fuel", new RefreshBudget()))).not.toContain(SAID.en);
      const refused = warns.filter((w) => w.message === "fuel price refresh refused or failed");
      expect(refused).toHaveLength(1);
      expect(refused[0]!.fields).toMatchObject({ source: "fuel-prices-de", step: "ask", error: "invalid", status: 400, code: "invalid-parameter", parameters: ["body.subject.at:invalid"] });
      expect(JSON.stringify(refused[0]!.fields)).not.toContain("52.52");
    } finally {
      spy.mockRestore();
    }
  });
  it("a pending discovery whose read the API fails is logged at warn as a read, never with the position", async () => {
    const warns: { fields: Record<string, unknown>; message: string }[] = [];
    const spy = vi.spyOn(log, "warn").mockImplementation(((fields: Record<string, unknown>, message: string) => { warns.push({ fields, message }); }) as never);
    try {
      // No station is held anywhere near: the area is discovered, the ask is pending, and its read again answers 503.
      mockServer.use(handlerFor("listFuelOptions", () => {
        const ex = exampleOf<Body>("listFuelOptions");
        return HttpResponse.json({ ...ex, data: [], meta: { ...ex.meta, query: { ...(ex.meta["query"] as object), matched: 0 } } });
      }));
      mockServer.use(handlerFor("createRefresh", () => HttpResponse.json({ data: { id: "r1", source: "fuel-prices-de", state: "pending", createdAt: NOW.toISOString(), settledAt: null, reason: null, reused: false, queue: { position: 1 } }, meta: exampleOf<Body>("createRefresh").meta }, { status: 202 })));
      mockServer.use(handlerFor("getRefresh", () => HttpResponse.json({
        type: "https://api.viafrei.de/problems/unavailable", title: "Unavailable", status: 503, detail: "The store did not answer.", instance: "/v1/refreshes/r1", requestId: "r", retryable: true,
      }, { status: 503, headers: { "content-type": "application/problem+json" } })));
      const { client, close } = await connect({ refreshWait: { totalMs: 200, pollMs: 10 } });
      try {
        await client.callTool({ name: "find_cheapest_fuel", arguments: { ...at, language: "en" } });
      } finally {
        await close();
      }
      const failed = warns.filter((w) => w.message === "fuel price refresh refused or failed");
      expect(failed).toHaveLength(1);
      expect(failed[0]!.fields).toMatchObject({ source: "fuel-prices-de", step: "read", error: "unavailable", status: 503, code: "unavailable", parameters: [] });
      expect(JSON.stringify(failed[0]!.fields)).not.toMatch(/52\.52|13\.405/u);
    } finally {
      spy.mockRestore();
    }
  });
  it("the process's deps carry one budget, shared by every session", () => {
    expect(depsFromEnv({ VIAFREI_API_URL: "http://127.0.0.1:1", VIAFREI_API_KEY: "k" }).fuelAsks).toBeInstanceOf(RefreshBudget);
  });
});

describe("RefreshBudget", () => {
  it("one ask per place per window; a place is its position to 0.01°", () => {
    const b = new RefreshBudget();
    expect(RefreshBudget.placeKey({ lat: 52.521, lon: 13.404 })).toBe(RefreshBudget.placeKey(at));
    expect(RefreshBudget.placeKey({ lat: 52.53, lon: 13.405 })).not.toBe(RefreshBudget.placeKey(at));
    expect(b.take("p", 0)).toBe(true);
    expect(b.take("p", FUEL_REFRESH_WINDOW_MS - 1)).toBe(false);
    expect(b.take("q", 1)).toBe(true);
    expect(b.take("p", FUEL_REFRESH_WINDOW_MS)).toBe(true);
    expect(FUEL_REFRESH_WINDOW_MS).toBe(30 * 60e3);
  });
  it("at most 20 asks a minute over every place; a place refused by the ceiling is asked once the minute has room", () => {
    const b = new RefreshBudget();
    for (let i = 0; i < 20; i++) expect(b.take(`m${i}`, i)).toBe(true);
    expect(b.take("m20", 59_999)).toBe(false);
    expect(b.take("m20", 60_000)).toBe(true);
    expect(FUEL_REFRESH_PER_MINUTE).toBe(20);
  });
  // The bound is proven on a small map (prune at 10, cap 100): the same rule as the defaults' 1e3 and 1e4, without
  // the 1e4+ asks whose every take walks the full map, which timed out under Stryker's per-test coverage.
  it("stays bounded: asks past the window are dropped once it is full, and it never holds more than its cap (1e4 by default)", () => {
    expect([FUEL_REFRESH_PRUNE_AT, FUEL_REFRESH_CAP]).toEqual([1e3, 1e4]);
    const b = new RefreshBudget(FUEL_REFRESH_WINDOW_MS, Infinity, 10, 100);
    for (let i = 0; i < 9; i++) b.take(`a${i}`, 0);
    b.take("a9", FUEL_REFRESH_WINDOW_MS);
    expect(b.size).toBe(10);
    b.take("late", FUEL_REFRESH_WINDOW_MS);
    expect(b.size).toBe(2);
    expect(b.take("a9", FUEL_REFRESH_WINDOW_MS + 1)).toBe(false);
    const c = new RefreshBudget(FUEL_REFRESH_WINDOW_MS, Infinity, 10, 100);
    for (let i = 0; i < 120; i++) c.take(`b${i}`, i);
    expect(c.size).toBe(100);
    expect(c.take("b119", 120)).toBe(false);
    expect(c.take("b20", 121)).toBe(false);
    expect(c.take("b19", 122)).toBe(true);
  });
});
