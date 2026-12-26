// SPDX-License-Identifier: MIT
/**
 * The router API as it answers since 2026-12-15 (fixtures/router-v2-live.json: real /sources, /quote and /swap answers of the
 * four chains, native in, and the approval step of a sell). Every one fills through RouterHouse's fill router v2. The checks
 * must accept them unchanged and refuse the same answers with one thing altered.
 */
import { readFileSync } from "node:fs";
import { GULLYCORE_DEPLOYMENTS } from "@gullycore/sdk";
import { GULLYCORE_FILL_ROUTER_FILL_ABI, GULLYCORE_FILL_ROUTER_V2_FILL_ABI } from "@gullycore/sdk/router";
import { decodeFunctionData, encodeFunctionData, getAddress, maxUint256, type Address, type Hex } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildRoutedSwap, fetchRouterSources, parseRoutedQuote, routedMinReceived, verifyBuiltRoutedSwap, ROUTED_NATIVE, type RoutedSwapRequest, type RouterEndpointConfig } from "../src/core/routed.js";

type Json = Record<string, unknown>;
interface Live {
  readonly token: Address;
  readonly sender: Address;
  readonly sources: Json;
  readonly quote: Json;
  readonly swap: Json & { tx: Json; simulation: { fill: Json }; deadline: number; quote: Json };
  readonly sell: { readonly sender: Address; readonly amountIn: string; readonly status: number; readonly error: Json };
}
const live = JSON.parse(readFileSync(new URL("./fixtures/router-v2-live.json", import.meta.url), "utf8")) as { capturedAt: string; chains: Record<string, Live> };
const EVIL: Address = "0x000000000000000000000000000000000000dEaD";
const BOOK = GULLYCORE_DEPLOYMENTS as unknown as Record<string, { fillRouter: Address; fillRouterV2: Address }>;

const answering = (status: number, json: unknown) => (async () => ({ ok: status < 400, status, json: async () => json }) as Response) as unknown as typeof fetch;

beforeEach(() => void vi.useFakeTimers({ now: new Date(live.capturedAt) }));
afterEach(() => void vi.useRealTimers());

it("covers every chain RouterHouse v2 is in the address book for", () => {
  const v2 = Object.keys(BOOK).filter((id) => BOOK[id]!.fillRouterV2 !== null);
  expect(Object.keys(live.chains).sort()).toEqual(v2.sort());
});

describe.each(Object.keys(live.chains))("chain %s", (id) => {
  const c = live.chains[id]!;
  const chainId = Number(id);
  const cfg: RouterEndpointConfig = { baseUrl: "https://api.example/v1/chains", fillRouter: BOOK[id]!.fillRouter, fillRouterV2: BOOK[id]!.fillRouterV2 };
  const names = new Map((c.sources["sources"] as { id: string; name: string }[]).map((s) => [s.id, s.name]));
  const ask = { chainId, tokenIn: ROUTED_NATIVE, tokenOut: c.token, amountIn: BigInt(c.quote["amountIn"] as string), slippageBps: 50 };
  /* What the user saw: the /quote, with the 1 % floor the fixture's /swap was asked for. */
  const shown = parseRoutedQuote(cfg, ask, c.quote, names)!;
  const req: RoutedSwapRequest = { ...ask, sender: c.sender, recipient: c.sender, amountOutMinimum: routedMinReceived(shown, 100), fillRouter: shown.feeReadFrom };
  const verify = (d: Json, r: RoutedSwapRequest = req, k: RouterEndpointConfig = cfg) => verifyBuiltRoutedSwap(k, r, d, shown.feeBps);

  type Fill = ReturnType<typeof decode>;
  const decode = () => decodeFunctionData({ abi: GULLYCORE_FILL_ROUTER_V2_FILL_ABI, data: c.swap.tx["data"] as Hex }).args[0];
  const withFill = (over: Partial<Fill>): Json => ({ ...c.swap, tx: { ...c.swap.tx, data: encodeFunctionData({ abi: GULLYCORE_FILL_ROUTER_V2_FILL_ABI, functionName: "fill", args: [{ ...decode(), ...over }] }) } });

  it("/sources, the quote and the built swap are accepted as they are", async () => {
    await expect(fetchRouterSources({ ...cfg, fetch: answering(200, { data: c.sources }) }, chainId)).resolves.toBeInstanceOf(Map);
    expect(parseRoutedQuote(cfg, ask, c.quote, names)!.feeReadFrom).toBe(BOOK[id]!.fillRouterV2);
    const built = verify(c.swap);
    expect(built.tx.to).toBe(BOOK[id]!.fillRouterV2);
    expect(built.minAmountOut).toBeGreaterThanOrEqual(req.amountOutMinimum);
  });

  it("a build that knows only v1 refuses all three (the fault of 2026-12-15)", async () => {
    const old = { baseUrl: cfg.baseUrl, fillRouter: cfg.fillRouter };
    await expect(fetchRouterSources({ ...old, fetch: answering(200, { data: c.sources }) }, chainId)).rejects.toMatchObject({ code: "FILL_ROUTER_MISMATCH" });
    expect(() => parseRoutedQuote(old, ask, c.quote, names)).toThrow(expect.objectContaining({ code: "FILL_ROUTER_MISMATCH" }));
    expect(() => verify(c.swap, req, old)).toThrow(expect.objectContaining({ code: "FILL_ROUTER_MISMATCH" }));
  });

  it("a router outside the address book is refused in /sources, the quote and the swap", async () => {
    await expect(fetchRouterSources({ ...cfg, fetch: answering(200, { data: { ...c.sources, routers: { fillRouter: EVIL } } }) }, chainId)).rejects.toMatchObject({ code: "FILL_ROUTER_MISMATCH" });
    const q = (route: Json, fee: Json) => ({ ...c.quote, route: { ...(c.quote["route"] as Json), ...route }, protocolFee: { ...(c.quote["protocolFee"] as Json), ...fee } });
    for (const bad of [q({ to: EVIL }, {}), q({}, { readFrom: EVIL }), q({ to: EVIL }, { readFrom: EVIL }), q({ to: cfg.fillRouter }, {})]) {
      expect(() => parseRoutedQuote(cfg, ask, bad, names)).toThrow(expect.objectContaining({ code: "FILL_ROUTER_MISMATCH" }));
    }
    expect(() => verify({ ...c.swap, tx: { ...c.swap.tx, to: EVIL } })).toThrow(expect.objectContaining({ code: "FILL_ROUTER_MISMATCH" }));
  });

  it("v2 calldata sent to v1, v1 calldata sent to v2, or a router switched since the quote: refused", () => {
    expect(() => verify({ ...c.swap, tx: { ...c.swap.tx, to: cfg.fillRouter } })).toThrow(expect.objectContaining({ code: "FILL_ROUTER_MISMATCH" }));
    expect(() => verify({ ...c.swap, tx: { ...c.swap.tx, to: cfg.fillRouter } }, { ...req, fillRouter: cfg.fillRouter })).toThrow(/not GullyCoreFillRouter\.fill/);
    const { integrator: _a, integratorFeeBps: _b, ...v1 } = decode();
    const v1Data = encodeFunctionData({ abi: GULLYCORE_FILL_ROUTER_FILL_ABI, functionName: "fill", args: [v1] });
    expect(() => verify({ ...c.swap, tx: { ...c.swap.tx, data: v1Data } })).toThrow(/not GullyCoreFillRouterV2\.fill/);
  });

  const soon = BigInt(Math.floor(Date.parse(live.capturedAt) / 1000));
  it.each<[string, () => Json, RegExp]>([
    ["another recipient", () => withFill({ recipient: EVIL }), /pays another recipient/],
    ["another token in", () => withFill({ currencyIn: EVIL }), /trades another pair/],
    ["another token out", () => withFill({ currencyOut: EVIL }), /trades another pair/],
    ["another amount", () => withFill({ amountIn: ask.amountIn + 1n }), /spends another amount/],
    ["a floor below the one shown", () => withFill({ minAmountOut: req.amountOutMinimum - 1n }), /floor is below the minimum/],
    ["a higher fee cap", () => withFill({ maxFeeBps: shown.feeBps + 1 }), /routing fee changed/],
    ["an app fee", () => withFill({ integrator: EVIL, integratorFeeBps: 100 }), /pays an app fee/],
    ["an app named with no fee", () => withFill({ integrator: EVIL }), /pays an app fee/],
    ["an app fee with no app", () => withFill({ integratorFeeBps: 1 }), /pays an app fee/],
    ["an unwrap of an output that is not the native coin", () => withFill({ unwrapOutput: true }), /trades another pair/],
    ["another deadline than the answer's", () => withFill({ deadline: BigInt(c.swap.deadline) + 1n }), /deadline is not the swap's own/],
    ["a deadline days away", () => ({ ...withFill({ deadline: soon + 86_400n }), deadline: Number(soon) + 86_400 }), /deadline is not the swap's own/],
    ["bytes after the call", () => ({ ...c.swap, tx: { ...c.swap.tx, data: `${c.swap.tx["data"] as string}00` } }), /bytes the fill does not explain|not GullyCoreFillRouterV2/],
    ["more value than the amount", () => ({ ...c.swap, tx: { ...c.swap.tx, value: (ask.amountIn + 1n).toString() } }), /value does not match/],
    ["another sender", () => ({ ...c.swap, tx: { ...c.swap.tx, from: EVIL } }), /built for another sender/],
    ["a simulated app fee", () => ({ ...c.swap, simulation: { fill: { ...c.swap.simulation.fill, integratorFee: "1" } } }), /simulated fill pays an app fee/],
    ["a simulated fee off the quoted rate", () => ({ ...c.swap, simulation: { fill: { ...c.swap.simulation.fill, feeAmount: "1" } } }), /fee/],
  ])("refuses %s", (_n, tampered, why) => {
    expect(() => verify(tampered())).toThrow(why);
  });

  it("a sell's approval: this amount, this token, the quoted router, nothing else", async () => {
    const amountIn = BigInt(c.sell.amountIn);
    const sell: RoutedSwapRequest = { chainId, tokenIn: c.token, tokenOut: ROUTED_NATIVE, amountIn, slippageBps: 50, sender: c.sell.sender, recipient: c.sell.sender, amountOutMinimum: 1n, fillRouter: BOOK[id]!.fillRouterV2 };
    const step = (c.sell.error["details"] as { approvals: Json[] }).approvals[0]!;
    const build = (s: Json, r = sell) => buildRoutedSwap({ ...cfg, fetch: answering(409, { error: { code: "APPROVAL_REQUIRED", message: "x", details: { approvals: [s] } } }) }, r, 15);
    await expect(build(step)).resolves.toMatchObject({ kind: "approval", to: getAddress(c.token), amount: amountIn });
    const approve = (spender: Address, amount: bigint): Json => ({
      ...step,
      data: encodeFunctionData({ abi: [{ type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] }], functionName: "approve", args: [spender, amount] }),
    });
    await expect(build(approve(BOOK[id]!.fillRouterV2, maxUint256))).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    await expect(build(approve(EVIL, amountIn))).rejects.toMatchObject({ code: "BAD_RESPONSE" });
    await expect(build(approve(cfg.fillRouter, amountIn))).rejects.toMatchObject({ code: "BAD_RESPONSE" }); // v1 when the quote is v2's
    await expect(build({ ...step, to: EVIL })).rejects.toMatchObject({ code: "BAD_RESPONSE" });
  });
});
