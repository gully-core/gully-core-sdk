// SPDX-License-Identifier: MIT
/* TEST ONLY. Gully Chain Testnet (485590) is retired and no longer in the SDK's address book. The CLI's
   non-mainnet write paths (review, simulate, sign, Safe batch, router, stock swap) were tested against that record;
   it (and its router mode and stock-swap role) is registered here, for the test run only, so they keep their coverage on a mock chain. Never shipped. */
import { readFileSync } from "node:fs";

import { GULLYCORE_DEPLOYMENTS } from "@gullylabs/core-sdk";
import { GULLYCORE_ROUTER_CHAINS } from "@gullylabs/core-sdk/router";

import { STOCK_QUOTE_CHAINS, STOCK_TRADE_CHAINS } from "../../src/commands/stocks.js";

const raw = JSON.parse(readFileSync(new URL("./retired-testnet-485590.json", import.meta.url), "utf8")) as Record<string, unknown>;
(GULLYCORE_DEPLOYMENTS as unknown as Record<number, unknown>)[485590] = { ...raw, deployedAtBlock: BigInt(raw["deployedAtBlock"] as string) };
(GULLYCORE_ROUTER_CHAINS as unknown as Record<number, string>)[485590] = "gully-core-pools-only";
(STOCK_QUOTE_CHAINS as number[]).push(485590);
(STOCK_TRADE_CHAINS as number[]).push(485590);
