# Changelog — `@gullycore/widgets` (was `@gullylabs/core-widgets`)

## Unreleased

- The lock badge and `<gully-buys>` show the Gully Core icon with a plain link to gullycore.xyz. No tracking.

## 0.5.1 (2026-12-25)

- **Routed fills through RouterHouse's fill router v2.** `RouterEndpointConfig` takes `fillRouterV2` (the address book's
  `fillRouterV2`). Pass it: without it the widget refuses the Router API's quotes on Base, BNB Chain, Robinhood Chain and
  Kinetiq Elysium. The calldata check also requires the swap's own deadline, no unexplained bytes, no app fee, and the same
  router the quote came from.
- The keyless RPC is Railhaus's public path, `https://rpc.railhaus.xyz/open/evm/<chain id>` (the same service; the first path keeps answering).
- Depends on `@gullycore/sdk` 0.7.1.

## 0.5.0 (2026-12-22)

- **Approvals are for the exact amount and lapse with the swap.** 0.4.2 and earlier asked for an unlimited ERC-20 approval to
  Permit2 and a 30-day unlimited Permit2 grant. Now both are for the swap's (or deposit's) own amount, and the Permit2 grant ends
  at its deadline, at most one hour ahead. Update if you embed the swap or liquidity widget.
- **Breaking (call-path helpers):** `buildPermitSingle` needs `amount` and takes `deadline`; `PERMIT_MAX_AMOUNT` and
  `PERMIT_EXPIRATION_SECONDS` are replaced by `PERMIT_AMOUNT_CEILING`, `APPROVAL_MAX_LIFETIME_SECONDS` and
  `approvalExpiration()`. A custom `ProtocolAdapter` gets an optional second argument (`{ deadline }`) in `buildApproval` and `signPermit2`.
- Icons on the connect, lock and swap buttons; an unpicked token is an empty slot, not a "?".
- Depends on `@gullycore/sdk` 0.7.0.
- Swap review: "Compared N venues" row (`RouteCompare`), read off the same router quote, net of any routing fee.
- `sponsoredGas` host lookup: a sponsor-paid swap shows the real fee and one "Gas for this swap is paid by ..." line
  (swap-only plans, never with an approval or a routed fill).
- `signNote` host lookup: one plain-words line about the exact call before the wallet prompt, drawn after the amounts;
  a line that calls a swap safe is dropped.

## 0.4.2 (2026-12-20)

- Default mark is the Gully Core kit icon (gully-ops sites/_shared/brand/gully-core-kit/02-icon/gully-core-icon-orange.svg, sha256 a70e62714e1e2a5fb5863631f0435ab98ba5ef3ba1d06118f1f637978b34e6a8); the retired kit v4 icon is gone, from the files and from the text. The lock badge loads it from `<site>/brand/02-icon/gully-core-icon-orange.svg` (answers 200 on gullycore.xyz); the old `/kit/gully-core-kit/` path answered 404.

## 0.4.1 (2026-12-20)

- Links and text use current hosts and names only: the keyless RPC is `rpc.railhaus.xyz` (same service), no retired testnet hosts, repository `github.com/gully-core/gully-core-sdk`. A `domain-sweep` check runs before every pack and in the tests.

## Shipped in 0.4.2 (first release under the @gullycore name)

- **Renamed:** the package is now `@gullycore/widgets` (was `@gullylabs/core-widgets`), same version line; earlier versions stay on npm under the old name. The error tag is `[@gullycore/widgets]`.
- `<gully-buys>`: testnet 485590 is retired and no longer a served chain; every chain reads app.gullycore.xyz.

## 0.4.0 (2026-11-28, on npm with core-sdk 0.4.0; prepared 2026-11-12)

Buy alerts for any website, no Telegram group needed.

- `<gully-buys chain="8453" token="0x…">`: real-time buys of a token in every Gully Core pool
  it has on a chain, read from the pool managers' `Swap` logs through Railhaus's keyless
  project (15 s poll while the tab is visible) after a history from the Gully Core API, so
  the widget is never empty. No API key. Chains: Base, BNB Chain, Robinhood Chain, Kinetiq
  Elysium, Anubis, the retired testnet (485590).
- Three layouts by attribute: `feed` (card list), `strip` (one bar across the page),
  `toast` (corner pop-ups). `sells` shows sells too (red). `theme` dark (default), light, auto.
- Dollars first ("$42.10") with the quote amount in small print, from the API's price
  answer; an unpriced quote says "unpriced". The buy bot's emoji scale (one per `step`
  dollars, up to 40). Links: the trade on the chain's explorer, the token page on the
  Gully Core app.
- Shadow DOM, `--gully-buys-*` custom properties, `prefers-reduced-motion` honoured.
- React: `BuysFeed`. Pure model exported for tests (`parseBuysAttributes`, `mergeTape`,
  `emojiCount`, `alertView`, `buysSnippet`).
- New standalone bundle `buys.js` / `buys.mjs` (IIFE global `GullyBuys`), hosted at
  https://gullycore.xyz/buys.js. Docs: https://docs.gullycore.xyz/buy-alerts/.

## 0.3.0 on npm (2026-11, with core-sdk 0.3.1)

The 0.3.0 entry below was prepared but never published; it first goes to npm in the 0.3.1 batch, from the public
repo gully-core/gully-core-sdk, because `@gullylabs/create-core-app`'s template depends on it.

## 0.3.0 — 2026-10-14

First release on npm. Depends on `@gullylabs/core-sdk` ^0.2.0.

- `SwapWidget`: one layout everywhere (You pay / You receive, balance fractions, flip, back-solve
  for a typed output, collapsible summary, price-impact colours, review step).
- Routed fills through the Gully Core router, with Permit2 by signature and every router
  transaction checked by the SDK's `verifySwapCalldata`.
- Pay with the native coin into a wrapped-native pool, and receive it on a sell.
- Real token logos through the `tokenLogo` provider prop; market-hours and price-band notes on
  stock pairs.
- Dark theme by default; the sea-green action colour.
