/**
 * The contract fixtures hold what they say. The end-to-end mock (Prism with --errors) answers with the fixture's
 * examples and fails a call whose example its own schema refuses: found here, not only there. Every request of every
 * test over the mocked API is judged by the request side of the API release api.pin names (api-mock.ts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OPERATIONS } from "../src/api/operations.js";
import { judge, type Contract } from "./contract.js";

const read = (name: string): Contract & { "x-source": { comment: string } } => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8")) as never;
const REQUESTS = read("./fixtures/api-requests.json");

describe("the contract fixtures", () => {
  it("every example answer is one its own schema allows", () => {
    const examples = judge(read("./fixtures/api-openapi.json")).examples();
    expect(examples.length).toBeGreaterThan(50);
    expect(examples.filter((e) => e.faults !== "")).toEqual([]);
  });
  it("an example its schema refuses is found", () => {
    const spec = read("./fixtures/api-openapi.json");
    type Answer = { example?: { meta: Record<string, unknown> }; examples?: Record<string, { value: { meta: Record<string, unknown> } }> };
    const answer = (spec.paths["/v1/places/resolve"]!["get"] as { responses: Record<string, { content: Record<string, Answer> }> }).responses["200"]!.content["application/json"]!;
    (answer.example ?? Object.values(answer.examples!)[0]!.value).meta["warnings"] = [{ code: "not a code", detail: "x" }];
    expect(judge(spec).examples().filter((e) => e.faults !== "")).toEqual([{ name: expect.stringMatching(/^resolvePlace 200 /u), faults: expect.stringContaining("/meta/warnings/0/code") }]);
  });
  it("the request side is of the release api.pin names, and holds every operation the server asks", () => {
    const pin = /^api_version=(.+)$/mu.exec(readFileSync(new URL("../api.pin", import.meta.url), "utf8"))![1]!;
    expect(REQUESTS["x-source"].comment).toContain(`at the release tag v${pin},`);
    const held = Object.values(REQUESTS.paths).flatMap((item) => Object.values(item).map((op) => (op as { operationId: string }).operationId));
    expect(Object.keys(OPERATIONS).filter((id) => !held.includes(id))).toEqual([]);
  });
});

describe("a request judged by the contract", () => {
  const faults = (op: string, query: Record<string, string>, path = {}, body?: unknown): string[] => judge(REQUESTS).request(op, new URLSearchParams(query), path, body).map((f) => f.parameter);
  it("allowed: the text of a value read as the type its schema names, a list by its parts", () => {
    expect(faults("listStations", { q: "Köln", limit: "20", railway: "true", at: "50.9,6.9", radius_m: "1000" })).toEqual([]);
    expect(faults("getMotorwayConditions", { kinds: "closure,roadworks" }, { road: "A3" })).toEqual([]);
    expect(faults("createRefresh", {}, {}, { source: "train-board-de", subject: { eva: "8000207" } })).toEqual([]);
  });
  it("refused: a bound, a type, a choice, a pattern, a parameter or a body it needs", () => {
    expect(faults("listStations", { q: "K", limit: "100000", railway: "1", at: "here" }).sort()).toEqual(["query.at", "query.limit", "query.q", "query.railway"]);
    expect(faults("getMotorwayConditions", { kinds: "closure,parties" }, { road: "A3" })).toEqual(["query.kinds"]);
    expect(faults("resolvePlace", {})).toEqual(["query.q"]);
    expect(faults("createRefresh", {}, {}, { subject: {} })).toEqual(["body"]);
  });
});
