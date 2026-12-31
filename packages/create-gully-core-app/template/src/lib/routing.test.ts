// SPDX-License-Identifier: MIT
import { describe, expect, it } from "vitest";

import { namedFillRouter } from "./routing";

const V1 = "0x1111111111111111111111111111111111111111" as const;
const V2 = "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa" as const;
const endpoint = { baseUrl: "https://router.example.com/v1/chains", fillRouter: V1, fillRouterV2: V2 };
const answer = (status: number, fillRouter?: string) => (async () => new Response(JSON.stringify({ data: { routers: { fillRouter } } }), { status })) as typeof fetch;

describe("the router whose fee the app shows", () => {
  it("is the one the API fills through on this chain, v1 or v2", async () => {
    expect(await namedFillRouter(endpoint, 8453, answer(200, V2.toLowerCase()))).toBe(V2);
    expect(await namedFillRouter(endpoint, 99901, answer(200, V1))).toBe(V1);
  });
  it("is never another contract, and none where the API does not serve the chain", async () => {
    expect(await namedFillRouter(endpoint, 8453, answer(200, "0x2222222222222222222222222222222222222222"))).toBeNull();
    expect(await namedFillRouter(endpoint, 1, answer(404))).toBeNull();
    await expect(namedFillRouter(endpoint, 8453, answer(503))).rejects.toThrow("503");
  });
});
