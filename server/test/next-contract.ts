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
type Document = { "x-source": { release: string }; answers: Record<string, { schema: object; example: Answer }>; components: { schemas: Record<string, Schema> } };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Answer = { data: any; meta: any };

/** A coming contract, and its answers held to it. */
function contract(name: "next" | "later") {
  const document = JSON.parse(readFileSync(new URL(`./fixtures/api-${name}.json`, import.meta.url), "utf8")) as Document;
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  formats.default(ajv);
  ajv.addSchema(document, name);
  /** The example answer of an operation, changed by `change`. `beyond`: the change adds a value of a later release still, which no schema knows. */
  const answerOf = (op: string, change: (a: Answer) => void = () => undefined, beyond = false): Answer => {
    const { schema, example } = document.answers[op]!;
    const answer = structuredClone(example);
    change(answer);
    const local = JSON.parse(JSON.stringify(schema).replaceAll("#/components/", `${name}#/components/`)) as object;
    if (!beyond && !ajv.validate(local, answer)) throw new Error(`${op}: ${ajv.errorsText(ajv.errors)}`);
    return answer;
  };
  return { document, answerOf };
}
export const { document: NEXT, answerOf } = contract("next");
/** The release after it: what every kind of place states of itself. */
export const { document: LATER, answerOf: laterAnswerOf } = contract("later");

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
  const client = { get, config: {}, takes: async (op: string, p: string) => takes.includes(`${op}?${p}`), offers: async (op: string) => answers[op] !== undefined };
  const r = await HANDLERS[tool]!({ ...args, language }, { tool, language, api: { ...client, within: () => client } } as never);
  const text = (r.content[0] as { text: string }).text;
  return { text, lines: text.split("\n"), r, asked };
}
