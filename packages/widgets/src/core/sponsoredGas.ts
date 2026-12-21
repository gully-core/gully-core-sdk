// SPDX-License-Identifier: MIT
/**
 * Swoop sponsored gas on the swap review (2026-11-25). A sponsor pays a swap's gas through the Gully paymaster
 * (gully-ops l3/aa/paymaster-signer programs.mjs). The widget never decides that itself: the host passes
 * `sponsoredGas`, a lookup that gets the exact calls about to reach the wallet and answers who pays and the
 * real network fee, or `null`. The widget then draws the fee row and ONE line under it, worded as the Oriden
 * wallet's (gully-id #155): "Gas for this swap is paid by <Sponsor>" with a small "Sponsored" chip.
 *
 * Rules kept here, so no host can break them:
 *   - only a swap-only plan: never with an approval, a Permit2 grant or a permit signature in the plan;
 *   - never on a routed fill (another venue's call);
 *   - the real fee is always shown beside the line, never instead of it (no fee, no line);
 *   - nothing on a timeout (4 s), an error or a `null` answer: the review stays as it always was.
 */
import type { Address, Hex } from "viem";

import type { SwapStage } from "../hooks/useSwapExecute.js";

/** One call of the transaction about to reach the wallet. */
export interface SponsoredGasCall {
  readonly to: Address;
  readonly data: Hex;
  readonly value: bigint;
}

/** Who pays and the real fee, as the host read them. */
export interface SponsoredGasNote {
  /** The sponsor's display name. */
  readonly sponsor: string;
  /** The real network fee, already formatted ("up to 0.00004 ETH ≈ $0.07"). Required: no fee, no line. */
  readonly fee: string;
}

/** The host's lookup. Must resolve `null` for anything it cannot vouch for. */
export type SponsoredGasLookup = (calls: readonly SponsoredGasCall[]) => Promise<SponsoredGasNote | null>;

export const SPONSORED_GAS_TIMEOUT_MS = 4_000;

/** True only for a plan whose one transaction is the swap itself. */
export function sponsoredGasEligible(plan: readonly SwapStage[], routed: boolean): boolean {
  return !routed && plan.length === 1 && plan[0] === "swap";
}

/** The sponsor's name as printed (control characters and angle brackets dropped, 40 characters), or null. */
export function cleanSponsorName(raw: unknown): string | null {
  const name = String(raw ?? "")
    .replace(/[\u0000-\u001f<>]/g, "")
    .trim()
    .slice(0, 40);
  return name.length >= 2 ? name : null;
}

/** The line, word for word the Oriden wallet's. */
export function sponsoredGasLine(sponsor: string): string {
  return `Gas for this swap is paid by ${sponsor}`;
}

/** Runs the lookup with the timeout; any failure, an odd name or a missing fee is `null`. */
export async function lookupSponsoredGas(lookup: SponsoredGasLookup, calls: readonly SponsoredGasCall[], timeoutMs = SPONSORED_GAS_TIMEOUT_MS): Promise<SponsoredGasNote | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const answer = await Promise.race([
      lookup(calls),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    if (answer === null || typeof answer !== "object") return null;
    const sponsor = cleanSponsorName(answer.sponsor);
    const fee = typeof answer.fee === "string" ? answer.fee.trim() : "";
    return sponsor !== null && fee !== "" ? { sponsor, fee } : null;
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
