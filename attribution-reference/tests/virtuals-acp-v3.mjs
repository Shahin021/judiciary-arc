import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveBeneficiary, resolvePayment } from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

const fix = JSON.parse(
  readFileSync(path.join(PKG_ROOT, 'fixtures', 'virtuals-acp-v3-base-receipts.json'), 'utf8'),
);

assert.equal(fix.chainId, 8453);
assert.equal(fix.contract.toLowerCase(), '0x238e541bfefd82238730d00a2208e5497f1832e0');
assert.ok(fix.jobs.length >= 1, 'Expected at least 1 real Base Mainnet settlement');

const summaries = [];
for (const j of fix.jobs) {
  const full = await resolvePayment({
    chainId: 8453,
    protocol: 'virtuals-acp-v3',
    jobId: j.jobId,
    fundingTxHash: j.fundTx?.hash ?? null,
    settlementTxHash: j.settlementTx?.hash ?? null,
    offline: {
      fundingTx: j.fundTx ?? null,
      fundingReceipt: j.fundReceipt ?? null,
      settlementTx: j.settlementTx ?? null,
      settlementReceipt: j.settlementReceipt ?? null,
      extraReceipts: j.createReceipt ? [j.createReceipt] : [],
    },
  });

  const ben = await resolveBeneficiary({
    chainId: 8453,
    protocol: 'virtuals-acp-v3',
    jobId: j.jobId,
    createTxHash: j.createTx?.hash ?? null,
    fundingTxHash: j.fundTx?.hash ?? null,
    settlementTxHash: j.settlementTx?.hash ?? null,
    offline: {
      createTx: j.createTx ?? null,
      createReceipt: j.createReceipt ?? null,
      fundingTx: j.fundTx ?? null,
      fundingReceipt: j.fundReceipt ?? null,
      settlementTx: j.settlementTx ?? null,
      settlementReceipt: j.settlementReceipt ?? null,
    },
  });

  // Strict invariants across every real Base Mainnet settlement
  assert.equal(full.merkleInclusionProved, false);
  assert.equal(full.liveRpcConfirmed, false);
  assert.equal(full.ultimateEconomicCustomer, null);
  assert.equal(full.separatedClaims.partiesCommerciallyIndependent.status, 'UNSUPPORTED');
  assert.equal(ben.merkleInclusionProved, false);
  assert.equal(ben.netPayoutRaw6, full.netPayoutRaw6);
  assert.equal(ben.beneficiaryAddress, full.finalBeneficiaries[0]?.address ?? null);
  assert.ok(BigInt(ben.netPayoutRaw6) > 0n, `job #${j.jobId} net payout must be > 0`);

  if (j.fundReceipt && j.settlementReceipt) {
    assert.equal(full.accountingBalanced, true, `job #${j.jobId} accounting must balance exactly`);
    assert.equal(ben.verificationStatus, 'SELF_CONSISTENT', `offline full lifecycle must be SELF_CONSISTENT`);
    assert.equal(full.validationDetails.escrowFundingEventObserved, 'JOB_FUNDED');
    assert.equal(full.validationDetails.bountyCreatedRequiredForJobBinding, false);
  }

  // Exact pin for real job #83487
  if (j.jobId === '83487') {
    assert.equal(ben.grossAmountRaw6, '10000');
    assert.equal(ben.protocolFeeRaw6, '1000');
    assert.equal(ben.feeBreakdown.platformFeeRaw6, '500');
    assert.equal(ben.feeBreakdown.evaluatorFeeRaw6, '500');
    assert.equal(ben.netPayoutRaw6, '9000');
    assert.equal(ben.beneficiaryAddress, '0x391d87b4495f8263908296772fd1938f10cb0bfc');
    assert.equal(ben.originalObservedFundingAddress, '0x3af499abebd1ec53607d38b931a7dcffb78ca5df');
    assert.ok(full.intermediaryContracts.includes('0x0000000071727de22e5e9d8baf0edac6f37da032'), 'Must record ERC-4337 EntryPoint v0.7');
    assert.ok(full.warnings.some((w) => w.includes('Self-evaluation observed')), 'Must flag evaluator == client');
  }

  summaries.push({
    jobId: j.jobId,
    settlementBlock: j.settlementReceipt ? parseInt(j.settlementReceipt.blockNumber, 16) : null,
    beneficiary: ben.beneficiaryAddress,
    originalFunder: ben.originalObservedFundingAddress,
    gross: ben.grossAmount,
    fee: ben.protocolFee,
    feeBreakdown: ben.feeBreakdown,
    net: ben.netPayout,
    balanced: ben.accountingBalanced,
    status: ben.verificationStatus,
    timeMs: ben.metrics.executionTimeMs,
  });
}

console.log(JSON.stringify({
  protocol: 'virtuals-acp-v3',
  chainId: 8453,
  network: 'base-mainnet',
  validatedSettlements: summaries.length,
  status: 'PASS',
  summaries,
}, null, 2));
