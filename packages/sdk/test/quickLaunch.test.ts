// SPDX-License-Identifier: MIT
import { describe, expect, it } from "vitest";
import type { PublicClient } from "viem";

import { PRESET } from "../src/launchpad/presets.js";
import { QUICK_LAUNCH, QuickLaunchError, planQuickLaunch, quickLaunchErrorText, quickLaunchSummary } from "../src/launchpad/quickLaunch.js";
import { getDeployment } from "../src/deployments/index.js";

const ME = "0x00000000000000000000000000000000000000aa";
const clientOn = (id: number): PublicClient => ({ chain: { id } }) as unknown as PublicClient;

describe("quick launch defaults", () => {
  it("are the app's Quick launch defaults", () => {
    expect(QUICK_LAUNCH.preset).toBe("NoTax");
    expect(PRESET[QUICK_LAUNCH.preset]).toBeDefined();
    expect(QUICK_LAUNCH.openingCapUsd).toBe(3_000);
    expect(QUICK_LAUNCH.supplyWhole).toBe(1_000_000_000n);
    expect(QUICK_LAUNCH.tickSpacing).toBe(60);
    expect(QUICK_LAUNCH.widthInSpacings).toBe(200);
  });
  it("target only chains that have a launch kit", () => {
    for (const id of [8453, 56, 4663, 99901, 6714]) expect(getDeployment(id)?.launchpadV2.launchpadKitV2, String(id)).toBeDefined();
  });
});

describe("planQuickLaunch refuses in plain words before any chain read", () => {
  it("needs a name and a ticker", async () => {
    await expect(planQuickLaunch(clientOn(8453), { name: " ", symbol: "X", launcher: ME })).rejects.toThrow(/needs a name/);
    await expect(planQuickLaunch(clientOn(8453), { name: "X", symbol: "", launcher: ME })).rejects.toThrow(/needs a ticker/);
  });
  it("needs a wallet address", async () => {
    await expect(planQuickLaunch(clientOn(8453), { name: "X", symbol: "X", launcher: "nope" as never })).rejects.toBeInstanceOf(QuickLaunchError);
  });
  it("names a chain that is not a Gully Core chain", async () => {
    await expect(planQuickLaunch(clientOn(1), { name: "X", symbol: "X", launcher: ME })).rejects.toThrow(/not a Gully Core chain/);
  });
});

describe("what the review says", () => {
  const base = { chainName: "Base", nativeSymbol: "ETH", supply: 10n ** 27n, openingCap: { usd: "3000.00", quote: "1 ETH" } };
  it("states a fee in dollars and in the coin", () => {
    const lines = quickLaunchSummary({ ...base, launchFeeWei: 10n ** 15n, launchFeeUsd: "2.00" }, "MOCHI");
    expect(lines).toContain("Creates MOCHI on Base.");
    expect(lines.some((l) => l.includes("Supply: 1,000,000,000"))).toBe(true);
    expect(lines.some((l) => l.includes("$3000.00"))).toBe(true);
    expect(lines.at(-1)).toBe("Launch fee: $2.00 (0.001 ETH), paid once, plus the network fee.");
  });
  it("says so when there is no fee, and never invents a dollar figure", () => {
    const lines = quickLaunchSummary({ ...base, launchFeeWei: 0n, launchFeeUsd: null }, "MOCHI");
    expect(lines.at(-1)).toMatch(/none for a direct launch/);
    const noUsd = quickLaunchSummary({ ...base, openingCap: { usd: null, quote: "1 ETH" }, launchFeeWei: 5n, launchFeeUsd: null }, "M");
    expect(noUsd.join(" ")).not.toContain("$");
  });
});

describe("errors in plain words", () => {
  it("not enough funds", () => {
    expect(quickLaunchErrorText(new Error("insufficient funds for gas * price + value"), "ETH")).toContain("does not hold enough ETH");
  });
  it("a transport error keeps its first line and says nothing was sent", () => {
    expect(quickLaunchErrorText(new Error("boom\nstack"), "ETH")).toBe("boom. Nothing was sent.");
  });
});
