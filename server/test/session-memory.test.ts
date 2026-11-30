/**
 * A session's server must not carry its own copy of the catalogue's input schemas: `createServer`
 * runs once per session and an idle session lives for its TTL, so a per-session copy (about 1.2 MB
 * each) let a few hundred sessions fill a 256 MiB container (exit 137, OOMKilled).
 */
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { ApiClient, apiConfigFromEnv } from "../src/api/client.js";
import { loadCatalogue } from "../src/catalogue.js";
import { createServer } from "../src/server.js";
import { inputCheck } from "../src/validate.js";
import { TEST_KEY } from "./harness.js";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;
const heap = (): number => { gc(); gc(); return process.memoryUsage().heapUsed; };

describe("per-session memory", () => {
  it("one tool list gets one input check, another list its own", () => {
    const tools = loadCatalogue().tools;
    expect(inputCheck(tools)).toBe(inputCheck(tools));
    const other = [...tools];
    expect(inputCheck(other)).not.toBe(inputCheck(tools));
    expect(inputCheck(other)("find_place", { query: 1 })?.isError).toBe(true);
  });

  it("a session's server holds well under 200 kB of heap of its own", () => {
    const deps = { api: new ApiClient(apiConfigFromEnv({ VIAFREI_API_URL: "http://127.0.0.1:9", VIAFREI_API_KEY: TEST_KEY })), catalogue: loadCatalogue() };
    createServer(deps);
    const n = 40;
    const held: unknown[] = [];
    const before = heap();
    for (let i = 0; i < n; i += 1) held.push(createServer(deps));
    const each = (heap() - before) / n;
    expect(held).toHaveLength(n);
    expect(each).toBeLessThan(200 * 1024);
  });
});
