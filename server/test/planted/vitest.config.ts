import { defineConfig } from "vitest/config";
import base from "../../vitest.config";

// The suite's own settings, for the planted test alone.
export default defineConfig({ ...base, test: { ...base.test, include: ["test/planted/*.planted.ts"] } });
