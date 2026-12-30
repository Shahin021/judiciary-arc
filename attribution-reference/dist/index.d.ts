import type { AttributionResult, BeneficiaryResolution, ProtocolAttributionAdapter, ResolveBeneficiaryInput, ResolvePaymentInput } from './types.js';
export * from './types.js';
export * from './chain-config.js';
export * from './abi-utils.js';
export * from './transfer-parser.js';
export { AB_TOPICS, arcBountyFamilyAdapter } from './adapters/arcbounty-v4.js';
export { ARCJOBS_TOPICS, arcJobsV1Adapter } from './adapters/arcjobs-v1.js';
export { VIRTUALS_ACP_TOPICS, virtualsAcpV3Adapter } from './adapters/virtuals-acp-v3.js';
/**
 * Resolve economic payment attribution for a single escrow job.
 * Zero PostgreSQL dependency, zero mandatory network calls, explicit claim-level
 * epistemic basis, and strict separation of offline consistency vs live RPC confirmation.
 */
export declare function resolvePayment(input: ResolvePaymentInput, opts?: {
    adapters?: ProtocolAttributionAdapter[];
}): Promise<AttributionResult>;
/**
 * Developer-friendly beneficiary resolver wrapping `resolvePayment()` with zero duplicated logic.
 *
 * Input requirements by protocol:
 *   - arcbounty / basebounty / nadbounty: `chainId`, `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash`
 *     (plus `fundingTx` calldata for DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS; txHash alone is insufficient for original funder).
 *   - virtuals-acp-v3: `chainId` (8453), `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash`
 *     (optional `createReceipt` to cross-check JobCreated.provider and evaluator).
 *   - arcjobs: `chainId` (5042), `protocol`, `jobId`, `settlementTxHash` + `fundingTxHash`.
 */
export declare function resolveBeneficiary(input: ResolveBeneficiaryInput, opts?: {
    adapters?: ProtocolAttributionAdapter[];
}): Promise<BeneficiaryResolution>;
