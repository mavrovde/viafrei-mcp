// The files under mutation and the floor of a full run. Node alone: stryker.config.mjs reads them, and the repository's
// script tests read that where the server's packages are not installed (scripts/workflows.test.mjs).
import { readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The score of a full run, and the most a changed run is held to, in per cent. */
export const FLOOR = 70;
export const SERVER = resolve(fileURLToPath(new URL("..", import.meta.url)));
/** Generated files: pinned by their generator's --check, not mutated. */
export const GENERATED = ["src/api/operations.ts", "src/content/home-page.ts", "src/content/road-gap-towns.ts", "src/content/parking-gap-towns.ts"];

/** Every in-scope file, relative to server/, sorted. */
export function inScope(root = SERVER) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) out.push(relative(root, p).split("\\").join("/"));
    }
  };
  walk(join(root, "src"));
  return out.filter((f) => !GENERATED.includes(f)).sort();
}
