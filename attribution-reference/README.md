# `@judiciary/escrow-attribution-reference` (`0.2.0`)

> **Standalone, zero-dependency, database-free reference library for claim-level escrow payment & beneficiary attribution.**  
> **TypeScript + JavaScript (ESM, Node >= 20).** Zero PostgreSQL requirement. Zero dependency on private Judiciary infrastructure. **NOT published to npm yet.**  
> Judiciary licenses the library code under [Apache-2.0](../LICENSE) and this documentation under [CC BY 4.0](../docs/LICENSE-CC-BY-4.0.txt). Bundled third-party fixtures retain their original MIT licenses. See [NOTICE](../NOTICE).

## Public Interfaces

### 1. `resolveBeneficiary(input, opts?)`
Lightweight developer interface wrapping `resolvePayment()` with **zero duplicated logic**:

```js
import { readFileSync } from 'node:fs';
import { resolveBeneficiary } from './dist/index.js';

const fix = JSON.parse(readFileSync('./fixtures/arcbounty-job4-receipts.json', 'utf8'));
const result = await resolveBeneficiary({
  chainId: 5042,
  protocol: 'arcbounty',
  jobId: '4',
  fundingTxHash: fix.fundingTx.hash,
  settlementTxHash: fix.settlementTx.hash,
  offline: {
    fundingTx: fix.fundingTx,
    fundingReceipt: fix.fundingReceipt,
    settlementTx: fix.settlementTx,
    settlementReceipt: fix.settlementReceipt,
  },
});
console.log(result.beneficiaryAddress, result.netPayout, result.verificationStatus);
```

Returned fields: `beneficiaryAddress`, `beneficiaries`, `originalObservedFundingAddress`, `recordedCustomer`, `grossAmount` / `grossAmountRaw6`, `protocolFee` / `protocolFeeRaw6`, `feeBreakdown` (when applicable), `netPayout` / `netPayoutRaw6`, `agentIdentifier`, `accountingBalanced`, `evidenceReferences`, `attributionBasis`, `verificationStatus`, `sourceAuthenticationLevel`, `liveRpcConfirmed`, `merkleInclusionProved` (`false`), `remainingUncertainties`, `additionalInputsNote`, `metrics`.

### 2. `resolvePayment(input, opts?)`
Full 6-claim epistemic result separating:
1. `transferOccurredToContract` (`DIRECTLY_OBSERVED`)
2. `transferFundedSpecificJob` (`DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS`, `ADAPTER_DECLARED`, `DIRECTLY_OBSERVED`, or `UNKNOWN`)
3. `recordedCustomerClaim`
4. `ultimateEconomicCustomerClaim` (`null` / `UNSUPPORTED`)
5. `beneficiaryReceivedPayment` (`DIRECTLY_OBSERVED`)
6. `partiesCommerciallyIndependent` (`null` / `UNSUPPORTED`)

## Supported Protocols & Minimum Required Inputs

| Protocol | Chain | Codebase | Minimum Inputs Required |
| :--- | :--- | :--- | :--- |
| **`arcbounty`** / **`basebounty`** / **`nadbounty`** | `5042` / `8453` / `143` | `Sofiia7/ARC` (adapter-mediated ERC-8183) | `chainId`, `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash` + `fundingTx` calldata (`txHash` alone is insufficient; `BountyCreated` remains required) |
| **`virtuals-acp-v3`** | `8453` (Base Mainnet) | `Virtual-Protocol/agent-commerce-protocol` (MIT, independent ERC-8183) | `chainId`, `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash` (optional `createReceipt` to cross-check evaluator/provider; handles ERC-4337 bundler `tx.from`) |
| **`arcjobs`** | `5042` (Arc Mainnet) | `sajal24375-wq/arc-jobs` (MIT, direct immutable ERC-8183, 0% fee) | `chainId`, `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash` |

## Commands (Run From Clean Extracted Folder)

```powershell
npm test                  # 33 core/regression tests + Virtuals ACP v3 Base Mainnet validation
npm run example           # Runnable resolveBeneficiary() demo (ArcBounty #4 + Virtuals ACP v3)
npm run demo:sigvara      # Side-by-side comparison on Sigvara PR #416 MIT fixture
npm run demo:multichain   # Arc / Base / Monad family comparison
npm run demo:independent  # ArcJobs MIT fixture check
npm run demo:virtuals     # Virtuals Protocol ACP v3 Base Mainnet check
```

## Offline vs. Live Confirmation

- **Offline:** Returns `SELF_CONSISTENT` (or `PARTIAL` / `CONFLICTING` / `UNKNOWN`), `sourceAuthenticationLevel: "UNAUTHENTICATED_OFFLINE"`, `liveRpcConfirmed: false`.
- **Live RPC (`rpc.url` + `confirmLive: true`):** Returns `VERIFIED` only when receipts match byte-for-byte under the **RPC trust model** (`LIVE_RPC_CONFIRMED_TRUST_MODEL`).
- `merkleInclusionProved` is **always `false`** — no trustless Merkle receipt-trie proof is claimed.
