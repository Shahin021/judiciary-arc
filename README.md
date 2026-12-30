# judiciary-arc

> **Who actually got paid on Arc?**  
> Independent economic attribution and payment verification infrastructure for Arc Mainnet (`5042`) and Base Mainnet (`8453`).

[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-339933)](https://nodejs.org/)
[![Code: Apache-2.0](https://img.shields.io/badge/code-Apache--2.0-blue)](./LICENSE)
[![Docs: CC BY 4.0](https://img.shields.io/badge/docs-CC%20BY%204.0-lightgrey)](./docs/LICENSE-CC-BY-4.0.txt)

Judiciary Arc reconstructs verifiable payment flows, protocol fees, net payouts, and scoped ERC-8004 agent identities across agent-commerce escrow protocols — without requiring wallet connections, custody, or trust in self-reported claims.

> **Independence notice:** Judiciary Arc is an independent research project maintained by **Shahin021**. It is **not** affiliated with, endorsed by, or sponsored by Circle, Arc, ArcBounty, Virtuals Protocol, Sigvara, or ArcJobs.

---

## What Is Included in This Public Repository

| Path | Description | License |
| :--- | :--- | :--- |
| `dist/verifier.mjs` & `cli/verify.mjs` | Standalone `judiciary-verify-v5` offline/live evidence verifier & CLI | Apache-2.0 |
| `sdk/` | Zero-dependency snapshot-aware TypeScript/ESM client for the read-only API | Apache-2.0 |
| `attribution-reference/` | Standalone zero-dependency escrow attribution library (`resolvePayment()`, `resolveBeneficiary()`) covering ArcBounty V4/V4.8.1, Virtuals Protocol ACP v3 (Base Mainnet), and ArcJobs | Apache-2.0 |
| `examples/` | Runnable offline/SDK scripts & real/synthetic evidence bundles (valid, funding-only, tampered balanced forgery, unsupported) | Apache-2.0 |
| `docs/research/job4-case-study.md` | Full technical case study of ArcBounty Job #4 (`$8.00 → $4.00 → $2.00 → $0.02 → $1.98`, `BudgetSet` vs `JobFunded`) | CC BY 4.0 |
| `docs/research/second-protocol-virtuals-acp.md` | Independent second-protocol validation on Virtuals Protocol `AgenticCommerceV3` (Base Mainnet `8453`) | CC BY 4.0 |
| `docs/KNOWN-LIMITATIONS.md` | Explicit technical, data, and cryptographic limitations | CC BY 4.0 |
| `integrations/sigvara/` | Optional read-only advisory integration & verified patch proposal for `RunTimeAdmin/Sigvara` | Apache-2.0 (patch) / CC BY 4.0 (docs) |
| `schemas/openapi-v1.json` | OpenAPI 3.1 specification for the read-only API | CC BY 4.0 |
| `licenses/` & `attribution-reference/fixtures/` | Third-party fixtures and retained upstream licenses (MIT) | Original MIT |

The private web explorer backend, PostgreSQL historical archive, continuous blockchain indexer, reconciliation pipelines, and operational tooling are proprietary and maintained in a separate private repository.

---

## Quickstart (Node.js >= 20)

```bash
git clone https://github.com/Shahin021/judiciary-arc.git
cd judiciary-arc
npm ci

# 1. Run verifier & SDK tests (5/5)
npm test

# 2. Verify ArcBounty Job #4 offline (returns SELF_CONSISTENT)
npm run verify

# 3. Verify incomplete funding-only synthetic bundle (returns PARTIAL)
npm run verify:funding-only

# 4. Verify balanced forgery ($100 = $1 + $99 vs $2.00 receipt -> CONFLICTING, exit 1)
npm run verify:tampered

# 5. Confirm ArcBounty Job #4 live against Arc Mainnet dRPC (returns VERIFIED under RPC trust model)
npm run verify:live
```

### Standalone Attribution Library (`resolveBeneficiary()`)

Zero runtime dependencies. No database required.

```bash
cd attribution-reference

# Run all 33 attribution/regression tests (S00-S24, R01-R08) + 5/5 Virtuals ACP v3 Base Mainnet checks
npm test

# Run resolveBeneficiary() demo across ArcBounty #4 and Virtuals ACP v3
npm run example

# Compare side-by-side on the recorded Sigvara PR #416 MIT fixture
npm run demo:sigvara

# Multi-chain & independent protocol demos
npm run demo:multichain
npm run demo:independent
```

```js
import { resolveBeneficiary } from './attribution-reference/dist/index.js';

const result = resolveBeneficiary({
  chainId: 5042,
  txHash: '0x...',
  receipt,
  txInput,
});
```

### Read-Only API SDK

```js
import { JudiciaryClient } from './sdk/index.mjs';

const judiciary = new JudiciaryClient({
  baseUrl: process.env.JUDICIARY_API_URL, // e.g. deployed Judiciary read-only API origin
});

const status = await judiciary.status();
const record = await judiciary.job('arcbounty', '4');
console.log(record.job.netPayoutRaw6, record.job.verificationStatus);
```

Full API schema: [`schemas/openapi-v1.json`](./schemas/openapi-v1.json).

---

## Key Research & Validation

- **[ArcBounty Job #4 Case Study](./docs/research/job4-case-study.md):** Traces raw settlement observations (`$8.00` USDC) → EIP-7708/ERC-20 deduplicated settlement movements (`$4.00`) → gross job reward (`$2.00`) → protocol fee (`$0.02`) → worker net payout (`$1.98`), documents `BudgetSet` vs `JobFunded`, and discloses founder-funded launch task context.
- **[Virtuals Protocol `AgenticCommerceV3` (Base Mainnet `8453`)](./docs/research/second-protocol-virtuals-acp.md):** Independent validation of `5/5` real completed settlements (`#83487`, `#83485`, `#83484`, `#83479`, `#83480`) against Sourcify `exact_match` MIT contracts.
- **[Sigvara Compatibility Integration](./integrations/sigvara/SIGVARA-INTEGRATION.md):** Optional, read-only advisory hook (`SIGVARA-EXAMPLE.patch`) validated with `git apply --check` against `RunTimeAdmin/Sigvara` `oracle/payments.js`. Does **not** alter Sigvara's `payer`, `amount`, `legs`, caps, or scoring policy.

---

## Verification Outcomes & Trust Assumptions

| Status | Meaning |
| :--- | :--- |
| `SELF_CONSISTENT` | Offline evidence is internally consistent and economic totals reconstruct exactly from supplied receipts. **Source authenticity is NOT established.** |
| `VERIFIED` | Required checks passed **and** receipts were confirmed byte-for-byte against an approved live RPC endpoint under the **documented RPC trust model**. |
| `PARTIAL` | Relevant evidence exists (e.g., funding-only) but full settlement/attribution cannot yet be established. |
| `CONFLICTING` | Checksum, receipt field, or claimed economic/identity totals contradict evidence (including balanced forgery attacks). |
| `UNKNOWN` | Unsupported protocol or insufficient evidence to establish or contradict claims. |

**Important limitations** (full list in [`docs/KNOWN-LIMITATIONS.md`](./docs/KNOWN-LIMITATIONS.md)):
- `merkleInclusionProved` is currently `false` — live confirmation relies on the RPC trust model, not trustless light-client Merkle proofs.
- `ultimateEconomicCustomer` and `partiesCommerciallyIndependent` are `null` / `UNSUPPORTED` from on-chain data alone.
- On ArcBounty V4, `BountyCreated` is required to link funding transfers to a `jobId`, and `BudgetSet` is distinct from `JobFunded`.
- Upgradeable UUPS escrow proxies (`AgenticCommerce`) are not automatically checked against historical EIP-1967 implementation slots.

---

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for guidelines on bug reports, protocol adapter research, fixtures, and licensing.

## Licensing

- **Judiciary-original source code** (`sdk/`, `cli/`, `dist/`, `attribution-reference/src/`, `attribution-reference/dist/`, `examples/`, `test/`, `integrations/sigvara/*.patch`): **Apache License 2.0** — see [`LICENSE`](./LICENSE).
- **Judiciary-original research documentation** (`docs/`, `README.md`, `CONTRIBUTING.md`, `attribution-reference/*.md`, `integrations/sigvara/*.md`, `schemas/openapi-v1.json`): **Creative Commons Attribution 4.0 International (CC BY 4.0)** — see [`docs/LICENSE-CC-BY-4.0.txt`](./docs/LICENSE-CC-BY-4.0.txt).
- **Third-party fixtures & notices** (`licenses/`, `attribution-reference/fixtures/`): **retain original upstream MIT licenses**.
- Full breakdown: [`LICENSE-NOTICE.md`](./LICENSE-NOTICE.md) and [`NOTICE`](./NOTICE).
