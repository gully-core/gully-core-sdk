#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/* Tarball smoke test: what npm would ship, installed the way a user installs it.

   1. `pnpm pack` each package (workspace:* ranges become real versions) into .smoke/tarballs.
   2. A fresh project in .smoke/project installs the sdk, cli, create-app and create-hook tarballs and viem from the npm registry.
   3. Checks, all read-only (nothing is signed or sent):
      - ESM import and CommonJS require of @gullycore/sdk resolve, with the six chains in the book (five mainnets, Morion Testnet);
      - the installed CLI's dependency on the SDK is a real version, not a workspace range;
      - a mainnet (Base, 8453 by default): every core contract in the book has code, the fee controller's
        builderFee() is the rate the owner set for the date (0.125 % before 2027-03-01, then 0.30 %), and the quoter answers a quote (or, where no pool exists yet,
        refuses it on chain with a revert, which proves the contract and RPC path);
      - `gullycore chain list --json` and `gullycore --version` from the installed bin;
      - `cli --version` (the bin `npx @gullycore/cli` runs);
      - `create-hook --help` and one scaffolded project (the CLI it installs is the packed one);
      - `create-app` scaffolds a project from the installed tarball, and that project installs (its @gullycore
        dependencies pointed at the packed tarballs: sdk, connect, widgets) and runs `npm run build`.

   node scripts/smoke-pack.mjs [--mainnet 8453] [--keep]
     SMOKE_RPC_BASE   default https://rpc.railhaus.xyz/open/evm  (the chain id is appended)
   Exit 0 = every check passed. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const mainnet = Number(args[args.indexOf("--mainnet") + 1] && args.includes("--mainnet") ? args[args.indexOf("--mainnet") + 1] : 8453);
const rpcBase = process.env.SMOKE_RPC_BASE || "https://rpc.railhaus.xyz/open/evm";
const smoke = join(root, ".smoke");
const tarballs = join(smoke, "tarballs");
const project = join(smoke, "project");
const win = process.platform === "win32";
const run = (cmd, argv, cwd, opts = {}) => execFileSync(cmd, argv, { cwd, stdio: opts.capture ? ["ignore", "pipe", "pipe"] : "inherit", encoding: "utf8", shell: win, env: { ...process.env, ...(opts.env || {}) }, maxBuffer: 64 << 20 });

rmSync(smoke, { recursive: true, force: true });
mkdirSync(tarballs, { recursive: true });
mkdirSync(project, { recursive: true });

for (const pkg of ["sdk", "connect", "widgets", "create-gully-core-app", "cli", "create-gully-core-hook"]) run("pnpm", ["pack", "--pack-destination", tarballs], join(root, "packages", pkg));
const tgz = readdirSync(tarballs).filter((f) => f.endsWith(".tgz"));
const find = (prefix) => { const f = tgz.find((x) => x.startsWith(prefix)); if (!f) throw new Error(`no tarball ${prefix}*`); return join(tarballs, f); };
const sdkTgz = find("gullycore-sdk-"), cliTgz = find("gullycore-cli-"), createTgz = find("gullycore-create-app-"), hookTgz = find("gullycore-create-hook-");
const connectTgz = find("gullycore-connect-"), widgetsTgz = find("gullycore-widgets-");

writeFileSync(join(project, "package.json"), JSON.stringify({ name: "gully-core-smoke", private: true, type: "module" }, null, 2));
run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", sdkTgz, createTgz, cliTgz, hookTgz, "viem@^2"], project);

const cliPkg = JSON.parse(readFileSync(join(project, "node_modules", "@gullycore", "cli", "package.json"), "utf8"));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "ok  " : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
check("CLI depends on a real SDK version", /^\d+\.\d+\.\d+/.test(cliPkg.dependencies["@gullycore/sdk"]), cliPkg.dependencies["@gullycore/sdk"]);

/* CommonJS */
writeFileSync(join(project, "cjs.cjs"), `const sdk = require("@gullycore/sdk");
const d = require("@gullycore/sdk/deployments");
process.stdout.write(JSON.stringify({ ids: sdk.GULLYCORE_CHAIN_IDS, same: d.GULLYCORE_DEPLOYMENTS === sdk.GULLYCORE_DEPLOYMENTS, vault: sdk.requireDeployment(8453).vault }));`);
try {
  const r = JSON.parse(run("node", ["cjs.cjs"], project, { capture: true }));
  check("require('@gullycore/sdk') (CommonJS)", [...r.ids].map(Number).sort((a, b) => a - b).join() === "56,4663,6714,8453,99901,7878787" && /^0x[0-9a-fA-F]{40}$/.test(r.vault), `chains ${r.ids.join(",")}`);
} catch (e) { check("require('@gullycore/sdk') (CommonJS)", false, String(e.stderr || e.message).slice(0, 300)); }

/* CLI bin */
const bin = (name) => join(project, "node_modules", ".bin", win ? `${name}.cmd` : name);
try { const v = run(bin("gullycore"), ["--version"], project, { capture: true }).trim(); check("gullycore --version", v.includes(cliPkg.version), v); } catch (e) { check("gullycore --version", false, String(e.stderr || e.message).slice(0, 300)); }
try { const v = run(bin("cli"), ["--version"], project, { capture: true }).trim(); check("cli --version (npx @gullycore/cli)", v.includes(cliPkg.version), v); } catch (e) { check("cli --version (npx @gullycore/cli)", false, String(e.stderr || e.message).slice(0, 300)); }
try {
  const out = JSON.parse(run(bin("gullycore"), ["chain", "list", "--json"], project, { capture: true }));
  const rows = out.result?.chains ?? [];
  check("gullycore chain list --json", rows.filter((c) => c.deployed).length === 6 && rows.find((c) => c.chainId === 7878787)?.network === "testnet", `${rows.length} rows, ${rows.filter((c) => c.deployed).length} deployed`);
} catch (e) { check("gullycore chain list --json", false, String(e.stderr || e.message).slice(0, 300)); }

/* ESM: quotes */
writeFileSync(join(project, "quote.mjs"), `import { createPublicClient, http, parseUnits } from "viem";
import { BUILDER_FEE_ABI, GULLYCORE_CHAIN_IDS, applySlippage, quoteExactInputSingle, requireDeployment } from "@gullycore/sdk";

const rpcBase = ${JSON.stringify(rpcBase)};
const out = { ids: GULLYCORE_CHAIN_IDS };
const client = (id) => createPublicClient({ transport: http(\`\${rpcBase}/\${id}\`, { retryCount: 3, retryDelay: 800 }) });

// Mainnet: code at every core contract, builderFee, and the quoter path.
{
  const id = ${mainnet};
  const book = requireDeployment(id);
  const c = client(id);
  const names = ["vault", "clPoolManager", "binPoolManager", "universalRouter", "clQuoter", "binQuoter", "feeController", "clPositionManager"];
  const code = {};
  for (const n of names) code[n] = book[n] ? ((await c.getCode({ address: book[n] }))?.length ?? 0) > 2 : null;
  const builderFee = Number(await c.readContract({ address: book.feeController, abi: BUILDER_FEE_ABI, functionName: "builderFee" }));
  // USDC on the chain (the book lists only what Gully Core deployed or reads; these are the issuers' own tokens).
  const USDC = { 8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", 56: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d" };
  const usdc = (book.tokens ?? []).find((t) => /^USDC/.test(t.symbol)) ?? (USDC[id] ? { address: USDC[id] } : undefined);
  let quote = null;
  try {
    const [a, b] = [book.weth, usdc?.address].filter(Boolean).map((x) => x.toLowerCase()).sort();
    const key = { currency0: a, currency1: b, hooks: "0x0000000000000000000000000000000000000000", poolManager: book.clPoolManager, fee: 3000, parameters: "0x00000000000000000000000000000000000000000000000000000000000a0000" };
    const { result } = await c.simulateContract(quoteExactInputSingle({ quoter: book.clQuoter, poolKey: key, tokenIn: key.currency0, amountIn: 10n ** 15n }));
    quote = { answered: true, amountOut: String(result[0]) };
  } catch (e) { quote = { answered: false, revert: String(e.shortMessage || e.message).slice(0, 160) }; }
  out.mainnet = { id, block: String(await c.getBlockNumber()), code, builderFee, quote };
}
process.stdout.write(JSON.stringify(out, (_, v) => (typeof v === "bigint" ? String(v) : v)));
`);
try {
  const r = JSON.parse(run("node", ["quote.mjs"], project, { capture: true }));
  check("import '@gullycore/sdk' (ESM), six chains", [...r.ids].length === 6, r.ids.join(","));
  const m = r.mainnet;
  check(`mainnet ${m.id}: code at every core contract`, Object.values(m.code).every((v) => v !== false), JSON.stringify(m.code));
  /* Founding rate (owner, 2026-12-08): 1250 pips for pools created before 2027-03-01 00:00 UTC, 3000 from then. Read 1250 on Base,
     BNB Chain and Robinhood Chain on 2026-12-29. */
  const wantFee = Date.now() < Date.UTC(2027, 2, 1) ? 1250 : 3000;
  check(`mainnet ${m.id}: builderFee() == ${wantFee} pips`, m.builderFee === wantFee, `builderFee ${m.builderFee} pips`);
  check(`mainnet ${m.id}: quoter reached on chain (block ${m.block})`, m.quote.answered || /revert|PoolNotInitialized|execution reverted/i.test(m.quote.revert), m.quote.answered ? `out ${m.quote.amountOut}` : `no pool yet: ${m.quote.revert}`);
} catch (e) { check("ESM quotes", false, String(e.stderr || e.message).slice(0, 600)); }

/* create-hook from the installed tarball: the CLI it installs is the packed one, and an app template needs no contracts */
try {
  const hookPkg = JSON.parse(readFileSync(join(project, "node_modules", "@gullycore", "create-hook", "package.json"), "utf8"));
  check("create-hook depends on the packed CLI", hookPkg.dependencies["@gullycore/cli"] === cliPkg.version, hookPkg.dependencies["@gullycore/cli"]);
  const h = run(bin("create-hook"), ["--help"], project, { capture: true });
  check("create-hook --help names the npm command", h.includes("npx @gullycore/create-hook <name>"));
  run(bin("create-hook"), ["smoke-locks", "--template", "locks", "--yes"], project, { capture: true });
  check("create-hook scaffolds a project", existsSync(join(project, "smoke-locks", "package.json")));
} catch (e) { check("create-hook", false, String(e.stderr || e.stdout || e.message).slice(0, 400)); }

/* create-app from the installed tarball */
try {
  run(bin("create-app"), ["smoke-app", "--chain", "base", "--features", "dex", "--fee-bps", "0", "--yes", "--no-install"], project, { capture: true });
  check("create-app scaffolds a project", existsSync(join(project, "smoke-app", "gullycore.config.ts")));
} catch (e) {
  try { run(bin("create-app"), ["smoke-app", "--chain", "base", "--features", "dex", "--fee-bps", "0", "--yes"], project, { capture: true }); check("create-app scaffolds a project", existsSync(join(project, "smoke-app", "gullycore.config.ts"))); }
  catch (e2) { check("create-app scaffolds a project", false, String(e2.stderr || e2.stdout || e2.message).slice(0, 400)); }
}

/* The scaffolded app installs and builds: every @gullycore dependency of the template must be in this batch.
   The template's ranges are checked against the packed versions, then pointed at the tarballs (overrides too, so
   connect and widgets get the packed SDK) so this proves the batch before any of it is on npm. */
const app = join(project, "smoke-app");
if (existsSync(join(app, "package.json"))) {
  const packed = { "@gullycore/sdk": sdkTgz, "@gullycore/connect": connectTgz, "@gullycore/widgets": widgetsTgz };
  const appPkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  const wanted = Object.keys({ ...appPkg.dependencies, ...appPkg.devDependencies }).filter((n) => n.startsWith("@gullycore/"));
  const missing = wanted.filter((n) => !packed[n]);
  check("template's @gullycore dependencies are all in the batch", missing.length === 0, missing.length ? `not packed: ${missing.join(", ")}` : wanted.join(", "));
  const ver = (t) => /-(\d+\.\d+\.\d+(?:-[\w.]+)?)\.tgz$/.exec(t)[1];
  const rangeOk = wanted.filter((n) => packed[n]).every((n) => { const r = appPkg.dependencies[n] ?? appPkg.devDependencies[n]; const [maj, min] = r.replace(/^[\^~]/, "").split("."); const [pm, pn] = ver(packed[n]).split("."); return maj === pm && (maj !== "0" || min === pn); });
  check("template's @gullycore ranges match the packed versions", rangeOk, wanted.map((n) => `${n}@${appPkg.dependencies[n]}`).join(" "));
  for (const [n, t] of Object.entries(packed)) if (appPkg.dependencies[n]) appPkg.dependencies[n] = `file:${t.split("\\").join("/")}`;
  appPkg.overrides = { "@gullycore/sdk": `file:${sdkTgz.split("\\").join("/")}` };
  writeFileSync(join(app, "package.json"), JSON.stringify(appPkg, null, 2));
  try { run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], app, { capture: true }); check("scaffolded app: npm install", true); }
  catch (e) { check("scaffolded app: npm install", false, String(e.stderr || e.message).slice(0, 400)); }
  /* Every chain the router API serves: the scaffolded app's swap box takes its quote. A box that lacks a chain's fill router refuses all of them. */
  try { run("npx", ["vitest", "run", "src/lib/routing.live.test.ts"], app, { capture: true, env: { LIVE: "1" } }); check("scaffolded app: routed quotes accepted on every served chain", true); }
  catch (e) { check("scaffolded app: routed quotes accepted on every served chain", false, String(e.stdout || "").slice(-1200) + String(e.stderr || e.message).slice(-600)); }
  try { run("npm", ["run", "build"], app, { capture: true }); check("scaffolded app: npm run build", existsSync(join(app, "dist", "index.html"))); }
  catch (e) { check("scaffolded app: npm run build", false, String(e.stdout || "").slice(-800) + String(e.stderr || e.message).slice(-1200)); }
}

const bad = results.filter((r) => !r.ok);
writeFileSync(join(smoke, "report.json"), JSON.stringify(results, null, 2));
console.log(`SMOKE: ${bad.length === 0 ? "PASS" : "FAIL"} ${results.length - bad.length}/${results.length}`);
if (!args.includes("--keep") && bad.length === 0) rmSync(project, { recursive: true, force: true });
process.exit(bad.length === 0 ? 0 : 1);
