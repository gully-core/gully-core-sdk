// SPDX-License-Identifier: MIT
/**
 * A plain-words "what you are about to sign" line on the swap review (2026-12-20). The widget writes no such
 * line itself: the host passes `signNote`, a lookup that gets the exact call about to reach the wallet and
 * answers one sentence and who said it (for example an explainer service), or `null`. The widget draws it
 * under its own figures.
 *
 * Rules kept here, so no host can break them:
 *   - the widget's own quote and simulation stay the source of truth for every amount: the note is words only
 *     and is drawn after the amounts, never instead of them;
 *   - the note never says a swap is safe: a line with that word (or "risk-free", "guaranteed") is dropped;
 *   - only when the widget can build the exact call first (a swap-only plan, not a routed fill);
 *   - nothing on a timeout (8 s), an error or a `null` answer: the review stays as it always was.
 */
import type { Address, Hex } from "viem";

/** The call about to reach the wallet. */
export interface SignNoteCall {
  readonly chainId: number;
  readonly from: Address | null;
  readonly to: Address;
  readonly data: Hex;
  readonly value: bigint;
}

export interface SignNote {
  /** One sentence on what the call does. */
  readonly text: string;
  /** Who said it, as printed before the sentence ("Zayden"). */
  readonly by: string;
  /** Up to two things to look at, each a few words. */
  readonly checks?: readonly string[];
  /** `warn` draws the line in the warning colour. */
  readonly tone?: "ok" | "know" | "warn";
  /** A page with the full answer (https only). */
  readonly url?: string | null;
}

/** The host's lookup. Must resolve `null` for anything it cannot vouch for. */
export type SignNoteLookup = (call: SignNoteCall) => Promise<SignNote | null>;

export const SIGN_NOTE_TIMEOUT_MS = 8_000;

const BANNED = /\b(?:safe(?:ly|r|st|ty)?|risk[- ]free|guaranteed?)\b/i;

const clean = (raw: unknown, max: number): string =>
  String(raw ?? "")
    .replace(/[\u0000-\u001f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** The note as printed, or null when it is empty, unsigned (no `by`) or makes a claim the review never makes. */
export function cleanSignNote(raw: unknown): SignNote | null {
  if (raw === null || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const text = clean(r["text"], 180);
  const by = clean(r["by"], 24);
  if (text.length < 4 || by.length < 2 || BANNED.test(text)) return null;
  const checks = (Array.isArray(r["checks"]) ? r["checks"] : [])
    .map((c) => clean(c, 80))
    .filter((c) => c.length >= 2 && !BANNED.test(c))
    .slice(0, 2);
  const tone = r["tone"] === "warn" || r["tone"] === "know" ? r["tone"] : "ok";
  const url = typeof r["url"] === "string" && /^https:\/\/[^\s"<>]+$/.test(r["url"]) ? r["url"] : null;
  return { text, by, checks, tone, url };
}

/** Runs the lookup with the timeout; any failure or an unusable answer is `null`. */
export async function lookupSignNote(lookup: SignNoteLookup, call: SignNoteCall, timeoutMs = SIGN_NOTE_TIMEOUT_MS): Promise<SignNote | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const answer = await Promise.race([
      lookup(call),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    return cleanSignNote(answer);
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
