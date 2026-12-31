/**
 * A thing is said not to be known only when the API answered that it is not there. An API that cannot answer (an
 * operation or a live source switched off, not registered, not offered; a fault, a limit, a refused key) is said as
 * that. The cases are a call of every tool of the catalogue (TOOL_CASES) and the calls that name a road, a station, a
 * stop, a number, a region or an address in words; every read each call makes is refused in every way in turn.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { orInstead, orUnknown, refusesValue, saysUnknown, ApiError } from "../src/api/client.js";
import type { OperationId } from "../src/api/operations.js";
import { calls, exampleOf, handlerFor, mockServer, problem } from "./api-mock.js";
import { apiFailure, type Language } from "../src/presentation.js";
import { connect, textOf } from "./harness.js";
import { TOOL_CASES } from "./tool-cases.js";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

/** The ways the API does not answer, none of them about the thing asked. */
const REFUSALS: readonly (readonly [string, () => Response])[] = [
  ["feature disabled", () => problem(404, "feature-disabled")],
  ["a path this release does not know", () => problem(404, "not-found", "Nothing exists at this path.")],
  ["a 404 of no type of the API's", () => HttpResponse.json({ status: 404, title: "Not Found" }, { status: 404 })],
  ["a live source that is not registered", () => problem(400, "invalid-parameter", "No live source of this name is registered; see errors.", ["body.source"])],
  ["a source the key may not read", () => problem(403, "source-not-permitted")],
  ["a fault", () => problem(503, "upstream-unavailable")],
  ["the key's rate", () => problem(429, "rate-limited")],
];

type Case = { readonly tool: string; readonly args: Record<string, unknown> };
const NAMED: readonly Case[] = [
  { tool: "check_autobahn_traffic", args: { roads: ["A1", "A3"] } }, { tool: "check_road_status", args: { road: "A3" } }, { tool: "find_roadworks_ahead", args: { place: "Köln" } },
  { tool: "get_train_departures", args: { eva_no: "8001001" } }, { tool: "get_departures", args: { stop_id: "1:de:01002:9001" } }, { tool: "get_departures", args: { place: "Köln" } },
  { tool: "describe_station", args: { eva_no: "8001001" } }, { tool: "check_station_facilities", args: { eva_no: "8001001" } }, { tool: "find_address", args: { query: "Hauptstraße 1" } },
  { tool: "check_transit_disruption", args: { region: "Kreis Fulda" } }, { tool: "watch_situation", args: { kind: "weather", key: "Köln" } }, { tool: "watch_situation", args: { kind: "station", key: "Köln Hbf" } },
  { tool: "watch_situation", args: { kind: "region", key: "Kreis Fulda" } }, { tool: "watch_situation", args: { kind: "charger", key: "Köln" } }, { tool: "find_poi", args: { name: "Rathaus", in: "Fulda" } },
  { tool: "get_driving_rules", args: { topic: "lez", place: "Köln" } }, { tool: "find_parking", args: { place: "Köln" } }, { tool: "find_cheapest_fuel", args: { place: "Köln", fuel: "e10" } },
];
const CASES: readonly Case[] = [...TOOL_CASES, ...NAMED];

/** What the server says of a thing it does not know, in English. */
const NOT_KNOWN = /\bdo(?:es)? not know\b|\bknows? no\b|\bfound nothing\b|\bnot found\b|\bcould not find\b|\bdo not find\b|\bhold no station record\b|\bis not a (?:German )?motorway\b|\bno current DWD\b/iu;

async function withClient(run: (call: (c: Case) => Promise<CallToolResult>) => Promise<void>): Promise<void> {
  const { client, close } = await connect();
  try {
    await run(async (c) => (await client.callTool({ name: c.tool, arguments: { ...c.args, language: "en" } })) as CallToolResult);
  } finally {
    await close();
  }
}

describe("an API that cannot answer is never read as a thing that is not known", () => {
  for (const c of CASES) {
    it(`${c.tool} ${JSON.stringify(c.args)}`, async () => {
      await withClient(async (call) => {
        const healthy = await call(c);
        const reads = [...new Set(calls.map((x) => x.operationId))] as OperationId[];
        const asWell = NOT_KNOWN.test(textOf(healthy));
        for (const op of reads) {
          for (const [way, answer] of REFUSALS) {
            mockServer.resetHandlers();
            mockServer.use(handlerFor(op, answer));
            const r = await call(c);
            expect(r._meta?.["errorCode"], `${op}: ${way}: ${textOf(r)}`).not.toBe("not_found");
            if (!asWell) expect(textOf(r), `${op}: ${way}`).not.toMatch(NOT_KNOWN);
          }
        }
      });
    });
  }

  it("a train board whose live source is not registered is the board held, or none; never a station DB does not know", async () => {
    mockServer.use(handlerFor("createRefresh", REFUSALS[3]![1]));
    await withClient(async (call) => {
      for (const args of [{ eva_no: "8001001" }, { station: "Schömpingbach Hbf" }]) {
        calls.length = 0;
        const r = await call({ tool: "get_train_departures", args });
        expect(r.isError).not.toBe(true);
        expect(calls.map((x) => x.operationId)).toContain("getTrainBoard");
      }
    });
  });
});

describe("each failure of the API carries its own reason code", () => {
  it.each([
    ["the key's rate", () => problem(429, "rate-limited"), "limit_reached"], ["a refused value", () => problem(400, "invalid-parameter", "x", ["query.limit"]), "invalid_input"],
    ["a fault", () => problem(503, "upstream-unavailable"), "unavailable"], ["a refused key", () => problem(403, "source-not-permitted"), "unavailable"],
    ["an operation switched off", () => problem(404, "feature-disabled"), "unavailable"], ["a thing that is not there", () => problem(404, "not-found", "No such thing."), "not_found"],
  ] as const)("%s", async (_way, answer, code) => {
    mockServer.use(handlerFor("listFuelOptions", answer));
    await withClient(async (call) => {
      const r = await call({ tool: "find_cheapest_fuel", args: { place: "Köln", fuel: "e10" } });
      expect(r.isError, textOf(r)).toBe(true);
      expect(r._meta).toMatchObject({ errorCode: code });
    });
  });
});

describe("a thing the API says is not there is not known", () => {
  const gone = () => problem(404, "not-found", "No such thing.");
  it.each([
    ["check_road_status", { road: "A999" }, "getMotorwayConditions", gone, "not_found"], ["find_roadworks_ahead", { road: "A999" }, "getMotorwayConditions", gone, "not_found"],
    ["check_autobahn_traffic", { roads: ["A999"] }, "getMotorwayConditions", gone, "not_found"], ["get_departures", { stop_id: "1:de:1:2" }, "listStationDepartures", gone, "not_found"],
    ["get_departures", { stop_id: "1:de:1:2" }, "listStationDepartures", () => problem(410, "gone"), "not_found"],
    ["get_train_departures", { eva_no: "1234567" }, "createRefresh", () => problem(400, "invalid-parameter", "x", ["body.subject.eva"]), "not_found"],
  ] as const)("%s %o", async (tool, args, op, answer, code) => {
    mockServer.use(handlerFor(op, answer));
    await withClient(async (call) => {
      const r = await call({ tool, args });
      expect(r.isError).toBe(true);
      expect(textOf(r)).toMatch(NOT_KNOWN);
      expect(r._meta).toMatchObject({ errorCode: code });
    });
  });
  it("a refusal of another value than the thing named says nothing of the thing", async () => {
    mockServer.use(handlerFor("getTrainBoard", () => problem(400, "invalid-parameter", "One or more parameters are invalid.", ["query.duration_min"])));
    await withClient(async (call) => expect(textOf(await call({ tool: "get_train_departures", args: { eva_no: "8001001" } }))).toBe("The request does not fit: duration_min: One or more parameters are invalid."));
  });
  const said = (errors: unknown, made: Record<string, string> = {}, language: Language = "en"): string =>
    textOf(apiFailure(new ApiError("invalid", "m", 400, { detail: "One or more parameters are invalid.", errors } as never, made), language, new Set(["from", "limit", "fuel", "line", "region", "max_power_kw", "min_power_kw", "radius_km"])) as never);
  const one = (parameter: string, detail: string) => [{ parameter, code: "invalid", detail }];
  it("names each argument refused with the API's reason; the API's first sentence alone where it names none", () => {
    expect(said(one("query.from", "the window's last day is before its first"))).toBe("The request does not fit: from: the window's last day is before its first");
    expect(said(one("query.max_kw", "the upper power limit is below min_kw"), { max_kw: "max_power_kw", min_kw: "min_power_kw" })).toBe("The request does not fit: max_power_kw: the upper power limit is below min_power_kw");
    expect(said(one("query.radius_m", "at most 10000"), { radius_m: "radius_km" })).toBe("The request does not fit: radius_km (in metres): at most 10000");
    // A reason that begins with the argument is not told it twice; a parameter that is no argument of the tool has no name.
    expect(said(one("query.fuel", "fuel is required with sort=price"))).toBe("The request does not fit: fuel is required with sort=price");
    expect(said([...one("query.area", "give area, line or both"), ...one("query.per_stop", "too many")], { area: "region" })).toBe("The request does not fit: region: give area, line or both; too many");
    expect(said([null, "x", 1, { code: "invalid", detail: "no body" }, { parameter: "query.limit", code: "invalid" }])).toBe("The request does not fit: no body; limit");
    for (const none of [undefined, [], [null], "x", [{ code: "invalid" }]]) expect(said(none)).toBe("The request does not fit: One or more parameters are invalid.");
  });
  it("the reason stands on one line, cut, and is marked as English in the other languages", () => {
    expect(said(one("query.from", "a\n b\t c"))).toBe("The request does not fit: from: a b c");
    const long = said(one("query.from", "x".repeat(2_000)));
    expect(long).toHaveLength("The request does not fit: ".length + 300);
    expect(long.endsWith("x…")).toBe(true);
    const marks = { de: "auf Englisch", ru: "на английском", bg: "на английски", uk: "англійською", ro: "în engleză", tr: "İngilizce" } as const;
    for (const [language, mark] of Object.entries(marks)) expect(said(one("query.from", "no"), {}, language as Language)).toMatch(new RegExp(`${mark}\\): from: no$`, "u"));
  });
  it.each([
    ["get_departures", { stop_id: "de:06631:1234", when: "2027-01-10T10:00:00+01:00" }, "listStationDepartures", "query.from", "when"],
    ["check_transit_disruption", { region: "Köln" }, "listTransitDisruptions", "query.area", "region"],
    ["find_charging_station", { lat: 50.9, lon: 6.9, max_power_kw: 50 }, "listChargingOptions", "query.max_kw", "max_power_kw"],
    ["find_parking", { lat: 50.9, lon: 6.9, only_with_free_spaces: true }, "listParkingOptions", "query.free_min", "only_with_free_spaces"],
    ["find_roadworks_ahead", { road: "A7", from: "2027-01-01", to: "2027-06-30" }, "getMotorwayConditions", "query.from", "from"],
  ] as const)("%s calls it as its own argument", async (tool, args, op, parameter, argument) => {
    mockServer.use(handlerFor(op, () => problem(400, "invalid-parameter", "not this one", [parameter])));
    await withClient(async (call) => expect(textOf(await call({ tool, args }))).toBe(`The request does not fit: ${argument}: not this one`));
  });
});

describe("one place decides", () => {
  it("saysUnknown, orUnknown, orInstead and refusesValue read the kind the client gave", () => {
    const of = (kind: ConstructorParameters<typeof ApiError>[0], errors?: unknown): ApiError => new ApiError(kind, "m", null, errors === undefined ? null : { errors });
    expect(saysUnknown(of("not_found"))).toBe(true);
    expect(orUnknown(of("not_found"))).toBeNull();
    expect(orInstead(of("not_offered"))).toBeUndefined();
    expect(orInstead(of("not_found"))).toBeUndefined();
    for (const kind of ["not_offered", "unavailable", "refused", "rate_limited", "invalid", "not_configured"] as const) {
      expect(saysUnknown(of(kind)), kind).toBe(false);
      expect(() => orUnknown(of(kind)), kind).toThrow(ApiError);
      if (kind !== "not_offered") expect(() => orInstead(of(kind)), kind).toThrow(ApiError);
    }
    expect(saysUnknown(new Error("x"))).toBe(false);
    expect(() => orInstead(new TypeError("x"))).toThrow(TypeError);
    expect(refusesValue(of("invalid", [{ parameter: "query.q" }]), "q")).toBe(true);
    expect(refusesValue(of("invalid", [{ parameter: "query.q" }]), "eva")).toBe(false);
    for (const e of [of("invalid"), of("invalid", "q"), of("invalid", [{}]), of("not_found", [{ parameter: "q" }])]) expect(refusesValue(e, "q")).toBe(false);
  });

  itReadsSources("no tool reads a status or a kind of its own to say so: a new one goes through the client's functions", () => {
    const files = sourceFiles().filter((f) => f !== "src/api/client.ts");
    const own = files.flatMap((f) => sourceText(f).split("\n")
      .filter((l) => /\bkind\s*[!=]==?\s*"(?:not_found|not_offered|invalid)"|\bstatus\s*[!=]==?\s*4(?:00|04|10|22)\b|"(?:feature-disabled|not-found)"/u.test(l)).map((l) => `${f}: ${l.trim()}`));
    // Said of no thing: a parking read with accepted terms the API refuses, answered by the read without them.
    expect(own).toEqual([expect.stringMatching(/^src\/tools\/handlers\.ts: const refused = .*err\.status === 400 \|\| err\.status === 403/u)]);
    expect(files.length).toBeGreaterThan(50);
  });
});
