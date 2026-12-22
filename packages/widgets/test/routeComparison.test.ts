// SPDX-License-Identifier: MIT
/**
 * The venue comparison (`core/routed.ts` `parseRouteComparison`): read off a real `/quote` answer (Base, 0.01 ETH into
 * USDC, captured from the live router API on 2026-12-08), display only, and never a guessed row.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Address } from "viem";
import { describe, expect, it } from "vitest";

import { RouteCompare, rowInUse } from "../src/components/swap/RouteCompare.js";
import { compareFeeText, compareGapText, comparedVenueCount, fetchRoutedQuoteDetailed, parseRouteComparison, type RouteComparison, type RoutedQuote } from "../src/core/routed.js";
import live from "./fixtures/quote-8453-eth-usdc.json";

const FILL_ROUTER: Address = "0x7577aEcB9862a7a6022Dcf1D3a3623ED91EdD9c6";
const req = { chainId: 8453, tokenIn: "0x0000000000000000000000000000000000000000" as Address, tokenOut: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address, amountIn: 10_000_000_000_000_000n, slippageBps: 50 };
const NAMES = new Map([
  ["GULLYCORE_INFINITY_CL", "Gully Core CL"],
  ["GULLYCORE_INFINITY_BIN", "Gully Core Bin"],
  ["AERODROME_SLIPSTREAM", "Aerodrome Slipstream"],
  ["AERODROME_SLIPSTREAM_GV3", "Aerodrome Slipstream"],
  ["AERODROME_SLIPSTREAM_GC", "Aerodrome Slipstream"],
  ["UNISWAP_V3", "Uniswap v3"],
  ["PANCAKESWAP_V3", "PancakeSwap v3"],
  ["UNISWAP_V2", "Uniswap v2"],
]);
const data = live as unknown as Record<string, unknown>;
const parsed = (): RouteComparison => {
  const c = parseRouteComparison(req, data, NAMES);
  if (c === null) throw new Error("the live answer did not parse");
  return c;
};

describe("parseRouteComparison, on a live Base answer", () => {
  it("lists the chosen route first, then every alternative, best output first", () => {
    const c = parsed();
    expect(c.rows[0]!.chosen).toBe(true);
    expect(c.rows[0]!.venueId).toBe((data["route"] as { source: string }).source);
    expect(c.rows.filter((r) => r.chosen)).toHaveLength(1);
    expect(c.rows).toHaveLength(1 + (data["alternatives"] as unknown[]).length);
    const rest = c.rows.slice(1).map((r) => r.amountOut);
    expect([...rest].sort((a, b) => (b > a ? 1 : b < a ? -1 : 0))).toEqual(rest);
    expect(c.rows[0]!.amountOut).toBe(BigInt(data["amountOut"] as string));
  });

  it("carries the routing fee the API read (never a typed number) on routed rows", () => {
    const c = parsed();
    const bps = (data["protocolFee"] as { bps: number }).bps;
    for (const r of c.rows) {
      expect(r.core).toBe(false);
      expect(r.feeBps).toBe(bps);
    }
    expect(compareFeeText(c.rows[0]!)).toBe("0.15%");
  });

  it("names the sources that had nothing for the pair, once per venue name", () => {
    const c = parsed();
    expect(c.notQuoted.map((n) => n.venueName).sort()).toEqual(["Gully Core Bin", "Gully Core CL"]);
    /* Six quoted sources under four names, plus the two Gully Core sources that had no pool. */
    expect(comparedVenueCount(c)).toBe(6);
  });

  it("is null, never a guess, for another request's answer or a broken body", () => {
    expect(parseRouteComparison({ ...req, amountIn: 1n }, data, NAMES)).toBeNull();
    expect(parseRouteComparison({ ...req, chainId: 56 }, data, NAMES)).toBeNull();
    expect(parseRouteComparison(req, { ...data, route: undefined }, NAMES)).toBeNull();
    expect(parseRouteComparison(req, { ...data, route: { ...(data["route"] as object), amountOut: "1.5" } }, NAMES)).toBeNull();
    /* a chosen venue the source list does not name */
    expect(parseRouteComparison(req, data, new Map())).toBeNull();
  });

  it("a Gully Core route pays 0 and leaves a routed alternative's rate unsaid", () => {
    const core = { ...(data["route"] as Record<string, unknown>), source: "GULLYCORE_INFINITY_CL", execution: "gullycore-universal-router", legs: [{ shareBps: 10_000, source: "GULLYCORE_INFINITY_CL", amountIn: "10000000000000000", amountOut: "14500000" }], amountOut: "14500000" };
    const c = parseRouteComparison(req, { ...data, route: core, amountOut: "14500000", protocolFee: { bps: 0 } }, NAMES)!;
    expect(c.rows[0]).toMatchObject({ core: true, feeBps: 0, chosen: true, venueName: "Gully Core CL" });
    expect(compareFeeText(c.rows[0]!)).toBe("0%");
    expect(c.rows[1]!.core).toBe(false);
    expect(c.rows[1]!.feeBps).toBeNull();
    expect(compareFeeText(c.rows[1]!)).toBe("included");
    expect(c.rows[1]!.behindBps).toBeGreaterThan(0);
  });

  it("a split route is named by its legs", () => {
    const split = { ...(data["route"] as Record<string, unknown>), source: "SPLIT", legs: [{ shareBps: 6_000, source: "UNISWAP_V3", amountIn: "1", amountOut: "1" }, { shareBps: 4_000, source: "PANCAKESWAP_V3", amountIn: "1", amountOut: "1" }] };
    const c = parseRouteComparison(req, { ...data, route: split }, NAMES)!;
    expect(c.rows[0]!.venueName).toBe("Uniswap v3 + PancakeSwap v3");
    expect(c.rows[0]!.legs).toEqual([{ venueName: "Uniswap v3", shareBps: 6_000 }, { venueName: "PancakeSwap v3", shareBps: 4_000 }]);
  });
});

describe("the comparison's words", () => {
  it("says Best, or how far behind the best a row is", () => {
    expect(compareGapText({ amountOut: 100n }, 100n)).toBe("Best");
    expect(compareGapText({ amountOut: 99_999n }, 100_000n)).toBe("<0.01% less");
    expect(compareGapText({ amountOut: 99_000n }, 100_000n)).toBe("1.00% less");
    expect(compareGapText({ amountOut: 5n }, 0n)).toBe("Best");
  });
});

describe("fetchRoutedQuoteDetailed", () => {
  const cfg = (body: unknown, status = 200) => ({
    baseUrl: "https://api.example/v1/chains",
    fillRouter: FILL_ROUTER,
    fetch: (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch,
  });

  it("returns the routed quote and the comparison from ONE request", async () => {
    let calls = 0;
    const c = cfg({ data });
    const counted = { ...c, fetch: (async (...a: Parameters<typeof fetch>) => { calls += 1; return c.fetch(...a); }) as typeof fetch };
    const r = await fetchRoutedQuoteDetailed(counted, req, NAMES);
    expect(calls).toBe(1);
    expect(r.quote?.venueId).toBe((data["route"] as { source: string }).source);
    expect(r.comparison?.rows.length).toBeGreaterThan(1);
  });

  it("no route is no quote and no comparison", async () => {
    const r = await fetchRoutedQuoteDetailed(cfg({ error: { code: "NO_ROUTE", message: "no route" } }, 404), req, NAMES);
    expect(r).toEqual({ quote: null, comparison: null });
  });
});

describe("RouteCompare", () => {
  it("marks the row the widget uses, not the API's order", () => {
    const c = parsed();
    const pancake = c.rows.findIndex((r) => r.venueId === "UNISWAP_V2");
    expect(rowInUse(c.rows, { kind: "routed", quote: { venueId: "UNISWAP_V2" } as RoutedQuote })).toBe(pancake);
    /* the widget stays on its own Gully Core pool and the answer lists no Gully Core row: nothing is marked */
    expect(rowInUse(c.rows, { kind: "gullycore" })).toBe(-1);
  });

  it("renders closed as one row that counts the venues", () => {
    const html = renderToStaticMarkup(createElement(RouteCompare, { comparison: parsed(), choice: { kind: "gullycore" }, tokenOut: { symbol: "USDC", decimals: 6 } }));
    expect(html).toContain("Compared 6 venues");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<table");
  });
});
