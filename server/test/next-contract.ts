/**
 * Answers of the coming API release (fixtures/api-next.json, by scripts/next-contract.mjs): its own example, changed as
 * a test needs it and held to its schema, so no test rests on an answer the API could not give.
 */
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import formats from "ajv-formats";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError } from "../src/api/client.js";
import type { Language } from "../src/presentation.js";
import { HANDLERS } from "../src/tools/handlers.js";

type Schema = { enum?: unknown[]; items?: Schema; properties?: Record<string, Schema> };
export const NEXT = JSON.parse(readFileSync(new URL("./fixtures/api-next.json", import.meta.url), "utf8")) as {
  "x-source": { release: string }; answers: Record<string, { schema: object; example: Answer }>; components: { schemas: Record<string, Schema> };
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Answer = { data: any; meta: any };

const ajv = new Ajv2020({ strict: false, allErrors: true });
formats.default(ajv);
ajv.addSchema(NEXT, "next");

/** The example answer of an operation, changed by `change`. `beyond`: the change adds a value of a later release still, which no schema knows. */
export function answerOf(op: string, change: (a: Answer) => void = () => undefined, beyond = false): Answer {
  const { schema, example } = NEXT.answers[op]!;
  const answer = structuredClone(example);
  change(answer);
  const local = JSON.parse(JSON.stringify(schema).replaceAll("#/components/", "next#/components/")) as object;
  if (!beyond && !ajv.validate(local, answer)) throw new Error(`${op}: ${ajv.errorsText(ajv.errors)}`);
  return answer;
}

/** The values of a closed list, by schema and field. */
export function listOf(schema: string, field: string): string[] {
  const s = NEXT.components.schemas[schema]!.properties![field]!;
  return (s.enum ?? s.items!.enum!).filter((v): v is string => typeof v === "string");
}

export type Asked = { op: string; params: Record<string, unknown> };

/** A tool's answer over the given API answers, any other operation not offered; `takes`: the proposed parameters the API's document declares. */
export async function ask(tool: string, args: Record<string, unknown>, answers: Readonly<Record<string, Answer>>, language: Language = "en", takes: readonly string[] = []): Promise<{ text: string; lines: string[]; r: CallToolResult; asked: Asked[] }> {
  const asked: Asked[] = [];
  const get = async (op: string, params: Record<string, unknown>) => {
    asked.push({ op, params });
    if (answers[op] === undefined) throw new ApiError("not_offered", `${op} has no answer here`, 404);
    return answers[op];
  };
  const client = { get, config: {}, takes: async (op: string, p: string) => takes.includes(`${op}?${p}`) };
  const r = await HANDLERS[tool]!({ ...args, language }, { tool, language, api: { ...client, within: () => client } } as never);
  const text = (r.content[0] as { text: string }).text;
  return { text, lines: text.split("\n"), r, asked };
}
