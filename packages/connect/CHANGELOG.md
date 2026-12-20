# Changelog — `@gullycore/connect` (was `@gullylabs/core-connect`)

## 0.2.2 (2026-12-20)

- Links and text use current hosts and names only: the keyless RPC is `rpc.railhaus.xyz` (same service), no retired testnet hosts, repository `github.com/gully-core/gully-core-sdk`. A `domain-sweep` check runs before every pack and in the tests.

## Unreleased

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
