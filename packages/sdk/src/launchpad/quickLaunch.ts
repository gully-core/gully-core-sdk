// SPDX-License-Identifier: MIT
/**
 * Quick launch: a token on a locked pool in one call.
 *
 * This is the same launch the Gully Core app's "Quick launch" screen sends, written once for scripts,
 * bots and other apps. The defaults are the app's, and they are fixed on purpose so two launches can be
 * compared at a glance:
 *
 *   launch type   No tax (the NoTax preset: no opening fee, the steady pool fee from the first trade)
 *   opening cap   $3,000 (or the same value in the chain's quote currency where no dollar price exists)
 *   pool          one concentrated-range pool, 100% of the supply, locked forever
 *   supply        1,000,000,000, minted once
 *   creator       the launching wallet (operator and steward too); no creator tax; no vesting
 *
 * What it does, in this order, and nothing else:
 *
 *   1. reads the kit's limits on the chain, so the fee it shows is the fee the kit will take;
 *   2. turns the opening cap into a price with the SDK's exact integer maths;
 *   3. builds the one `createLaunch` call;
 *   4. SIMULATES it from the launcher's address. A call that would revert is never offered for signing;
 *   5. (`quickLaunch` only) sends it with the wallet the caller supplies, and waits for the receipt.
 *
 * No keys here. The caller passes a viem `PublicClient` and, to send, a `WalletClient` it built itself.
 */

import {
  decodeErrorResult,
  formatEther,
  getAddress,
  isAddress,
  parseUnits,
  type Address,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
  type WalletClient,
} from "viem";

import { defaultQuote, getDeployment, nativeValueAllowed, type GullyCoreDeployment } from "../deployments/index.js";
import { formatUsdAmount, marketCapFromOpeningPrice, openingPriceFromMarketCap, openingPriceFromNativeMarketCap, resolveNativeUsd, type NativeUsdRate } from "../price/index.js";
import { LAUNCHPAD_KIT_V2_ABI, LAUNCH_LEGS_ABI } from "./generated/abi.js";
import { PRESET, PRESET_PARAMS } from "./presets.js";
import { LAUNCH_TOKEN_DECIMALS, buildLaunchV2, launchSplitBounds, type BuiltLaunchV2, type LaunchDraftV2 } from "./kitV2/build.js";
import { readKitV2Limits } from "./kitV2/reads.js";
import { encodeInlineTokenMetadataURI } from "./kitV2/tokenMetadata.js";

/** Every error a failed launch can revert with from the kit's address (the kit's own plus LaunchLegs'). */
const REVERT_ABI = [
  ...LAUNCHPAD_KIT_V2_ABI.filter((x) => x.type === "error"),
  ...LAUNCH_LEGS_ABI.filter((x) => !LAUNCHPAD_KIT_V2_ABI.some((k) => k.type === "error" && k.name === x.name)),
];

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

/** The fixed terms of a quick launch. One place; the app's `launch/quick.ts` mirrors it. */
export const QUICK_LAUNCH = Object.freeze({
  preset: "NoTax",
  /** Opening market cap in whole US dollars. */
  openingCapUsd: 3_000,
  /** Whole tokens, minted once. */
  supplyWhole: 1_000_000_000n,
  tickSpacing: 60,
  widthInSpacings: 200,
});

/** Quote tokens that stand for one US dollar, by symbol. Anything else needs an explicit `usdPerQuote`. */
const DOLLAR_QUOTES: ReadonlySet<string> = new Set(["DAI", "USDC", "USDT", "USDS", "USDC.E"]);

export interface QuickLaunchInput {
  readonly name: string;
  readonly symbol: string;
  /** `ipfs://<cid>` of the icon. Omit for a token with no icon. Plain `https://` icons are refused: they can be swapped after people buy. */
  readonly image?: string | undefined;
  /** The wallet that launches; it becomes creator, operator and steward. */
  readonly launcher: Address;
  readonly description?: string | undefined;
  readonly website?: string | undefined;
  readonly x?: string | undefined;
  readonly telegram?: string | undefined;
  /** A ready `metadataURI` (for instance a pinned document). Replaces `image`/`description`/links. */
  readonly metadataURI?: string | undefined;
  /** 32 random bytes by default. Fix it to get a repeatable token address. */
  readonly userSalt?: Hex | undefined;
  /** Opening cap in whole US dollars. Default {@link QUICK_LAUNCH}.openingCapUsd. */
  readonly marketCapUsd?: number | undefined;
  /** The pool's quote. Default: the chain's own (`defaultQuote`): the native coin, or its ERC-20 where native is gas only. */
  readonly quote?: Address | undefined;
  /**
   * Opening market cap in whole units of the quote ("5" = 5 HYPE), for a chain with no live dollar price (Kinetiq Elysium
   * today). Used only when no dollar price is available; the plan then shows no dollar figure anywhere.
   */
  readonly marketCapQuote?: string | undefined;
  /** Dollars per ONE whole quote unit, from a source the caller trusts. Default: the SDK's live resolver, or 1 for a dollar token. */
  readonly usd?: NativeUsdRate | undefined;
}

export interface QuickLaunchSimulation {
  readonly ok: boolean;
  /** Plain words when `ok` is false. */
  readonly error?: string | undefined;
}

export interface QuickLaunchPlan {
  readonly chainId: number;
  readonly chainName: string;
  readonly kit: Address;
  /** The address the token will have. Cross-checked against the kit. */
  readonly token: Address;
  /** The exact transaction. */
  readonly tx: { readonly to: Address; readonly data: Hex; readonly value: bigint };
  /** Launch fee the kit takes, in the chain's native coin (wei). It is `tx.value`. */
  readonly launchFeeWei: bigint;
  readonly nativeSymbol: string;
  /** The same fee in dollars, `null` where no live price is available. */
  readonly launchFeeUsd: string | null;
  readonly quote: { readonly address: Address; readonly symbol: string; readonly decimals: number };
  /** Opening market cap as written in dollars ("3000.00") or in quote units when no dollar price exists. */
  readonly openingCap: { readonly usd: string | null; readonly quote: string };
  readonly supply: bigint;
  readonly poolId: Hex | undefined;
  readonly issues: BuiltLaunchV2["issues"];
  readonly simulation: QuickLaunchSimulation;
  /** Plain lines for a confirmation screen. */
  readonly summary: readonly string[];
}

/** Thrown for everything a person can fix; the message is the plain-words answer. */
export class QuickLaunchError extends Error {
  override readonly name = "QuickLaunchError";
}

function fail(message: string): never {
  throw new QuickLaunchError(message);
}

function randomSalt(): Hex {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function cleanHandle(h: string | undefined): string {
  return (h ?? "").trim().replace(/^@/, "");
}

/** Plain-words text for a revert or a transport error. */
export function quickLaunchErrorText(e: unknown, nativeSymbol: string): string {
  const walk = (e as { walk?: (fn: (x: unknown) => boolean) => unknown }).walk;
  const withData = typeof walk === "function" ? (walk.call(e, (x) => typeof (x as { data?: unknown })?.data === "string") as { data?: string } | null) : null;
  if (withData?.data !== undefined && /^0x[0-9a-fA-F]{8,}/.test(withData.data)) {
    try {
      const d = decodeErrorResult({ abi: REVERT_ABI, data: withData.data as Hex });
      return `The launch would be refused by the kit: ${d.errorName}. Nothing was sent.`;
    } catch {
      /* fall through to the message */
    }
  }
  const msg = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message ?? String(e);
  if (/insufficient funds|exceeds the balance/i.test(msg)) return `The wallet does not hold enough ${nativeSymbol} for the launch fee and the network fee. Nothing was sent.`;
  return `${msg.split("\n")[0]}. Nothing was sent.`;
}

/**
 * Build and simulate a quick launch. Sends nothing, needs no key.
 *
 * @throws QuickLaunchError for input a person can fix (missing name, unknown chain, no price to turn the cap into a price).
 */
export async function planQuickLaunch(client: PublicClient, input: QuickLaunchInput): Promise<QuickLaunchPlan> {
  const name = input.name.trim();
  const symbol = input.symbol.trim().toUpperCase();
  if (name === "") fail("The token needs a name.");
  if (symbol === "") fail("The token needs a ticker.");
  if (!isAddress(input.launcher)) fail("The launcher must be a wallet address.");
  const launcher = getAddress(input.launcher);

  const chainId = client.chain?.id ?? (await client.getChainId());
  const deployment: GullyCoreDeployment | undefined = getDeployment(chainId);
  if (deployment === undefined) fail(`Chain ${chainId} is not a Gully Core chain.`);
  const kit = deployment.launchpadV2.launchpadKitV2;
  if (kit === undefined || kit === null) fail(`Launching is not live on ${deployment.name} yet.`);
  const kitAddress = getAddress(kit);

  /* The pool's quote: the chain's own unless the caller names one. */
  const dq = defaultQuote(deployment);
  let quote = { address: dq.address as Address, symbol: dq.symbol, decimals: dq.decimals };
  if (input.quote !== undefined) {
    const t = deployment.tokens.find((x) => x.address.toLowerCase() === input.quote!.toLowerCase());
    if (t === undefined) fail(`${input.quote} is not a listed quote token on ${deployment.name}.`);
    quote = { address: getAddress(t.address), symbol: t.symbol, decimals: t.decimals };
  }
  const quoteIsNative = quote.address.toLowerCase() === ZERO_ADDRESS;
  if (quoteIsNative && !nativeValueAllowed(deployment)) fail(`${deployment.nativeCurrency.symbol} pays gas only on ${deployment.name}. Quote in ${defaultQuote(deployment).symbol}.`);

  const limits = await readKitV2Limits(client, kitAddress, { candidateQuotes: [quote.address] });
  const supply = parseUnits(QUICK_LAUNCH.supplyWhole.toString(), LAUNCH_TOKEN_DECIMALS);
  if (limits.rules !== undefined && limits.rules !== null && limits.rules.launchTotalSupply !== supply) {
    fail(`This kit mints ${limits.rules.launchTotalSupply} base units, not the quick launch supply.`);
  }

  /* Dollars per whole quote: caller's number, 1 for a dollar token, else the live native price. */
  let rate: NativeUsdRate | null = input.usd ?? null;
  let nativeRate: NativeUsdRate | null = null;
  if (!quoteIsNative && DOLLAR_QUOTES.has(quote.symbol.toUpperCase())) rate ??= { answer: 100_000_000n, answerDecimals: 8 };
  const nat = await resolveNativeUsd({ client, chainId });
  if (nat.ok) {
    nativeRate = { answer: nat.answer, answerDecimals: nat.answerDecimals };
    if (quoteIsNative) rate ??= nativeRate;
  }

  const capUsd = input.marketCapUsd ?? QUICK_LAUNCH.openingCapUsd;
  if (!(capUsd > 0)) fail("The opening market cap must be above zero.");
  let price: bigint;
  if (rate !== null) {
    price = openingPriceFromMarketCap({
      usdTarget: { amount: BigInt(Math.round(capUsd * 100)), decimals: 2 },
      totalSupply: supply,
      tokenDecimals: LAUNCH_TOKEN_DECIMALS,
      quoteUsd: rate,
      quoteDecimals: quote.decimals,
    });
  } else if (input.marketCapQuote !== undefined && /^\d+(\.\d+)?$/.test(input.marketCapQuote.trim()) && Number(input.marketCapQuote) > 0) {
    price = openingPriceFromNativeMarketCap({ quoteTarget: parseUnits(input.marketCapQuote.trim(), quote.decimals), totalSupply: supply, tokenDecimals: LAUNCH_TOKEN_DECIMALS });
  } else {
    fail(
      `There is no live dollar price for ${quote.symbol} on ${deployment.name}, so a dollar market cap cannot be turned into a price. ` +
        `Pass marketCapQuote (whole ${quote.symbol}, for example "5") or usd: { answer, answerDecimals } from a price you trust.`,
    );
  }
  if (price === 0n) fail("That market cap is below one raw unit of the quote per token at this supply. Raise it.");

  const meta = input.metadataURI ?? encodeInlineTokenMetadataURI({
    name,
    symbol,
    ...(input.image !== undefined ? { image: input.image } : {}),
    ...(input.description !== undefined && input.description.trim() !== "" ? { description: input.description.trim() } : {}),
    ...(input.website !== undefined && input.website.trim() !== "" ? { website: input.website.trim() } : {}),
    ...(cleanHandle(input.x) !== "" ? { x: cleanHandle(input.x) } : {}),
    ...(cleanHandle(input.telegram) !== "" ? { telegram: cleanHandle(input.telegram) } : {}),
  });

  const np = PRESET_PARAMS.NoTax;
  const draft: LaunchDraftV2 = {
    name,
    symbol,
    metadataURI: meta,
    totalSupply: supply,
    seedSupply: supply,
    allocationRecipient: "0x0000000000000000000000000000000000000000",
    creator: launcher,
    operator: launcher,
    steward: launcher,
    protocolBps: launchSplitBounds(limits).minProtocolBps,
    schedule: { preset: PRESET.NoTax, initialFeeBips: np.initialFeeBips, finalFeeBips: np.finalFeeBips, decaySeconds: np.windowSeconds, startDelaySeconds: 0 },
    legs: [
      {
        kind: "CL",
        quote: quote.address,
        quoteDecimals: quote.decimals,
        weightBps: 10_000,
        quotePerLaunchToken: formatPrice(price, quote.decimals),
        maxBuyPerTx: 0n,
        tickSpacing: QUICK_LAUNCH.tickSpacing,
        widthInSpacings: QUICK_LAUNCH.widthInSpacings,
        binStep: 100,
        shape: "Linear",
        binCount: 10,
      },
    ],
    listing: { description: input.description?.trim() ?? "", websiteURI: input.website?.trim() ?? "", xHandle: cleanHandle(input.x), telegramHandle: cleanHandle(input.telegram) },
    userSalt: input.userSalt ?? randomSalt(),
    launcher,
  };

  const built = await buildLaunchV2(client, kitAddress, draft, limits);
  const blocking = built.issues.filter((i) => i.severity === "error");
  let simulation: QuickLaunchSimulation;
  if (blocking.length > 0) {
    simulation = { ok: false, error: blocking.map((i) => i.message).join(" ") };
  } else {
    try {
      await client.call({ account: launcher, to: built.to, data: built.data, value: built.value });
      simulation = { ok: true };
    } catch (e) {
      simulation = { ok: false, error: quickLaunchErrorText(e, deployment.nativeCurrency.symbol) };
    }
  }

  const nativeSymbol = deployment.nativeCurrency.symbol;
  const feeUsd = nativeRate === null || built.value === 0n ? null : usdOfWei(built.value, nativeRate, deployment.nativeCurrency.decimals);
  const capQuote = formatPrice(price * (supply / 10n ** BigInt(LAUNCH_TOKEN_DECIMALS)), quote.decimals);
  const capUsdText = rate === null ? null : formatUsdAmount(marketCapFromOpeningPrice({ price, totalSupply: supply, tokenDecimals: LAUNCH_TOKEN_DECIMALS, quoteUsd: rate, quoteDecimals: quote.decimals }));
  const plan: QuickLaunchPlan = {
    chainId,
    chainName: deployment.name,
    kit: kitAddress,
    token: built.token,
    tx: { to: built.to, data: built.data, value: built.value },
    launchFeeWei: built.value,
    nativeSymbol,
    launchFeeUsd: feeUsd,
    quote,
    openingCap: { usd: capUsdText, quote: `${capQuote} ${quote.symbol}` },
    supply,
    poolId: built.legs[0]?.key.poolId,
    issues: built.issues,
    simulation,
    summary: [],
  };
  return { ...plan, summary: quickLaunchSummary(plan, symbol) };
}

/** The plain lines a confirmation shows, from a plan. */
export function quickLaunchSummary(plan: Pick<QuickLaunchPlan, "chainName" | "launchFeeWei" | "launchFeeUsd" | "nativeSymbol" | "openingCap" | "supply">, symbol: string): readonly string[] {
  const fee =
    plan.launchFeeWei === 0n
      ? "Launch fee: none for a direct launch. You pay the network fee."
      : `Launch fee: ${plan.launchFeeUsd !== null ? `$${plan.launchFeeUsd} (` : ""}${formatEther(plan.launchFeeWei)} ${plan.nativeSymbol}${plan.launchFeeUsd !== null ? ")" : ""}, paid once, plus the network fee.`;
  return [
    `Creates ${symbol} on ${plan.chainName}.`,
    `Supply: ${(plan.supply / 10n ** BigInt(LAUNCH_TOKEN_DECIMALS)).toLocaleString("en-US")}, minted once. Nobody can mint more.`,
    `Opens at a market cap of ${plan.openingCap.usd !== null ? `$${plan.openingCap.usd}` : plan.openingCap.quote}.`,
    "All of the supply goes into one pool. The liquidity is locked forever.",
    fee,
  ];
}

export interface QuickLaunchResult {
  readonly plan: QuickLaunchPlan;
  readonly hash: Hex;
  readonly token: Address;
  readonly receipt: TransactionReceipt;
}

/**
 * Plan, simulate and send. Refuses to send a launch that did not simulate. The wallet client is the caller's;
 * its account must be the `launcher`.
 */
export async function quickLaunch(clients: { readonly public: PublicClient; readonly wallet: WalletClient }, input: QuickLaunchInput): Promise<QuickLaunchResult> {
  const plan = await planQuickLaunch(clients.public, input);
  if (!plan.simulation.ok) fail(plan.simulation.error ?? "The launch did not simulate. Nothing was sent.");
  const account = clients.wallet.account;
  if (account === undefined) fail("The wallet client has no account.");
  if (account.address.toLowerCase() !== input.launcher.toLowerCase()) fail("The wallet is not the launcher address.");
  const hash = await clients.wallet.sendTransaction({ account, chain: clients.wallet.chain ?? null, to: plan.tx.to, data: plan.tx.data, value: plan.tx.value });
  const receipt = await clients.public.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") fail("The transaction was mined but reverted, so no token was created. Nothing was lost except the network fee.");
  return { plan, hash, token: plan.token, receipt };
}

/* ------------------------------------------------------------- small maths */

/** raw -> decimal string, trimmed. */
function formatPrice(raw: bigint, decimals: number): string {
  const s = raw.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).replace(/0+$/, "");
  return frac === "" ? whole : `${whole}.${frac}`;
}

/** wei -> dollars with cents, rounded to the nearest cent. */
function usdOfWei(wei: bigint, rate: NativeUsdRate, nativeDecimals: number): string {
  const cents = (wei * rate.answer * 100n * 2n + 10n ** BigInt(nativeDecimals + rate.answerDecimals)) / (2n * 10n ** BigInt(nativeDecimals + rate.answerDecimals));
  const s = cents.toString().padStart(3, "0");
  return `${s.slice(0, -2)}.${s.slice(-2)}`;
}
