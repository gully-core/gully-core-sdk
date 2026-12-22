# simple-launch

Launch a token in about ten lines: name, symbol, image, chain. One transaction creates the token,
opens its pool at a $3,000 market cap and locks the liquidity forever. Same defaults as the Quick
launch screen in the Gully Core app.

`launch.ts` is the whole example. It is the file the docs page "Launch a token" shows, and
`packages/sdk/test/examples.test.ts` compiles and runs it against the SDK source, so the docs and
the code cannot drift.

```ts
import { launchToken } from "./launch.js";
// publicClient and walletClient are viem clients you built for ONE Gully Core chain
// (Base 8453, BNB Chain 56, Robinhood Chain 4663, Kinetiq Elysium 99901, Anubis 6714).
const { hash, token, pool } = await launchToken(publicClient, walletClient, "Mochi", "MOCHI", "ipfs://<cid>");
```

The helper simulates the exact transaction first and refuses to send one that would revert. It
needs no key of its own. To see the cost without sending, call `planQuickLaunch` (same input) and
read `plan.launchFeeUsd`, `plan.summary` and `plan.simulation`.

From a terminal: `gullycore launch --quick --chain base --name Mochi --symbol MOCHI --image ipfs://<cid> --dry-run --from 0x...`
