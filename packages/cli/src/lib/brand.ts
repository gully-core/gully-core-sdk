// SPDX-License-Identifier: MIT
/**
 * Terminal styling in the Gully Core kit's colours (orange kit, Console Night), and nothing else.
 *
 * There is no red in what the terminal uses, so an error is carried by its wording and weight.
 * THE MARK lives in ./logo.ts: the kit's hex-C icon rendered to six lines of ASCII.
 *
 * Colour is off when `NO_COLOR` is set, when `TERM=dumb`, or when the stream is not a TTY — which is
 * picocolors' own detection (it also honours `FORCE_COLOR`). Kit colours are 24-bit escapes, so they
 * are only emitted when colour is on at all.
 */

import pc from "picocolors";

function colourOn(): boolean {
  if (process.env["NO_COLOR"] !== undefined && process.env["NO_COLOR"] !== "") return false;
  if (process.env["TERM"] === "dumb") return false;
  if (process.env["FORCE_COLOR"] !== undefined && process.env["FORCE_COLOR"] !== "0") return true;
  return pc.isColorSupported && process.stdout.isTTY === true;
}

let enabled = colourOn();

/** For tests: pin colour on or off. */
export function setColour(on: boolean): void {
  enabled = on;
}

export function colourEnabled(): boolean {
  return enabled;
}

/**
 * Gully Core's own kit, "Console Night" (dark is the default): the --gu-* tokens of gully-ops
 * sites/_gullycore/pixel/design-a/assets/gc-gu-tokens.css, dark values. The orange is the kit's one accent.
 */
export const BRAND_COLORS = {
  accent: "#FD7716",
  ink: "#FEF4E3",
  muted: "#BDB29C",
  line: "#2B2820",
  void: "#0F0E0B",
  up: "#22AF7E",
} as const;

/** The three the terminal uses. */
export const KIT = {
  accent: BRAND_COLORS.accent,
  success: BRAND_COLORS.up,
  muted: BRAND_COLORS.muted,
} as const;

/** The links every help screen and --version carry (gully-ops stack/registry/products.json, id gully-core). */
export const LINKS = {
  site: "https://gullycore.xyz",
  docs: "https://docs.gullycore.xyz",
  status: "https://status.gullylabs.xyz",
  support: "team@gullylabs.xyz",
} as const;

/** The npm package to update to: the scope moved from @gullylabs to @gullycore. */
export const NPM_PACKAGE = "@gullycore/cli";

/** The one line every command opens with (never in --json). */
export const BRAND_LINE = "Gully Core by Gully Labs · a fork of PancakeSwap Infinity";

function rgb(hex: string): (text: string) => string {
  const n = Number.parseInt(hex.slice(1), 16);
  const open = `\u001B[38;2;${(n >> 16) & 255};${(n >> 8) & 255};${n & 255}m`;
  return (text) => (enabled ? `${open}${text}\u001B[39m` : text);
}

const accent = rgb(KIT.accent);
const green = rgb(KIT.success);
const grey = rgb(KIT.muted);

export const ui = {
  accent,
  success: green,
  muted: grey,
  bold: (t: string): string => (enabled ? pc.bold(t) : t),
  /** A step header: `Step 2 of 6 · Opening market cap`. */
  step: (index: number, total: number, title: string): string =>
    `${accent(enabled ? pc.bold(`Step ${index} of ${total}`) : `Step ${index} of ${total}`)} ${grey("·")} ${title}`,
} as const;

/** Removes ANSI escapes, for measuring and for tests. */
export function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\u001B\[[0-9;]*m/g, "");
}
