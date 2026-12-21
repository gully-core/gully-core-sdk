// SPDX-License-Identifier: MIT
/** The host's "what you are about to sign" note on the swap review: the widget's own rules (core/signNote) and where it draws the line. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { cleanSignNote, lookupSignNote } from "../src/core/signNote.js";

const CALL = { chainId: 8453, from: null, to: "0x00000000000000000000000000000000000000a1", data: "0x3593564c", value: 0n } as const;

describe("sign note: what the review may print", () => {
  it("a good note passes, cleaned, with at most two checks", () => {
    expect(cleanSignNote({ text: " Swaps ETH for <b>USDC</b>\n on Base ", by: "Zayden", checks: ["Unlimited spending permission", "x", "Contract under 7 days old", "A third"], tone: "know", url: "https://askzayden.xyz/record/0x1" })).toEqual({
      text: "Swaps ETH for bUSDC/b on Base",
      by: "Zayden",
      checks: ["Unlimited spending permission", "Contract under 7 days old"],
      tone: "know",
      url: "https://askzayden.xyz/record/0x1",
    });
  });
  it("never the word safe, risk-free or guaranteed", () => {
    for (const text of ["This swap is safe", "Safe to sign", "A risk-free trade", "Guaranteed output", "You can safely sign this"]) expect(cleanSignNote({ text, by: "Zayden" })).toBeNull();
    expect(cleanSignNote({ text: "Swaps ETH for USDC", by: "Zayden", checks: ["Looks safe", "New contract"] })?.checks).toEqual(["New contract"]);
  });
  it("nothing without words or a name; a link that is not https is dropped", () => {
    expect(cleanSignNote({ text: "", by: "Zayden" })).toBeNull();
    expect(cleanSignNote({ text: "Swaps ETH for USDC", by: "" })).toBeNull();
    expect(cleanSignNote(null)).toBeNull();
    expect(cleanSignNote({ text: "Swaps ETH for USDC", by: "Zayden", url: "javascript:alert(1)" })?.url).toBeNull();
  });
});

describe("lookupSignNote", () => {
  it("nothing on null, an error or a timeout", async () => {
    expect(await lookupSignNote(async () => null, CALL)).toBeNull();
    expect(
      await lookupSignNote(async () => {
        throw new Error("down");
      }, CALL),
    ).toBeNull();
    expect(await lookupSignNote(() => new Promise(() => undefined), CALL, 20)).toBeNull();
  });
  it("gets the exact call", async () => {
    let seen: unknown = null;
    await lookupSignNote(async (c) => {
      seen = c;
      return { text: "Swaps ETH for USDC", by: "Zayden" };
    }, CALL);
    expect(seen).toEqual(CALL);
  });
});

describe("SwapWidget: where the note is drawn", () => {
  const src = readFileSync(new URL("../src/components/SwapWidget.tsx", import.meta.url), "utf8");
  it("after the amounts and the detail lines, before the button", () => {
    const amounts = src.indexOf("gullycore-review__amounts");
    const lines = src.indexOf("gullycore-review__lines");
    const note = src.indexOf("gullycore-review__signnote");
    const cta = src.indexOf('className="gullycore-cta" disabled={!props.canConfirm}');
    expect(amounts).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(lines);
    expect(lines).toBeGreaterThan(amounts);
    expect(cta).toBeGreaterThan(note);
  });
  it("asked only with a built call, and dropped when the trade changes or the review closes", () => {
    expect(src).toContain("lookupSignNote(signNoteLookup");
    expect(src).toMatch(/setSignNote\(null\);\s*\n\s*if \(!reviewOpen \|\| !gasEligible \|\| signNoteLookup === undefined\) return;/);
  });
});
