import { ApiClient, apiConfigFromEnv } from "./api/client.js";
import { loadCatalogue } from "./catalogue.js";
import { RefreshBudget } from "./refresh-budget.js";
import type { ServerDeps } from "./server.js";

/** The process's dependencies, from the environment: one API client, the catalogue, one fuel refresh budget. */
export function depsFromEnv(env: Record<string, string | undefined> = process.env): ServerDeps {
  return { api: new ApiClient(apiConfigFromEnv(env)), catalogue: loadCatalogue(), fuelAsks: new RefreshBudget() };
}
