// SPDX-License-Identifier: MIT
/**
 * Quick launch against a fork of each Gully Core chain (anvil --fork-url).
 *
 * Off by default (it reads a public RPC): `GULLYCORE_FORK_TESTS=1` turns it on, `GULLYCORE_FORK_CHAINS=8453,56`
 * picks chains, and `GULLYCORE_RPC_<chainId>` supplies a keyed endpoint (it is used first). The request rate is kept
 * low (`--compute-units-per-second`, one chain at a time) so a free endpoint is not hammered. A chain whose RPC does
 * not answer is reported as unreachable, not failed.
 *
 * Per chain: plan, the simulation, the exact fee, then the real transaction on the fork from anvil's first dev
 * account (a public test key holding local test ether only), then reads the token back.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createPublicClient, createWalletClient, erc20Abi, http, type Chain, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, describe, expect, it } from "vitest";

import { resolveEndpoints } from "../../src/chains/endpoints.js";
import { getDeployment } from "../../src/deployments/index.js";
import { planQuickLaunch, quickLaunch } from "../../src/launchpad/quickLaunch.js";

const ON = process.env["GULLYCORE_FORK_TESTS"] === "1" && spawnSync("anvil", ["--version"], { stdio: "ignore" }).status === 0;
const WANT = (process.env["GULLYCORE_FORK_CHAINS"] ?? "8453,56,4663,99901,6714").split(",").map((s) => Number(s.trim()));
const DEV_KEY: Hex = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
/** A chain with no live dollar price opens at a cap in its own quote (whole units). */
const CAP_QUOTE: Readonly<Record<number, string>> = { 99901: "100" };
const IMAGE = "ipfs://bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";

let port = 18_600;
const procs: ChildProcess[] = [];
afterAll(() => {
  for (const p of procs) p.kill();
});

async function waitFor(url: string): Promise<void> {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) });
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("anvil did not start");
}

/** Arbitrum Orbit chains (Robinhood) and Elysium carry no blob-gas field in their headers: anvil needs `--hardfork cancun` and one block of its own before the first call. */
const HARDFORK: Readonly<Record<number, string>> = { 4663: "cancun", 99901: "cancun" };

async function answers(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }), signal: AbortSignal.timeout(10_000) });
    return r.ok ? null : `HTTP ${r.status}`;
  } catch (e) {
    return (e as Error).message;
  }
}

async function forkOf(chainId: number): Promise<{ url: string; upstream: string } | { unreachable: string }> {
  const candidates = resolveEndpoints(chainId, process.env as Record<string, string | undefined>).slice(0, 4);
  const why: string[] = [];
  let upstream: string | undefined;
  for (const c of candidates) {
    const bad = await answers(c);
    if (bad === null) {
      upstream = c;
      break;
    }
    why.push(`${c}: ${bad}`);
  }
  if (upstream === undefined) return { unreachable: why.join("; ") || "no endpoint known" };
  const p = port++;
  const hf = HARDFORK[chainId];
  procs.push(spawn("anvil", ["--fork-url", upstream, "--port", String(p), "--silent", "--accounts", "1", "--compute-units-per-second", "25", "--retries", "6", "--fork-retry-backoff", "1500", "--timeout", "120000", ...(hf === undefined ? [] : ["--hardfork", hf])], { stdio: "ignore" }));
  const url = `http://127.0.0.1:${p}`;
  await waitFor(url);
  if (hf !== undefined) await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "evm_mine", params: [] }) });
  return { url, upstream };
}

describe.skipIf(!ON)("quick launch on a fork of each chain", () => {
  for (const chainId of WANT) {
    const d = getDeployment(chainId);
    it(`${d?.name ?? chainId}: plans, simulates, sends and reads back`, { timeout: 540_000 }, async (ctx) => {
      if (d === undefined) throw new Error(`no deployment for ${chainId}`);
      const f = await forkOf(chainId);
      if ("unreachable" in f) {
        console.warn(`UNREACHABLE ${d.name} (${chainId}): ${f.unreachable}`);
        ctx.skip();
        return;
      }
      const chain: Chain = { id: chainId, name: d.name, nativeCurrency: d.nativeCurrency, rpcUrls: { default: { http: [f.url] } } };
      const account = privateKeyToAccount(DEV_KEY);
      await fetch(f.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "anvil_setBalance", params: [account.address, "0x56bc75e2d63100000"] }) });
      const publicClient = createPublicClient({ chain, transport: http(f.url, { timeout: 240_000, retryCount: 0 }) });
      const walletClient = createWalletClient({ chain, account, transport: http(f.url, { timeout: 240_000, retryCount: 0 }) });

      const plan = await planQuickLaunch(publicClient, { name: "Mochi", symbol: "mochi", image: IMAGE, launcher: account.address, ...(CAP_QUOTE[chainId] !== undefined ? { marketCapQuote: CAP_QUOTE[chainId] } : {}) });
      console.log(`${d.name} (${chainId}) fee ${plan.launchFeeWei} wei ${plan.nativeSymbol} = ${plan.launchFeeUsd === null ? "no USD price" : "$" + plan.launchFeeUsd}; cap ${plan.openingCap.usd ?? plan.openingCap.quote}; quote ${plan.quote.symbol}; sim ${plan.simulation.ok ? "ok" : plan.simulation.error}`);
      expect(plan.simulation.ok, plan.simulation.error).toBe(true);
      expect(plan.issues.filter((i) => i.severity === "error")).toEqual([]);

      const r = await quickLaunch({ public: publicClient, wallet: walletClient }, { name: "Mochi", symbol: "mochi", image: IMAGE, launcher: account.address, ...(CAP_QUOTE[chainId] !== undefined ? { marketCapQuote: CAP_QUOTE[chainId] } : {}) });
      expect(r.receipt.status).toBe("success");
      const [name, symbol, supply] = await Promise.all([
        publicClient.readContract({ address: r.token, abi: erc20Abi, functionName: "name" }),
        publicClient.readContract({ address: r.token, abi: erc20Abi, functionName: "symbol" }),
        publicClient.readContract({ address: r.token, abi: erc20Abi, functionName: "totalSupply" }),
      ]);
      expect([name, symbol, supply]).toEqual(["Mochi", "MOCHI", 10n ** 27n]);
    });
  }
});
