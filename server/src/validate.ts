/**
 * A call's arguments checked against its tool's inputSchema before any API read, answered as the
 * MCP SDK answers a zod tool schema it refuses: an isError result whose text is the protocol error
 * -32602, "Input validation error: Invalid arguments for tool <name>: <issue> at <path>", one issue
 * a line. The schema is the catalogue's own (the server's published contract), so a call the
 * catalogue refuses is refused here in the SDK's words, never forwarded for the API to word.
 *
 * One rewrite: a zod `datetime({ offset: true })` is published as format date-time AND its
 * pattern, and read back as two checks it would answer with two issues; the old server's one
 * check is the format, so the pattern zod emitted for it is dropped before the schema is read.
 *
 * One rewording: a published JSON Schema keeps a pattern but not the message the old server's zod
 * schema gave it, so a calendar day's pattern is refused in that message (find_roadworks_ahead's
 * `isoDate`), not as the bare regular expression.
 */
import { z } from "zod";
import { getParseErrorMessage } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { ErrorCode, McpError, type CallToolResult, type Tool } from "@modelcontextprotocol/sdk/types.js";
import { DATE_TIME_PATTERN } from "./catalogue.js";

function oneDateTimeCheck(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(oneDateTimeCheck);
  if (value === null || typeof value !== "object") return value;
  const o = value as Record<string, unknown>;
  const drop = o["format"] === "date-time" && o["pattern"] === DATE_TIME_PATTERN;
  return Object.fromEntries(Object.entries(o).filter(([k]) => !(drop && k === "pattern")).map(([k, v]) => [k, oneDateTimeCheck(v)]));
}

/**
 * The calendar-day pattern reworded in the old server's message for it (find_roadworks_ahead.schema.ts `isoDate`).
 * Both strings live in the function, not at module level, so they are no static mutants (STATIC_MAX, scripts/mutation.mjs).
 */
function issueText(issue: z.core.$ZodIssue): z.core.$ZodIssue {
  const dayPattern = "/^\\d{4}-\\d{2}-\\d{2}$/";
  return issue.code === "invalid_format" && issue.format === "regex" && "pattern" in issue && issue.pattern === dayPattern
    ? { ...issue, message: "a calendar date as YYYY-MM-DD, e.g. 2026-07-25" }
    : issue;
}

export type InputCheck = (name: string, args: Record<string, unknown>) => CallToolResult | null;

/**
 * The checks already built, by the tool list they were built from. Reading the catalogue's schemas
 * into zod costs about 1.2 MB of heap, and `createServer` runs once per session: built per call, every
 * open session held its own copy for its whole idle TTL, and a few hundred sessions filled a 256 MiB
 * container. The catalogue is read once per process, so its one tool list gets one check.
 */
const BUILT = new WeakMap<readonly Tool[], InputCheck>();

/** One validator per tool of the catalogue, built once per tool list; null means the arguments fit. */
export function inputCheck(tools: readonly Tool[]): InputCheck {
  const built = BUILT.get(tools);
  if (built !== undefined) return built;
  const check = buildInputCheck(tools);
  BUILT.set(tools, check);
  return check;
}

function buildInputCheck(tools: readonly Tool[]): InputCheck {
  const schemas = new Map(tools.map((t) => [t.name, z.fromJSONSchema(oneDateTimeCheck(t.inputSchema) as never)]));
  return (name, args) => {
    const parsed = schemas.get(name)?.safeParse(args);
    if (parsed === undefined || parsed.success) return null;
    const error = new McpError(ErrorCode.InvalidParams, `Input validation error: Invalid arguments for tool ${name}: ${getParseErrorMessage({ issues: parsed.error.issues.map(issueText) })}`);
    return { content: [{ type: "text", text: error.message }], isError: true };
  };
}
