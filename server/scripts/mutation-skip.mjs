// The Stryker plugin that leaves out the lines another shard judges (cutStatement in scripts/mutation.mjs): every node
// that lies within them is ignored with this reason, and the gather drops those mutants. MUTATION_SKIP holds the ranges,
// file:start-end, a line each.
import { PluginKind, declareValuePlugin } from "@stryker-mutator/api/plugin";

export const SKIPPED = "judged by another shard";

/** An ignorer for the ranges: a node whose lines all lie in one of its file's. */
export function skipLines(ranges) {
  const read = ranges.map((r) => /^(.+):(\d+)-(\d+)$/.exec(r)).map((m) => ({ file: m[1], start: Number(m[2]), end: Number(m[3]) }));
  return {
    shouldIgnore(path) {
      if (read.length === 0) return undefined;
      const name = path.hub.file.opts.filename.split("\\").join("/");
      const { start, end } = path.node.loc;
      return read.some((r) => (name === r.file || name.endsWith(`/${r.file}`)) && start.line >= r.start && end.line <= r.end) ? SKIPPED : undefined;
    },
  };
}

export const strykerPlugins = [declareValuePlugin(PluginKind.Ignore, "skip-lines", skipLines((process.env.MUTATION_SKIP ?? "").split("\n").filter(Boolean)))];
