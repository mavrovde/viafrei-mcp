/**
 * The one way a test reads a file under src/ (source-text.test.ts refuses another). Stryker mutates the sources in
 * place, so in a mutation run a source on the disk is instrumented code and says nothing of the source as written: a
 * test that reads it fails Stryker's first run, and with it the release. A case that reads one is an `itReadsSources`,
 * which a mutation run leaves out; the other cases of its file stay and judge mutants.
 */
import { readFileSync, readdirSync } from "node:fs";
import { it } from "vitest";
// @ts-expect-error a script without types
import { inScope } from "../scripts/mutation-files.mjs";

const SERVER = new URL("../", import.meta.url);

/** `it` for a case that calls sourceText: left out where only vitest.stryker.config.ts says so. */
export const itReadsSources = it.skipIf(process.env["SOURCES_INSTRUMENTED"] === "1");

/** Every TypeScript source, relative to server/ (`src/…`), sorted. */
export const sourceFiles = (): string[] =>
  readdirSync(new URL("src/", SERVER), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts")).map((f) => `src/${f.split("\\").join("/")}`).sort();

/** A file under src/ as it is written, by its path relative to server/. A generated or a content file is never mutated and may be read in any case. */
export function sourceText(name: string): string {
  const text = readFileSync(new URL(name, SERVER), "utf8");
  if ((process.env["SOURCES_INSTRUMENTED"] === "1" && (inScope() as string[]).includes(name)) || /\bstryMutAct_/u.test(text)) {
    throw new Error(`${name} is instrumented by Stryker in this run, not the source as written: make the case that reads it an itReadsSources (test/source-text.ts)`);
  }
  return text;
}
