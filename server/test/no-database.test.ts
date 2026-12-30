/** The server relies on the ViaFrei API only: no database driver, no SQL, no database word in its sources. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

const pkg = readFileSync(new URL("../package.json", import.meta.url), "utf8");
const SQL = /\b(SELECT\s+[\s\S]{1,200}?\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(TABLE|INDEX|VIEW))\b/;

describe("no database", () => {
  it("package.json names no database driver", () => {
    const deps = Object.keys({ ...JSON.parse(pkg).dependencies, ...JSON.parse(pkg).devDependencies });
    expect(deps.filter((d) => /^(pg|pg-.*|postgres|@types\/pg|mysql2?|sqlite3?|better-sqlite3)$/.test(d))).toEqual([]);
    expect(pkg).not.toMatch(/\bpostgres/i);
  });
  itReadsSources("no source imports pg or names postgres", () => {
    const sources = sourceFiles();
    expect(sources.length).toBeGreaterThan(10);
    for (const f of sources) {
      const s = sourceText(f);
      expect(s, f).not.toMatch(/from\s+["']pg["']|require\(["']pg["']\)|import\(["']pg["']\)/);
      expect(s, f).not.toMatch(/postgres/i);
    }
  });
  itReadsSources("no source carries a SQL statement", () => {
    for (const f of sourceFiles()) expect(sourceText(f), f).not.toMatch(SQL);
  });
});
