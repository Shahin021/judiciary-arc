# Draft Proposal: Optional Escrow Attribution Advisory Hook for Sigvara

> **DRAFT ONLY — DO NOT OPEN OR SUBMIT WITHOUT FOUNDER APPROVAL.**

## Summary

Adds an **optional, disabled-by-default** advisory metadata hook (`cfg.attributionResolver`) to `oracle/payments.js:verifyPayment()` so operators experimenting with escrow-adapter payments (such as the ArcBounty Job #4 fixture merged in #416) can inspect observed funding-side attribution alongside Sigvara's existing settlement-side `payer` **without altering any score, per-payer cap, cooldown key, or self-payment refusal**.

## Motivation

In #86 / #416, Sigvara pinned ArcBounty Job #4 as a recorded fixture where:
- `Transfer.from` in the settlement receipt is `BountyAdapter` (`0x73c6…0b8d`), not the posting wallet (`0xde42…2eda`).
- `oracle/jobs.js` refuses the escrow job as `self_paid` because the adapter is `client`, `provider`, and `evaluator`.
- `RunTimeAdmin` rightly kept scoring unchanged because crediting the customer requires verifying the customer without trusting the adapter's word.

An opt-in advisory field lets researchers and operators compare settlement-payer vs. observed-funder semantics on identical recorded receipts while preserving Sigvara's conservative scoring invariants verbatim.

## What This Change Does

- Leaves `payer`, `amount`, `legs`, `blockNumber`, `settledAt`, and `txHash` **100% unchanged**.
- Only runs when a caller explicitly supplies `attributionResolver` in `verifyPayment` options (zero impact on production defaults, zero new runtime dependencies, zero network calls).
- Attaches `attributionAdvisory` containing `originalObservedFundingAddress`, `recordedCustomer`, `attributionBasis`, `verificationStatus`, and `remainingUncertainties`.
- Explicitly preserves `merkleInclusionProved: false` and never promotes `ADAPTER_DECLARED` or `DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS` into `payer`.

## What This Change Intentionally Does NOT Do

- Does **not** change `distinctPayers`, `diversifiedVolume`, `feeScore`, or `self_paid` refusal rules.
- Does **not** claim trustless customer attribution on `BountyAdapter` V4 (since `BountyCreated` remains necessary and the ERC-8183 escrow proxy is upgradeable).
- Does **not** introduce any dependency on a Judiciary hosted API or PostgreSQL database.

## Test Plan

1. Replay `test-support/escrow-adapter-arc-mainnet.json` (#416) with no `attributionResolver`: output is byte-identical to current `main`.
2. Replay with an optional Judiciary `resolveBeneficiary()` wrapper: `payer` stays `0x73c6…0b8d`, `amount` stays `1980000n`, and `attributionAdvisory.originalObservedFundingAddress` equals `0xde42…2eda` with `ultimateEconomicCustomer` omitted / unresolved.
3. Verify `npm test` in `oracle/` passes with zero regressions.
