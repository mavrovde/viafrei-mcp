#!/usr/bin/env node
// The part of an API contract no release has yet that the server already has words for: the operations named here with
// their 200 answers, and every schema these reach. test/next-contract.ts builds its answers from it, so the server is
// tested on them before they are released. Written once per coming release; when test/fixtures/api-closed-lists.json is of
// that release or a later one, the fixture is out of use (test/next-contract.test.ts says so and turns red).
//
//   node scripts/next-contract.mjs openapi.json X.Y.Z > test/fixtures/api-next.json   (api-later.json: the release after it)
import { readFileSync } from "node:fs";

const [, , file, release] = process.argv;
if (file === undefined || !/^\d+\.\d+\.\d+$/u.test(release ?? "")) throw new Error("next-contract.mjs OPENAPI.json X.Y.Z");
const contract = JSON.parse(readFileSync(file, "utf8"));
const OPERATIONS = ["listParkingOptions", "listMotorwayParking", "listNearby", "listPois", "listFuelOptions", "getFuelStation", "getStationPage", "listAddresses", "resolvePlace", "listPlaces", "listChargingOptions", "listMotorwayCarParks"];

const schemas = {};
const plain = (node) => {
  if (Array.isArray(node)) return node.map(plain);
  if (node === null || typeof node !== "object") return node;
  if (typeof node.$ref === "string") reach(node.$ref.split("/").pop());
  return Object.fromEntries(Object.entries(node).filter(([key, value]) => !(["description", "examples"].includes(key) && (typeof value === "string" || Array.isArray(value)))).map(([key, value]) => [key, plain(value)]));
};
function reach(name) {
  if (name in schemas) return;
  schemas[name] = null;
  schemas[name] = plain(contract.components.schemas[name]);
}
const answers = {};
for (const item of Object.values(contract.paths)) {
  for (const op of Object.values(item)) {
    if (!OPERATIONS.includes(op?.operationId)) continue;
    const { schema, examples } = op.responses["200"].content["application/json"];
    answers[op.operationId] = { schema: plain(schema), example: Object.values(examples)[0].value };
  }
}
const sorted = Object.fromEntries(Object.entries(schemas).sort(([a], [b]) => (a < b ? -1 : 1)));
console.log(JSON.stringify({ "x-source": { comment: "Answers of the coming release of the viafrei-api repository, from its api/openapi.json before the release, by scripts/next-contract.mjs.", release }, answers, components: { schemas: sorted } }, null, 1));
