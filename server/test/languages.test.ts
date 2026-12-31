/**
 * The seven answer languages (de en ru bg uk ro tr, the site's first seven):
 *   - every tool answers in each of the five further languages with the structure of its English answer
 *     (the same structured result, the same metadata, the same number of lines) in words of its own, the
 *     answer pinned for review;
 *   - every word table in the source carries all seven languages, none empty (a missing key is red here
 *     before it is an "undefined" read aloud);
 *   - no text is chosen by a two-way "German or else English" branch outside the helpers named below;
 *   - the catalogue offers the seven codes on every tool and the prompts accept them.
 * The API is asked in German for the five, but for the reads whose publishers' messages it has in every one of them
 * (MESSAGE_READS): those are asked in the answer's language; its legal texts stay verbatim.
 */
import ts from "typescript";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer, speaking } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";
import { TOOL_CASES } from "./tool-cases.js";
import { MESSAGE_READS } from "../src/api/client.js";
import { loadCatalogue } from "../src/catalogue.js";
import { LANGUAGES, apiLanguageOf, languageOf } from "../src/presentation.js";
import { normalisePromptArguments } from "../src/prompts/arguments.js";
import { answerIn, languageArg } from "../src/prompts/types.js";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

const FURTHER = ["ru", "bg", "uk", "ro", "tr"] as const;

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

/** The shape of a value: its keys and their shapes, an array by its length and items' shapes; leaves by type. */
function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape);
  if (v === null || typeof v !== "object") return v === null ? "null" : typeof v;
  return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, shape(x)]));
}

type Answer = { text: string; isError: boolean; structured: unknown; meta: unknown; langs: { op: string; lang: string }[] };

async function answer(tool: string, args: Record<string, unknown>): Promise<Answer> {
  calls.length = 0;
  // Its words for a point abroad are held here too.
  if (tool === "describe_location") mockServer.use(handlerFor("describeLocation", () => { const e = exampleOf<{ data: object }>("describeLocation"); return HttpResponse.json({ ...e, data: { ...e.data, mayLieOutsideGermany: true } }); }));
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: tool, arguments: args });
    return {
      text: textOf(r), isError: r.isError === true, structured: r.structuredContent, meta: r._meta,
      langs: calls.flatMap((c) => { const lang = c.url.searchParams.get("lang"); return lang === null ? [] : [{ op: c.operationId, lang }]; }),
    };
  } finally {
    await close();
  }
}

describe("the five further languages: every tool answers with the English answer's structure, in its own words", () => {
  // One clock for every answer, the fixtures' morning (Berlin), so a pinned answer's ages and windows hold on any day.
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T09:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  for (const c of TOOL_CASES) {
    for (const language of FURTHER) {
      it(`${c.tool} in ${language}`, async () => {
        const en = await answer(c.tool, { ...c.args, language: "en" });
        const de = await answer(c.tool, { ...c.args, language: "de" });
        const a = await answer(c.tool, { ...c.args, language });
        expect(a.isError, a.text).toBe(false);
        expect(shape(a.structured)).toEqual(shape(en.structured));
        expect(shape(a.meta)).toEqual(shape(en.meta));
        // find_speed_cameras: English adds the notice's German original under the API's (English) note; the five
        // read the API's note in German, so they have the German answer's lines, the original not repeated.
        expect(a.text.split("\n").length).toBe((c.tool === "find_speed_cameras" ? de : en).text.split("\n").length);
        expect(a.text).not.toBe(en.text);
        expect(a.text).not.toBe(de.text);
        expect(a.text).not.toMatch(/\bundefined\b|\bNaN\b|\[object Object\]/u);
        // The answer itself, pinned for review in its language (test/__snapshots__/languages/).
        await pinned("languages", a.text);
        // The API is asked in the language for the reads with messages in it, else in German, as a German answer asks it.
        expect(a.langs).toEqual(de.langs.map((c) => ({ ...c, lang: (MESSAGE_READS as ReadonlySet<string>).has(c.op) ? language : "de" })));
        // The licence lines are the API's own, verbatim: the same as in the German answer.
        expect((a.meta as { attribution?: string }).attribution).toBe((de.meta as { attribution?: string }).attribution);
        // The purpose and condition notes are legal text: verbatim, never translated, the German answer's own.
        type Notes = { purposeNote?: string; conditionNote?: string };
        expect((a.meta as Notes).purposeNote).toBe((de.meta as Notes).purposeNote);
        expect((a.meta as Notes).conditionNote).toBe((de.meta as Notes).conditionNote);
      });
    }
  }
});

describe("the notes of an answer whose reads are asked in two languages", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T09:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  for (const c of TOOL_CASES) {
    for (const language of LANGUAGES) {
      it(`${c.tool} in ${language}: a family's note once, the German one where a German read gives it`, async () => {
        mockServer.use(...speaking());
        const a = await answer(c.tool, { ...c.args, language });
        for (const note of ["purposeNote", "conditionNote"] as const) {
          const said = [...((a.meta as Record<string, string | undefined>)[note] ?? "").matchAll(/<([^>]+)> \w+ (auf Deutsch|in English)\./gu)];
          const families = said.map((m) => m[1]);
          expect(families, note).toEqual([...new Set(families)]);
          if (language === "de" || language === "en") expect(new Set(said.map((m) => m[2])).size, note).toBeLessThan(2);
        }
      });
    }
  }
});

describe("language codes", () => {
  it("are the seven, and only they are taken; anything else is German", () => {
    expect([...LANGUAGES]).toEqual(["de", "en", "ru", "bg", "uk", "ro", "tr"]);
    for (const l of LANGUAGES) expect(languageOf(l)).toBe(l);
    expect(languageOf("fr")).toBe("de");
    expect(languageOf(undefined)).toBe("de");
  });
  it("the API is asked in English for English, in German for the six others", () => {
    expect(LANGUAGES.map(apiLanguageOf)).toEqual(["de", "en", "de", "de", "de", "de", "de"]);
  });
  it("every catalogue tool offers the seven codes, German the default, and names each code in its description", () => {
    const tools = loadCatalogue().tools;
    expect(tools.length).toBeGreaterThan(0);
    for (const t of tools) {
      const p = (t.inputSchema.properties as Record<string, { enum?: string[]; default?: string; description?: string }>)["language"];
      expect(p?.enum, t.name).toEqual([...LANGUAGES]);
      expect(p?.default, t.name).toBe("de");
      for (const l of LANGUAGES) expect(p?.description, `${t.name} ${l}`).toContain(`"${l}"`);
    }
    for (const l of FURTHER) expect(loadCatalogue().instructions).toContain(`"${l}"`);
  });
  it("the prompts take the seven codes and their names, and tell the model to answer in that language", () => {
    expect(languageArg.language.unwrap().options).toEqual([...LANGUAGES]);
    const words: Record<string, string> = { russian: "ru", "български": "bg", "Українська": "uk", "română": "ro", "Türkçe": "tr", deutsch: "de", English: "en" };
    for (const [w, code] of Object.entries(words)) {
      expect(normalisePromptArguments(languageArg, { language: w }), w).toEqual({ language: code });
    }
    expect(answerIn("ru")).toContain("in Russian");
    expect(answerIn("ru")).toContain('language: "ru"');
    expect(answerIn("tr")).toContain("in Turkish");
    expect(answerIn("de")).toContain("in German");
    expect(answerIn("en")).toContain("in English");
  });
});

const keyOf = (p: ts.ObjectLiteralElementLike, src: ts.SourceFile): string | null =>
  (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name !== undefined
    ? p.name.getText(src).replace(/^["']|["']$/gu, "") : null;

/** Every object literal keyed by a language: one with `de` and `en` among its keys. */
export function languageTables(file: string, text: string): { at: string; missing: string[]; empty: string[] }[] {
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: { at: string; missing: string[]; empty: string[] }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isObjectLiteralExpression(n)) {
      const keys = new Map(n.properties.map((p) => [keyOf(p, src), p] as const));
      if (keys.has("de") && keys.has("en")) {
        const missing = LANGUAGES.filter((l) => !keys.has(l));
        const empty = LANGUAGES.filter((l) => {
          const p = keys.get(l);
          if (p === undefined || !ts.isPropertyAssignment(p)) return false;
          const v = p.initializer;
          return (ts.isStringLiteral(v) || ts.isNoSubstitutionTemplateLiteral(v)) && v.text === "";
        });
        if (missing.length > 0 || empty.length > 0) out.push({ at: `${file}:${src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1}`, missing, empty });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return out;
}

/**
 * Where a two-way branch is right, by its function: answerIn's other branch serves the six languages by their code;
 * recordAge has returned the five further languages (Intl.RelativeTimeFormat) before its German-or-English words.
 */
const TWO_WAY_ALLOWED: ReadonlySet<string> = new Set(["src/prompts/types.ts:answerIn", "src/tools/hydrogen.ts:recordAge"]);

/** The name of the function a node stands in, or "" at module level. */
function functionOf(n: ts.Node, src: ts.SourceFile): string {
  for (let p: ts.Node | undefined = n.parent; p !== undefined; p = p.parent) {
    if ((ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p)) && p.name !== undefined) return p.name.getText(src);
    if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && ts.isVariableDeclaration(p.parent)) return p.parent.name.getText(src);
  }
  return "";
}

/** A `language === "de" ? x : y` (or `!==`, or `"de" === language`, or `de ?`) whose branches are words: text chosen in two languages. */
export function twoWayTexts(file: string, text: string): string[] {
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: string[] = [];
  const isWords = (e: ts.Expression): boolean => {
    const x = ts.isParenthesizedExpression(e) ? e.expression : e;
    if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) return /\p{L}{2,}/u.test(x.text) && !(LANGUAGES as readonly string[]).includes(x.text);
    if (ts.isTemplateExpression(x)) return /\p{L}{2,}/u.test([x.head.text, ...x.templateSpans.map((s) => s.literal.text)].join(" "));
    return false;
  };
  const visit = (n: ts.Node): void => {
    if (ts.isConditionalExpression(n)) {
      const c = n.condition;
      const sides = ts.isBinaryExpression(c) ? [c.left.getText(src), c.right.getText(src)] : [];
      const op = ts.isBinaryExpression(c) ? c.operatorToken.kind : null;
      const onLanguage = (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken)
        && sides.some((s) => /(^|\.)language$/u.test(s)) && sides.some((s) => s === '"de"' || s === '"en"');
      const de = n.condition.getText(src) === "de" || n.condition.getText(src) === "!de";
      if ((onLanguage || de) && (isWords(n.whenTrue) || isWords(n.whenFalse)) && !TWO_WAY_ALLOWED.has(`${file}:${functionOf(n, src)}`)) {
        out.push(`${file}:${src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1}`);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return out;
}

describe("the source carries the seven languages", () => {
  const files = () => sourceFiles().map((file) => ({ file, text: sourceText(file) }));

  itReadsSources("reads the tools' sources", () => {
    expect(files().filter((f) => f.file.startsWith("src/tools/")).length).toBeGreaterThan(30);
  });
  itReadsSources("every table keyed by language has all seven keys, none of them empty", () => {
    expect(files().flatMap((f) => languageTables(f.file, f.text))).toEqual([]);
  });
  itReadsSources("no text is chosen German-or-English by a two-way branch", () => {
    expect(files().flatMap((f) => twoWayTexts(f.file, f.text))).toEqual([]);
  });
  it("a planted table without a key, or with an empty one, is refused; a full one passes", () => {
    const full = `const W = { de: "Ja", en: "Yes", ru: "Да", bg: "Да", uk: "Так", ro: "Da", tr: "Evet" };`;
    expect(languageTables("x.ts", full)).toEqual([]);
    expect(languageTables("x.ts", full.replace(`, tr: "Evet"`, ""))).toEqual([{ at: "x.ts:1", missing: ["tr"], empty: [] }]);
    expect(languageTables("x.ts", full.replace(`"Да", uk`, `"", uk`))).toEqual([{ at: "x.ts:1", missing: [], empty: ["bg"] }]);
    expect(languageTables("x.ts", `const L = { de: "a", gloss: "b" };`)).toEqual([]);
  });
  it("a planted two-way text branch is refused; a branch on non-words passes", () => {
    expect(twoWayTexts("x.ts", `const t = language === "de" ? "Ja" : "Yes";`)).toEqual(["x.ts:1"]);
    expect(twoWayTexts("x.ts", `const t = ctx.language !== "en" ? \`\${n} Stück\` : "pieces";`)).toEqual(["x.ts:1"]);
    expect(twoWayTexts("x.ts", `const t = de ? "Ja" : "Yes";`)).toEqual(["x.ts:1"]);
    expect(twoWayTexts("x.ts", `const t = language === "de" ? "," : ".";`)).toEqual([]);
    expect(twoWayTexts("x.ts", `const t = language === "en" ? "en" : "de";`)).toEqual([]);
    expect(twoWayTexts("src/prompts/types.ts", `function answerIn() { return language === "de" ? "German" : "other"; }`)).toEqual([]);
    expect(twoWayTexts("src/prompts/types.ts", `function other() { return language === "de" ? "German" : "other"; }`)).toEqual(["src/prompts/types.ts:1"]);
  });
});
