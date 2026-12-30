// Self-contained JavaScript example using resolveBeneficiary() with zero runtime dependencies.
// Run from package root: node examples/resolve-beneficiary.mjs
import { readFileSync } from 'node:fs';
import { resolveBeneficiary } from '../dist/index.js';

// Example 1: ArcBounty Job #4 (Arc Mainnet, chainId 5042) — adapter-mediated escrow
const ab = JSON.parse(readFileSync(new URL('../fixtures/arcbounty-job4-receipts.json', import.meta.url), 'utf8'));
const arcRes = await resolveBeneficiary({
  chainId: 5042,
  protocol: 'arcbounty',
  jobId: '4',
  fundingTxHash: ab.fundingTx.hash,
  settlementTxHash: ab.settlementTx.hash,
  offline: {
    fundingTx: ab.fundingTx,
    fundingReceipt: ab.fundingReceipt,
    settlementTx: ab.settlementTx,
    settlementReceipt: ab.settlementReceipt,
  },
});

console.log('ArcBounty Job #4 (Arc Mainnet):');
console.log({
  beneficiaryAddress: arcRes.beneficiaryAddress,
  originalObservedFundingAddress: arcRes.originalObservedFundingAddress,
  recordedCustomer: arcRes.recordedCustomer,
  grossAmount: arcRes.grossAmount,
  protocolFee: arcRes.protocolFee,
  netPayout: arcRes.netPayout,
  agentIdentifier: arcRes.agentIdentifier,
  attributionBasis: arcRes.attributionBasis,
  verificationStatus: arcRes.verificationStatus,
  merkleInclusionProved: arcRes.merkleInclusionProved,
  executionTimeMs: arcRes.metrics.executionTimeMs,
});

// Example 2: Virtuals Protocol ACP v3 (Base Mainnet, chainId 8453) — independent ERC-8183 protocol
const vp = JSON.parse(readFileSync(new URL('../fixtures/virtuals-acp-v3-base-receipts.json', import.meta.url), 'utf8'));
const vpJob = vp.jobs[0];
const baseRes = await resolveBeneficiary({
  chainId: 8453,
  protocol: 'virtuals-acp-v3',
  jobId: vpJob.jobId,
  createTxHash: vpJob.createTx?.hash ?? null,
  fundingTxHash: vpJob.fundTx?.hash ?? null,
  settlementTxHash: vpJob.settlementTx?.hash ?? null,
  offline: {
    createTx: vpJob.createTx,
    createReceipt: vpJob.createReceipt,
    fundingTx: vpJob.fundTx,
    fundingReceipt: vpJob.fundReceipt,
    settlementTx: vpJob.settlementTx,
    settlementReceipt: vpJob.settlementReceipt,
  },
});

console.log(`\nVirtuals ACP v3 Job #${vpJob.jobId} (Base Mainnet):`);
console.log({
  beneficiaryAddress: baseRes.beneficiaryAddress,
  originalObservedFundingAddress: baseRes.originalObservedFundingAddress,
  recordedCustomer: baseRes.recordedCustomer,
  grossAmount: baseRes.grossAmount,
  protocolFee: baseRes.protocolFee,
  feeBreakdown: baseRes.feeBreakdown,
  netPayout: baseRes.netPayout,
  attributionBasis: baseRes.attributionBasis,
  verificationStatus: baseRes.verificationStatus,
  accountingBalanced: baseRes.accountingBalanced,
  merkleInclusionProved: baseRes.merkleInclusionProved,
  executionTimeMs: baseRes.metrics.executionTimeMs,
});
