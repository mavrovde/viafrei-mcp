/** The MCP host's robots.txt: `/` and `/.well-known/` may be crawled; the MCP doors and the probes may not. */
export const ROBOTS_TXT = "User-agent: *\nAllow: /$\nAllow: /.well-known/\nDisallow: /mcp\nDisallow: /sse\nDisallow: /messages\nDisallow: /healthz\nDisallow: /readyz\n";
