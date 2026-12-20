// SPDX-License-Identifier: MIT
/**
 * The Gully Core mark in the terminal: six lines of plain ASCII in the kit's orange, with the name and the
 * links beside it.
 *
 * MARK is the kit's hex-C icon (gully-ops sites/_shared/house-banners/kit/gully-core-icon-transparent-dark.svg,
 * sha256 c663baae2a3dc34d…, orange kit) rendered to 12 x 6 cells by ink coverage: a rendering of that file, not
 * a redraw. The same six lines head Gully Core's contract sources (gully-protocol
 * design/handover-2026-12-20/ascii-marks/gully-core.txt).
 *
 * Nothing at all when colour is off (NO_COLOR, TERM=dumb, not a TTY), under CI, or when the caller is
 * producing --json. A logo is decoration and must never reach a pipe or a parser.
 * GULLYCORE_LOGO=off|on overrides the detection (on still needs a TTY).
 */

import { LINKS, colourEnabled, ui } from "./brand.js";
import { jsonStdoutOn } from "./output.js";

type Mode = "off" | "ascii";

export const MARK: readonly string[] = [
  "   :*@@*:",
  ".*@%+::+%@-",
  ".@* +%%+",
  ".@* +%%+",
  ".*@%+::+%@-",
  "   :*@@*:",
];

const env = (k: string): string => process.env[k] ?? "";

export function logoMode(stream: NodeJS.WriteStream = process.stdout): Mode {
  const forced = env("GULLYCORE_LOGO").toLowerCase();
  if (forced === "off" || forced === "none" || forced === "0") return "off";
  if (stream.isTTY !== true || jsonStdoutOn()) return "off";
  if (forced === "on" || forced === "1") return "ascii";
  if (!colourEnabled()) return "off";
  if (env("CI") !== "") return "off";
  return "ascii";
}

const host = (url: string): string => url.replace(/^https:\/\//, "");

/** The banner as a string for `stream`, or "" when none should be shown. Six lines at most. */
export function renderLogo(stream: NodeJS.WriteStream = process.stdout, mode: Mode = logoMode(stream)): string {
  if (mode === "off") return "";
  const beside: readonly string[] = [
    ui.bold("Gully Core"),
    ui.muted("by Gully Labs"),
    "",
    `${ui.muted("site")}  ${host(LINKS.site)}`,
    `${ui.muted("docs")}  ${host(LINKS.docs)}`,
    "",
  ];
  return `${MARK.map((row, i) => {
    const text = beside[i] ?? "";
    return `  ${ui.accent(row.padEnd(12))}${text === "" ? "" : `  ${text}`}`.replace(/\s+$/, "");
  }).join("\n")}\n`;
}

/** Writes the logo once per process, before an interactive flow or the help screen. */
let shown = false;
export function printLogo(stream: NodeJS.WriteStream = process.stdout): void {
  if (shown) return;
  shown = true;
  const out = renderLogo(stream);
  if (out !== "") stream.write(`\n${out}\n`);
}
