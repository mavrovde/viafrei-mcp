/**
 * Runs before every test file of a mutation run (vitest.stryker.config.ts), where the files of one mutant share a
 * worker: our own modules, of src/ and test/, are read anew for each file, so no file sees what another one left in
 * them. The libraries stay loaded, which is what makes the shared worker fast.
 */
import { vi } from "vitest";

vi.resetModules();
