import { existsSync, readdirSync } from "node:fs";
import { afterAll, expect } from "vitest";

const folder = (group: string): URL => new URL(`./__snapshots__/${group}/`, import.meta.url);
/** The files this test file has pinned, by group; a group belongs to one test file (pinned.test.ts). */
const used = new Map<string, Set<string>>();

/**
 * Pins a reviewed answer as a plain text file, test/__snapshots__/<group>/<test name>.txt (a value that is no
 * string as JSON), read in review like code. A changed answer fails the test until the file is updated
 * (`vitest -u`) and the diff reviewed.
 */
export async function pinned(group: string, value: unknown): Promise<void> {
  const name = expect.getState().currentTestName!.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  used.set(group, (used.get(group) ?? new Set()).add(`${name}.txt`));
  await expect(typeof value === "string" ? `${value}\n` : `${JSON.stringify(value, null, 2)}\n`).toMatchFileSnapshot(`./__snapshots__/${group}/${name}.txt`);
}

type Task = { readonly mode: string; readonly result?: { readonly state: string } | undefined; readonly tasks?: readonly Task[] };
/** Every test of a file ran and passed: only then a file nobody pinned is one of no test. */
export const allPassed = (task: Task): boolean => (task.tasks === undefined ? task.result?.state === "pass" : task.tasks.every(allPassed));
/** The files of a group that no test pinned. */
export const unusedOf = (held: readonly string[], pinnedNames: ReadonlySet<string>): string[] => held.filter((f) => !pinnedNames.has(f));

// A mutation run leaves cases out and shares this module between the files (vitest.stryker.config.ts).
if (process.env["SOURCES_INSTRUMENTED"] !== "1") {
  afterAll(({}, file) => {
    if (!allPassed(file as Task)) return;
    const unused = [...used].flatMap(([group, names]) => (existsSync(folder(group)) ? unusedOf(readdirSync(folder(group)), names).map((f) => `test/__snapshots__/${group}/${f}`) : []));
    if (unused.length > 0) throw new Error(`no test pins these files, delete them:\n${unused.join("\n")}`);
  });
}
