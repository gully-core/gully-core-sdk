// SPDX-License-Identifier: MIT
/**
 * The Gully Core banner for --help and --version: the orange kit's hex-C icon as six lines of ASCII (rendered from
 * gully-ops sites/_shared/house-banners/kit/gully-core-icon-transparent-dark.svg, sha256 c663baae2a3dc34d…, the same
 * six lines as @gullycore/cli), in the kit orange, with the name and the links beside it.
 *
 * Shown only on a colour terminal: never when NO_COLOR is set, TERM=dumb, CI is set or stdout is not a TTY.
 */

export const LINKS = {
  site: "https://gullycore.xyz",
  docs: "https://docs.gullycore.xyz",
  status: "https://status.gullylabs.xyz",
  support: "team@gullylabs.xyz",
} as const;

export const NPM_PACKAGE = "@gullycore/create-app";

export const MARK: readonly string[] = ["   :*@@*:", ".*@%+::+%@-", ".@* +%%+", ".@* +%%+", ".*@%+::+%@-", "   :*@@*:"];

const CSI = `${String.fromCharCode(27)}[`;
const ORANGE = `${CSI}38;2;253;119;22m`;
const MUTED = `${CSI}38;2;189;178;156m`;
const RESET = `${CSI}0m`;

export function bannerOn(stream: { isTTY?: boolean } = process.stdout, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env["NO_COLOR"] !== undefined && env["NO_COLOR"] !== "") return false;
  if (env["TERM"] === "dumb" || (env["CI"] ?? "") !== "") return false;
  return stream.isTTY === true;
}

/** Six lines, or "" when the banner is off. */
export function banner(on: boolean = bannerOn()): string {
  if (!on) return "";
  const beside = [`${CSI}1mGully Core${RESET}`, `${MUTED}create-app${RESET}`, "", `${MUTED}site${RESET}  gullycore.xyz`, `${MUTED}docs${RESET}  docs.gullycore.xyz`, ""];
  return `${MARK.map((row, i) => `  ${ORANGE}${row.padEnd(12)}${RESET}${beside[i] ? `  ${beside[i]}` : ""}`).join("\n")}\n`;
}
