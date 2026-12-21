// SPDX-License-Identifier: MIT
/**
 * Permit2 by SIGNATURE (owner, 2026-10-11: "I had to do 2 transactions just to sell the token how can we
 * cut it to 1?").
 *
 * A first swap of an ERC-20 used to need three steps: `token.approve(Permit2)`, `Permit2.approve(router)`
 * and the swap. The second step is a transaction only because the widget sent it as one. Permit2 also
 * takes the same grant as an EIP-712 `PermitSingle` SIGNATURE, which the UniversalRouter applies itself
 * through its `PERMIT2_PERMIT` command, first in the swap's own command list. So the grant costs a
 * signature (no gas, no transaction) and rides in the swap.
 *
 * NO STANDING APPROVALS (owner, 2026-12-08: "no days"). What is signed is the grant for THIS swap and
 * nothing wider: the router as spender, the input token, the swap's exact input amount, lapsing with the
 * swap's own deadline (never more than an hour ahead), at Permit2's current nonce for (owner, token,
 * router). The router passes `msg.sender` to Permit2 as the owner, so only the signer's own transaction
 * can use it. The SDK's `verifySwapCalldata` accepts the command only first, only for `tokenIn`, only to
 * the router the transaction is addressed to, and for at least `amountIn`.
 *
 * The `token.approve(Permit2)` stays a transaction (an ERC-20 with no EIP-2612 has no other way), for the
 * exact amount too: the swap pulls all of it, so nothing is left approved afterwards. A wallet that takes
 * an atomic batch (EIP-5792) confirms the approval and the swap as one.
 */

import { encodeAbiParameters, type Address, type Hex } from "viem";

/** Permit2's `uint160` ceiling: an amount above it cannot be granted (and is never asked for). */
export const PERMIT_AMOUNT_CEILING = (1n << 160n) - 1n;
/** The longest a swap's allowance may live: it lapses with the swap's deadline, capped at this. */
export const APPROVAL_MAX_LIFETIME_SECONDS = 60 * 60;
/** The lifetime used when the caller names no deadline (the default swap deadline window). */
export const APPROVAL_DEFAULT_LIFETIME_SECONDS = 20 * 60;

/**
 * When an allowance granted for a swap lapses (unix seconds): the swap's `deadline`, never later than
 * `APPROVAL_MAX_LIFETIME_SECONDS` after `nowSeconds`; with no deadline, the default window. Always after
 * `nowSeconds`, so the grant is usable by the transaction it rides with.
 */
export function approvalExpiration(nowSeconds: number, deadline?: bigint | number): number {
  const cap = nowSeconds + APPROVAL_MAX_LIFETIME_SECONDS;
  const wanted = deadline === undefined ? nowSeconds + APPROVAL_DEFAULT_LIFETIME_SECONDS : Number(deadline);
  const floor = nowSeconds + 1;
  return Math.min(cap, Math.max(floor, wanted));
}
/** How long the signature itself may be used (Permit2 `sigDeadline`). */
export const PERMIT_SIG_DEADLINE_SECONDS = 30 * 60;

export interface PermitSingle {
  readonly details: { readonly token: Address; readonly amount: bigint; readonly expiration: number; readonly nonce: number };
  readonly spender: Address;
  readonly sigDeadline: bigint;
}

export interface SignedPermit {
  readonly permit: PermitSingle;
  readonly signature: Hex;
}

/**
 * The permit a swap of `amount` of `token` through `spender` asks the wallet to sign, at Permit2's `nonce`:
 * the exact amount, lapsing with the swap (`deadline`, at most an hour ahead).
 */
export function buildPermitSingle(o: {
  readonly token: Address;
  readonly spender: Address;
  readonly amount: bigint;
  readonly nonce: number;
  readonly nowSeconds: number;
  readonly deadline?: bigint | number;
}): PermitSingle {
  if (o.amount <= 0n || o.amount > PERMIT_AMOUNT_CEILING) throw new Error("a Permit2 grant is for the swap's exact input amount (above zero, within uint160)");
  return {
    details: { token: o.token, amount: o.amount, expiration: approvalExpiration(o.nowSeconds, o.deadline), nonce: o.nonce },
    spender: o.spender,
    sigDeadline: BigInt(o.nowSeconds + PERMIT_SIG_DEADLINE_SECONDS),
  };
}

/** Permit2's EIP-712 typed data for `permit`, as a wallet's `signTypedData` takes it. */
export function permitTypedData(chainId: number, permit2: Address, permit: PermitSingle) {
  return {
    domain: { name: "Permit2", chainId, verifyingContract: permit2 },
    types: {
      PermitSingle: [
        { name: "details", type: "PermitDetails" },
        { name: "spender", type: "address" },
        { name: "sigDeadline", type: "uint256" },
      ],
      PermitDetails: [
        { name: "token", type: "address" },
        { name: "amount", type: "uint160" },
        { name: "expiration", type: "uint48" },
        { name: "nonce", type: "uint48" },
      ],
    },
    primaryType: "PermitSingle" as const,
    message: {
      details: { token: permit.details.token, amount: permit.details.amount, expiration: permit.details.expiration, nonce: permit.details.nonce },
      spender: permit.spender,
      sigDeadline: permit.sigDeadline,
    },
  };
}

export type PermitTypedData = ReturnType<typeof permitTypedData>;

const PERMIT_SINGLE_INPUT = [
  {
    type: "tuple",
    components: [
      {
        name: "details",
        type: "tuple",
        components: [
          { name: "token", type: "address" },
          { name: "amount", type: "uint160" },
          { name: "expiration", type: "uint48" },
          { name: "nonce", type: "uint48" },
        ],
      },
      { name: "spender", type: "address" },
      { name: "sigDeadline", type: "uint256" },
    ],
  },
  { type: "bytes" },
] as const;

/** The `PERMIT2_PERMIT` command's input: `abi.encode(PermitSingle, signature)`. */
export function encodePermitInput(signed: SignedPermit): Hex {
  return encodeAbiParameters(PERMIT_SINGLE_INPUT, [
    { details: { ...signed.permit.details }, spender: signed.permit.spender, sigDeadline: signed.permit.sigDeadline },
    signed.signature,
  ]);
}
