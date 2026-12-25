// SPDX-License-Identifier: MIT
/* RouterHouse's fill router v2: the address book against RouterHouse's own deployment record, and the client's calldata check. */
import { existsSync, readFileSync } from "node:fs";
import { encodeFunctionData, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";

import { GULLYCORE_DEPLOYMENTS } from "../src/deployments/index.js";
import { GULLYCORE_FILL_ROUTER_FILL_ABI, GULLYCORE_FILL_ROUTER_V2_FILL_ABI, GullyCoreRouterClient, swapKindFromCalldata, verifySwapCalldata } from "../src/router/index.js";

const file = (p: string) => new URL(p, import.meta.url);

describe("the address book's fillRouterV2", () => {
  for (const [id, d] of Object.entries(GULLYCORE_DEPLOYMENTS)) {
    it(`${id}: is what RouterHouse's deployment record says, null without one`, () => {
      const f = file(`../records/routerhouse-fill-router-v2-${id}.json`);
      const r = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { chainId: number; contract: string; router: Address }) : null;
      if (r !== null) expect(r).toMatchObject({ chainId: Number(id), contract: "GullyCoreFillRouterV2" });
      expect(d.fillRouterV2).toBe(r?.router ?? null);
      expect(d.fillRouterV2).not.toBe(d.fillRouter);
    });
  }

  /* The registry snapshot (gully-ops) is in the monorepo only; the public mirror skips this one. */
  const snapshot = file("../../../.stack/snapshot.json");
  it.skipIf(!existsSync(snapshot))("equals the registry's RouterHouse contracts", () => {
    const rows = (JSON.parse(readFileSync(snapshot, "utf8")) as { routerhouseContracts: { id: string; chainId: number; address: string }[] }).routerhouseContracts.filter((c) => c.id === "fill-router-v2");
    for (const [id, d] of Object.entries(GULLYCORE_DEPLOYMENTS)) expect(d.fillRouterV2, id).toBe(rows.find((r) => r.chainId === Number(id))?.address ?? null);
  });

  it("the client trusts exactly the universal router and the book's two fill routers", () => {
    const d = GULLYCORE_DEPLOYMENTS[8453];
    expect(new GullyCoreRouterClient({ baseUrl: "https://api.example" }).trustedTargets(8453).targets).toEqual([d.universalRouter, d.fillRouter, d.fillRouterV2]);
  });
});

describe("verifySwapCalldata on GullyCoreFillRouterV2.fill", () => {
  const Z: Address = "0x0000000000000000000000000000000000000000";
  const IN: Address = "0x4200000000000000000000000000000000000006";
  const OUT: Address = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const ME: Address = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
  const EVIL: Address = "0x000000000000000000000000000000000000dEaD";
  const base = { target: EVIL, currencyIn: IN, currencyOut: OUT, amountIn: 1000n, minAmountOut: 990n, maxFeeBps: 15, wrapInput: false, unwrapOutput: false, recipient: ME, deadline: 1_800_000_000n, integrator: Z, integratorFeeBps: 0, data: "0x" as Hex };
  const fill = (over: Partial<typeof base> = {}) => encodeFunctionData({ abi: GULLYCORE_FILL_ROUTER_V2_FILL_ABI, functionName: "fill", args: [{ ...base, ...over }] });
  const req = { tokenIn: IN, tokenOut: OUT, amountIn: 1000n, recipient: ME, minAmountOut: 990n, deadline: 1_800_000_000, feeBps: 15 };
  const check = (data: Hex) => () => verifySwapCalldata("fill-router", { to: GULLYCORE_DEPLOYMENTS[8453].fillRouterV2!, data, value: 0n }, req);

  it("is a fill, and the exact one passes", () => {
    expect(swapKindFromCalldata(fill())).toBe("fill-router");
    expect(check(fill())).not.toThrow();
  });
  it("native in: a venue that takes the native coin itself does not wrap; the amount and the pair are still held", () => {
    const native = (over: Partial<typeof base>) => () => verifySwapCalldata("fill-router", { to: EVIL, data: fill({ currencyIn: Z, ...over }), value: 1000n }, { ...req, tokenIn: Z });
    expect(native({ wrapInput: true })).not.toThrow();
    expect(native({ wrapInput: false })).not.toThrow();
    expect(native({ currencyIn: IN })).toThrow(/swap calldata refused/);
    expect(native({ amountIn: 1001n })).toThrow(/swap calldata refused/);
  });
  it("v1 calldata still passes", () => {
    const { integrator: _a, integratorFeeBps: _b, ...v1 } = base;
    expect(check(encodeFunctionData({ abi: GULLYCORE_FILL_ROUTER_FILL_ABI, functionName: "fill", args: [v1] }))).not.toThrow();
  });
  it.each<[string, Hex]>([
    ["another recipient", fill({ recipient: EVIL })],
    ["another token", fill({ currencyOut: EVIL })],
    ["another amount", fill({ amountIn: 1001n })],
    ["a lower floor", fill({ minAmountOut: 989n })],
    ["another fee", fill({ maxFeeBps: 50 })],
    ["another deadline", fill({ deadline: 1_800_000_001n })],
    ["a wrap of a coin that is not native", fill({ wrapInput: true })],
    ["an unwrap into a coin that is not native", fill({ unwrapOutput: true })],
    ["an app fee", fill({ integrator: EVIL, integratorFeeBps: 100 })],
    ["an app with no fee", fill({ integrator: EVIL })],
    ["unexplained trailing bytes", `${fill()}00`],
  ])("refuses %s", (_n, data) => expect(check(data)).toThrow(/swap calldata refused/));
});
