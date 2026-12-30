# Second Independent Protocol Validation — Virtuals Protocol ACP v3 (Base Mainnet)

> **Status: VALIDATED (5/5 real full-lifecycle Base Mainnet settlements, offline `SELF_CONSISTENT`, `accountingBalanced: true`).**  
> **Codebase independence:** Developed by **Virtuals Protocol** ([`Virtual-Protocol/agent-commerce-protocol`](https://github.com/Virtual-Protocol/agent-commerce-protocol), **MIT License**). Completely independent of `Sofiia7/ARC` (`ArcBounty`, `BaseBounty`, `NadBounty`).

## 1. Selected Protocol Details

| Property | Value |
| :--- | :--- |
| **Protocol** | Virtuals Protocol Agent Commerce Protocol v3 (`AgenticCommerceV3`, ERC-8183) |
| **Network** | Base Mainnet (`chainId: 8453`, standard 6-decimal ERC-20 USDC `0x8335…2913`, **no EIP-7708**) |
| **Escrow Proxy** | `0x238E541BfefD82238730D00a2208E5497F1832E0` |
| **Implementation (Sourcify)** | `0x8e86fbef4a4c927561cb6447ced77fffbf3b77bc` (**`exact_match`**, deployed blk `44427009`) |
| **License** | MIT (`licenses/THIRD_PARTY_VIRTUALS_ACP_MIT.txt`) |
| **Intermediary Relationships** | Upgradeable ERC-8183 escrow proxy + ERC-4337 EntryPoint v0.7 bundler (`0x0000000071727de22e5e9d8baf0edac6f37da032`) |
| **Adapter File** | `experimental/escrow-attribution/src/adapters/virtuals-acp-v3.ts` |
| **Fixture File** | `experimental/escrow-attribution/fixtures/virtuals-acp-v3-base-receipts.json` (`159,546` bytes, 5 real full-lifecycle jobs) |
| **Regression Suite** | `experimental/escrow-attribution/tests/virtuals-acp-v3.mjs` (`5/5 PASS`) |

## 2. Five Validated Real Base Mainnet Settlements

Every settlement includes genuine `createTx`/`createReceipt`, `fundTx`/`fundReceipt`, and `settlementTx`/`settlementReceipt` fetched read-only from `https://base-rpc.publicnode.com` on `2026-12-30`:

| Job ID | Settle Block | Observed Funder (`client`) | Beneficiary (`provider`) | Gross USDC | Platform Fee (5%) | Evaluator Fee | Net Payout | Balanced | Status | Exec Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`83487`** | `76457094` | `0x3af4…a5df` | `0x391d…0bfc` | `0.01` | `0.0005` (`500`) | `0.0005` (`500` -> self) | `0.009` | `true` | `SELF_CONSISTENT` | `0.083 ms` |
| **`83485`** | `75382064` | `0x9c87…6f8d` | `0x3984…8029` | `0.01` | `0.0005` (`500`) | `0.0005` (`500` -> self) | `0.009` | `true` | `SELF_CONSISTENT` | `0.091 ms` |
| **`83484`** | `75292519` | `0x9c87…6f8d` | `0x3984…8029` | `0.01` | `0.0005` (`500`) | `0.0005` (`500` -> self) | `0.009` | `true` | `SELF_CONSISTENT` | `0.379 ms` |
| **`83479`** | `75037962` | `0x4ff4…b8ef` | `0x3581…b813` | `0.05` | `0.0025` (`2500`) | `0.00` (`0`) | `0.0475` | `true` | `SELF_CONSISTENT` | `0.021 ms` |
| **`83480`** | `75038153` | `0x4ff4…b8ef` | `0x3581…b813` | `0.05` | `0.0025` (`2500`) | `0.00` (`0`) | `0.0475` | `true` | `SELF_CONSISTENT` | `0.028 ms` |

Platform fee recipient observed on all 5 settlements: `0x3f833be7447f82e8654bc634981899db0ee8042e`.

## 3. Architectural Findings & Why This Test Matters

1. **Direct ERC-8183 `JobFunded` vs. ArcBounty `BudgetSet`:** Unlike `Sofiia7/ARC` `BountyAdapter V4`, Virtuals `AgenticCommerceV3` emits `JobFunded(jobId, client, amount)` (`0xe3fbcc1e…`) directly with the funding smart account as `client` — no `BountyCreated` adapter event is required to bind the transfer to `jobId`.
2. **ERC-4337 Account Abstraction bundler separation:** All sampled jobs executed through `EntryPoint v0.7` (`0x0000…a032`), meaning `tx.from` is the **bundler EOA** — NOT the economic client. The adapter reads `Transfer.from` + `JobFunded.client` instead of `tx.from`.
3. **Platform + evaluator fee split:** The adapter separates Virtuals' 5% platform treasury fee (`0x3f83…042e`) from optional evaluator fees (`EvaluatorFeePaid`), balancing exact `BigInt` sums across all 5 settlements.
4. **Honest self-evaluation disclosure:** On Jobs `#83487`, `#83485`, and `#83484`, the evaluator address equals the client address. The adapter explicitly flags `"Self-evaluation observed"` and keeps `partiesCommerciallyIndependent` as `null` / `UNSUPPORTED`.

## 4. Remaining Limitations

- Sampled jobs represent real Base Mainnet micro-payments (`$0.01–$0.05 USDC`) across 3 distinct client wallets and 3 distinct provider wallets; they do not establish overall protocol volume.
- `AgenticCommerceV3` is an upgradeable proxy; historical EIP-1967 implementation slots are not automatically checked.
- Real-world controller behind each ERC-4337 smart account remains `UNKNOWN` (`UNSUPPORTED`) from on-chain data alone.
- `merkleInclusionProved` is always `false`; offline validation yields `SELF_CONSISTENT`, never `VERIFIED`.
