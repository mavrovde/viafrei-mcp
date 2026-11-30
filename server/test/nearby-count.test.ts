/**
 * find_nearby says how many of how many (mcp #294 A1, A2; prod re-read 2026-11-30 on 2.8.2, Q68 "Apotheken bei Köln
 * Hbf": the nearest listed, nearest first, and no "N of M"). The count is the API's NeedBlock.total (2.1.1).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { needHead } from "../src/tools/nearby.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

async function call(args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name: "find_nearby", arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}
const at = { lat: 50.943, lon: 6.959 };
const p = (name: string, kind: string, distanceM: number) => ({ name, kind, street: null, houseNo: null, location: at, distanceM, sourceFamily: "osm" });
function needs(blocks: Record<string, unknown>[]) {
  const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listNearby");
  mockServer.use(handlerFor("listNearby", () => HttpResponse.json({ ...ex, data: { needs: blocks } })));
}

describe("an everyday need's head (#294 A1)", () => {
  it("the nearest N of M where the API counts more than it lists", () => {
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2, 3, 4, 5], total: 32 }, "en")).toBe("within 2.0 km, the nearest 5 of 32");
    expect(needHead({ radiusM: 5000, widened: true, places: [1, 2, 3], total: 4 }, "de")).toBe("wenige in der Nähe, Umkreis 5,0 km, die nächsten 3 von 4");
  });
  it("edges: all listed, one, a total the API does not send, a total below the list", () => {
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2], total: 2 }, "en")).toBe("within 2.0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1], total: 1 }, "de")).toBe("Umkreis 2,0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2] }, "en")).toBe("within 2.0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2], total: 1 }, "en")).toBe("within 2.0 km");
  });
});

describe("find_nearby health at Köln Hbf (round Q68)", () => {
  it("nearest first, equal distances in the API's order, and how many of how many", async () => {
    needs([{ need: "health", radiusM: 2000, widened: false, total: 32, places: [
      p("Dom Apotheke", "amenity=pharmacy", 200), p("Apotheke im Hauptbahnhof", "amenity=pharmacy", 100), p("Zahnarztpraxis Am Dom", "amenity=dentist", 200),
      p("Internistische Hausarztpraxis am Dom", "amenity=doctors", 200), p("Praxis Komödienstraße", "amenity=doctors", 300),
    ] }]);
    const line = textOf(await call({ ...at, categories: ["health"], language: "en" })).split("\n")[1]!;
    expect(line).toMatch(/^- health \(within 2\.0 km, the nearest 5 of 32\): Apotheke im Hauptbahnhof \(pharmacy, 0\.1 km\); Dom Apotheke \(pharmacy, 0\.2 km\); Zahnarztpraxis Am Dom \(dentist, 0\.2 km\); /u);
  });
  it("none within: nothing, never a count", async () => {
    needs([{ need: "health", radiusM: 5000, widened: true, total: 0, places: [] }]);
    expect(textOf(await call({ ...at, categories: ["health"], language: "de" })).split("\n")[1]).toBe("- Gesundheit: nichts im Umkreis von 5,0 km in den OpenStreetMap-Daten");
  });
});
