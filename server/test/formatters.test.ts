/** Formatters are made in one place and kept (src/formatters.ts says why); no other source makes one. */
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { collator, dateFormat, displayNames, formattersKept, MOST_KEPT, numberFormat, pluralRules, relativeTime } from "../src/formatters.js";
import { itReadsSources, sourceFiles, sourceText } from "./source-text.js";

/** What makes a formatter in a source: an Intl constructor or a method that makes one inside; Intl.Locale makes none. */
export function formatterMakers(text: string): string[] {
  const tree = ts.createSourceFile("x.ts", text, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (n: ts.Node): void => {
    // Any use of Intl as a value but Intl.Locale: `new Intl.X`, `Intl.X(…)`, `const { X } = Intl`.
    if (ts.isIdentifier(n) && n.text === "Intl" && !ts.isQualifiedName(n.parent) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name.text === "Locale")) found.push(n.parent.getText());
    if (ts.isPropertyAccessExpression(n) && /^toLocale(?:Date|Time)?String$/u.test(n.name.text)) found.push(n.getText());
    // Without a locale the comparison uses one the engine keeps.
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "localeCompare" && n.arguments.length > 1) found.push(n.getText());
    ts.forEachChild(n, visit);
  };
  visit(tree);
  return found;
}

describe("the formatters", () => {
  it("one for each kind, locale and set of options", () => {
    const day = { day: "2-digit" } as const;
    expect(dateFormat("de-DE", day)).toBe(dateFormat("de-DE", { day: "2-digit" }));
    expect(dateFormat("de-DE", day)).not.toBe(dateFormat("en-GB", day));
    expect(dateFormat("de-DE", day)).not.toBe(dateFormat("de-DE", { day: "numeric" }));
    expect(numberFormat("de-DE")).toBe(numberFormat("de-DE"));
    expect(numberFormat("de-DE").format(1234.5)).toBe("1.234,5");
    expect(numberFormat("de-DE", { maximumFractionDigits: 0 }).format(1234.4)).toBe("1.234");
    expect(relativeTime("en-GB", { numeric: "auto" }).format(-1, "day")).toBe("yesterday");
    expect(relativeTime("en-GB").format(-1, "day")).toBe("1 day ago");
    expect(pluralRules("ru").select(3)).toBe("few");
    expect(displayNames("de", { type: "region" }).of("FR")).toBe("Frankreich");
    expect(["10", "9"].sort(collator("de", { numeric: true }).compare)).toEqual(["9", "10"]);
    expect(["ä", "z", "a"].sort(collator("de").compare)).toEqual(["a", "ä", "z"]);
    expect(dateFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit" }).resolvedOptions().timeZone).toBe("Europe/Berlin");
  });
  it("a value from outside cannot grow the list without end: the oldest go", () => {
    const first = numberFormat("en-GB", { minimumIntegerDigits: 1, maximumFractionDigits: 20 });
    for (let i = 0; i < MOST_KEPT + 10; i++) numberFormat("en-GB", { minimumIntegerDigits: 1 + (i % 20), maximumFractionDigits: Math.floor(i / 20) });
    expect(formattersKept()).toBe(MOST_KEPT);
    expect(numberFormat("en-GB", { minimumIntegerDigits: 1, maximumFractionDigits: 20 })).not.toBe(first);
    expect(formattersKept()).toBe(MOST_KEPT);
  });
  itReadsSources("no other source makes one", () => {
    const found = sourceFiles().filter((f) => f !== "src/formatters.ts").flatMap((f) => formatterMakers(sourceText(f)).map((x) => `${f}: ${x}`));
    expect(found).toEqual([]);
    expect(formatterMakers(sourceText("src/formatters.ts")).length).toBeGreaterThanOrEqual(6);
  });
  it("a planted one is found, a type or a locale is none", () => {
    for (const x of ["new Intl.DateTimeFormat('de')", "Intl.NumberFormat('de')", "const { NumberFormat } = Intl", "n.toLocaleString('de')", "d.toLocaleDateString()", "d.toLocaleTimeString()", "a.localeCompare(b, 'de')"]) expect(formatterMakers(x), x).toHaveLength(1);
    for (const x of ["type P = Intl.LDMLPluralRule", "new Intl.Locale('de').region", "a.localeCompare(b)", "s.toLocaleLowerCase('de')"]) expect(formatterMakers(x), x).toEqual([]);
  });
});
