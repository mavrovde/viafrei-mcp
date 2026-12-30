#!/usr/bin/env node
// The closed lists in the answers the server reads, from the API's contract: every enum reachable from a 2xx answer of
// an operation in test/fixtures/api-requests.json, by schema and field ("ChargingPlace.price.basis").
// test/closed-lists.test.ts compares them with the values the server has words for, so a new value turns it red.
//
//   node scripts/closed-lists.mjs openapi.json RELEASE > test/fixtures/api-closed-lists.json
import { readFileSync } from "node:fs";

const [, , file, release] = process.argv;
if (file === undefined || !/^\d+\.\d+\.\d+$/u.test(release ?? "")) throw new Error("closed-lists.mjs OPENAPI.json X.Y.Z");
const contract = JSON.parse(readFileSync(file, "utf8"));
const asked = JSON.parse(readFileSync(new URL("../test/fixtures/api-requests.json", import.meta.url), "utf8"));
const ids = new Set(Object.values(asked.paths).flatMap((item) => Object.values(item).map((op) => op.operationId)));
const lists = {};
const seen = new Set();
function walk(node, at) {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, at));
  if (node === null || typeof node !== "object") return;
  if (typeof node.$ref === "string") {
    const name = node.$ref.split("/").pop();
    if (!seen.has(name)) {
      seen.add(name);
      walk(contract.components.schemas[name], name);
    }
    return;
  }
  if (Array.isArray(node.enum)) lists[at] = node.enum.filter((v) => typeof v === "string").sort();
  for (const [key, value] of Object.entries(node)) {
    if (key === "properties") for (const [field, schema] of Object.entries(value)) walk(schema, `${at}.${field}`);
    else if (!["enum", "example", "examples", "description"].includes(key)) walk(value, at);
  }
}
for (const item of Object.values(contract.paths)) {
  for (const op of Object.values(item)) {
    if (!ids.has(op?.operationId)) continue;
    for (const [status, response] of Object.entries(op.responses)) if (status.startsWith("2")) walk(response.content ?? {}, op.operationId);
  }
}
const sorted = Object.fromEntries(Object.entries(lists).sort(([a], [b]) => (a < b ? -1 : 1)));
console.log(JSON.stringify({ "x-source": { comment: `Every closed list in the answers the server reads, from the viafrei-api repository, api/openapi.json at the release tag v${release}, by scripts/closed-lists.mjs.`, release }, lists: sorted }, null, 1));
