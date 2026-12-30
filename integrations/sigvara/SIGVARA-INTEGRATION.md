# Sigvara Compatibility & Optional Attribution Integration

> **Status: LOCAL REFERENCE INTEGRATION ONLY — NOT SUBMITTED TO UPSTREAM.**  
> No external PR has been opened and no maintainers have been contacted.  
> Judiciary Arc does **not** alter Sigvara's scoring policy.

## 1. Current Upstream Status (Verified Live)

- **Issue [`RunTimeAdmin/Sigvara#86`](https://github.com/RunTimeAdmin/Sigvara/issues/86)** (*"Escrow-payment example for testing payer attribution"*): **Closed** on `2026-12-13` after the recorded Arc Mainnet fixture for ArcBounty Job #4 was merged.
- **PR [`RunTimeAdmin/Sigvara#416`](https://github.com/RunTimeAdmin/Sigvara/pull/416)** (*"Record an Arc mainnet escrow-adapter payment as an oracle test fixture"*): **Merged** on `2026-12-09` (`head_sha: 21e4e008cd7891ba7f874356a1fa0edad231b225`).
- In the issue comments, `RunTimeAdmin` confirmed:
  - Today, Sigvara's `oracle/payments.js` reads `Transfer.from` directly from the settlement receipt (`BountyAdapter`, `0x73c6…0b8d`), collapsing unrelated customers under one per-payer cap.
  - Sigvara's `oracle/jobs.js` ERC-8183 reader refuses Job #4 as `self_paid` because `BountyAdapter` is registered as `client`, `provider`, AND `evaluator`.
  - Feedback tagged `bounty_completed` is read and not counted.
  - **Scoring policy remains unchanged** until customer attribution can be verified on-chain without trusting the adapter's word.

## 2. Side-by-Side Comparison (Real PR #416 Fixture — ArcBounty Job #4)

| Dimension | A. Existing Sigvara Oracle (PR #416 pinned behavior) | B. Judiciary Attribution Output (PR #416 receipts only, no calldata) | C. Judiciary Attribution Output (PR #416 receipts + `createBounty` calldata) |
| :--- | :--- | :--- | :--- |
| **Immediate settlement payer** | `0x73c6…0b8d` (`BountyAdapter`) | `0x73c6…0b8d` (`intermediaryContracts[0]`) | `0x73c6…0b8d` (`intermediaryContracts[0]`) |
| **Observed original funder** | Not extracted | `0xde42…2eda` (`DIRECTLY_OBSERVED`) | `0xde42…2eda` (`DIRECTLY_OBSERVED`) |
| **Recorded customer** | Not extracted | `0xde42…2eda` (`ADAPTER_DECLARED`) | `0xde42…2eda` (`ADAPTER_DECLARED`) |
| **Job binding basis (`claim-2`)** | N/A | `ADAPTER_DECLARED` (`PARTIAL`) | `DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS` (`ESTABLISHED`) |
| **Ultimate economic customer** | N/A | `null` (`UNSUPPORTED`) | `null` (`UNSUPPORTED`) |
| **Final beneficiary & net payout** | `0x092f…232f` / `1,980,000` raw6 | `0x092f…232f` / `1,980,000` raw6 | `0x092f…232f` / `1,980,000` raw6 |
| **Protocol fee separated** | Not separately modeled | `20,000` raw6 (`0xadac…b63a`) | `20,000` raw6 (`0xadac…b63a`) |
| **ERC-8183 status** | `REFUSED` (`self_paid`) | Discloses `client=provider=evaluator=adapter` | Discloses `client=provider=evaluator=adapter` |
| **Scoring policy impact** | Baseline (`1` counterparty) | **Unchanged** (advisory metadata only) | **Unchanged** (advisory metadata only) |
| **Escrow funding event** | Not distinguished | `BUDGET_SET_NOT_JOB_FUNDED` | `BUDGET_SET_NOT_JOB_FUNDED` |
| **Source auth / Merkle proof** | Recorded RPC fixture | `UNAUTHENTICATED_OFFLINE` / `false` | `UNAUTHENTICATED_OFFLINE` / `false` |

## 3. Explicit Trust Limitations

1. **Adapter event remains necessary:** Even with full ABI-decoded `createBounty` calldata, `BountyCreated` emitted by `BountyAdapter` is still required to link the funding transfer to `jobId = 4`.
2. **Do NOT credit `recordedCustomer` as trustless `payer`:** Because `BountyAdapter` is controlled outside the escrow registry and `AgenticCommerce` is a UUPS-upgradeable proxy, Sigvara should **not** automatically change `distinctPayers` or per-payer caps solely from Judiciary's output without an explicit trust-policy decision (or protocol upgrade implementing `AttributedJobFunded`).
3. **Real-world independence remains unprovable:** Job #4 was a founder-funded launch task; `partiesCommerciallyIndependent` is always `null` / `UNSUPPORTED`.

## 4. Files Included

- `example-sigvara-integration.mjs` — minimal runnable example reading the MIT PR #416 fixture and passing it through Judiciary's `resolveBeneficiary()` without modifying scoring.
- `test-sigvara-compat.mjs` — automated compatibility assertions verifying exact equality of net payout (`1980000`), immediate intermediary (`BountyAdapter`), honest `UNSUPPORTED` independence/ultimate-customer claims, and unchanged scoring output.
- `SIGVARA-PROPOSED-PR.md` — draft proposal explaining an optional, opt-in advisory attribution hook (NOT submitted).
- `SIGVARA-EXAMPLE.patch` — minimal unified diff against `oracle/payments.js` attaching optional read-only `attributionAdvisory` metadata without altering `payer`, `amount`, `legs`, or scoring.

## 5. Run Locally

```powershell
node example-sigvara-integration.mjs
node test-sigvara-compat.mjs
```
