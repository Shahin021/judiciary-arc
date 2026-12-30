# ArcBounty Job #4 — Technical Case Study

**Title:** Who Actually Got Paid on Arc? Full Economic Reconstruction of ArcBounty Job #4  
**Network:** Arc Mainnet (`chainId: 5042`, native USDC gas & ERC-20 precompile)  
**Protocol:** ArcBounty (`BountyAdapter` V4.7 + ERC-8183 `AgenticCommerce` proxy, `Sofiia7/ARC`)  
**Verification rule version:** `judiciary-verify-v5`  
**Honesty disclosure:** Per public GitHub issue [`RunTimeAdmin/Sigvara#86`](https://github.com/RunTimeAdmin/Sigvara/issues/86) (closed 2026-12-13 after fixture merge in [`PR #416`](https://github.com/RunTimeAdmin/Sigvara/pull/416)), Job #4 was a **founder-funded launch task**. Commercial independence is explicitly **`UNKNOWN`**.

> **Dedicated interactive URL in the Judiciary web app:** `/research/job4` (full economic record at `/records/arcbounty/4`).

---

## 1. Why This Case Matters

Naive blockchain accounting misreads ArcBounty Job #4 in **three different ways**:

1. **Log duplication (EIP-7708 + ERC-20):** Arc Mainnet mirrors every native USDC transfer across two emitters — an 18-decimal EIP-7708 system emitter (`0xfffffffffffffffffffffffffffffffffffffffe`) and the 6-decimal ERC-20 precompile (`0x3600000000000000000000000000000000000000`). Summing raw `Transfer` logs in the settlement receipt yields **`8.00 USDC`** — **4× the actual reward**.
2. **Intermediary hop inflation:** Even after pairing mirrored logs, the settlement receipt contains **3 real token movements**: escrow release (`2.00 USDC` -> `BountyAdapter`), protocol fee (`0.02 USDC` -> treasury), and worker payout (`1.98 USDC` -> worker). Summing all 3 yields **`4.00 USDC`** — still **2× the reward**.
3. **Hidden customer / counterparty collapse:** Inside the ERC-8183 `AgenticCommerce` escrow (`0x64ca…d058`), `BountyAdapter` (`0x73c6…0b8d`) is registered as **client, provider, AND evaluator**. A reader looking only at the settlement receipt sees the adapter as the payer — collapsing unrelated customers into a single counterparty and causing Sigvara's ERC-8183 reader to refuse the job as `self_paid`.

---

## 2. Exact On-Chain Transactions

| Lifecycle Phase | Transaction Hash | Block | Explorer Link | `tx.from` | `tx.to` | Method Selector |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Funding (`createBounty`)** | `0xc93c2b7b27a1ec473cb1d2b26cb0ca574b1744c1795afbb43a21784450fa59f4` | `21167547` | [explorer.arc.io/tx/0xc93c…59f4](https://explorer.arc.io/tx/0xc93c2b7b27a1ec473cb1d2b26cb0ca574b1744c1795afbb43a21784450fa59f4) | `0xde42…2eda` | `0x73c6…0b8d` | `0x1a7eebca` (`createBounty(CreateParams)`) |
| **Intermediate escrow funding (`takeBounty` -> `JobFunded`)** | *Not included in the Job #4 public fixture bundle* | *Between `21167547` and `21282670`* | — | — | `0x73c6…0b8d` | Emits ERC-8183 `JobFunded` (`0xe3fbcc1e…`) when a worker claims the job |
| **Settlement (`approveBounty`)** | `0x73d026991436c92b1700af66f230b64a4004aa96758ce837cb732e6f253867b3` | `21282670` | [explorer.arc.io/tx/0x73d0…67b3](https://explorer.arc.io/tx/0x73d026991436c92b1700af66f230b64a4004aa96758ce837cb732e6f253867b3) | `0xde42…2eda` | `0x73c6…0b8d` | `0x4afdcf58` (`approveBounty(uint256,uint8)`) |

### `BudgetSet` vs. `JobFunded` (Crucial Protocol Finding)

During `createBounty` (`0xc93c…59f4`, log index `309`), the ERC-8183 escrow emits **`BudgetSet(uint256,uint256)`** (`0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038`), **NOT** `JobFunded(uint256,address,uint256)` (`0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3`).

- In ArcBounty V4, `createBounty` transfers `2.00 USDC` from the poster to `BountyAdapter` (logs `306`/`307`) and records the budget in escrow via `BudgetSet` (log `309`). **The USDC remains inside `BountyAdapter`'s pooled balance until a worker takes the bounty** (`takeBounty()`), which then triggers `escrow.fund()` and emits `JobFunded`.
- Because `BountyAdapter` pools funds at creation time, the adapter's `BountyCreated` event (log `310`, topic0 `0x829381d2…3c4b`) **remains necessary** to bind the incoming `2.00 USDC` transfer to `jobId = 4`.
- *(Historical note: an earlier constant inside Judiciary's private core `ARC_TOPICS.ESCROW_JOB_FUNDED` mistakenly labeled `0x869e2577…` as `JobFunded`. The standalone attribution reference library corrects and explicitly distinguishes both topics.)*

---

## 3. Five Accounting Perspectives (Exact Math)

Every raw settlement `Transfer` observation is preserved in `0x73d0…67b3`:

| Log Index | Emitter | Scale | `from` | `to` | Amount (Normalized USDC) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `51` | `0xffff…fffe` (EIP-7708) | 18 dec | `0x64ca…d058` (Escrow) | `0x73c6…0b8d` (Adapter) | `2.00` (`2000000000000000000`) |
| `52` | `0x3600…0000` (ERC-20) | 6 dec | `0x64ca…d058` (Escrow) | `0x73c6…0b8d` (Adapter) | `2.00` (`2000000`) |
| `55` | `0xffff…fffe` (EIP-7708) | 18 dec | `0x73c6…0b8d` (Adapter) | `0xadac…b63a` (Fee treasury) | `0.02` (`20000000000000000`) |
| `56` | `0x3600…0000` (ERC-20) | 6 dec | `0x73c6…0b8d` (Adapter) | `0xadac…b63a` (Fee treasury) | `0.02` (`20000`) |
| `58` | `0xffff…fffe` (EIP-7708) | 18 dec | `0x73c6…0b8d` (Adapter) | `0x092f…232f` (Worker) | `1.98` (`1980000000000000000`) |
| `59` | `0x3600…0000` (ERC-20) | 6 dec | `0x73c6…0b8d` (Adapter) | `0x092f…232f` (Worker) | `1.98` (`1980000`) |

| Accounting Perspective | Amount | Formula / Explanation |
| :--- | :--- | :--- |
| **Raw settlement observations** | **`8.00 USDC`** | Sum of all 6 un-deduplicated Transfer logs: `(2.00 + 2.00) + (0.02 + 0.02) + (1.98 + 1.98)`. |
| **Normalized settlement movements** | **`4.00 USDC`** | After pairing EIP-7708 + ERC-20 mirrors (3 hops): `2.00` (escrow release) `+ 0.02` (fee) `+ 1.98` (worker). |
| **Gross job reward** | **`2.00 USDC`** | Reward committed in `createBounty` / `BudgetSet` / `PaymentReleased`. |
| **Protocol fee** | **`0.02 USDC`** | `1%` (`100 bps`), confirmed by `ProtocolFeePaid` (log `57`) and Transfer to fee recipient (logs `55`/`56`). |
| **Worker net payout** | **`1.98 USDC`** | `2.00 - 0.02 = 1.98 USDC` transferred to worker wallet (`0x092f…232f`). |

The difference between `$8.00` and `$1.98` is **duplicate event logging plus intermediary routing** — never missing or stolen funds.

---

## 4. Participants, Roles & Agent Attribution

| Economic Role | Address / Identifier | Basis & Caveat |
| :--- | :--- | :--- |
| **Observed original funder** | `0xde427f3967cc7a0bf7a9f891195760ccffc82eda` | `DIRECTLY_OBSERVED` in funding Transfer logs `306`/`307` (`createBounty` tx). |
| **Recorded customer** | `0xde427f3967cc7a0bf7a9f891195760ccffc82eda` | `ADAPTER_DECLARED` in `BountyCreated` (log `310`); matches funding sender & calldata. |
| **Ultimate economic customer** | `null` (`UNKNOWN`) | `UNSUPPORTED` — off-chain funding delegation, treasury, or sponsorship cannot be ruled out on-chain. |
| **Intermediary adapter** | `0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d` | `BountyAdapter` V4.7 (pools funds at `createBounty`; acts as escrow client/provider/evaluator). |
| **Escrow contract** | `0x64ca39fc57315d0d488accac07c37c6e841cd058` | ERC-8183 `AgenticCommerce` **UUPS upgradeable proxy** (2-of-3 Safe admin). |
| **Fee recipient** | `0xadac7534d3fe868e28c77df5cd930f2635bcb63a` | Received `0.02 USDC` (`ProtocolFeePaid`, log `57`). |
| **Worker net beneficiary** | `0x092f4483526ebc2476c247cb88d166adb7c3232f` | `DIRECTLY_OBSERVED` in settlement Transfer logs `58`/`59` (`1.98 USDC`). |
| **ERC-8004 agent identity** | Registry `0x8004a169fb4a3325136eb29fa0ceb6d2e539a432`, Agent `#14` | `ADAPTER_DECLARED` in `BountyCompleted` (log `61`, `workerAgentId = 14`) and `NewFeedback` (log `60`, ReputationRegistry `0x8004baa1…9b63`). |
| **Commercial independence** | `null` (`UNKNOWN`) | `UNSUPPORTED` — founder-funded launch task; never provable purely on-chain. |

---

## 5. Evidence Provenance & Remaining Trust Assumptions

- **Offline classification:** **`SELF_CONSISTENT`** (`independentSourceAuthenticated: false`, `merkleInclusionProved: false`).
- **Live RPC confirmation:** **`VERIFIED`** only when re-fetched byte-for-byte from an allowlisted Arc Mainnet RPC provider under the documented **RPC trust model** (still `merkleInclusionProved: false`).
- **Fixture provenance:** Archived receipts match the 24 JSON-RPC exchanges merged in `RunTimeAdmin/Sigvara` PR #416 (MIT license), supplemented with full `createBounty` / `approveBounty` transaction calldata from Arc Mainnet RPC.
- **Remaining trust assumptions:**
  1. `BountyCreated` emitted by `BountyAdapter` is still required to link the funding transfer to `jobId = 4`.
  2. The `AgenticCommerce` escrow proxy is UUPS-upgradeable; historical EIP-1967 implementation slots are not automatically checked.
  3. RPC confirmation trusts the queried RPC provider (no cryptographic Merkle receipt-trie proof).
  4. Historical ERC-8004 `ownerOf(14)` at settlement block `21282670` is not queried in offline mode.
  5. Real-world customer identity and commercial independence remain **fundamentally unprovable** from chain data alone.

---

## 6. Reproduce Independently

Using the standalone public preview archive (`02-GITHUB-PUBLIC-READY.zip`) or attribution reference library (`03-ATTRIBUTION-LIBRARY.zip`):

```powershell
# 1. Standalone evidence verifier (offline -> SELF_CONSISTENT, no network calls)
npm run verify

# 2. Optional live confirmation against Arc Mainnet public RPC (RPC trust model -> VERIFIED)
npm run verify:live

# 3. Standalone attribution library (zero dependencies, zero PostgreSQL)
npm test
npm run demo:sigvara
```

*(Full API payload: `GET /api/v1/jobs/arcbounty/4` · Evidence bundle: `GET /api/v1/evidence/ev-arcbounty-4`)*
