// SPDX-License-Identifier: MIT
/* The swap box must take the router API's quotes on every chain the API serves. Without LIVE=1 the endpoint is checked
   against the address book; with it the real API is asked (read only). */
import { GULLYCORE_DEPLOYMENTS } from "@gullycore/sdk";
import { fetchRoutedQuote, fetchRouterSources } from "@gullycore/widgets";
import { describe, expect, it } from "vitest";

import { resolveRouting } from "../config/resolve";

const NATIVE = "0x0000000000000000000000000000000000000000" as const;
/** A dollar coin to buy with 0.001 of the native coin, per chain. */
const DOLLARS: Record<number, `0x${string}`> = {
  56: "0x55d398326f99059fF775485246999027B3197955",
  4663: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  99901: "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65",
};
const chains = Object.values(GULLYCORE_DEPLOYMENTS).filter((d) => d.isMainnet && d.fillRouter !== null).map((d) => [d.chainId, d] as const);
const endpointOf = (d: (typeof chains)[number][1]) => resolveRouting(undefined, d, { bps: 0 }, []).endpoint!;

describe("routed quotes on every chain", () => {
  it.each(chains)("%i: the swap box knows every fill router of the address book", (_id, d) => {
    expect(endpointOf(d).fillRouter).toBe(d.fillRouter);
    expect(endpointOf(d).fillRouterV2 ?? null).toBe(d.fillRouterV2);
  });

  it.runIf(process.env.LIVE === "1").each(chains)(
    "%i: the live API's quote is accepted",
    async (id, d) => {
      const endpoint = endpointOf(d);
      const venues = await fetchRouterSources(endpoint, id); // throws FILL_ROUTER_MISMATCH when the box would refuse the chain
      const outside = [...venues.keys()].filter((v) => !v.startsWith("GULLYCORE_"));
      if (outside.length === 0) return; // only Gully Core pools there: nothing to route
      expect(DOLLARS[id], `chain ${id} has outside venues: name a dollar coin for it above`).toBeDefined();
      const q = await fetchRoutedQuote(endpoint, { chainId: id, tokenIn: NATIVE, tokenOut: DOLLARS[id]!, amountIn: 10n ** 15n, slippageBps: 50 }, venues);
      expect(q?.amountOut ?? 0n).toBeGreaterThan(0n);
    },
    60_000,
  );
});
