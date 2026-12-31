#!/usr/bin/env node
/**
 * Asks a running server every example its catalogue quotes, once each (catalogue-examples.mjs), and prints only those
 * that do not work. For after a deploy: the tests hold the same list against the API's contract, and only the real data
 * tells whether "Neumarkt Köln" is found.
 *
 *   node server/scripts/probe-examples.mjs [--endpoint URL] [--pace MS]
 *
 * Read-only and paced, one question at a time. A watch lives in the session and is ended at once. No fuel tool
 * is asked: its source allows only a consumer's own question.
 *
 *   exit 0  every example works      1  at least one does not
 *        2  could not check: the endpoint, the session, or examples without an answer (429, 503), each named
 */
import { fileURLToPath } from "node:url";
import { CASES } from "./catalogue-examples.mjs";

const FORBIDDEN = /fuel/u;
/** The first words of an answer that found nothing, or does not know, in the English every case is asked in. */
const NOTHING = /^(?:I do not (?:know|find)|I know no |No places? found|"[^"]*" names a (?:place, not|different)|I cannot say)|nothing within/u;

/** What is wrong with an answer; undefined where it is what the case expects. */
export function fault(c, result) {
  const text = result.content?.[0]?.text ?? "";
  const s = result.structuredContent ?? {};
  const question = s.ambiguous === true || Array.isArray(s.candidates);
  const expect = c.expect ?? "answer";
  if (expect === "refusal") return result.isError === true ? undefined : "answered, though it is refused on purpose";
  if (expect === "question") return question || result.isError === true ? undefined : "answered without the question which one is meant";
  if (result.isError === true) return "refused";
  if (question) return "a question back";
  return s.found === 0 || NOTHING.test(text) ? "nothing found" : undefined;
}

/** What an answer says that is none: the server is busy, its limit is reached or its data is away. It tells nothing of the example. */
const AWAY = ["limit_reached", "unavailable", "timeout"];

/** So many cases without an answer, one after the other, are the server's fault and not one question's. */
const AWAY_IN_A_ROW = 4;

/**
 * Asks the cases one after the other: the lines of those that do not work (`failed`), and of those the server gave no
 * answer to (`unanswered`), which says nothing of the example. After several of these in a row it is given up (`gaveUp`).
 */
export async function probe(cases, ask, wait) {
  const fuel = cases.filter((c) => FORBIDDEN.test(c.tool));
  if (cases.length === 0 || fuel.length > 0) throw new Error(cases.length === 0 ? "no case to ask" : `a fuel tool may not be asked by a check: ${fuel[0].tool}`);
  const failed = [], unanswered = [];
  let away = 0;
  for (const [i, c] of cases.entries()) {
    if (i > 0) await wait();
    const result = await ask(c.tool, { ...c.args, language: "en" });
    const first = (result.content?.[0]?.text ?? "").split("\n")[0].slice(0, 160);
    if (result.isError === true && AWAY.includes(result._meta?.errorCode)) {
      unanswered.push(`${c.tool} ${JSON.stringify(c.args)}: no answer: ${result._meta.errorCode}: ${first}`);
      if (++away === AWAY_IN_A_ROW) return { failed, unanswered, gaveUp: true };
      continue;
    }
    away = 0;
    const why = fault(c, result);
    // A session holds only so many watches: each is ended before the next.
    const uri = c.tool === "watch_situation" ? /viafrei:\/\/watch\/[\w-]+/u.exec(result.content?.[0]?.text ?? "")?.[0] : undefined;
    if (uri !== undefined) await ask("stop_watch", { uri, language: "en" });
    if (why !== undefined) failed.push(`${c.tool} ${JSON.stringify(c.args)}: ${why}: ${first}`);
  }
  return { failed, unanswered, gaveUp: false };
}

async function main(argv) {
  const value = (name, other) => { const i = argv.indexOf(name); return i < 0 ? other : argv[i + 1]; };
  const endpoint = value("--endpoint", "https://mcp.viafrei.de/mcp"), pace = Number(value("--pace", "1500"));
  if (!URL.canParse(endpoint) || !(pace >= 0)) { console.error("probe-examples: --endpoint takes a URL, --pace milliseconds"); return 2; }
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
  const client = new Client({ name: "probe-examples", version: "1" });
  const transport = new StreamableHTTPClientTransport(new URL(endpoint));
  try {
    await client.connect(transport);
    const { failed, unanswered, gaveUp } = await probe(CASES, (name, args) => client.callTool({ name, arguments: args }), () => new Promise((r) => { setTimeout(r, pace); }));
    for (const line of [...failed, ...unanswered]) console.log(line);
    console.error(`probe-examples: ${CASES.length} examples, ${client.getServerVersion()?.version}: ${failed.length} do not work, ${unanswered.length} without an answer${gaveUp ? `; given up after ${AWAY_IN_A_ROW} of these in a row` : ""}`);
    return gaveUp ? 2 : failed.length > 0 ? 1 : unanswered.length > 0 ? 2 : 0;
  } catch (err) {
    console.error(`probe-examples: could not check: ${err instanceof Error ? err.message : String(err)}`);
    return 2;
  } finally {
    await transport.terminateSession().catch(() => undefined);
    await client.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
