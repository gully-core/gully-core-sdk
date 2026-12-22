# Changelog — `@gullycore/connect` (was `@gullylabs/core-connect`)

## 0.3.0 (2026-12-22)

- The connect button shows a wallet line icon.
- Depends on `@gullycore/sdk` 0.7.0 (0.2.3 pinned 0.6.1, so an app on the latest SDK carried two copies).
- `createGullyCoreConfig({ pollingInterval })`: head polling defaults to 20 s (viem's 4 s default ran into RPC rate limits
  with a few tabs open).

## 0.2.3 (2026-12-20)

- Default mark is the Gully Core kit icon (gully-ops sites/_shared/brand/gully-core-kit/02-icon/gully-core-icon-orange.svg, sha256 a70e62714e1e2a5fb5863631f0435ab98ba5ef3ba1d06118f1f637978b34e6a8); the retired kit v4 icon is gone, from the files and from the text. The inlined modal mark already decoded to the kit file; its comment and README now say so, and scripts/core-mark.test.mjs pins the sha.

## 0.2.2 (2026-12-20)

- Links and text use current hosts and names only: the keyless RPC is `rpc.railhaus.xyz` (same service), no retired testnet hosts, repository `github.com/gully-core/gully-core-sdk`. A `domain-sweep` check runs before every pack and in the tests.

## Shipped in 0.2.3 (first release under the @gullycore name)

- **Renamed:** the package is now `@gullycore/connect` (was `@gullylabs/core-connect`), same version line; earlier versions stay on npm under the old name.
- **Breaking:** `gullyChainTestnet` (485590, retired) is removed; `GULLYCORE_TESTNET_CHAINS` is empty and `GULLYCORE_DEFAULT_CHAIN` is Base.

## 0.2.1 (2026-11-28)

- Depends on `@gullylabs/core-sdk` 0.4.0 (0.2.0 pinned 0.3.1), so an app with the 0.4 SDK has one copy of it. No API
  change. README: the package list says what is on npm, links gullycore.xyz.

## 0.2.0 on npm (2026-11, with core-sdk 0.3.1)

The 0.2.0 entry below was prepared but never published; it first goes to npm in the 0.3.1 batch, from the public
repo gully-core/gully-core-sdk, because `@gullylabs/create-core-app`'s template depends on it.

## 0.2.0 — 2026-10-14

First release on npm. The Gully Core wallet layer over RainbowKit and wagmi: the Gully Core chain list
(HyperEVM, BNB Chain, Robinhood Chain, Base) with measured public endpoints and cooldown on limit
answers, and the Gully Core theme in the sea-green action colour.

`GULLYCORE_DEPLOYED_CHAIN_IDS` names the four chains Gully Core is deployed on (999, 56, 4663,
8453), so the chain switcher lists them as available and every other chain as coming soon.
