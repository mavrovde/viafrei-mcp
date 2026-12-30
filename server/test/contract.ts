/**
 * The contract fixture as a judge: whether a request is one the API's document allows (a parameter it needs, each value's
 * type, bounds, pattern and choice, the body), and whether an answer has the shape the document gives it. A unit test
 * whose request this refuses fails when it ends (api-mock.ts); the API and the end-to-end mock (Prism) refuse it outright.
 */
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import formats from "ajv-formats";

type Schema = { type?: string; items?: { type?: string } };
type Param = { $ref?: string; name?: string; in?: string; required?: boolean; schema?: Schema };
type Media = { schema?: object; example?: unknown; examples?: Record<string, { value: unknown }> };
type Operation = { operationId?: string; parameters?: Param[]; requestBody?: { content?: Record<string, Media> }; responses?: Record<string, { content?: Record<string, Media> }> };
export type Contract = { paths: Record<string, Record<string, unknown>>; components?: { parameters?: Record<string, Param> } };
export type Fault = { readonly parameter: string; readonly detail: string };

const pointer = (x: string): string => encodeURIComponent(x.replaceAll("~", "~0").replaceAll("/", "~1"));

export function judge(contract: Contract) {
  // A query's values are text; coerced, each is read as the type its schema names.
  const values = new Ajv2020({ strict: false, coerceTypes: true });
  const bodies = new Ajv2020({ strict: false, allErrors: true });
  for (const a of [values, bodies]) {
    formats.default(a);
    a.addSchema(contract, "contract");
  }
  const said = (a: Ajv2020, v: ValidateFunction): string => a.errorsText(v.errors, { dataVar: "" }).trim();
  const own = (p: Param): Param => (p.$ref === undefined ? p : contract.components!.parameters![p.$ref.split("/").pop()!]!);
  const operations = Object.entries(contract.paths).flatMap(([path, item]) => Object.entries(item).flatMap(([method, op]) => {
    const { operationId } = (op ?? {}) as Operation;
    return operationId === undefined ? [] : [{ path, method, operationId, op: op as Operation, shared: (item["parameters"] ?? []) as Param[] }];
  }));
  const compiled = new Map<string, ValidateFunction>();
  const once = (key: string, make: () => ValidateFunction): ValidateFunction => {
    const v = compiled.get(key) ?? make();
    compiled.set(key, v);
    return v;
  };

  return {
    /** What the contract refuses in a request of an operation; none for an allowed one. */
    request(operationId: string, query: URLSearchParams, path: Readonly<Record<string, unknown>>, body: unknown): Fault[] {
      const { path: at, method, op, shared } = operations.find((o) => o.operationId === operationId)!;
      const params = [...shared, ...(op.parameters ?? [])].map(own);
      const faults = params.flatMap((p): Fault[] => {
        const name = `${p.in}.${p.name}`;
        const given = p.in === "query" ? query.get(p.name!) : p.in === "path" ? path[p.name!] : undefined;
        if (given === undefined || given === null) return p.required === true && p.in !== "header" ? [{ parameter: name, detail: "required" }] : [];
        const v = once(`${operationId} ${name}`, () => values.compile({ type: "object", properties: { v: p.schema ?? {} } }));
        return v({ v: p.schema?.type === "array" ? String(given).split(",") : given }) ? [] : [{ parameter: name, detail: said(values, v) }];
      });
      if (op.requestBody === undefined) return faults;
      const v = once(`${operationId} body`, () => bodies.compile({ $ref: `contract#/paths/${pointer(at)}/${method}/requestBody/content/${pointer("application/json")}/schema` }));
      return v(body) ? faults : [...faults, { parameter: "body", detail: said(bodies, v) }];
    },
    /** Every example answer the contract gives, with what its own schema refuses in it. */
    examples(): { name: string; faults: string }[] {
      return operations.flatMap(({ path, method, operationId, op }) => Object.entries(op.responses ?? {}).flatMap(([status, response]) => Object.entries(response.content ?? {}).flatMap(([type, media]) => {
        if (media.schema === undefined) return [];
        const v = once(`${operationId} ${status} ${type}`, () => bodies.compile({ $ref: `contract#/paths/${pointer(path)}/${method}/responses/${status}/content/${pointer(type)}/schema` }));
        const named = media.example === undefined ? Object.entries(media.examples ?? {}).map(([k, e]) => [k, e.value] as const) : [["example", media.example] as const];
        return named.map(([k, value]) => ({ name: `${operationId} ${status} ${k}`, faults: v(value) ? "" : said(bodies, v) }));
      })));
    },
  };
}
