// SPDX-License-Identifier: MIT
/**
 * `--template launch`: a one-page launch site. Name, ticker and icon in, a plain review, one wallet signature out,
 * on the SDK's `quickLaunch` (the same launch as the Gully Core app's Quick launch). A few files, no wallet kit,
 * no router: the smallest thing that launches a token. The full DEX / Launchpad app stays the default.
 */

import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { normalizeChain, SUPPORTED_CHAINS, toAppName, toPackageName } from "./options.js";
import { ScaffoldError } from "./scaffold.js";
import { applyTokens, findUnresolvedTokens } from "./template.js";
import { copyTree, isEmptyEnough, listFiles, readText, writeText } from "./util/fsx.js";

const SUBSTITUTED = ["package.json", "index.html", "README.md", "src/config.ts"];

export function launchTemplateRoot(fromDir = dirname(fileURLToPath(import.meta.url))): string {
  const candidates = [join(fromDir, "template-launch"), join(fromDir, "..", "template-launch"), join(fromDir, "..", "..", "template-launch")];
  for (const c of candidates) if (existsSync(join(c, "src", "config.ts"))) return c;
  throw new ScaffoldError(`Could not find the launch template. Looked in:\n  ${candidates.join("\n  ")}\nIf you are running from a checkout, run \`npm run build\` first.`);
}

export interface LaunchPageOptions {
  readonly directory: string;
  readonly chain?: string | undefined;
  readonly appName?: string | undefined;
}

export async function scaffoldLaunchPage(options: LaunchPageOptions, templateDir = launchTemplateRoot()): Promise<{ directory: string; chainId: number; chainName: string; filesWritten: number }> {
  const directory = options.directory.trim();
  if (directory === "") throw new ScaffoldError("A project directory is required.");
  const chainId = normalizeChain(options.chain ?? "8453");
  const chainName = SUPPORTED_CHAINS.get(chainId);
  if (chainName === undefined) throw new ScaffoldError(`chain ${chainId} has no Gully Core launch kit.`);
  const target = resolve(process.cwd(), directory);
  if (!(await isEmptyEnough(target))) throw new ScaffoldError(`${target} already exists and is not empty. Refusing to write into it.`);
  await copyTree(templateDir, target);
  const base = directory.split(/[\\/]/).filter((s) => s.length > 0).pop() ?? directory;
  const tokens = {
    __GULLYCORE_APP_NAME__: (options.appName ?? "").trim() || toAppName(base),
    __GULLYCORE_PACKAGE_NAME__: toPackageName(base),
    __GULLYCORE_CHAIN_ID__: String(chainId),
  };
  const files = await listFiles(target);
  if (files.length === 0) throw new ScaffoldError(`Copied 0 files out of ${templateDir}.`);
  for (const rel of files) {
    const abs = join(target, rel);
    if (rel === "_gitignore") {
      await writeText(join(target, ".gitignore"), await readText(abs));
      await rm(abs);
      continue;
    }
    if (!SUBSTITUTED.includes(rel.replace(/\\/g, "/"))) continue;
    const out = applyTokens(rel.replace(/\\/g, "/"), await readText(abs), tokens);
    const left = findUnresolvedTokens(out);
    if (left.length > 0) throw new ScaffoldError(`${rel} still contains unresolved placeholders: ${left.join(", ")}.`);
    await writeText(abs, out);
  }
  return { directory: target, chainId, chainName, filesWritten: files.length };
}
