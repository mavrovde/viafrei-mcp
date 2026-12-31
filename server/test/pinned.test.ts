/**
 * No snapshot is left without its test: pinned.ts holds the files of a group to the tests of the one file that pins it;
 * here, that every group has exactly one such file.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allPassed, unusedOf } from "./pinned.js";

describe("the pinned answers", () => {
  it("every group on the disk is pinned by one test file, and every group pinned is there", () => {
    const here = new URL("./", import.meta.url);
    const owners = readdirSync(here).filter((f) => f.endsWith(".test.ts") && f !== "pinned.test.ts")
      .flatMap((f) => [...new Set([...readFileSync(new URL(f, here), "utf8").matchAll(/\bpinned\("([a-z-]+)"/gu)].map((m) => m[1]!))]);
    expect([...owners].sort()).toEqual(readdirSync(new URL("./__snapshots__/", here)).sort());
  });
  it("a file no test pins is found, and only where every test ran and passed", () => {
    expect(unusedOf(["a.txt", "b.txt"], new Set(["a.txt"]))).toEqual(["b.txt"]);
    const test = (state?: string) => ({ mode: "run", ...(state === undefined ? {} : { result: { state } }) });
    expect([[test("pass")], [test("pass"), test("fail")], [test("pass"), test()], []].map((tasks) => allPassed({ mode: "run", tasks: [{ mode: "run", tasks }] }))).toEqual([true, false, false, true]);
  });
});
