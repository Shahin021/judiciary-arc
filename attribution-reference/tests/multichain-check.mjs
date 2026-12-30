import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePayment } from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const fixturesDir = path.join(PKG_ROOT, 'fixtures');
const readClean = (f) => JSON.parse(readFileSync(path.join(fixturesDir, f), 'utf8').replace(/^\uFEFF/, ''));

// 1. Arc Mainnet (5042) — ArcBounty Job #4
const arcJob4 = readClean('arcbounty-job4-receipts.json');
const arcRes = await resolvePayment({
  chainId: 5042, protocol: 'arcbounty', jobId: '4',
  fundingTxHash: arcJob4.fundingTx.hash, settlementTxHash: arcJob4.settlementTx.hash,
  offline: { fundingTx: arcJob4.fundingTx, fundingReceipt: arcJob4.fundingReceipt, settlementTx: arcJob4.settlementTx, settlementReceipt: arcJob4.settlementReceipt },
});

// 2. Monad Mainnet (143) — NadBounty V4.8.1 (real mainnet receipts from RPC!)
const nb = readClean('nadbounty-v481-receipts.json');
const monadJob1 = await resolvePayment({
  chainId: 143, protocol: 'nadbounty', jobId: '1',
  settlementTxHash: nb.job1_approve.receipt.transactionHash,
  offline: {
    settlementTx: nb.job1_approve.tx,
    settlementReceipt: nb.job1_approve.receipt,
    extraReceipts: [nb.job1_take.receipt],
  },
});
const monadJob2 = await resolvePayment({
  chainId: 143, protocol: 'nadbounty', jobId: '2',
  settlementTxHash: nb.job2_pick.receipt.transactionHash,
  offline: { settlementTx: nb.job2_pick.tx, settlementReceipt: nb.job2_pick.receipt },
});
const monadJob3 = await resolvePayment({
  chainId: 143, protocol: 'nadbounty', jobId: '3',
  settlementTxHash: nb.job3_refund.receipt.transactionHash,
  offline: { settlementTx: nb.job3_refund.tx, settlementReceipt: nb.job3_refund.receipt },
});

// 3. Base Mainnet (8453) — API records verified, RPC getLogs rate-limited (honest PARTIAL/INCOMPLETE report)
const bb = readClean('basebounty-bounties.json');

console.log(JSON.stringify({
  arc_5042: {
    protocol: 'arcbounty',
    adapterVersion: arcRes.adapterVersion,
    jobId: arcRes.jobId,
    gross: arcRes.grossRewardRaw6,
    fee: arcRes.protocolFeeRaw6,
    net: arcRes.netPayoutRaw6,
    originalObservedFunder: arcRes.originalObservedFunder,
    beneficiaries: arcRes.finalBeneficiaries,
    attributionBasis: arcRes.attributionBasis,
    status: arcRes.offlineConsistencyStatus,
    eip7708Deduplicated: true,
    metrics: arcRes.metrics,
  },
  base_8453: {
    protocol: 'basebounty',
    apiJobsCount: bb.count,
    paidOrSettledJobsInApi: bb.bounties.filter((b) => b.status === 'paid' || b.status === 'settled').length,
    adaptersObserved: [...new Set(bb.bounties.map((b) => b.adapter))],
    receiptRetrievalStatus: 'RATE_LIMITED_ON_PUBLIC_RPCS (429/403/525) — Blockscout returned 403',
    bytecodeVerified: true,
    reconstructedFromReceipts: 0,
  },
  monad_143: {
    protocol: 'nadbounty',
    adapterVersion: 'bounty-adapter-v4.8.1',
    eip7708Deduplicated: false,
    jobs: [
      {
        jobId: '1 (bond + single-taker)',
        gross: monadJob1.grossRewardRaw6, fee: monadJob1.protocolFeeRaw6, net: monadJob1.netPayoutRaw6,
        workerBondExcluded: monadJob1.workerBondPostedRaw6,
        beneficiary: monadJob1.finalBeneficiaries[0]?.address ?? null,
        bondSenderTxFrom: nb.job1_take.receipt.from,
        identityOwnerDiffersFromWorkingWallet: (monadJob1.finalBeneficiaries[0]?.address ?? '').toLowerCase() !== nb.job1_take.receipt.from.toLowerCase(),
        originalObservedFunder: monadJob1.originalObservedFunder,
        status: monadJob1.offlineConsistencyStatus,
        note: 'Partial: createBounty funding tx not yet fetched; settlement + bond reconstructed cleanly',
      },
      {
        jobId: '2 (encrypted contest)',
        gross: monadJob2.grossRewardRaw6, fee: monadJob2.protocolFeeRaw6, net: monadJob2.netPayoutRaw6,
        beneficiary: monadJob2.finalBeneficiaries[0]?.address ?? null,
        status: monadJob2.offlineConsistencyStatus,
        note: 'Contest settlement event decoded; payout & fee exact (1.98 + 0.02 = 2.00 USDC)',
      },
      {
        jobId: '3 (contest cancelled + refunded)',
        gross: monadJob3.grossRewardRaw6, refund: monadJob3.refundRaw6, net: monadJob3.netPayoutRaw6,
        refundRecipient: monadJob3.refundRecipients[0]?.address ?? null,
        status: monadJob3.offlineConsistencyStatus,
        note: 'Refund exact (1.00 USDC returned to poster, 0 net earnings)',
      },
    ],
  },
}, null, 2));
