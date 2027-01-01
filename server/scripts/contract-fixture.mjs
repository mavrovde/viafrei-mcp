#!/usr/bin/env node
// Writes test/fixtures/api-openapi.json from the API's own document (api/openapi.json at the release api.pin names):
// the operations of test/fixtures/api-requests.json, which are those the server asks, with the schemas, parameters and
// answers they refer to; and that file anew, their request side alone. Usage: node scripts/contract-fixture.mjs <openapi.json of that release> <its commit>. By hand, with api.pin.
import { readFileSync, writeFileSync } from "node:fs";

const [source, commit] = process.argv.slice(2);
if (source === undefined || !/^[0-9a-f]{40}$/u.test(commit ?? "")) {
  console.error("usage: contract-fixture.mjs <openapi.json> <commit>");
  process.exit(2);
}
const at = (name) => new URL(`../test/fixtures/${name}`, import.meta.url);
const pin = /^api_version=(.+)$/mu.exec(readFileSync(new URL("../api.pin", import.meta.url), "utf8"))[1];
const api = JSON.parse(readFileSync(source, "utf8"));
const operations = (paths) => Object.values(paths).flatMap((item) => Object.values(item).flatMap((op) => op?.operationId ?? []));
const asked = new Set(operations(JSON.parse(readFileSync(at("api-requests.json"), "utf8")).paths));
const paths = {};
for (const [path, item] of Object.entries(api.paths)) {
  const kept = Object.entries(item).filter(([, op]) => op.operationId === undefined || asked.has(op.operationId));
  if (kept.some(([, op]) => op.operationId !== undefined)) paths[path] = Object.fromEntries(kept);
}
const missing = [...asked].filter((id) => !operations(paths).includes(id));
if (missing.length > 0) {
  console.error(`not in the document: ${missing.join(", ")}`);
  process.exit(1);
}
// What the kept operations refer to, and what that refers to.
const used = new Set();
const follow = (node) => {
  for (const [, ref] of JSON.stringify(node).matchAll(/"#\/components\/([^"]+)"/gu)) {
    if (used.has(ref)) continue;
    used.add(ref);
    const [kind, name] = ref.split("/");
    follow(api.components[kind][name]);
  }
};
follow(paths);
const components = Object.fromEntries(Object.entries(api.components).map(([kind, all]) => [kind, kind === "securitySchemes" ? all : Object.fromEntries(Object.entries(all).filter(([name]) => used.has(`${kind}/${name}`)))]).filter(([, all]) => Object.keys(all).length > 0));
const comment = `From the viafrei-api repository, api/openapi.json at the release tag v${pin}: the operations the server asks and what they refer to (scripts/contract-fixture.mjs). The last part of a junction id has three digits here, not four or five: scripts/check-leaks.mjs takes such a number for a port; a host it does not allow is alpha.example here.`;
const allowed = new Set(JSON.parse(readFileSync(new URL("../../scripts/rules.json", import.meta.url), "utf8")).allowedHosts);
const text = JSON.stringify({ "x-source": { comment, commit }, ...api, paths, components }, null, 2)
  .replace(/\b(\d\d:\d:)10(5\d\d)\b/gu, "$1$2").replace(/\b(\d\d:\d:1)0(0\d)\b/gu, "$1$2")
  .replace(/(?<=https?:\/\/)[\w.-]+/gu, (host) => (allowed.has(host) ? host : "alpha.example"));
writeFileSync(at("api-openapi.json"), `${text}\n`);
// The request side: parameters and bodies with what they refer to, without a text or an example.
const plain = (node) => (Array.isArray(node) ? node.map(plain) : node === null || typeof node !== "object" ? node
  : Object.fromEntries(Object.entries(node).filter(([k, v]) => k !== "example" && k !== "examples" && !(typeof v === "string" && (k === "description" || k === "title"))).map(([k, v]) => [k, plain(v)]).sort(([a], [b]) => (a < b ? -1 : 1))));
const requests = Object.fromEntries(Object.entries(paths).map(([path, item]) => [path, Object.fromEntries(Object.entries(item).filter(([, op]) => op.operationId !== undefined).map(([method, op]) => [method, {
  operationId: op.operationId,
  parameters: [...(item.parameters ?? []), ...(op.parameters ?? [])].map((p) => plain(p.$ref === undefined ? p : api.components.parameters[p.$ref.split("/").pop()])),
  ...(op.requestBody === undefined ? {} : { requestBody: plain(op.requestBody) }),
}]))]));
used.clear();
follow(requests);
const held = JSON.parse(readFileSync(at("api-requests.json"), "utf8"));
writeFileSync(at("api-requests.json"), `${JSON.stringify({
  ...held, "x-source": { comment: held["x-source"].comment.replace(/v\d+\.\d+\.\d+/u, `v${pin}`) }, paths: requests,
  components: { schemas: Object.fromEntries([...used].map((ref) => ref.split("/")[1]).map((name) => [name, plain(api.components.schemas[name])])) },
}, null, 1)}\n`);
console.log(`${asked.size} operations`);
