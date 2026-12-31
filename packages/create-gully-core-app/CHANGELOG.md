# Changelog — `@gullycore/create-app` (was `@gullylabs/create-core-app`)

## 0.6.5 (2026-12-30)

- Routed swaps work in new projects on Base, BNB Chain and Robinhood Chain. The template did not hand the swap box the second fill
  router, so it refused every routed quote there (`FILL_ROUTER_MISMATCH`) and stayed on Gully Core pools. Projects made with 0.6.4:
  pass `fillRouterV2` from the SDK address book in `src/config/resolve.ts`.
- The Fees page and `gullycore:verify` read the fee from the router the API fills through on that chain.

## 0.6.4 (2026-12-25)

- The templates install `@gullycore/sdk` ^0.7.1 and `@gullycore/widgets` ^0.5.1: routed swaps through RouterHouse's fill router v2 work in new projects.
- `--chain morion-testnet` (7878787) builds an app on the test network, where ETH and tokens have no value.

## 0.6.3 (2026-12-22)

- The templates install `@gullycore/sdk` ^0.7.0, `@gullycore/connect` ^0.3.0 and `@gullycore/widgets` ^0.5.0: new projects ask for
  exact-amount approvals that lapse with the swap.

## 0.6.2 (2026-12-20)

- Default mark is the Gully Core kit icon (gully-ops sites/_shared/brand/gully-core-kit/02-icon/gully-core-icon-orange.svg, sha256 a70e62714e1e2a5fb5863631f0435ab98ba5ef3ba1d06118f1f637978b34e6a8); the retired kit v4 icon is gone, from the files and from the text. The template's public/logo.svg is that file. The template asks for @gullycore/connect ^0.2.3 and @gullycore/widgets ^0.4.2.

## 0.6.1 (2026-12-20)

- Links and text use current hosts and names only: the keyless RPC is `rpc.railhaus.xyz` (same service), no retired testnet hosts, repository `github.com/gully-core/gully-core-sdk`. A `domain-sweep` check runs before every pack and in the tests.
- `--help` and `--version` open with Gully Core's mark on a colour terminal: the orange kit's hex-C icon as six
  lines of ASCII, with the site and docs links. It is off with `NO_COLOR`, `TERM=dumb`, under CI and on a pipe.
- `--version` prints `@gullycore/create-app <version> · https://docs.gullycore.xyz`.
- `--help` ends with Links: site, docs, status, support and the update command.

## Shipped in 0.6.2 (first release under the @gullycore name)

- **Renamed:** the package is now `@gullycore/create-app` (was `@gullylabs/create-core-app`), same version line; earlier versions stay on npm under the old name. `npm create @gullycore/app` runs it. The template installs `@gullycore/sdk`, `@gullycore/connect` and `@gullycore/widgets`; `gullycore:verify` asks `https://app.gullycore.xyz` (was a retired host).
- Testnet 485590 (`gully-testnet`) is retired and no longer accepted by `--chain`.

## 0.6.0 (2026-12-14)

- **`--template launch`**: a one-page launch site (name, ticker and icon in, a plain review, one wallet signature out) on
  the SDK's `quickLaunch`. `npx @gullylabs/create-core-app my-launch --template launch --chain base`. The default
  template (DEX / Launchpad / both) is unchanged.

## 0.5.0 (2026-12-06)

- The template installs `@gullylabs/core-sdk` ^0.5.0 (0.4.x was never published).

## 0.4.0 (2026-11-28)

- The template installs `@gullylabs/core-sdk` ^0.4.0, `@gullylabs/core-widgets` ^0.4.0 (adds the `<gully-buys>` buy
  alert widget) and `@gullylabs/core-connect` ^0.2.1. All three are published in the same batch, before this package.
- The "published versions only" test accepts the version this workspace publishes first, so the template can move
  to a new minor in the same release.

## 0.3.1 (2026-11-12)

- The scaffolded app installs from npm: `@gullylabs/core-connect` 0.2.0 and `@gullylabs/core-widgets` 0.3.0, which
  the template depends on, are published in the same batch (0.3.0's `npm install` failed with 404 on both).
- `--chain` accepts every display name `--help` prints ("gully chain testnet", "BNB Chain", any case).
- API keys link to <https://app.gullycore.xyz/app/developers> (was a retired page).
- The app's `npm run build` runs Vite with a 4 GB heap (`node --max-old-space-size=4096`, works on Windows): the
  wallet stack bundles ~5,700 modules and Vite ran out of memory at Node's default heap on a 3 GB machine.
- `--help` drops the "from a checkout" and "once the package is on npm" lines.

## 0.2.0 — 2026-10-14

First release on npm. The template installs `@gullylabs/core-sdk` ^0.2.0,
`@gullylabs/core-connect` ^0.2.0 and `@gullylabs/core-widgets` ^0.3.0.

- The template on the current stack: routed fills, token logos, USD figures with their source,
  animated interactive charts, market-cap-first launches, drafts.
- The Launches page shows each pool's market cap read from the chain.
