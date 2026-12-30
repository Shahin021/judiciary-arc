# Proposed Technical RFC: Verifiable Escrow-Adapter Customer Attribution (UNPUBLISHED DRAFT)

> **Status:** Local draft only — **NOT published, NOT submitted as a PR/issue.**  
> **Intended audience:** ERC-8183 escrow builders, adapter maintainers (`Sofiia7/ARC`, etc.), and reputation oracles (`Sigvara`, `AgentScore`).

## 1. Problem Statement

When a marketplace or bounty adapter wraps an ERC-8183 escrow (`AgenticCommerce`) and passes `address(this)` as `client`, `provider`, and `evaluator`, the underlying escrow registry erases the original customer and collapses every job through that adapter into a single `self_paid` counterparty (`RunTimeAdmin/Sigvara#86`). Reconstructing `Transfer.from` from a separate `createBounty` receipt still fails for relayed calls, multisigs, account abstraction, pooled deposits (`createBounty` -> `BudgetSet` before `takeBounty` -> `JobFunded`), and upgradeable proxies.

## 2. Minimal Protocol Recommendations (Two Tiers)

### Tier 1 — Direct ERC-8183 Client Preservation (Preferred for New Deployments)
Pass the real customer address as `client` in `createJob(client, provider, evaluator, ...)` (or separate `initiator` vs `funder` if paid via relay). Keep the adapter solely as `evaluator` or hook contract where possible.

### Tier 2 — Cryptographic Per-Job Customer Commitment (For Adapter-Wrapped Escrows)
Where an adapter must remain the escrow `client` (e.g., pooled dispute/fee routing), emit a standardized commitment event verifiable without trusting the adapter's `poster` parameter:

```solidity
event AttributedJobFunded(
    uint256 indexed jobId,
    address indexed funder,        // actual ERC-20 Transfer.from / EIP-3009 authorizer
    address indexed customer,      // EIP-712 signer claiming economic sponsorship (may equal funder)
    address beneficiary,           // expected payout recipient (may differ from working wallet, e.g. V4.8.1)
    address asset,
    uint256 grossAmount,
    bytes32 commitmentDigest       // EIP-712 hash over (chainId, adapter, jobId, asset, grossAmount, nonce, deadline)
);
```

And require:
1. Per-job escrow lock immediately on funding (avoid pooling deposits inside the adapter between creation and assignment).
2. EIP-712 customer signature (or ERC-1271 for smart wallets) verified inside `createJob`/`fundJob`.
3. Immutable or timelocked escrow implementation (avoid mutable upgradeable proxy without on-chain upgrade delay).
4. Explicit beneficiary disclosure when ERC-8004 rewards route to an identity owner rather than the submitting/working wallet.

## 3. Consumer Verification Policy (Non-Normative)

Reputation oracles should never collapse these 6 distinct claims into a single boolean:
1. Transfer occurred to contract (`DIRECTLY_OBSERVED`).
2. Transfer funded specific `jobId` (`DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS` only with full ABI-decoded calldata + matching `Transfer`/`BudgetSet`/`BountyCreated`, or `ADAPTER_DECLARED` / `UNKNOWN`).
3. Recorded customer (`ADAPTER_DECLARED` or `DIRECTLY_OBSERVED`).
4. Ultimate real-world economic customer (`UNKNOWN` on-chain).
5. Final beneficiary received net payout (`DIRECTLY_OBSERVED`).
6. Commercial independence of customer and worker (`UNKNOWN` on-chain).
