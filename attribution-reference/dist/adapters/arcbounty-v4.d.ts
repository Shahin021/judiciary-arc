import type { ProtocolAttributionAdapter } from '../types.js';
/**
 * Verified Keccak-256 topics for Sofiia7/ARC BountyAdapter (V4.6 / V4.7 / V4.8.1)
 * and its ERC-8183 AgenticCommerce escrow instance.
 *
 * NOTE: Corrected forensic topic label vs legacy Judiciary types.ts:
 *   0x869e2577... = BudgetSet(uint256,uint256) (emitted during createBounty, NOT JobFunded!)
 *   0xe3fbcc1e... = JobFunded(uint256,address,uint256) (emitted during takeBounty!)
 */
export declare const AB_TOPICS: {
    readonly BOUNTY_CREATED: "0x829381d257819f5798328cf5926092a2df2190a0d0fa7a5ed8fe7bf771683c4b";
    readonly BOUNTY_TAKEN: "0x50ad3251cf757b7a05543e05c6a3821c0e4028d18a9f0fd392c1793884038067";
    readonly BOUNTY_COMPLETED: "0x51e8d4f8aaf9c60ffae4405a481bb91e06484535112745e154a147feb6a30303";
    readonly PROTOCOL_FEE_PAID: "0xe2dc319d02740d7f5da7acdbf749fa867feaba2b43abee72dcc24832f052694b";
    readonly WORKER_BOND_POSTED: "0x03f700e483bf4492d91e23c95f4f51f1e3f9e73f9e3cf839e141f5785d40cf8c";
    readonly CONTEST_WINNER_PREFIX: "0xa0ffcc6b17f78ca4";
    readonly BOUNTY_CANCELLED_V48_PREFIX: "0x472540f714dfe32a";
    readonly AC_JOB_CREATED: "0xb0f0239bfdd96453e24733e18bfc24b70d8fadf123dd977473518dd577ee79b9";
    readonly AC_BUDGET_SET: "0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038";
    readonly AC_JOB_FUNDED: "0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3";
    readonly AC_JOB_COMPLETED: "0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444";
    readonly AC_PAYMENT_RELEASED: "0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0";
    readonly AC_REFUNDED_PREFIX: "0x7ca5472b7ea78c2c";
    readonly AC_JOB_REJECTED_PREFIX: "0xae7362b1af91f449";
    readonly ERC8004_NEW_FEEDBACK: "0x6a4a61743519c9d648a14e6493f47dbe3ff1aa29e7785c96c8326a205e58febc";
};
/**
 * Multi-chain adapter for the Sofiia7/ARC BountyAdapter family:
 *   - ArcBounty (Arc Mainnet, 5042, V4.7)
 *   - BaseBounty (Base Mainnet, 8453, V4.6 & V4.7)
 *   - NadBounty (Monad Mainnet, 143, V4.8.1)
 *
 * Strictly distinguishes:
 *   - Transaction initiator (tx.from)
 *   - Original observed funder (Transfer.from -> adapter)
 *   - Recorded customer (BountyCreated.poster)
 *   - Ultimate economic customer (UNKNOWN unless independently corroborated!)
 *   - Intermediary contracts (BountyAdapter, ERC-8183 proxy, smart accounts/relayers)
 *   - Final beneficiaries (Transfer.to from adapter; may differ from working wallet in V4.8.1!)
 *   - Party independence (always UNKNOWN from chain data alone!)
 */
export declare const arcBountyFamilyAdapter: ProtocolAttributionAdapter;
