/** Only source-text.ts reads files under src/: why is said there. */
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

const READ = /^(?:readFile|readFileSync|readdir|readdirSync|createReadStream|open|openSync|opendir|opendirSync|glob|globSync)$/u;
/** A path that goes through a folder `src`; a longer text that only mentions one is none. */
const SRC = /^(?:[.\w-]*\/)*src(?:\/[\w./*-]*)?$/u;

/** The calls that read files, as `line: name`, in a test file that also names a path to src, outside its imports and what it asks sourceText for; `import.meta.glob` and a `?raw` import are reads by themselves. */
function readsOfSources(text: string): string[] {
  const tree = ts.createSourceFile("x.ts", text, ts.ScriptTarget.Latest, true);
  const calls: string[] = [];
  const always: string[] = [];
  let named = false;
  const at = (n: ts.Node, name: string): string => `${tree.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${name}`;
  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isImportTypeNode(n)) {
      if (/\?raw["']/u.test(n.getText())) always.push(at(n, "?raw"));
      return;
    }
    if (ts.isCallExpression(n)) {
      const callee = n.expression;
      const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText();
      if (callee.getText() === "import.meta.glob") always.push(at(n, "import.meta.glob"));
      else if (READ.test(name)) calls.push(at(n, name));
      if (name === "sourceText") return;
      if (callee.kind === ts.SyntaxKind.ImportKeyword || callee.getText().startsWith("vi.")) return n.arguments.slice(1).forEach(visit);
    }
    if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n)) && SRC.test(n.text)) named = true;
    ts.forEachChild(n, visit);
  };
  visit(tree);
  return [...always, ...(named ? calls : [])];
}

describe("a test reads the sources through source-text.ts alone", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("no other test file reads a file under src", () => {
    const root = new URL("./", import.meta.url);
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(90);
    const found = files.flatMap((f) => readsOfSources(readFileSync(new URL(f, root), "utf8")).map((r) => `${f}:${r}`));
    expect(found.filter((f) => !f.startsWith("source-text.ts:"))).toEqual([]);
    // The search is not blind: it finds the helper's own reads.
    expect(found.length).toBeGreaterThan(0);
  });
  it("a planted read is found, however the path is made", () => {
    expect(readsOfSources('const t = readFileSync(new URL("../src/env.ts", import.meta.url), "utf8");')).toEqual(["1: readFileSync"]);
    expect(readsOfSources('const dir = join(ROOT, "src");\nfor (const f of fs.readdirSync(dir)) f;')).toEqual(["2: readdirSync"]);
    expect(readsOfSources('await fs.promises.readFile(`${root}src/${name}`);')).toEqual(["1: readFile"]);
    expect(readsOfSources('const all = import.meta.glob("../x/*.ts");')).toEqual(["1: import.meta.glob"]);
    expect(readsOfSources('import text from "../src/env.ts?raw";')).toEqual(["1: ?raw"]);
  });
  it("a module of src imported, a fixture read, or a name of a source without a read is none", () => {
    expect(readsOfSources('import { x } from "../src/x.js";\nvi.mock("../src/y.js");\nawait import("../src/z.js");\nreadFileSync(new URL("./fixtures/a.json", import.meta.url));')).toEqual([]);
    expect(readsOfSources('sourceText("src/x.ts");\nreadFileSync(fixture);')).toEqual([]);
    expect(readsOfSources('tablesOf("src/x.ts", "const T = 1;");')).toEqual([]);
  });

  itReadsSources("a source is read as written, by its path from server/", () => {
    expect(sourceFiles().length).toBeGreaterThan(50);
    expect(sourceFiles().filter((f) => f.endsWith("/env.ts"))).toHaveLength(1);
    expect(sourceText("src/env.ts")).toContain("mcpEnvSchema");
  });
  it("in a mutation run a mutated source is refused in words, and a generated or a content file is read", () => {
    vi.stubEnv("SOURCES_INSTRUMENTED", "1");
    expect(() => sourceText("src/env.ts")).toThrow(/instrumented by Stryker.*itReadsSources/u);
    expect(sourceText("src/content/home-page.html")).toContain("<html");
    expect(sourceText("src/content/road-gap-towns.ts").length).toBeGreaterThan(100);
  });
});
