import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer, OPS, problem } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { log } from "../src/log.js";
import { LANGUAGES } from "../src/presentation.js";
import { ApiClient, apiConfigFromEnv, type TermsOffer } from "../src/api/client.js";
import { creditOf, noteCredits, publisherIn, registerIdOf, shortNameOf, SOURCES_REFRESH_S, SOURCES_RETRY_MS, sourceList, unabridgedOnly, withCredits } from "../src/sources.js";
import { conditionNoteOf, consentElicitation, Consents, isSidOffer, offerName, SID_CONDITION_NOTE, SID_TERMS_URL } from "../src/sid-consent.js";
import { TOOL_CASES } from "./tool-cases.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
  vi.restoreAllMocks();
});
afterAll(() => mockServer.close());

type Meta = { attribution?: Record<string, unknown>[]; notes?: unknown } & Record<string, unknown>;
const CREDIT = "Neue Daten: Erfundenes Werk GmbH, Musterlizenz 9";
const CONDITION = "Bedingung des Erfundenen Werks: nur unverändert weitergeben, § 7.";
const PURPOSE = "Zweck des Erfundenen Werks: nur für Reisende.";

/** An operation's example as a source nobody has heard of would answer it: every family renamed, its own credit and notes. */
function invented(op: string, source: "known" | "new" = "new"): Record<string, unknown> {
  const body = exampleOf<{ data: unknown; meta: Meta }>(op);
  const families = new Map((body.meta.attribution ?? []).map((a, i) => [a["family"], `zz_invented_${i}`]));
  const rename = (x: unknown): unknown => (typeof x === "string" ? (families.get(x) ?? x)
    : Array.isArray(x) ? x.map(rename) : typeof x === "object" && x !== null ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, rename(v)])) : x);
  const out = rename(body) as { data: unknown; meta: Meta };
  if (families.size > 0) {
    out.meta.notes = { condition: [CONDITION], purpose: [PURPOSE] };
    if (source === "known") return { ...body, meta: { ...body.meta, notes: out.meta.notes } };
    out.meta.attribution = out.meta.attribution!.map((a) => ({ ...a, publisher: "Erfundenes Werk GmbH", text: CREDIT, licence: "Musterlizenz 9", licenceUrl: "https://licences.example/9" }));
  }
  return out;
}

describe("a source the server has never heard of", () => {
  for (const c of TOOL_CASES) for (const language of LANGUAGES) {
    it(`${c.tool} (${language}): answers as for a known one, credits it and shows its notes word for word`, async () => {
      const ask = async () => {
        const { client, close } = await connect();
        try {
          return await client.callTool({ name: c.tool, arguments: { ...c.args, language } });
        } finally {
          await close();
        }
      };
      const serve = (source: "known" | "new") => mockServer.use(...OPS.filter((o) => !o.proposed && (o.example as { meta?: unknown } | undefined)?.meta !== undefined && o.operationId !== "listStations" && o.operationId !== "resolvePlace")
        .map((o) => handlerFor(o.operationId, () => HttpResponse.json(invented(o.operationId, source), { status: o.status }))));
      serve("known");
      const known = await ask();
      serve("new");
      const r = await ask();
      expect(r.isError ?? false, textOf(r)).toBe(known.isError ?? false);
      // Nothing is dropped: as many lines of the answer's own words as from the known source.
      const own = (x: unknown) => textOf(x).split("\n\n")[0]!.split("\n").length;
      expect(own(r)).toBe(own(known));
      // A new watch shows no provider's data and the sharing example lists no bike: neither credits one.
      if (c.tool === "watch_situation" || c.tool === "find_sharing") return;
      expect((r._meta as { attribution: string }).attribution).toContain(CREDIT);
      expect(textOf(r)).toContain(CREDIT);
      expect(textOf(r)).toContain(CONDITION);
      expect(textOf(r)).toContain(PURPOSE);
      expect(JSON.stringify(r._meta)).toContain("zz_invented_");
    });
  }
});

describe("the API's list of sources", () => {
  const row = (family: string) => ({ family, attribution: `${family}: X` });
  const api = (over: Record<string, unknown> = {}) => new ApiClient({ baseUrl: "http://127.0.0.1", key: "k", ...over });
  const serve = (families: string[]) => mockServer.use(handlerFor("listSources", () => HttpResponse.json({ data: families.map(row), meta: exampleOf("listSources").meta })));
  const names = async (a: ApiClient) => (await sourceList(a))?.map((r) => r.family);
  const clock = () => {
    let t = 1e6;
    vi.spyOn(performance, "now").mockImplementation(() => t);
    return (ms: number) => { t += ms; };
  };
  const settled = () => new Promise((r) => setTimeout(r, 50));

  it("is read once, kept, and read again when due: a new source is there without a restart", async () => {
    const pass = clock();
    const a = api();
    serve(["one"]);
    expect(await Promise.all([names(a), names(a)])).toEqual([["one"], ["one"]]);
    expect(calls).toHaveLength(1);
    serve(["one", "two"]);
    pass(SOURCES_REFRESH_S * 1000 - 1);
    expect(await names(a)).toEqual(["one"]);
    await settled();
    expect(calls).toHaveLength(1);
    pass(1);
    expect(await names(a)).toEqual(["one"]); // answered at once, the read runs behind it
    await settled();
    expect(await names(a)).toEqual(["one", "two"]);
    expect(calls).toHaveLength(2);
  });
  it("keeps the last good one when a refresh fails or answers none, and does not ask again at once", async () => {
    const pass = clock();
    const a = api({ sourcesRefreshS: 10 });
    serve(["one"]);
    await names(a);
    for (const bad of [() => problem(503, "overloaded"), () => HttpResponse.json({ data: [], meta: exampleOf("listSources").meta })]) {
      mockServer.use(handlerFor("listSources", bad));
      pass(SOURCES_RETRY_MS);
      const n = calls.length;
      expect(await names(a)).toEqual(["one"]);
      await settled();
      const asked = calls.length;
      expect(asked).toBeGreaterThan(n);
      pass(SOURCES_RETRY_MS - 1);
      expect(await names(a)).toEqual(["one"]);
      await settled();
      expect(calls).toHaveLength(asked);
    }
    serve(["two"]);
    pass(1);
    await names(a);
    await settled();
    expect(await names(a)).toEqual(["two"]);
  });
  const meta = exampleOf("listSources").meta;
  const MALFORMED: [string, unknown, RegExp][] = [
    ["{}", {}, /not a list/u], ["null", null, /not a list/u], ["a row without its family", [{ attribution: "Bikesharing: X" }], /row 1 of 1/u],
    ["a row that is null", [null], /row 1 of 1/u], ["a mixed list", [row("two"), { ...row("three"), attribution: 7 }, row("four")], /row 2 of 3/u], ["an empty family", [row("two"), row(" ")], /row 2 of 2/u],
  ];
  it.each(MALFORMED)("a malformed one never replaces the last good one, and is logged: %s", async (_, data, why) => {
    const warned = vi.spyOn(log, "warn").mockImplementation(() => undefined);
    const pass = clock();
    const a = api();
    serve(["one"]);
    await names(a);
    mockServer.use(handlerFor("listSources", () => HttpResponse.json({ data, meta })));
    pass(SOURCES_REFRESH_S * 1000);
    await names(a);
    await settled();
    expect(await names(a)).toEqual(["one"]);
    expect(warned.mock.calls.map((c) => c[0])).toEqual([{ error: expect.stringMatching(why), held: 1 }]);
  });
  it.each(MALFORMED)("nor does it break an answer that names the sources, no bike near or no lorry park: %s", async (_, data) => {
    mockServer.use(handlerFor("listSources", () => HttpResponse.json({ data, meta })),
      ...["listSharingOptions", "listParkingOptions"].map((op) => handlerFor(op, () => {
        const e = exampleOf<{ data: Record<string, unknown>; meta: Meta }>(op);
        const none = Array.isArray(e.data) ? [] : Object.fromEntries(Object.entries(e.data).map(([k, v]) => [k, Array.isArray(v) ? [] : v]));
        return HttpResponse.json({ data: none, meta: { ...e.meta, attribution: [], freshness: [{ family: "zz_lorry", asOf: "2026-03-30T00:00:00Z" }] } });
      })));
    const { client, close } = await connect();
    try {
      for (const [name, args] of [["find_sharing", {}], ["find_parking", { kind: "truck" }]] as const) {
        const r = await client.callTool({ name, arguments: { lat: 52.52, lon: 13.405, language: "de", ...args } });
        expect(r.isError ?? false, textOf(r)).toBe(false);
        expect(textOf(r)).not.toMatch(/undefined|null/u);
      }
      expect(calls.some((c) => c.operationId === "listSources")).toBe(true);
    } finally {
      await close();
    }
  });
  it("is undefined while it was never read", async () => {
    mockServer.use(handlerFor("listSources", () => problem(503, "overloaded")));
    expect(await sourceList(api())).toBeUndefined();
  });
  it("VIAFREI_SOURCES_REFRESH_S is a whole number of seconds from 10 to 86400, or the server does not start", () => {
    const env = (v?: string) => ({ VIAFREI_API_KEY: "k", ...(v === undefined ? {} : { VIAFREI_SOURCES_REFRESH_S: v }) });
    expect(apiConfigFromEnv(env()).sourcesRefreshS).toBeUndefined();
    for (const v of ["10", "86400"]) expect(apiConfigFromEnv(env(v)).sourcesRefreshS).toBe(Number(v));
    for (const v of ["9", String(86_400 + 1), "1.5", "x", "-10"]) expect(() => apiConfigFromEnv(env(v)), v).toThrow(/VIAFREI_SOURCES_REFRESH_S/u);
  });
});

describe("what the API states of a source comes first", () => {
  const a = { family: "f", text: "Bikesharing: Muster GmbH (GBFS), CC0 1.0" };
  it("the register's id, the short name, the rule for its messages", () => {
    expect([registerIdOf(a), registerIdOf({ ...a, registerId: "reg" }), registerIdOf({ family: "dwd_warnings", registerId: "stated" })]).toEqual(["f", "reg", "stated"]);
    expect([shortNameOf("f", a), shortNameOf("f", { ...a, shortName: "Muster" }), shortNameOf("f", undefined), shortNameOf("f", { family: "f", text: "", publisher: "P" })]).toEqual(["Muster GmbH", "Muster", "f", "P"]);
    expect([unabridgedOnly("f"), unabridgedOnly("f", a), unabridgedOnly("f", { ...a, unabridged: true }), unabridgedOnly("f", { ...a, text: "Polizei X" }), unabridgedOnly("f", { ...a, text: "Polizei X", unabridged: false })]).toEqual([true, false, true, true, false]);
    expect(["A: B via C", "A: B | C", "B", "A: B, CC0", "A: B — C"].map(publisherIn)).toEqual(["B", "B", "B", "B", "B"]);
  });
  it("one call's credits are not another's", () => {
    withCredits(() => {
      noteCredits({ attribution: [a] } as never);
      expect(creditOf("f")).toBe(a);
      withCredits(() => expect(creditOf("f")).toBeUndefined());
    });
    expect(creditOf("f")).toBeUndefined();
  });
});

describe("the terms of an offer the server has never heard of", () => {
  const offer = {
    id: "new-terms", accept: "new-terms@1", providerTerms: "https://alpha.example/terms",
    texts: [
      { lang: "de", binding: true, heading: "Bedingungen des Erfundenen Werks.", body: "Nur für Reisende.", url: "https://alpha.example/terms#neu" },
      { lang: "en", binding: false, heading: "Terms of the Invented Works.", body: "For travellers only.", url: "https://alpha.example/en/terms#new" },
    ],
  } as unknown as TermsOffer;
  it("are asked in every language with the offer's own text, never with another source's", () => {
    expect(isSidOffer(offer)).toBe(false);
    const asked = LANGUAGES.map((l) => {
      const q = consentElicitation(offer, l);
      const t = l === "en" ? offer.texts[1]! : offer.texts[0]!;
      for (const x of [t.heading, t.body, t.url, offer.providerTerms]) expect(q.message).toContain(x);
      expect(q.message).not.toContain(SID_CONDITION_NOTE[l]);
      expect(offerName(offer, l)).toBe(t.heading.slice(0, -1));
      return JSON.stringify(q.requestedSchema) + q.message.split("\n\n").at(-1)!;
    });
    expect(new Set(asked).size).toBe(LANGUAGES.length);
    expect(conditionNoteOf({ ...offer, texts: [] }, "de")).toBe("new-terms\nhttps://alpha.example/terms");
  });
  it("are one question each: an answer to one offer says nothing of another", async () => {
    const c = new Consents(() => ({ elicitation: {} }));
    const sid = { ...offer, accept: "sid@1", providerTerms: SID_TERMS_URL.de } as TermsOffer;
    expect(isSidOffer(sid)).toBe(true);
    expect(await c.ask("de", async () => ({ action: "accept", content: { accept: true } }), sid)).toBe("accepted");
    expect(c.known(offer)).toBeUndefined();
    expect(await c.ask("de", async () => ({ action: "decline" }), offer)).toBe("declined");
    expect([c.known(sid), c.known(offer)]).toEqual(["accepted", "declined"]);
  });
});
