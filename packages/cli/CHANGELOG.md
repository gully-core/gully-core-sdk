# Changelog — `@gullycore/cli` (was `@gullylabs/core-cli`)

## 0.8.4 (2026-12-25)

- **Fixed: `gullycore pool list` could run for minutes with no output.** The command asked the API for 500 pools in one request; the API serves at most 200 and refused, so every list fell back to reading the chain's logs from the deployment block (on Base about 20 million blocks, 4,000+ requests). It now reads the API in pages of 200. `vault pools` had the same fault and the same fix.
- **The chain scan is bounded.** `--from-chain`, and the fallback when the API cannot answer, stop after 60 s with exit code 5 and say how many blocks were read and what to do next. `GULLYCORE_SCAN_TIMEOUT=<seconds>` changes the limit.
- An RPC that refuses a log request during the scan (a public endpoint's rate limit) ends it with one line and exit code 5 instead of a stack trace.
- `pool list` says where the list came from when it is empty ("from the API"), and `--json` carries `result.source`.
- **Fixed: `gullycore app` wrote `@gullycore/sdk` `^0.5.0` into a new project**, a version that is not on npm under this scope, so `npm install` failed outside a checkout. It now writes the SDK this CLI is built with (`^0.7.1`).
- Depends on `@gullycore/sdk` 0.7.1 (routed swaps through RouterHouse's fill router v2).
- `gullycore pool create` no longer says a chain with another fee rate is waiting for fee controller V5: Base, BNB Chain and Robinhood Chain charge 0.125% on new pools today.
- `gullycore doctor` no longer fails on Base when a new block arrives between its two reads.
- `gullycore chain list` shows Morion Testnet (7878787), marked as a testnet. `--chain morion-testnet` works; its ETH and tokens have no value.
- README: vaults are not open yet, so they are listed under Coming soon.

## 0.8.3 (2026-12-22)

- Depends on `@gullycore/sdk` 0.7.0 (0.8.2 pinned 0.6.1). No command changed.
- README: the devnet example no longer prints a private key, it points at the one `gullycore devnet` prints.

## 0.8.2 (2026-12-20)

- Default mark is the Gully Core kit icon (the terminal mark is the kit's hex-C icon, gully-core-icon-transparent-dark.svg sha256 c663baae…, rendered to ASCII); the retired kit v4 icon is gone, also from the changelog text.

## 0.8.1 (2026-12-20)

- Links and text use current hosts and names only: the keyless RPC is `rpc.railhaus.xyz` (same service), no retired testnet hosts, repository `github.com/gully-core/gully-core-sdk`. A `domain-sweep` check runs before every pack and in the tests.
- **Gully Core's own mark and colours in the terminal.** The help screen and `--version` open with the orange kit's
  hex-C icon as six lines of ASCII, with the name and the site and docs links beside it. It replaces the retired
  kit v4 icon and its emerald palette. The mark is off when `NO_COLOR` is set, when the output is not a
  terminal, under CI and with `--json`. `GULLYCORE_LOGO=off|on` overrides this.
- `--version` prints `gullycore <version> · https://docs.gullycore.xyz`. With `--json` the result is `{ version, docs }`.
- `--help` ends with LINKS: site, docs, status, support, and the update command `npm install -g @gullycore/cli@latest`.
- The brand line reads "Gully Core by Gully Labs · a fork of PancakeSwap Infinity". It makes no claim about an audit.

## Unreleased (shipped in 0.8.0)

- **Renamed:** the package is now `@gullycore/cli` (was `@gullylabs/core-cli`), same version line; earlier versions stay on npm under the old name. The bins are `gullycore`, `cli` (so `npx @gullycore/cli` runs) and the older `core-cli`; the hosted pad link is `https://app.gullycore.xyz/p/<pad>` (was a retired host).
- **Breaking:** Testnet 485590 (`gully-testnet` / `testnet` / `gully`) is retired: no longer a chain target or alias. `STOCK_TRADE_CHAIN` becomes `STOCK_TRADE_CHAINS` (empty: no network takes stock swaps until the next testnet); examples use `--chain base`. `smoke:testnet` removed.

## 0.8.0 (2026-12-14)

- **`gullycore launch --quick`**: the app's Quick launch from a terminal (No tax, $3,000 opening market cap, one locked
  pool, 1,000,000,000 supply). Needs `--name` and `--symbol`; `--image ipfs://<cid>` is the icon. The review is plain
  words with the cost in USD where a live price exists; the exact transaction is simulated first. `--dry-run` simulates
  and never signs; sending asks you to type the ticker, or pass `--yes`. Needs `@gullylabs/core-sdk` 0.6.0.

## 0.7.0 (2026-12-08)

- **`--json` on every command.** Every command, help screen, version, usage mistake and error prints exactly
  one `gullycore.cli/1` document on stdout (`result.help` for help; `ok: false` with
  `error: { message, hint, exitCode }` on a failure, `exitCode` equal to the process exit code). A group
  named alone (`gullycore vault --json`) is a usage failure carrying its help. Exit codes are listed in
  `gullycore --help` and below.
- **`--safe-batch <file>`** on every command that writes, settings and owner-only calls included: the steps
  are simulated from the Safe (`--safe <address>`, default the chain's governance Safe) and written as one Safe
  Transaction Builder file with the chain id, the Safe and the Builder's checksum. Nothing is signed or sent.
- **`gullycore router venues | quote | swap`**: the Router API's venues and the fee on each (0% on Gully Core
  pools, 0.15% at any other venue); `quote` and `swap` are `swap quote` / `swap exec` on the routed path.
- **`gullycore stocks list | quote | venues | swap`**: tokenised stocks priced against a fair price. Quote only on
  every mainnet; `swap` is refused anywhere but the retired testnet (485590).
- **`gullycore oracle feeds | read | pool`**: Cairn feeds on Kinetiq Elysium (beta, signers run by Gully Labs) and a pool's
  average price from its oracle hook. A stale, paused or empty feed exits 1 and is never shown as a price.
- **`gullycore orders place | list | cancel | withdraw`** and **`gullycore dca create | list | cancel`**: limit
  orders and DCA plans on the chains whose record names the contracts. Exact approvals to the contract; the
  level is snapped away from the price; the DCA price bound defaults to 5% under the price now.
- **`gullycore launchpad register | settings | show | earnings | claim`**: a hosted Launchpad end to end;
  `earnings` reads what an address can withdraw from launches, `claim` withdraws it, one call per balance.
- 0.6.0 was never published, so 0.7.0 carries everything it lists below.

## 0.6.0 (2026-12-08)

- **`gullycore vault pools`**: the pools that can host a vault. A vault places its range from a price oracle's
  average price, so only a CL pool with Gully Core's price oracle hook (or a pool of the same pair that can read
  one) can carry one. Shows the creation fee and the protocol fee read from the factory.
- **`gullycore vault create`** takes the whole strategy: `--base-width`, `--limit-width`, `--max-deviation`,
  `--rebalance-threshold`, `--twap-window`, `--cooldown`, `--curator-fee` (the SDK's defaults when left out). It
  checks every value against the contract's bounds and names the flag that is out of range, refuses a pool with no
  price oracle before anything is simulated, shows the address the vault will get, prints the settings and says
  they cannot be changed afterwards. `--curator-fee-bps` still works.
- **`gullycore vault withdraw`**: `--all`, `--percent <n>` or `--shares <n>`; pro rata in both currencies with a
  minimum-out guard from `--slippage`, optional `--recipient`.
- **`gullycore vault harvest`** and **`gullycore vault rebalance`**: the two upkeep calls anyone may send. A
  rebalance the vault's rules do not allow right now exits 4 with the reason in plain words and sends nothing.
- `vault info` prints the fixed settings and, with `--account`, what an address's shares are worth. `vault deposit`
  states its maximum-in guards. A chain whose record names no vault factory answers "No vault factory on this
  chain yet".
- Built on `@gullylabs/core-sdk` 0.5.0 (unchanged). 0.5.0 was never published, so 0.6.0 carries everything
  0.4.0 to 0.5.0 list below.

## 0.5.0 (2026-12-06)

- Built on `@gullylabs/core-sdk` 0.5.0 (adds the Cairn feeds entry point). No command changes; 0.4.x was never
  published, so 0.5.0 carries everything 0.4.0 and 0.4.1 list below.

## 0.4.1 (2026-11-29)

- **`gullycore solana <info|launch-types|launches|launchpads|locks|airdrops|splits>`**: Gully Core on Solana devnet,
  read only (`--mint`, `--rpc`, `--limit`, `--json`). It shows the five programs, the Squads, the fees read from the
  chain, the launch types, hosted launchpads with the caps the Squads set, locks, airdrops and splits. Nothing on the
  Solana side signs or sends.
- Built on `@gullylabs/core-sdk` 0.4.1.

## 0.4.0 (2026-11-28)

- `gullycore airdrop create --days 1` works. The factory checks `expiresAt >= block.timestamp + 1 day` when
  `createDrop` is mined, so "exactly one day from the block the CLI read" always reverted `InvalidExpiry` after the
  approval had been sent. The expiry now gets 15 minutes of head room (none at the 1825-day maximum).
- Built on `@gullylabs/core-sdk` 0.4.0. `gullycore init` / app codegen outside a checkout asks for `^0.4.0`.

## 0.3.1 (2026-11-12)

- `npx @gullylabs/core-cli <command>` works: a `core-cli` bin (same entry as `gullycore`). On 0.3.0 npx stopped
  with "could not determine executable to run" because the package had two bins and neither matched its name.
- The swap examples (README, `--help`) quote a pair the testnet can fill: ETH to gTGULLY
  (`0x3De9…2358`, 0.001 ETH). WETH to USDC.e answered "no configured source can fill this trade".

## 0.3.0 — unreleased

- `gullycore swap quote | exec`, through the Router API or one pool with `--pool`: expected and minimum out,
  fees and price impact before any signature. `gullycore quote` is `swap quote`.
- `gullycore pool list | info | create`, `gullycore liquidity add | remove` (CL and Bin), `gullycore fees`,
  `gullycore tokens list | info`, `gullycore chain list | status`, `gullycore config`,
  `gullycore completion`, and `gullycore lock position | status | claim`.
- `--dry-run` on every write, `--hardware ledger|trezor` through Foundry's `cast`, `GULLYCORE_KEYSTORE`,
  `GULLYCORE_KEYSTORE_PASSWORD` and `--network`, the same flag as `--chain`.
- Safety: a mainnet write needs a typed confirmation, or `--yes` with the network named on the command line.
  A slippage guard, a price impact guard and exact approvals. A write on a chain with no deployment is
  refused.
- Exit codes are now a stated interface (see the README), and `--json` covers `new`, `init` and `bitmap`.
  A `--json` failure's hint no longer lands on stdout.
- Chains: examples and messages follow the address book, which holds the retired testnet (485590) and Anubis. A chain
  with no deployment says so. Native value is refused on a gas-only chain, and `launch` defaults to its quote
  token there.
- `launch` follows launch kit release 2: the fixed 1,000,000,000 supply, the fixed 50% protocol share, and a
  tax that may last forever (`--tax-days forever`). Any tax used to be refused on such a kit.
- `gullycore new` and `devnet` fetch the public contracts, https://github.com/gully-core/gully-core at
  e98ab87, with their submodules. `devnet` deploys plainly: the public contracts carry no CREATE3 factory,
  so its deployment JSON has no `create3Factory` field any more.
- The bundled terminal logo was another project's. It now comes from a mark carried byte-identical and rendered
  for the terminal (since 0.8.1 the Gully Core kit's hex-C icon), and the colours are the kit's table.
- A user's RPC URL is no longer printed in a `cast send` line.

- `gullycore devnet` runs without a Gully Core checkout: inside a generated project it uses the
  project's `lib/gullycore-contracts`; anywhere else it clones the public contracts repository at
  the pinned commit into `<workdir>/contracts` once. `--core` / `GULLYCORE_CORE_PATH` and a checkout
  on disk still win.
- `gullycore devnet` no longer prints a key passed to `--deployer-key` in its PowerShell hint (only
  anvil's public test key is ever printed), and prints `BIN_POOL_MANAGER` beside `CL_POOL_MANAGER`.
- New hook template `bin-swap-counter`: a Bin pool hook on `BaseBinHook`, with a `BinPoolManager`
  test harness and a deploy script; `--bin-step` and a static `--fee` (at most 10%) apply to it.
- The agent guide (`AGENTS.md` / `CLAUDE.md` in every project) covers Bin pools.

## 0.2.0 — 2026-10-14

Ported version; never published to npm by Gully Labs.

- With no Gully Core checkout on disk, `create-gully-core-hook` / `gullycore new` fetches the public
  contracts repository (<https://github.com/gully-core/gully-core>) into the project as the
  submodule `lib/gullycore-contracts`, at one pinned commit, and checks the commit after the fetch.
- Generated hooks, tests and deploy scripts carry GPL-2.0-or-later.
- Generated app projects depend on `@gullylabs/core-sdk` ^0.2.0 from npm.
