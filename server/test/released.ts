/**
 * Answers of the API release the server is built on (fixtures/api-openapi.json): its own example, changed as a test needs
 * it and held to its schema, so no test rests on an answer the API could not give.
 */
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import formats from "ajv-formats";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError } from "../src/api/client.js";
import type { Language } from "../src/presentation.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { exampleOf, opById } from "./api-mock.js";

type Schema = { required?: string[]; enum?: unknown[]; items?: Schema; properties?: Record<string, Schema> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Answer = { data: any; meta: any };

export const RELEASED = JSON.parse(readFileSync(new URL("./fixtures/api-openapi.json", import.meta.url), "utf8")) as { components: { schemas: Record<string, Schema> } };
const ajv = new Ajv2020({ strict: false, allErrors: true });
formats.default(ajv);
ajv.addSchema({ components: RELEASED.components }, "released");

/** The example answer of an operation, changed by `change`. `beyond`: the change adds a value of a later release, which no schema knows. */
export function answerOf(op: string, change: (a: Answer) => void = () => undefined, beyond = false): Answer {
  const answer = exampleOf<Answer>(op);
  change(answer);
  const { schema } = (opById(op).responses["200"] as { content: Record<string, { schema: object }> }).content["application/json"]!;
  const local = JSON.parse(JSON.stringify(schema).replaceAll("#/components/", "released#/components/")) as object;
  if (!beyond && !ajv.validate(local, answer)) throw new Error(`${op}: ${ajv.errorsText(ajv.errors)}`);
  return answer;
}

/** The values of a closed list, by schema and field. */
export function listOf(schema: string, field: string): string[] {
  const s = RELEASED.components.schemas[schema]!.properties![field]!;
  return (s.enum ?? s.items!.enum!).filter((v): v is string => typeof v === "string");
}

export type Asked = { op: string; params: Record<string, unknown> };

/** A tool's answer over the given API answers, any other operation not offered. */
export async function ask(tool: string, args: Record<string, unknown>, answers: Readonly<Record<string, Answer>>, language: Language = "en"): Promise<{ text: string; lines: string[]; r: CallToolResult; asked: Asked[] }> {
  const asked: Asked[] = [];
  const get = async (op: string, params: Record<string, unknown>) => {
    asked.push({ op, params });
    if (answers[op] === undefined) throw new ApiError("not_offered", `${op} has no answer here`, 404);
    return answers[op];
  };
  const client = { get, config: {} };
  const r = await HANDLERS[tool]!({ ...args, language }, { tool, language, api: { ...client, within: () => client } } as never);
  const text = (r.content[0] as { text: string }).text;
  return { text, lines: text.split("\n"), r, asked };
}
