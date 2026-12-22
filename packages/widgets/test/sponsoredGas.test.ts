// SPDX-License-Identifier: MIT
/** Swoop sponsored gas on the swap review: the widget's own rules (core/sponsoredGas) and where it draws the line. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { cleanSponsorName, lookupSponsoredGas, sponsoredGasEligible, sponsoredGasLine } from "../src/core/sponsoredGas.js";

const CALL = [{ to: "0x00000000000000000000000000000000000000a1", data: "0x3593564c", value: 0n }] as const;

describe("sponsored gas: when the review may say who pays", () => {
  it("only a swap-only plan, never routed, never with an approval, grant or permit", () => {
    expect(sponsoredGasEligible(["swap"], false)).toBe(true);
    expect(sponsoredGasEligible(["swap"], true)).toBe(false);
    expect(sponsoredGasEligible(["allow", "swap"], false)).toBe(false);
    expect(sponsoredGasEligible(["grant", "swap"], false)).toBe(false);
    expect(sponsoredGasEligible(["sign", "swap"], false)).toBe(false);
    expect(sponsoredGasEligible([], false)).toBe(false);
  });
  it("the line is the Oriden wallet's wording", () => {
    expect(sponsoredGasLine("Acme")).toBe("Gas for this swap is paid by Acme");
  });
  it("names are cleaned; odd ones give null", () => {
    expect(cleanSponsorName("Ac<me>\u0007 Co")).toBe("Acme Co");
    expect(cleanSponsorName("<>")).toBeNull();
    expect(cleanSponsorName(null)).toBeNull();
    expect(cleanSponsorName("x".repeat(60))?.length).toBe(40);
  });
});

describe("lookupSponsoredGas", () => {
  it("passes a good answer through, cleaned", async () => {
    expect(await lookupSponsoredGas(async () => ({ sponsor: " Demo <b>Sponsor ", fee: "up to 0.00004 ETH" }), CALL)).toEqual({ sponsor: "Demo bSponsor", fee: "up to 0.00004 ETH" });
  });
  it("nothing without a real fee", async () => {
    expect(await lookupSponsoredGas(async () => ({ sponsor: "Acme", fee: "  " }), CALL)).toBeNull();
  });
  it("nothing on null, an error or a timeout", async () => {
    expect(await lookupSponsoredGas(async () => null, CALL)).toBeNull();
    expect(
      await lookupSponsoredGas(async () => {
        throw new Error("down");
      }, CALL),
    ).toBeNull();
    const slow = () => new Promise<{ sponsor: string; fee: string }>((r) => setTimeout(() => r({ sponsor: "Acme", fee: "x" }), 200));
    expect(await lookupSponsoredGas(slow, CALL, 20)).toBeNull();
  });
  it("hands the host the exact calls", async () => {
    let seen: unknown = null;
    await lookupSponsoredGas(async (c) => {
      seen = c;
      return null;
    }, CALL);
    expect(seen).toEqual(CALL);
  });
});

describe("SwapWidget wiring", () => {
  const src = readFileSync(new URL("../src/components/SwapWidget.tsx", import.meta.url), "utf8");
  it("the review gets the note only for an eligible plan, and draws the real fee with the line", () => {
    expect(src).toContain("sponsoredGas={gasEligible ? gasNote : null}");
    expect(src).toContain('<Row label="Network fee"');
    expect(src).toContain('className="gullycore-chip-sponsored">Sponsored</span>');
  });
  it("previewSwap builds only a swap-only plan", () => {
    const hook = readFileSync(new URL("../src/hooks/useSwapExecute.ts", import.meta.url), "utf8");
    expect(hook).toContain('if (plan.length !== 1 || plan[0] !== "swap") return null;');
  });
});
