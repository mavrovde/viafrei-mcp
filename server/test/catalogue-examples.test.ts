/**
 * Every example the catalogue quotes works, or it is stated why none asks it (scripts/catalogue-examples.mjs). Here the
 * cases are held against the tools' schemas and the API's contract; scripts/probe-examples.mjs asks them of the real data.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadCatalogue } from "../src/catalogue.js";
// @ts-expect-error a script without types
import { CASES as LIST, REASONS, quotedIn, unheld } from "../scripts/catalogue-examples.mjs";
// @ts-expect-error a script without types
import { fault, probe } from "../scripts/probe-examples.mjs";
import { mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";

type Case = { tool: string; args: Record<string, unknown>; expect?: "question" | "refusal" };
type Quote = { argument: string; quote: string };
const CASES = LIST as readonly Case[];
const held = unheld as (catalogue: unknown, cases?: unknown, reasons?: unknown) => { missing: Quote[]; idle: Quote[]; empty: string[]; untried: Quote[] };
const run = probe as (cases: readonly Case[], ask: (tool: string, args: object) => Promise<object>, wait: () => Promise<void>) => Promise<{ failed: string[]; unanswered: string[]; gaveUp: boolean }>;
const words = (all: readonly Quote[]): string[] => all.map((x) => `${x.argument}: ${x.quote}`);

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

describe("the examples the catalogue quotes", () => {
  it("each has a case or a stated reason, and no reason is left over", () => {
    const { missing, idle, empty, untried } = held(loadCatalogue());
    expect(empty, "a reason says why, in a few words at least").toEqual([]);
    expect(words(untried), "a name is tried: give it a case, or a place in the short list").toEqual([]);
    expect(words(missing), "quoted in the catalogue: add a case, or the reason why none asks it").toEqual([]);
    expect(words(idle), "no longer quoted, or asked by a case").toEqual([]);
    expect((quotedIn as (c: unknown) => Quote[])(loadCatalogue()).length).toBeGreaterThan(150);
  });
  it("a new quote without either is found, wherever it stands and in whatever marks; a value or an argument of the tool's own schema is none", () => {
    const tool = (description: string, inputSchema: object) => ({ tools: [{ name: "find_x", description, inputSchema }] });
    const catalogue = tool("Ask “there”.", { properties: { place: { description: 'Such as "here", „dort“, "near" or "bus".' }, near: { anyOf: [{ items: { description: 'Like "deep"' } }] }, kind: { enum: ["bus"] } } });
    expect(words(held(catalogue, [], {}).missing)).toEqual(["(tool): there", "place: here", "place: dort", "near: deep"]);
    expect(words(held(catalogue, [{ tool: "find_x", args: { place: ["here", "there", "dort", "deep"] } }], {}).missing)).toEqual([]);
    // Another tool's case holds a quote only as the same argument.
    expect(words(held(catalogue, [{ tool: "find_y", args: { place: "here", stop: "dort" } }], { r: { near: ["deep", "gone"], place: ["here"] } }).missing)).toEqual(["(tool): there", "place: dort"]);
    expect(words(held(catalogue, [{ tool: "find_y", args: { place: "here" } }], { r: { near: ["deep", "gone"], place: ["here"] } }).idle)).toEqual(["near: gone", "place: here"]);
  });
  it("a reason says something, and is no way out for a name; a case holds a part of its value only where it says so", () => {
    const catalogue = { tools: [{ name: "find_x", description: "x", inputSchema: { properties: { place: { description: 'Like "central".' }, near: { description: 'Like "here".' } } } }] };
    const why = "a person's words, which the assistant turns into it";
    for (const none of ["", "  ", "no", "not needed", "- - - - - - -"]) expect(held(catalogue, [], { [none]: { near: ["here"] } }).empty).toEqual([none]);
    expect(held(catalogue, [], { [why]: { near: ["here"], place: ["central"] } })).toMatchObject({ missing: [], empty: [], untried: [{ argument: "place", quote: "central" }] });
    const asked = (holds?: string[]) => words(held(catalogue, [{ tool: "find_x", args: { place: "Köln central station" }, holds }], { [why]: { near: ["here"] } }).missing);
    expect([asked(), asked(["central"]), asked(["here"])]).toEqual([["place: central"], [], ["place: central"]]);
  });
  it("no case asks a fuel tool or accepts terms", () => {
    expect(CASES.filter((c) => c.tool.includes("fuel") || "accept_terms" in c.args)).toEqual([]);
    expect(Object.keys(REASONS as object).join()).toContain("a fuel question");
  });
  it("every case is one its tool's schema and the API's contract take, asked as the probe asks it", async () => {
    const { client, close } = await connect({ refreshWait: { totalMs: 0, pollMs: 1 } });
    let asked = 0, ended = 0;
    try {
      await run(CASES, async (name, args) => {
        const r = (await client.callTool({ name, arguments: args as Record<string, unknown> })) as CallToolResult;
        expect(textOf(r), `${name} ${JSON.stringify(args)}`).not.toMatch(/Input validation error|Invalid arguments|already has \d+ open watches/u);
        if (name === "stop_watch") { ended++; expect(r.isError ?? false, textOf(r)).toBe(false); } else asked++;
        return r;
      }, async () => undefined);
    } finally { await close(); }
    expect(asked).toBe(CASES.length);
    expect(ended).toBeGreaterThan(5);
  }, 60_000);
});

describe("the probe of a running server", () => {
  const says = (text: string, more: object = {}) => ({ content: [{ type: "text", text }], ...more });
  it("judges an answer by what the case expects", () => {
    const judge = (expectation: string | undefined, r: object): string | undefined => (fault as (c: object, r: object) => string | undefined)({ expect: expectation }, r);
    expect(judge(undefined, says("Near Köln (within 5 km):"))).toBeUndefined();
    for (const r of [says("no", { isError: true }), says("Which?", { structuredContent: { ambiguous: true } }), says("x", { structuredContent: { candidates: [] } }), says("x", { structuredContent: { found: 0 } }), says('"Neumarkt Köln" names a place, not one station or stop'), says("No places found. Searched within 10 km.")]) expect(judge(undefined, r)).toBeDefined();
    expect([judge("refusal", says("no", { isError: true })), judge("refusal", says("yes"))]).toEqual([undefined, expect.stringContaining("on purpose")]);
    expect([judge("question", says("Which?", { structuredContent: { ambiguous: true } })), judge("question", says("yes"))]).toEqual([undefined, expect.stringContaining("which one")]);
  });
  it("asks one after the other with a pause between, and gives back only what does not work", async () => {
    const steps: string[] = [];
    const { failed: lines } = await run([{ tool: "find_a", args: { q: "x" } }, { tool: "find_b", args: { q: "y" } }], async (tool, args) => { steps.push(`${tool} ${JSON.stringify(args)}`); return says(tool === "find_b" ? "I do not know y.\nmore" : "yes"); }, async () => { steps.push("wait"); });
    expect(steps).toEqual(['find_a {"q":"x","language":"en"}', "wait", 'find_b {"q":"y","language":"en"}']);
    expect(lines).toEqual(['find_b {"q":"y"}: nothing found: I do not know y.']);
    await expect(run([{ tool: "find_fuel_station", args: {} }], async () => says("yes"), async () => undefined)).rejects.toThrow("fuel tool");
    await expect(run([], async () => says("yes"), async () => undefined)).rejects.toThrow("no case");
  });
  it("goes on after a case without an answer and names it; several in a row are the server's fault", async () => {
    const asked: string[] = [];
    const answers = async (away: string, tool: string) => { asked.push(tool); return away.includes(tool) ? says("busy", { isError: true, _meta: { errorCode: { a: "unavailable", b: "limit_reached", c: "timeout" }[tool] ?? "unavailable" } }) : says(tool === "e" ? "I do not know it." : "yes"); };
    // Not even of a case refused on purpose does it say anything.
    const cases = ["a", "b", "c", "d", "a", "b", "c", "e"].map((tool) => ({ tool, args: {}, ...(tool === "b" ? { expect: "refusal" as const } : {}) }));
    expect(await run(cases, (tool) => answers("abc", tool), async () => undefined)).toEqual({
      failed: ["e {}: nothing found: I do not know it."], gaveUp: false,
      unanswered: ["unavailable", "limit_reached", "timeout", "unavailable", "limit_reached", "timeout"].map((code, i) => `${"abcabc"[i]} {}: no answer: ${code}: busy`),
    });
    asked.length = 0;
    const gone = await run(cases, (tool) => answers("abcd", tool), async () => undefined);
    expect([gone.gaveUp, gone.unanswered.length, asked.length]).toEqual([true, 4, 4]);
  });
});
