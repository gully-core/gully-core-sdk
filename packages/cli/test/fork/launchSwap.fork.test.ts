// SPDX-License-Identifier: MIT
/**
 * Token creation, then swaps, through the gullycore command itself, on a fork of each Gully Core chain (anvil
 * --fork-url). Nothing reaches a real chain: every transaction is signed by a throwaway keystore and sent to the
 * local fork, which holds local test ether only.
 *
 *   1. `gullycore launch --quick` (keystore, --yes, --json): the token exists, its supply is 1,000,000,000.
 *   2. The launch pool is read back from the fork's Initialize log and served by a local stand-in for the
 *      Gully Core API (the real API does not know a pool that exists only on the fork).
 *   3. `gullycore swap exec --pool <id>` buys the token with the quote currency: simulated, signed, mined, and the
 *      wallet ends with at least the minimum out the command showed.
 *   4. `gullycore swap exec --pool <id>` sells half of it back (exact Permit2 approval, then the swap).
 *
 * Off by default (it reads a public RPC): GULLYCORE_FORK_TESTS=1 turns it on, GULLYCORE_FORK_CHAINS=8453,56 picks
 * chains, GULLYCORE_RPC_<chainId> supplies a keyed upstream. A chain whose RPC does not answer is skipped as
 * unreachable, not failed. Needs `anvil` (Foundry) on PATH.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chainById, getDeployment, readPoolDirectory } from "@gullycore/sdk";
import { createPublicClient, createWalletClient, erc20Abi, formatUnits, http, isAddressEqual, parseAbi, zeroAddress, type Address, type Chain, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, describe, expect, it } from "vitest";

import { runLaunch } from "../../src/commands/launch.js";
import { runSwapExec } from "../../src/commands/swap.js";
import { throwawayKeystore } from "../helpers/fixture.js";
import { capture } from "../helpers/mockChain.js";

const ON = process.env["GULLYCORE_FORK_TESTS"] === "1" && spawnSync("anvil", ["--version"], { stdio: "ignore" }).status === 0;
const WANT = (process.env["GULLYCORE_FORK_CHAINS"] ?? "8453,56").split(",").map((s) => Number(s.trim()));
const IMAGE = "ipfs://bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";
/** Arbitrum Orbit chains (Robinhood) and Elysium carry no blob-gas field in their headers. */
const HARDFORK: Readonly<Record<number, string>> = { 4663: "cancun", 99901: "cancun" };
const WETH_ABI = parseAbi(["function deposit() payable"]);

let port = 18_700;
const procs: ChildProcess[] = [];
const servers: Server[] = [];
const dirs: string[] = [];
afterAll(() => {
  for (const p of procs) p.kill();
  for (const s of servers) s.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  delete process.env["GULLYCORE_CONFIG"];
});

const rpcCall = async (url: string, method: string, params: unknown[]): Promise<unknown> => {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15_000) });
  return ((await r.json()) as { result?: unknown }).result;
};

async function forkOf(chainId: number): Promise<{ url: string } | { unreachable: string }> {
  const why: string[] = [];
  let upstream: string | undefined;
  const own = process.env[`GULLYCORE_RPC_${chainId}`];
  for (const c of [...(own ? [own] : []), ...(chainById(chainId)?.endpoints.map((e) => e.url) ?? [])].slice(0, 4)) {
    try {
      await rpcCall(c, "eth_chainId", []);
      upstream = c;
      break;
    } catch (e) {
      why.push(`${c}: ${(e as Error).message}`);
    }
  }
  if (upstream === undefined) return { unreachable: why.join("; ") || "no endpoint known" };
  const p = port++;
  const hf = HARDFORK[chainId];
  procs.push(spawn("anvil", ["--fork-url", upstream, "--port", String(p), "--silent", "--accounts", "1", "--compute-units-per-second", "25", "--retries", "6", "--fork-retry-backoff", "1500", "--timeout", "120000", ...(hf === undefined ? [] : ["--hardfork", hf])], { stdio: "ignore" }));
  const url = `http://127.0.0.1:${p}`;
  for (let i = 0; i < 120; i++) {
    try {
      await rpcCall(url, "eth_chainId", []);
      if (hf !== undefined) await rpcCall(url, "evm_mine", []);
      return { url };
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error("anvil did not start");
}

/** A stand-in for the Gully Core API that knows the pools passed to it and nothing else (404, as the API does). */
async function localApi(pools: Map<string, unknown>, chainId: number): Promise<string> {
  const server = createServer((req, res) => {
    const m = (req.url ?? "").match(/^\/v1\/chains\/(\d+)\/pools\/(0x[0-9a-fA-F]{64})$/);
    const pool = m !== null && Number(m[1]) === chainId ? pools.get((m[2] as string).toLowerCase()) : undefined;
    res.writeHead(pool === undefined ? 404 : 200, { "content-type": "application/json" });
    res.end(JSON.stringify(pool === undefined ? { error: { code: "NOT_FOUND", message: "not found" } } : { data: pool }));
  });
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const json = (stdout: string): any => JSON.parse(stdout);

describe.skipIf(!ON)("gullycore launch --quick, then swap both ways, on a fork", () => {
  for (const chainId of WANT) {
    const d = getDeployment(chainId);
    it(`${d?.name ?? chainId}: creates the token, buys it and sells half back`, { timeout: 900_000 }, async (ctx) => {
      if (d === undefined) throw new Error(`no deployment for ${chainId}`);
      const f = await forkOf(chainId);
      if ("unreachable" in f) {
        console.warn(`UNREACHABLE ${d.name} (${chainId}): ${f.unreachable}`);
        ctx.skip();
        return;
      }
      const dir = mkdtempSync(join(tmpdir(), "gullycore-fork-"));
      dirs.push(dir);
      process.env["GULLYCORE_CONFIG"] = join(dir, "config.json");
      const ks = throwawayKeystore();
      dirs.push(ks.dir);
      const pwFile = join(ks.dir, "pw.txt");
      writeFileSync(pwFile, ks.password);
      await rpcCall(f.url, "anvil_setBalance", [ks.address, "0x56bc75e2d63100000"]); // 100 native, local only
      const chain: Chain = { id: chainId, name: d.name, nativeCurrency: d.nativeCurrency, rpcUrls: { default: { http: [f.url] } } };
      const client = createPublicClient({ chain, transport: http(f.url, { timeout: 240_000, retryCount: 0 }) });
      const signing = ["--keystore", ks.file, "--password-file", pwFile, "--yes", "--json"];
      const onFork = ["--chain", String(chainId), "--rpc", f.url];

      /* 1. token creation */
      const launched = await capture(() => runLaunch(["--quick", ...onFork, "--name", "Mochi", "--symbol", "MOCHI", "--image", IMAGE, ...signing]));
      expect(launched.code, launched.stderr).toBe(0);
      const lr = json(launched.stdout).result;
      expect(lr.receipt?.status).toBe("success");
      const token = lr.token as Address;
      const poolId = lr.poolId as Hex;
      const [symbol, supply, launcherHolds] = await Promise.all([
        client.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }),
        client.readContract({ address: token, abi: erc20Abi, functionName: "totalSupply" }),
        client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [ks.address] }),
      ]);
      expect([symbol, supply]).toEqual(["MOCHI", 10n ** 27n]);
      console.log(`${d.name}: launched ${token} pool ${poolId}; launcher holds ${formatUnits(launcherHolds, 18)}`);

      /* 2. the pool, read back from the fork */
      const block = BigInt(lr.receipt.blockNumber);
      const listed = (await readPoolDirectory(client, d, { fromBlock: block, toBlock: block })).find((p) => p.poolId.toLowerCase() === poolId.toLowerCase());
      expect(listed, "the launch pool's Initialize log").toBeDefined();
      const key = listed!.key;
      const quote = isAddressEqual(key.currency0, token) ? key.currency1 : key.currency0;
      const api = await localApi(
        new Map([[poolId.toLowerCase(), {
          poolId,
          poolType: listed!.kind === "CL" ? "CL" : "BIN",
          poolManager: key.poolManager.toLowerCase(),
          token0: { address: key.currency0.toLowerCase() },
          token1: { address: key.currency1.toLowerCase() },
          config: { feeRaw: key.fee, parameters: key.parameters },
          hook: isAddressEqual(key.hooks, zeroAddress) ? null : { address: key.hooks.toLowerCase() },
        }]]),
        chainId,
      );
      const trade = [...onFork, "--api", api, "--pool", poolId];

      /* 3. buy: quote currency in, token out */
      const buyAmount = "0.01";
      if (!isAddressEqual(quote, zeroAddress)) {
        const wallet = createWalletClient({ chain, account: privateKeyToAccount(ks.key), transport: http(f.url) });
        const h = await wallet.writeContract({ address: quote, abi: WETH_ABI, functionName: "deposit", value: 10n ** 17n });
        await client.waitForTransactionReceipt({ hash: h });
      }
      const before = launcherHolds;
      const buy = await capture(() => runSwapExec(["--in", quote, "--out", token, "--amount", buyAmount, ...trade, ...signing]));
      expect(buy.code, buy.stderr).toBe(0);
      const br = json(buy.stdout);
      expect(br.result.ok).toBe(true);
      expect(br.result.sent.length).toBeGreaterThan(0);
      const got = (await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [ks.address] })) - before;
      expect(got).toBeGreaterThanOrEqual(BigInt(String(br.quote.minAmountOut)));
      expect(got).toBeGreaterThan(0n);

      /* 4. sell half of what was bought: Permit2 approval (exact amount) then the swap */
      const sellRaw = got / 2n;
      const sell = await capture(() => runSwapExec(["--in", token, "--out", quote, "--amount", formatUnits(sellRaw, 18), ...trade, ...signing]));
      expect(sell.code, sell.stderr).toBe(0);
      const sr = json(sell.stdout);
      expect(sr.result.ok).toBe(true);
      const after = await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [ks.address] });
      expect(after).toBe(before + got - sellRaw);
      console.log(`${d.name}: bought ${formatUnits(got, 18)} MOCHI for ${buyAmount}, sold ${formatUnits(sellRaw, 18)} back (${sr.result.sent.length} tx)`);
    });
  }
});
