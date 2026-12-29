# Architecture

This repository holds two programs and the documents that describe them.

```
 AI assistant ──stdio──> bridge (src/, npm "viafrei") ──Streamable HTTP──┐
 AI assistant ──Streamable HTTP /mcp, or legacy /sse + /messages────────┤
                                                                        v
                                                      MCP server (server/)
                                                                        │ HTTPS, one read per answer part
                                                                        v
                                                         the ViaFrei API (viafrei-api)
```

## The bridge (`src/`)

A stdio relay to the hosted server, published to npm as `viafrei`. It forwards
MCP messages both ways and adds nothing to an answer. Its configuration, its
error messages and its packaging gates (`scripts/check-tarball.mjs`,
`scripts/check-leaks.mjs`) are here.

## The MCP server (`server/`)

- **Transports** (`server/src/app.ts`, `http.ts`, `stdio.ts`): Streamable HTTP
  at `/mcp`, the legacy HTTP+SSE pair at `/sse` + `/messages`, sharing one
  session map, and stdio. No third transport is added.
- **Catalogue** (`server/catalogue/catalogue.json`, a byte copy of the root
  `catalogue.json`): every tool's name, description, input schema and
  annotations, served as written. `server/src/validate.ts` checks each call
  against it before a handler runs.
- **Handlers** (`server/src/tools/`): each maps its arguments to the API
  operations it needs and renders the answer. `content[0].text` is a summary a
  person can have read aloud; `structuredContent` carries the figures; `_meta`
  carries the attribution, the licences, the data time (`asOf`, UTC) and, on a
  refusal, `errorCode` and `errorReason`. Times are said in Europe/Berlin.
- **API client** (`server/src/api/`): the operation table is generated from the
  API's OpenAPI contract (`server/test/fixtures/api-openapi.json`, pinned by
  `server/api.pin`). The server holds no database and calls no data provider;
  a live train board is asked of the API's refresher and read back from it.
- **Prompts and resources** (`server/src/prompts/`, `server/src/content/`).

The dependency direction is one way: the server depends on the API contract,
never the reverse. A wrong fact in an answer is either a rendering fault (fixed
here) or a data fault (an issue against the API).

## Tests and gates

- `server/`: unit tests on the API mocked from its contract's examples (MSW),
  end-to-end tests over Streamable HTTP against a mock of the same contract, and
  mutation testing in every release (`server/scripts/mutation.mjs`).
- Root: the bridge's tests, the packaging and leak gates, the catalogue, docs
  and version checks, each with its own self-test.
- No test calls a live provider.

## Releases

One version line for the bridge and the server. release-please writes each
release's CHANGELOG block; the tag runs the publish chain: the mutation run, the
run against the real API, npm with provenance, the signed container image
`ghcr.io/mavrovde/viafrei-mcp:<version>`, and the registry listings.

See [CONTRIBUTING.md](CONTRIBUTING.md) to run and test either program.
