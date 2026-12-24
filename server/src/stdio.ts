import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { depsFromEnv } from "./deps.js";
import { createServer } from "./server.js";

// This process serves one person, who set its environment: VIAFREI_ACCEPT_TERMS is theirs. The HTTP server never reads it.
await createServer({ ...depsFromEnv(), acceptedTerms: process.env["VIAFREI_ACCEPT_TERMS"] }).connect(new StdioServerTransport());
