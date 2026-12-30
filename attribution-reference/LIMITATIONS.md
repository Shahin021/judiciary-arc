# Known Limitations — `@judiciary/experimental-escrow-attribution` (`0.1.1-poc`)

1. **`BountyCreated` remains required for `jobId` binding on ArcBounty V4:** Because `BountyAdapter` acts as `client`, `provider`, and `evaluator` inside the underlying ERC-8183 escrow and pools funds during `createBounty`, removing `BountyCreated` prevents binding the funding transfer to a specific `jobId` (`UNKNOWN` / `UNSUPPORTED`).
2. **`BudgetSet` is NOT `JobFunded`:** ArcBounty V4 emits `BudgetSet` (`0x869e2577...`) during `createBounty` while USDC remains inside the adapter pool. `JobFunded` (`0xe3fbcc1e...`) is only emitted later when `takeBounty()` calls `escrow.fund()`.
3. **Full ABI calldata decoding required (selector alone rejected):** If `fundingTx.input` contains only the `createBounty` selector (`0x1a7eebca`) or truncated/contradictory arguments, contract-semantics derivation is rejected and Claim #2 becomes `UNSUPPORTED` / `UNKNOWN`.
4. **No cryptographic Merkle inclusion proof:** `merkleInclusionProved` is always `false`. Optional live RPC confirmation operates under the RPC trust model (`LIVE_RPC_CONFIRMED_TRUST_MODEL`).
5. **UUPS proxy upgradeability:** The `AgenticCommerce` escrow proxy on `Sofiia7/ARC` deployments is upgradeable (2-of-3 Safe admin); historical EIP-1967 implementation slots are not queried automatically.
6. **No execution traces:** Nested internal calls rely on verified source semantics and receipt logs rather than `debug_traceTransaction`.
7. **Base Mainnet (`8453`) receipt retrieval blocked:** Included `basebounty-bounties.json` fixture provides API records only; public RPCs rate-limited historical `eth_getLogs` (`429`/`403`/`525`). Zero Base receipts fabricated.
8. **Monad Mainnet (`143`) partial lifecycle:** Included `nadbounty-v481-receipts.json` contains settlement/take/refund receipts for 3 jobs; original `createBounty` funding transactions were not retrieved.
9. **Single adapter-wrapped protocol family:** ArcBounty, BaseBounty, and NadBounty share the `Sofiia7/ARC` codebase. The independent live protocol (`ArcJobs`) has no adapter intermediary and only 1 documented demo job.
10. **Fundamentally unprovable claims:** Real-world *ultimate economic customer* and *commercial independence* between customer and worker cannot be proven from public on-chain data alone.
11. **Zero external adoption or endorsement:** This is an experimental reference implementation; no external protocols or reputation engines have integrated it.
