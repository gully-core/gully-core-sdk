import { quickLaunch } from "@gullylabs/core-sdk/launchpad";
import type { PublicClient, WalletClient } from "viem";

/**
 * Launch a token: name, symbol, image and the chain your clients are on.
 * `walletClient` is yours (a browser wallet, a keystore, a hardware signer); this file never sees a key.
 */
export async function launchToken(publicClient: PublicClient, walletClient: WalletClient, name: string, symbol: string, image: string) {
  const launcher = walletClient.account!.address;
  const { plan, hash, token } = await quickLaunch(
    { public: publicClient, wallet: walletClient },
    { name, symbol, image, launcher }, // image: ipfs://<cid>
  );
  console.log(plan.summary.join("\n")); // what it did, in plain words
  return { hash, token, pool: plan.poolId };
}
