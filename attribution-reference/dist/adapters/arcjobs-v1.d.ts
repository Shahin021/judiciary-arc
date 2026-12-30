import type { ProtocolAttributionAdapter } from '../types.js';
/**
 * Independent protocol adapter: ArcJobs (sajal24375-wq/arc-jobs, MIT).
 * Different codebase, NO adapter intermediary, immutable zero-fee ERC-8183 escrow.
 *
 * Notice how clean attribution is when the protocol does NOT interpose a pooling
 * adapter: ERC-8183 escrow directly records client, provider, evaluator, and
 * emits JobFunded(jobId, client, amount) + PaymentReleased(jobId, provider, amount).
 */
export declare const ARCJOBS_TOPICS: {
    readonly JOB_CREATED: "0xb090faec600b3bae0f586505ab22e8934d8c031b6094eae2eaf4d11f7f7fef84";
    readonly JOB_FUNDED: "0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3";
    readonly JOB_SUBMITTED: "0x80c17db79857f338a6a6df68a6883ecc0ce78e2202fe61ed979733573f40538e";
    readonly JOB_COMPLETED: "0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444";
    readonly PAYMENT_RELEASED: "0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0";
    readonly REFUNDED: "0xae7362b1af91f449";
};
export declare const arcJobsV1Adapter: ProtocolAttributionAdapter;
