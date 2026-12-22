// SPDX-License-Identifier: MIT
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GULLYCORE_API_OPERATIONS, GullyCoreApiClient, GullyCoreApiError, createGullyCoreApi, gullyCoreApiPath } from "../src/api/index.js";
// @ts-expect-error a plain script, no types
import { OPENAPI, OUT, render } from "../scripts/generate-api.mjs";

const POOL = `0x${"22".repeat(32)}`;
const answer = (body: unknown, init?: ResponseInit) => new Response(typeof body === "string" ? body : JSON.stringify(body), init);
const client = (f: (url: string, init: RequestInit) => Promise<Response>, o = {}) => new GullyCoreApiClient({ fetch: f as typeof fetch, ...o });
const failure = async (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e as GullyCoreApiError);

describe("Gully Core API client", () => {
  /* The OpenAPI file lives in the app repo only; the public mirror has nothing to compare with. */
  it.skipIf(!existsSync(OPENAPI))("covers every read in the OpenAPI file", () => {
    const spec = JSON.parse(readFileSync(OPENAPI, "utf8"));
    expect(readFileSync(OUT, "utf8").replace(/\r\n/g, "\n")).toBe(render(spec));
    const reads = Object.values(spec.paths as Record<string, { get?: { operationId: string } }>).flatMap((m) => (m.get ? [m.get.operationId] : []));
    expect(Object.keys(GULLYCORE_API_OPERATIONS).sort()).toEqual(reads.sort());
  });

  it("builds paths and queries", () => {
    expect(gullyCoreApiPath("listPools", { chainId: 8453, limit: 20 })).toBe("/v1/chains/8453/pools?limit=20");
    expect(gullyCoreApiPath("getPoolCandles", { chainId: 8453, poolId: POOL, interval: "1h", from: 1, to: 2n, invert: true })).toBe(
      `/v1/chains/8453/pools/${POOL}/candles?interval=1h&from=1&to=2&invert=true`,
    );
    expect(gullyCoreApiPath("listChains")).toBe("/v1/chains");
  });

  it("keeps a path value and a query filter of the same name apart", () => {
    expect(gullyCoreApiPath("getWalletTransfers", { chainId: 56, address: "0xaa", addressFilter: "0xbb" } as never)).toBe("/v1/chains/56/wallets/0xaa/transfers?address=0xbb");
  });

  it("refuses missing, unknown and path-changing values", () => {
    expect(() => gullyCoreApiPath("listPools", {} as never)).toThrow(/needs chainId/);
    expect(() => gullyCoreApiPath("listPools", { chainId: 1, nope: 1 } as never)).toThrow(/does not take nope/);
    expect(() => gullyCoreApiPath("toString" as never)).toThrow(/unknown read/);
    expect(() => gullyCoreApiPath("getToken", { chainId: 1, address: ".." })).toThrow(/needs address/);
    expect(gullyCoreApiPath("getToken", { chainId: 1, address: "../x?y" })).toBe("/v1/chains/1/tokens/..%2Fx%3Fy");
  });

  it("returns the answer as sent, with the key in the header only", async () => {
    const body = { data: { items: [], total: 0 }, provenance: { chainId: 8453 } };
    let seen: [string, RequestInit] | undefined;
    const api = client(async (u, i) => ((seen = [u, i]), answer(body)), { apiKey: "k1" });
    expect(await api.get("listPools", { chainId: 8453 })).toEqual(body);
    expect(seen![0]).toBe("https://app.gullycore.xyz/v1/chains/8453/pools");
    expect((seen![1].headers as Record<string, string>)["X-API-Key"]).toBe("k1");
  });

  it("carries the API's error code and the wait time", async () => {
    const e = await failure(client(async () => answer({ error: { code: "RATE_LIMITED", message: "slow down" } }, { status: 429, headers: { "retry-after": "7" } })).get("listChains"));
    expect(e).toBeInstanceOf(GullyCoreApiError);
    expect([e!.code, e!.status, e!.retryAfterSec]).toEqual(["RATE_LIMITED", 429, 7]);
  });

  it("never turns a bad answer into an empty one", async () => {
    expect((await failure(client(async () => answer("<html>")).get("listChains")))!.code).toBe("BAD_RESPONSE");
    expect((await failure(client(async () => answer("bad gateway", { status: 502 })).get("listChains")))!.code).toBe("HTTP_502");
    expect((await failure(client(async () => Promise.reject(new Error("offline"))).get("listChains")))!.code).toBe("TRANSPORT");
  });

  it("times out, and lets the caller cancel", async () => {
    const hang = (_u: string, i: RequestInit) =>
      new Promise<Response>((_r, reject) => {
        const stop = () => reject(new DOMException("aborted", "AbortError"));
        if (i.signal!.aborted) stop();
        else i.signal!.addEventListener("abort", stop);
      });
    expect((await failure(client(hang, { timeoutMs: 5 }).get("listChains")))!.code).toBe("TIMEOUT");
    const ctl = new AbortController();
    ctl.abort();
    expect((await failure(client(hang).get("listChains", undefined, { signal: ctl.signal })))!.name).toBe("AbortError");
  });

  it("is https only", () => {
    expect(() => createGullyCoreApi({ baseUrl: "http://example.com" })).toThrow(/https/);
    expect(createGullyCoreApi({ baseUrl: "http://localhost:3000/" }).baseUrl).toBe("http://localhost:3000");
  });
});
