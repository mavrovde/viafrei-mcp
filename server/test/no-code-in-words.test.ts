/**
 * No answer says code. Five languages of the board's platform read `(rails ? "путь" : "посадочная площадка") 7`: an
 * expression written into a template without its `${}` is text, and the compiler has nothing against it. Every text of
 * the source is searched, so a word no fixture reaches is found too, and then every tool's answer.
 */
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type * as T from "../src/api/types.js";
import { exampleOf, handlerFor, mockServer, speaking } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { TOOL_CASES } from "./tool-cases.js";
import { LANGUAGES } from "../src/presentation.js";

/** A choice between two texts, a comparison, an arrow, a call of a text's or a list's method, or our own `pick`. */
const CODE = /\? *["'`(][^?]*["'`)] *:|[=!]==|=>|\.(?:map|join|filter|slice|replace|toFixed|toString)\(|\bpick\(/u;

/** The literal parts of every string and template of a source file, with their lines; a comment is none. */
function texts(file: string, source: string): { line: number; text: string }[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const out: { line: number; text: string }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n)) out.push({ line: tree.getLineAndCharacterOfPosition(n.getStart()).line + 1, text: n.text });
    ts.forEachChild(n, visit);
  };
  visit(tree);
  return out;
}

describe("no answer says code", () => {
  beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
  afterAll(() => mockServer.close());

  it("the search finds an expression left in a text, and passes a filled one", () => {
    const found = (source: string): boolean => texts("x.ts", source).some((t) => CODE.test(t.text));
    expect(found('const a = `(rails ? "путь" : "площадка")`;')).toBe(true);
    expect(found('const a = `${n} (n === 1 ? "a" : "b") ${m}`;')).toBe(true);
    expect(found('const a = "x.toFixed(1)";')).toBe(true);
    expect(found('// (rails ? "a" : "b")\nconst a = `${rails ? "путь" : "площадка"} – Wohin? "Köln"`;')).toBe(false);
  });

  it("no text of the source holds an expression", () => {
    const root = new URL("../src/", import.meta.url);
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && f !== "content/home-page.ts");
    expect(files.length).toBeGreaterThan(50);
    expect(files.flatMap((f) => texts(f, readFileSync(new URL(f, root), "utf8")).filter((t) => CODE.test(t.text)).map((t) => `${f}:${t.line} ${t.text.slice(0, 120)}`))).toEqual([]);
  });

  it.each(LANGUAGES)("nor does the answer of any tool (%s)", async (language) => {
    // The contract's example board is empty: a train and a bus, each with its platform.
    const board = exampleOf<{ data: T.Board }>("listStationDepartures");
    const departures = [["rail", "7"], ["bus", "C"]].map(([mode, platform]) => ({
      line: "X7", category: null, destination: "Köln", plannedAt: "2026-03-30T00:20:00Z", expectedAt: null, delayMin: null, platform, plannedPlatform: platform, platformChanged: false, cancelled: false, mode,
    }));
    mockServer.use(handlerFor("listStationDepartures", () => HttpResponse.json({ ...board, data: { ...board.data, departures } })), ...speaking());
    const { client, close } = await connect({ refreshWait: { totalMs: 50, pollMs: 5 } });
    try {
      for (const c of TOOL_CASES) {
        const r = await client.callTool({ name: c.tool, arguments: { ...c.args, language } });
        const said = textOf(r);
        // A refusal holds none of the tool's words: every tool answers here.
        expect(r.isError, `${c.tool}: ${said}`).toBeFalsy();
        expect(said, c.tool).not.toMatch(CODE);
      }
    } finally {
      await close();
    }
  });
});
