import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePayment } from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

// Load real public MIT fixture from RunTimeAdmin/Sigvara PR #416 (24 recorded JSON-RPC exchanges)
const sigFixture = JSON.parse(
  readFileSync(path.join(PKG_ROOT, 'fixtures', 'sigvara-escrow-adapter-arc-mainnet.json'), 'utf8'),
);
const localFix = JSON.parse(
  readFileSync(path.join(PKG_ROOT, 'fixtures', 'arcbounty-job4-receipts.json'), 'utf8'),
);

const findReceipt = (hash) => {
  const ex = sigFixture.exchanges.find(
    (x) => x.method === 'eth_getTransactionReceipt' && JSON.stringify(x.params).toLowerCase().includes(hash.toLowerCase()),
  );
  return ex?.result ?? null;
};

const fundingTxHash = '0xc93c2b7b27a1ec473cb1d2b26cb0ca574b1744c1795afbb43a21784450fa59f4';
const settlementTxHash = '0x73d026991436c92b1700af66f230b64a4004aa96758ce837cb732e6f253867b3';

const fundingReceipt = findReceipt(fundingTxHash);
const settlementReceipt = findReceipt(settlementTxHash);

// C. Run experimental attribution prototype on Sigvara's EXACT PR #416 recorded receipts
const pocResult = await resolvePayment({
  chainId: 5042,
  protocol: 'arcbounty',
  jobId: '4',
  fundingTxHash,
  settlementTxHash,
  offline: {
    // Note: Sigvara PR #416 did NOT record raw eth_getTransactionByHash calldata!
    // Pass null to measure what is provable strictly from Sigvara's 24 exchanges alone,
    // and then a second run WITH fundingTx calldata from Judiciary's archived fixture.
    fundingTx: null,
    fundingReceipt,
    settlementTx: null,
    settlementReceipt,
    adapterSourceVerified: true,
    historicalStateAvailable: false,
    tracesAvailable: false,
  },
});

const pocWithCalldata = await resolvePayment({
  chainId: 5042,
  protocol: 'arcbounty',
  jobId: '4',
  fundingTxHash,
  settlementTxHash,
  offline: {
    fundingTx: localFix.fundingTx,
    fundingReceipt,
    settlementTx: localFix.settlementTx,
    settlementReceipt,
    adapterSourceVerified: true,
    historicalStateAvailable: false,
    tracesAvailable: false,
  },
});

const comparison = {
  fixture: 'RunTimeAdmin/Sigvara PR #416 (24 recorded JSON-RPC exchanges, 2026-12-09)',
  sigvaraExistingBehavior: {
    label: 'A. Existing Sigvara Oracle (PR #416 pinned tests)',
    immediatePayer: '0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d (BountyAdapter)',
    originalObservedFunder: 'NOT_EXTRACTED',
    recordedCustomer: 'NOT_EXTRACTED',
    economicCounterparty: '0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d (1 shared counterparty across all jobs)',
    finalBeneficiary: '0x092f4483526ebc2476c247cb88d166adb7c3232f',
    agentEarningsRaw6: '1980000',
    erc8183Status: 'REFUSED (self_paid — adapter is client, provider, evaluator)',
    feedbackCounted: false,
    evidenceConfidence: 'PINNED_AS_ADAPTER_PAYER',
    unresolvedRelationships: ['Original customer ignored', 'Per-payer cap merges unrelated customers'],
  },
  judiciaryProductionEngine: {
    label: 'B. Judiciary Current Production Engine (post-fix judiciary-verify-v5)',
    immediatePayer: '0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d (CONTRACT_INTERMEDIARY)',
    originalObservedFunder: '0xde427f3967cc7a0bf7a9f891195760ccffc82eda',
    recordedCustomer: '0xde427f3967cc7a0bf7a9f891195760ccffc82eda',
    economicCounterparty: '0xde427f3967cc7a0bf7a9f891195760ccffc82eda (poster — NOT verified independent!)',
    finalBeneficiary: '0x092f4483526ebc2476c247cb88d166adb7c3232f',
    agentEarningsRaw6: '1980000',
    evidenceConfidence: 'SELF_CONSISTENT (offline) / LIVE_RPC_CONFIRMED (online)',
    customerAttributionAssurance: 'ADAPTER_EVENT_TRUSTED',
    unresolvedRelationships: ['Relies on BountyCreated event for jobId link', 'Party independence UNKNOWN'],
  },
  experimentalAttributionPoC_sigvaraOnly: {
    label: 'C1. Attribution PoC (strictly Sigvara PR #416 24 exchanges — no tx calldata)',
    immediatePayer: pocResult.intermediaryContracts[0],
    originalObservedFunder: pocResult.originalObservedFunder,
    recordedCustomer: pocResult.recordedCustomer,
    ultimateEconomicCustomer: pocResult.ultimateEconomicCustomer,
    finalBeneficiary: pocResult.finalBeneficiaries[0]?.address ?? null,
    agentEarningsRaw6: pocResult.netPayoutRaw6,
    attributionBasis: pocResult.attributionBasis,
    transferFundedJobBasis: pocResult.separatedClaims.transferFundedSpecificJob.basis,
    sourceAuthLevel: pocResult.sourceAuthenticationLevel,
    unresolvedClaims: pocResult.unresolvedClaims,
  },
  experimentalAttributionPoC_withCalldata: {
    label: 'C2. Attribution PoC (PR #416 receipts + fundingTx calldata + Sourcify exact_match)',
    immediatePayer: pocWithCalldata.intermediaryContracts[0],
    originalObservedFunder: pocWithCalldata.originalObservedFunder,
    recordedCustomer: pocWithCalldata.recordedCustomer,
    ultimateEconomicCustomer: pocWithCalldata.ultimateEconomicCustomer,
    finalBeneficiary: pocWithCalldata.finalBeneficiaries[0]?.address ?? null,
    agentEarningsRaw6: pocWithCalldata.netPayoutRaw6,
    attributionBasis: pocWithCalldata.attributionBasis,
    transferFundedJobBasis: pocWithCalldata.separatedClaims.transferFundedSpecificJob.basis,
    sourceAuthLevel: pocWithCalldata.sourceAuthenticationLevel,
    assumptionsRemaining: pocWithCalldata.assumptionsRemaining,
    unresolvedClaims: pocWithCalldata.unresolvedClaims,
    metrics: pocWithCalldata.metrics,
  },
};

console.log(JSON.stringify(comparison, null, 2));
