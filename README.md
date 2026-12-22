<!-- gully-header:start (generated: gully-labs/.github brand/readme, do not edit by hand) -->
<a href="https://gullycore.xyz">
  <picture>
    <source media="(prefers-color-scheme: dark) and (max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-core-sdk-dark-narrow.svg">
    <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-core-sdk-light-narrow.svg">
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-core-sdk-dark.svg">
    <img alt="Gully Core: gully-core-sdk. Build on Gully Core. SDK, CLI and app template for Gully Core on Anubis, Robinhood Chain, Base, BNB Chain and Kinetiq Elysium." src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-core-sdk-light.svg" width="100%">
  </picture>
</a>

<p align="center">
  <a href="https://gullycore.xyz"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/site-dark.svg"><img alt="Website: gullycore.xyz" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/site-light.svg" height="40"></picture></a>
  <a href="https://app.gullycore.xyz"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/app-dark.svg"><img alt="Open the Gully Core app" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/app-light.svg" height="40"></picture></a>
  <a href="https://docs.gullycore.xyz"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/docs-dark.svg"><img alt="Docs" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/docs-light.svg" height="40"></picture></a>
  <a href="https://x.com/gullycore"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/x-dark.svg"><img alt="Gully Core on X" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/x-light.svg" height="40"></picture></a>
  <a href="https://github.com/gully-core/gully-core-sdk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/github-dark.svg"><img alt="Gully Core SDK on GitHub" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/github-light.svg" height="40"></picture></a>
  <a href="https://www.npmjs.com/package/@gullycore/sdk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/npm-dark.svg"><img alt="@gullycore/sdk on npm" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/core/npm-light.svg" height="40"></picture></a>
</p>
<p align="center">
  <a href="https://www.npmjs.com/package/@gullycore/sdk"><img alt="npm @gullycore/sdk" src="https://img.shields.io/npm/v/%40gullycore%2Fsdk?color=FD7716&label=npm%20%40gullycore%2Fsdk"></a>
  <a href="https://github.com/gully-core/gully-core-sdk/blob/HEAD/LICENSE"><img alt="Licence" src="https://img.shields.io/github/license/gully-core/gully-core-sdk?color=FD7716"></a>
  <a href="https://github.com/gully-core/gully-core-sdk/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gully-core/gully-core-sdk/actions/workflows/ci.yml/badge.svg"></a>
</p>

**What it is:** TypeScript tools for [Gully Core](https://gullycore.xyz): the SDK, the `gullycore` CLI and an app template for a DEX or a launchpad. MIT.  
**Install:** `npm i @gullycore/sdk viem`  
**First call:** `npm create @gullycore/app@latest my-app`: scaffold a DEX or a launchpad app

---
<!-- gully-header:end -->

# Gully Core SDK

The packages moved to the `@gullycore` npm scope: `@gullylabs/core-sdk` is now `@gullycore/sdk`, `core-cli` is
`@gullycore/cli`, `core-connect` is `@gullycore/connect`, `create-core-app` is `@gullycore/create-app` and
`core-widgets` is `@gullycore/widgets`. The older versions stay on npm under the old names.

TypeScript tools for [Gully Core](https://gullycore.xyz), the shared liquidity core by Gully Labs, built on
the PancakeSwap Infinity core (forked). MIT licensed.

| Package | What it is | npm |
|---|---|---|
| [`@gullycore/sdk`](packages/sdk) | The address book for every Gully Core chain, pool keys and ids, hook permission bitmaps, typed events, quotes, launches, locks, vaults, orders and the Router API client. ESM and CommonJS, with types. Only dependency: `viem`. | `npm i @gullycore/sdk viem` |
| [`@gullycore/cli`](packages/cli) | The `gullycore` command: swap, pools, liquidity, launches, locks, fees and chains from a terminal. Every send is simulated first; it signs only with an encrypted keystore or a hardware wallet. | `npm i -g @gullycore/cli` |
| [`@gullycore/create-app`](packages/create-gully-core-app) | The app template: scaffold a DEX, a Launchpad or both on Gully Core. | `npm create @gullycore/app@latest my-app` |
| [`@gullycore/create-hook`](packages/create-gully-core-hook) | The hook starter: a Foundry project with a hook contract, a test and a deploy script. | `npm create @gullycore/hook@latest my-hook` |
| [`@gullycore/connect`](packages/connect) | The template's wallet layer over RainbowKit and wagmi: the Gully Core chain list, a connect button and a chain switcher. | `npm i @gullycore/connect @rainbow-me/rainbowkit wagmi viem @tanstack/react-query` |
| [`@gullycore/widgets`](packages/widgets) | The template's React widgets: swap, launch, liquidity and locks, every send simulated first. | `npm i @gullycore/widgets viem react react-dom` |

## Quick start

```sh
npm i @gullycore/sdk viem                  # not on npm yet under @gullycore (0.3.1 is on npm as @gullylabs/core-sdk)
npm create @gullycore/app@latest my-app    # scaffold a DEX or launchpad app
```

```ts
import { GULLYCORE_CHAIN_IDS, getDeployment } from "@gullycore/sdk";
for (const id of GULLYCORE_CHAIN_IDS) console.log(id, getDeployment(id)?.vault);
```

Try Gully Core: [gullycore.xyz](https://gullycore.xyz/?utm_source=github&utm_medium=readme&utm_campaign=gully-core-sdk) · docs: [docs.gullycore.xyz](https://docs.gullycore.xyz/?utm_source=github&utm_medium=readme&utm_campaign=gully-core-sdk). If the SDK helps you, star this repo and follow [@gullycore on X](https://x.com/gullycore).

CommonJS note: `require("@gullycore/sdk")` works at runtime. viem publishes ESM-only type definitions, so a
TypeScript project compiled as CommonJS with `moduleResolution: node16` needs `skipLibCheck` (the default in most
setups); ESM and bundler projects need nothing.

Docs: <https://docs.gullycore.xyz>. Contracts, deployment records and the integration guide:
<https://github.com/gully-core/gully-core>.

## Chains

Every address in the SDK is generated from the public deployment records in
[gully-core/gully-core `deployments/`](https://github.com/gully-core/gully-core/tree/main/deployments). A sync check
(`pnpm sync-check`) fails when the SDK, those records and <https://gullycore.xyz/manifest.json> disagree.

| Chain | Chain id | Native coin | Keyless RPC (Railhaus) |
|---|---|---|---|
| Anubis | 6714 | gasDAI (gas only: send no native value) | `https://rpc.gullyrpc.xyz/gullychain/evm/6714` |
| Robinhood Chain | 4663 | ETH | `https://rpc.gullyrpc.xyz/gullychain/evm/4663` |
| Base | 8453 | ETH | `https://rpc.gullyrpc.xyz/gullychain/evm/8453` |
| BNB Chain | 56 | BNB | `https://rpc.gullyrpc.xyz/gullychain/evm/56` |
| Kinetiq Elysium | 99901 | HYPE | `https://rpc.gullyrpc.xyz/gullychain/evm/99901` |

The keyless endpoints are rate limited. For production traffic use your own Railhaus key
(<https://railhaus.xyz>) or any RPC for the chain.

## A swap quote in five minutes

```bash
mkdir quote && cd quote && npm init -y && npm i @gullycore/sdk viem
```

`quote.mjs`:

```js
import { createPublicClient, http, parseEther, formatUnits } from "viem";
import { applySlippage, quoteExactInputSingle, requireDeployment } from "@gullycore/sdk";

const chainId = Number(process.argv[2] ?? 8453);   // any chain id from the table above
const book = requireDeployment(chainId);           // every address comes from the book: never paste one
const client = createPublicClient({ transport: http(`https://rpc.gullyrpc.xyz/gullychain/evm/${chainId}`) });

// A pool key. Find pools with `gullycore pool list --chain <id>` or the Gully Core API
// (https://app.gullycore.xyz/v1/chains/<id>/pools), then fill in its key.
const poolKey = {
  currency0: "0x0000000000000000000000000000000000000000", // native coin
  currency1: "0x...",                                      // the other token
  hooks: "0x...",
  poolManager: book.clPoolManager,
  fee: 8388608,                                            // the pool's fee field (this value = dynamic fee)
  parameters: "0x...",
};

// The quoter runs the real swap against current state with eth_call. Nothing is sent.
const { result } = await client.simulateContract(
  quoteExactInputSingle({ quoter: book.clQuoter, poolKey, tokenIn: poolKey.currency0, amountIn: parseEther("0.01") }),
);
console.log("out", formatUnits(result[0], 18), "min out at 0.5%", formatUnits(applySlippage(result[0], 50), 18));
```

```bash
node quote.mjs 8453     # Base
```

The same quote from the CLI, with the pool found for you:

```bash
gullycore pool list --chain 8453 --from-chain
gullycore swap quote --chain 8453 --pool <poolId> --in ETH --out <token> --amount 0.01
```

Per chain:

- **Base (8453), BNB Chain (56), Robinhood Chain (4663), Kinetiq Elysium (99901):** the contracts are live and
  source-verified. A quote needs a pool on that chain; `gullycore pool list --chain <id>` shows what exists.
- **Anubis (6714):** gasDAI pays gas only, so a swap from the native coin is refused. Quote token-to-token pools,
  and keep `value` at 0 (`assertNativeValue(book, value)` throws otherwise).

To send a swap, see the SDK README ([packages/sdk](packages/sdk/README.md)): build the call, simulate the exact
bytes with `eth_call`, then send them.

## Develop

Node 20 or newer and pnpm 10.

```bash
pnpm install
pnpm build        # every package
pnpm typecheck
pnpm test         # unit tests, offline
pnpm sync-check   # SDK records == gully-core deployments == gullycore.xyz/manifest.json (network)
pnpm smoke        # pack every package, install the tarballs in a fresh project, read-only quotes on testnet and a mainnet
```

### Where the source lives

These packages are developed inside Gully Labs' Gully Core monorepo, where the Gully Core apps consume them as
workspace packages, and are mirrored here by a sync step on every release. This repository is the public source
of every published version: each npm release is tagged here (`v0.3.1`, `v0.4.0`, ...) and built from this tree.
Issues and pull requests are welcome here; an accepted change is applied in the monorepo and mirrored back in the
next sync, so the two never drift.

## Releasing

`scripts/publish.sh` publishes from a clean checkout of a tagged commit. It runs the build, the tests, the sync check
and the tarball smoke test, then `npm publish` for each package in order (sdk, connect, widgets, create-app, cli, create-hook). It reads an npm
automation token from `NPM_TOKEN` when one is set, or uses the npm login of the machine it runs on. When GitHub Actions
runs, `.github/workflows/release.yml` does the same on a `v*` tag with npm provenance.

## Licence and credits

MIT, see [LICENSE](LICENSE) and [NOTICE](NOTICE). The SDK holds no Solidity: it describes contracts that are
GPL-2.0-or-later (Gully Core, built on PancakeSwap Infinity), and importing it does not bring their licence into your
code. Security reports: [SECURITY.md](SECURITY.md).
