import type { ProtocolAttributionAdapter } from '../types.js';
/**
 * Verified Keccak-256 event topics for Virtuals Protocol AgenticCommerceV3 (ERC-8183)
 * on Base Mainnet (chainId: 8453).
 *
 * Source: Virtual-Protocol/agent-commerce-protocol (MIT License),
 *         Sourcify exact_match on implementation 0x8e86fbef4a4c927561cb6447ced77fffbf3b77bc
 *         behind proxy 0x238E541BfefD82238730D00a2208E5497F1832E0.
 *
 * Independently developed codebase — NOT derived from Sofiia7/ARC.
 */
export declare const VIRTUALS_ACP_TOPICS: {
    readonly JOB_CREATED: "0xb0f0239bfdd96453e24733e18bfc24b70d8fadf123dd977473518dd577ee79b9";
    readonly BUDGET_SET: "0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038";
    readonly JOB_FUNDED: "0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3";
    readonly EVALUATOR_FEE_PAID: "0x253dd534010ac976fa263caa123bae79b9c50292adf7ce67bdc5ec309f784e61";
    readonly JOB_COMPLETED: "0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444";
    readonly PAYMENT_RELEASED: "0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0";
    readonly REFUNDED_PREFIX: "0x7ca5472b7ea78c2c";
};
/**
 * Attribution adapter for Virtuals Protocol AgenticCommerceV3 (ERC-8183) on Base Mainnet.
 *
 * Key architectural differences from ArcBounty V4 (Sofiia7/ARC):
 *   1. Direct ERC-8183 job lifecycle (separate createJob, fund, complete transactions).
 *   2. Real JobFunded(jobId, client, amount) event emitted when USDC enters escrow.
 *   3. No BountyAdapter hiding the client — `JobCreated.client` and `JobFunded.client`
 *      record the funding smart account directly inside the escrow contract.
 *   4. Transactions are commonly relayed through ERC-4337 EntryPoint v0.7 bundlers,
 *      so `tx.from` is the bundler EOA — NOT the economic client!
 *   5. Settlement splits escrow balance across three recipients:
 *        platform treasury fee + evaluator fee + net provider payout.
 */
export declare const virtualsAcpV3Adapter: ProtocolAttributionAdapter;
