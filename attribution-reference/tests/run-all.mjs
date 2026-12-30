import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AB_TOPICS,
  DEFAULT_PROTOCOL_CONFIGS,
  TRANSFER_TOPIC0,
  encodeCreateBountyCalldata,
  resolvePayment,
} from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

const padAddr = (a) => '0x' + a.slice(2).toLowerCase().padStart(64, '0');
const padU256 = (v) => '0x' + BigInt(v).toString(16).padStart(64, '0');

const ADAPTER = '0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d';
const ESCROW = '0x64ca39fc57315d0d488accac07c37c6e841cd058';
const FEE_REC = '0xadac7534d3fe868e28c77df5cd930f2635bcb63a';
const USDC = '0x3600000000000000000000000000000000000000';
const SYS7708 = '0xfffffffffffffffffffffffffffffffffffffffe';
const ENTRYPOINT = '0x0000000071727de22e5e9d8baf0edac6f37da032';

const CUST_A = '0x1111111111111111111111111111111111111111';
const CUST_B = '0x2222222222222222222222222222222222222222';
const RELAYER = '0x3333333333333333333333333333333333333333';
const TREASURY = '0x4444444444444444444444444444444444444444';
const SAFE_MSIG = '0x5555555555555555555555555555555555555555';
const WORKER_1 = '0x6666666666666666666666666666666666666666';
const WORKER_2 = '0x7777777777777777777777777777777777777777';
const CONTRACT_FUNDER = '0x8888888888888888888888888888888888888888';

let idxSeq = 1;
const nextLogIdx = () => '0x' + (idxSeq++).toString(16);

const mkTransfer = (from, to, amt6, txHash, with7708 = true) => {
  const logs = [];
  if (with7708) {
    logs.push({
      address: SYS7708,
      topics: [TRANSFER_TOPIC0, padAddr(from), padAddr(to)],
      data: padU256(BigInt(amt6) * 10n ** 12n),
      blockNumber: '0x100',
      transactionHash: txHash,
      logIndex: nextLogIdx(),
    });
  }
  logs.push({
    address: USDC,
    topics: [TRANSFER_TOPIC0, padAddr(from), padAddr(to)],
    data: padU256(amt6),
    blockNumber: '0x100',
    transactionHash: txHash,
    logIndex: nextLogIdx(),
  });
  return logs;
};

const mkAcCreated = (jobId, txHash, client = ADAPTER) => ({
  address: ESCROW,
  topics: [AB_TOPICS.AC_JOB_CREATED, padU256(jobId), padAddr(client), padAddr(ADAPTER)],
  data: padAddr(ADAPTER).slice(2).padStart(64, '0').replace(/^/, '0x'),
  blockNumber: '0x100',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkBudgetSet = (jobId, amt6, txHash) => ({
  address: ESCROW,
  topics: [AB_TOPICS.AC_BUDGET_SET, padU256(jobId)],
  data: padU256(amt6),
  blockNumber: '0x100',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkBountyCreated = (jobId, poster, amt6, txHash, category = 'content', deadline = 1_790_000_000n) => {
  const catBytes = new TextEncoder().encode(category);
  const catHex = Array.from(catBytes).map((b) => b.toString(16).padStart(2, '0')).join('').padEnd(64, '0');
  const data =
    '0x' +
    padU256(amt6).slice(2) +
    padU256(96).slice(2) +
    padU256(deadline).slice(2) +
    padU256(catBytes.length).slice(2) +
    catHex;
  return {
    address: ADAPTER,
    topics: [AB_TOPICS.BOUNTY_CREATED, padU256(jobId), padAddr(poster)],
    data,
    blockNumber: '0x100',
    transactionHash: txHash,
    logIndex: nextLogIdx(),
  };
};

const mkPaymentReleased = (jobId, amt6, txHash) => ({
  address: ESCROW,
  topics: [AB_TOPICS.AC_PAYMENT_RELEASED, padU256(jobId), padAddr(ADAPTER)],
  data: padU256(amt6),
  blockNumber: '0x200',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkFeePaid = (jobId, amt6, txHash) => ({
  address: ADAPTER,
  topics: [AB_TOPICS.PROTOCOL_FEE_PAID, padU256(jobId), padAddr(FEE_REC)],
  data: padU256(amt6),
  blockNumber: '0x200',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkBountyCompleted = (jobId, agentId, score, txHash) => ({
  address: ADAPTER,
  topics: [AB_TOPICS.BOUNTY_COMPLETED, padU256(jobId)],
  data: '0x' + padU256(agentId).slice(2) + padU256(score).slice(2),
  blockNumber: '0x200',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkRefunded = (jobId, amt6, txHash) => ({
  address: ESCROW,
  topics: [AB_TOPICS.AC_REFUNDED_PREFIX.padEnd(66, '0'), padU256(jobId), padAddr(ADAPTER)],
  data: padU256(amt6),
  blockNumber: '0x200',
  transactionHash: txHash,
  logIndex: nextLogIdx(),
});

const mkBasePair = (jobId, funder, poster, txFrom, txTo, amt6, fee6, worker = WORKER_1, opts = {}) => {
  idxSeq = 1;
  const fHash = '0x' + String(jobId).padStart(64, 'a');
  const sHash = '0x' + String(jobId).padStart(64, 'b');
  const fundingReceipt = {
    status: '0x1',
    transactionHash: fHash,
    blockNumber: '0x100',
    from: txFrom,
    to: txTo,
    logs: [
      ...mkTransfer(funder, ADAPTER, amt6, fHash),
      mkAcCreated(jobId, fHash),
      mkBudgetSet(jobId, amt6, fHash),
      mkBountyCreated(jobId, poster, amt6, fHash),
    ],
  };
  const validCreateInput = encodeCreateBountyCalldata({
    provider: '0x0000000000000000000000000000000000000000',
    reward: BigInt(amt6),
    deadline: 1_790_000_000n,
    ipfsDescHash: 'ipfs://QmTestFixture',
    category: 'content',
    tags: ['arc'],
    agentOnly: false,
    humanOnly: false,
    requireWorkerBond: false,
  });
  const fundingTx = { hash: fHash, from: txFrom, to: txTo, input: opts.fundingInput ?? validCreateInput };
  const net6 = BigInt(amt6) - BigInt(fee6);
  const settlementReceipt = {
    status: '0x1',
    transactionHash: sHash,
    blockNumber: '0x200',
    from: poster,
    to: ADAPTER,
    logs: [
      ...mkTransfer(ESCROW, ADAPTER, amt6, sHash),
      mkPaymentReleased(jobId, amt6, sHash),
      ...(fee6 > 0 ? [...mkTransfer(ADAPTER, FEE_REC, fee6, sHash), mkFeePaid(jobId, fee6, sHash)] : []),
      ...mkTransfer(ADAPTER, worker, net6, sHash),
      mkBountyCompleted(jobId, 14, 95, sHash),
    ],
  };
  const settlementTx = { hash: sHash, from: poster, to: ADAPTER, input: '0x4afdcf58' + padU256(jobId).slice(2) + padU256(95).slice(2) };
  return { fundingTx, fundingReceipt, settlementTx, settlementReceipt };
};

const results = [];
async function runCase(id, title, fn) {
  try {
    const detail = await fn();
    results.push({ id, title, status: 'PASS', detail });
  } catch (err) {
    results.push({ id, title, status: 'FAIL', detail: err instanceof Error ? err.message : String(err) });
  }
}

// 1. Real archived ArcBounty Job #4
const job4Fix = JSON.parse(readFileSync(path.join(PKG_ROOT, 'fixtures', 'arcbounty-job4-receipts.json'), 'utf8'));
await runCase('S00', 'Real ArcBounty Job #4 (offline)', async () => {
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: { fundingTx: job4Fix.fundingTx, fundingReceipt: job4Fix.fundingReceipt, settlementTx: job4Fix.settlementTx, settlementReceipt: job4Fix.settlementReceipt },
  });
  assert.equal(r.grossRewardRaw6, '2000000');
  assert.equal(r.protocolFeeRaw6, '20000');
  assert.equal(r.netPayoutRaw6, '1980000');
  assert.equal(r.originalObservedFunder, '0xde427f3967cc7a0bf7a9f891195760ccffc82eda');
  assert.equal(r.ultimateEconomicCustomer, null);
  assert.equal(r.separatedClaims.partiesCommerciallyIndependent.value, null);
  assert.equal(r.sourceAuthenticationLevel, 'UNAUTHENTICATED_OFFLINE');
  assert.equal(r.merkleInclusionProved, false);
  return `basis=${r.attributionBasis}, status=${r.offlineConsistencyStatus}, time=${r.metrics.executionTimeMs}ms`;
});

// 2. Single customer & single job
await runCase('S01', 'Single customer & single job', async () => {
  const p = mkBasePair(101, CUST_A, CUST_A, CUST_A, ADAPTER, 2_000_000, 20_000);
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '101', offline: p });
  assert.equal(r.originalObservedFunder, CUST_A);
  assert.equal(r.ultimateEconomicCustomer, null);
  assert.equal(r.offlineConsistencyStatus, 'SELF_CONSISTENT');
  return `basis=${r.attributionBasis}`;
});

// 3. Multiple jobs funded in one tx
await runCase('S02', 'Multiple jobs funded in one tx', async () => {
  idxSeq = 1;
  const fHash = '0x' + '2'.repeat(64);
  const fundingReceipt = {
    status: '0x1', transactionHash: fHash, blockNumber: '0x100', from: CUST_A, to: RELAYER,
    logs: [
      ...mkTransfer(CUST_A, ADAPTER, 2_000_000, fHash),
      mkAcCreated(10, fHash), mkBudgetSet(10, 2_000_000, fHash), mkBountyCreated(10, CUST_A, 2_000_000, fHash),
      ...mkTransfer(CUST_B, ADAPTER, 2_000_000, fHash),
      mkAcCreated(11, fHash), mkBudgetSet(11, 2_000_000, fHash), mkBountyCreated(11, CUST_B, 2_000_000, fHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '10', offline: { fundingReceipt } });
  assert.equal(r.originalObservedFunder, null);
  assert.equal(r.separatedClaims.transferFundedSpecificJob.value, null);
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'UNKNOWN');
  return 'Preserved UNKNOWN funder when 2 jobs share 1 funding tx';
});

// 4. Multiple jobs with identical amounts in one tx
await runCase('S03', 'Multiple jobs with identical amounts', async () => {
  idxSeq = 1;
  const fHash = '0x' + '3'.repeat(64);
  const fundingReceipt = {
    status: '0x1', transactionHash: fHash, blockNumber: '0x100', from: RELAYER, to: RELAYER,
    logs: [
      ...mkTransfer(CUST_A, ADAPTER, 1_000_000, fHash),
      mkAcCreated(20, fHash), mkBudgetSet(20, 1_000_000, fHash), mkBountyCreated(20, CUST_A, 1_000_000, fHash),
      ...mkTransfer(CUST_B, ADAPTER, 1_000_000, fHash),
      mkAcCreated(21, fHash), mkBudgetSet(21, 1_000_000, fHash), mkBountyCreated(21, CUST_B, 1_000_000, fHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '20', offline: { fundingReceipt } });
  assert.equal(r.originalObservedFunder, null);
  assert.equal(r.offlineConsistencyStatus, 'PARTIAL');
  return 'Refused to guess between identical 1 USDC transfers';
});

// 5. Multiple customers in separate jobs (shared escrow)
await runCase('S04', 'Multiple customers on shared escrow', async () => {
  const a = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '30', offline: mkBasePair(30, CUST_A, CUST_A, CUST_A, ADAPTER, 5_000_000, 50_000) });
  const b = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '31', offline: mkBasePair(31, CUST_B, CUST_B, CUST_B, ADAPTER, 3_000_000, 30_000) });
  assert.notEqual(a.originalObservedFunder, b.originalObservedFunder);
  assert.equal(a.escrowContract, b.escrowContract);
  assert.equal(a.separatedClaims.partiesCommerciallyIndependent.value, null);
  return 'Distinct customers preserved despite shared escrow contract';
});

// 6. Partial funding (funding transfer < BountyCreated reward)
await runCase('S05', 'Partial funding (amount mismatch)', async () => {
  idxSeq = 1;
  const fHash = '0x' + '5'.repeat(64);
  const fundingReceipt = {
    status: '0x1', transactionHash: fHash, blockNumber: '0x100', from: CUST_A, to: ADAPTER,
    logs: [
      ...mkTransfer(CUST_A, ADAPTER, 1_000_000, fHash),
      mkAcCreated(40, fHash), mkBudgetSet(40, 2_000_000, fHash), mkBountyCreated(40, CUST_A, 2_000_000, fHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '40', offline: { fundingReceipt } });
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'ADAPTER_DECLARED');
  assert.notEqual(r.attributionBasis, 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS');
  return 'Downgraded basis when transfer != reward (partial/pooled balance funding)';
});

// 7. Full refund
await runCase('S06', 'Full refund lifecycle', async () => {
  idxSeq = 1;
  const fHash = '0x' + '6'.repeat(64);
  const sHash = '0x' + '7'.repeat(64);
  const fundingReceipt = {
    status: '0x1', transactionHash: fHash, blockNumber: '0x100', from: CUST_A, to: ADAPTER,
    logs: [...mkTransfer(CUST_A, ADAPTER, 2_000_000, fHash), mkAcCreated(50, fHash), mkBudgetSet(50, 2_000_000, fHash), mkBountyCreated(50, CUST_A, 2_000_000, fHash)],
  };
  const settlementReceipt = {
    status: '0x1', transactionHash: sHash, blockNumber: '0x200', from: CUST_A, to: ADAPTER,
    logs: [...mkTransfer(ESCROW, ADAPTER, 2_000_000, sHash), mkRefunded(50, 2_000_000, sHash), ...mkTransfer(ADAPTER, CUST_A, 2_000_000, sHash)],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '50', offline: { fundingReceipt, settlementReceipt } });
  assert.equal(r.refundRaw6, '2000000');
  assert.equal(r.netPayoutRaw6, '0');
  assert.equal(r.accountingBalanced, true);
  return 'Refund credited to refundRecipients with 0 net earnings';
});

// 8. Split payment / multiple beneficiaries
await runCase('S07', 'Split payment / multiple beneficiaries', async () => {
  idxSeq = 1;
  const sHash = '0x' + '8'.repeat(64);
  const settlementReceipt = {
    status: '0x1', transactionHash: sHash, blockNumber: '0x200', from: CUST_A, to: ADAPTER,
    logs: [
      ...mkTransfer(ESCROW, ADAPTER, 2_000_000, sHash), mkPaymentReleased(60, 2_000_000, sHash),
      ...mkTransfer(ADAPTER, FEE_REC, 20_000, sHash), mkFeePaid(60, 20_000, sHash),
      ...mkTransfer(ADAPTER, WORKER_1, 990_000, sHash), ...mkTransfer(ADAPTER, WORKER_2, 990_000, sHash),
      mkBountyCompleted(60, 14, 90, sHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '60', offline: { settlementReceipt } });
  assert.equal(r.finalBeneficiaries.length, 2);
  assert.equal(r.finalBeneficiaries[0].kind, 'SPLIT_PAYOUT');
  assert.equal(r.netPayoutRaw6, '1980000');
  assert.equal(r.accountingBalanced, true);
  return '2 split beneficiaries reconciled exactly to 1.98 USDC';
});

// 9. Sponsored tx / Relayer / Smart contract wallet / Account Abstraction / Multisig / Delegated / Treasury / Contract-funded
for (const [id, label, funder, poster, txFrom, txTo] of [
  ['S08', 'Sponsored transaction (relayer pays gas)', CUST_A, CUST_A, RELAYER, RELAYER],
  ['S09', 'Relayer submits on behalf of customer', CUST_A, CUST_A, RELAYER, ENTRYPOINT],
  ['S10', 'Smart contract wallet funds escrow', SAFE_MSIG, SAFE_MSIG, RELAYER, SAFE_MSIG],
  ['S11', 'Account abstraction (ERC-4337 EntryPoint)', CUST_A, CUST_A, RELAYER, ENTRYPOINT],
  ['S12', 'Multisig wallet (Safe 2-of-3)', SAFE_MSIG, SAFE_MSIG, CUST_A, SAFE_MSIG],
  ['S13', 'Delegated payment (funder != poster)', TREASURY, CUST_A, CUST_A, ADAPTER],
  ['S14', 'Treasury-funded job', TREASURY, CUST_A, TREASURY, ADAPTER],
  ['S15', 'Contract-funded job', CONTRACT_FUNDER, CUST_A, RELAYER, CONTRACT_FUNDER],
]) {
  await runCase(id, label, async () => {
    const p = mkBasePair(70 + Number(id.slice(1)), funder, poster, txFrom, txTo, 2_000_000, 20_000);
    const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: String(70 + Number(id.slice(1))), offline: p });
    assert.equal(r.originalObservedFunder, funder);
    assert.equal(r.recordedCustomer, poster);
    assert.equal(r.transactionInitiator.funding, txFrom);
    assert.equal(r.ultimateEconomicCustomer, null);
    assert.notEqual(r.attributionBasis, 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS');
    return `funder=${funder.slice(0,8)}, initiator=${txFrom.slice(0,8)}, basis=${r.attributionBasis}`;
  });
}

// 10. Batched settlements with identical amounts
await runCase('S16', 'Batched settlements (ambiguous beneficiary)', async () => {
  idxSeq = 1;
  const sHash = '0x' + '9'.repeat(64);
  const settlementReceipt = {
    status: '0x1', transactionHash: sHash, blockNumber: '0x200', from: RELAYER, to: RELAYER,
    logs: [
      ...mkTransfer(ESCROW, ADAPTER, 2_000_000, sHash), mkPaymentReleased(90, 2_000_000, sHash),
      ...mkTransfer(ADAPTER, FEE_REC, 20_000, sHash), mkFeePaid(90, 20_000, sHash),
      ...mkTransfer(ADAPTER, WORKER_1, 1_980_000, sHash), mkBountyCompleted(90, 14, 90, sHash),
      ...mkTransfer(ESCROW, ADAPTER, 2_000_000, sHash), mkPaymentReleased(91, 2_000_000, sHash),
      ...mkTransfer(ADAPTER, FEE_REC, 20_000, sHash), mkFeePaid(91, 20_000, sHash),
      ...mkTransfer(ADAPTER, WORKER_2, 1_980_000, sHash), mkBountyCompleted(91, 15, 90, sHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '90', offline: { settlementReceipt } });
  assert.equal(r.finalBeneficiaries.length, 0);
  assert.equal(r.separatedClaims.beneficiaryReceivedPayment.value, false);
  return 'Refused ambiguous batched payout matching for identical 1.98 USDC outputs';
});

// 11. Repeated identical payment amounts in single tx (multiplicity preservation!)
await runCase('S17', 'Repeated identical EIP-7708+ERC-20 transfers preserved', async () => {
  idxSeq = 1;
  const sHash = '0x' + 'c'.repeat(64);
  const settlementReceipt = {
    status: '0x1', transactionHash: sHash, blockNumber: '0x200', from: CUST_A, to: ADAPTER,
    logs: [
      ...mkTransfer(ESCROW, ADAPTER, 2_000_000, sHash), mkPaymentReleased(95, 2_000_000, sHash),
      ...mkTransfer(ADAPTER, WORKER_1, 1_000_000, sHash),
      ...mkTransfer(ADAPTER, WORKER_1, 1_000_000, sHash),
      mkBountyCompleted(95, 14, 90, sHash),
    ],
  };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '95', offline: { settlementReceipt } });
  assert.equal(r.netPayoutRaw6, '2000000');
  assert.equal(r.finalBeneficiaries.length, 2);
  return 'Preserved both 1.00 USDC repeated transfers (=2.00 USDC total)';
});

// 12. Missing receipts / missing historical state / unavailable traces / incomplete lifecycle
await runCase('S18', 'Missing receipts', async () => {
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '999', offline: {} });
  assert.equal(r.offlineConsistencyStatus, 'UNKNOWN');
  assert.equal(r.originalObservedFunder, null);
  return 'Clean UNKNOWN with zero invented claims';
});

await runCase('S19', 'Missing historical state & unavailable traces', async () => {
  const p = mkBasePair(120, CUST_A, CUST_A, CUST_A, ADAPTER, 2_000_000, 20_000);
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '120', offline: { ...p, historicalStateAvailable: false, tracesAvailable: false } });
  assert.ok(r.assumptionsRemaining.some((a) => a.includes('Historical contract storage')));
  assert.ok(r.assumptionsRemaining.some((a) => a.includes('Execution traces')));
  return 'Explicitly lists missing state & trace assumptions';
});

await runCase('S20', 'Incomplete lifecycle (funding only)', async () => {
  const p = mkBasePair(121, CUST_A, CUST_A, CUST_A, ADAPTER, 2_000_000, 20_000);
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '121', offline: { fundingTx: p.fundingTx, fundingReceipt: p.fundingReceipt } });
  assert.equal(r.offlineConsistencyStatus, 'PARTIAL');
  assert.equal(r.separatedClaims.beneficiaryReceivedPayment.status, 'UNKNOWN');
  return 'PARTIAL lifecycle — beneficiary remains UNKNOWN';
});

// 13. Conflicting customer metadata
await runCase('S21', 'Conflicting external customer metadata', async () => {
  const p = mkBasePair(122, CUST_A, CUST_A, CUST_A, ADAPTER, 2_000_000, 20_000);
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '122',
    offline: { ...p, externalCustomerMetadata: { address: CUST_B, source: 'offchain-api' } },
  });
  assert.equal(r.offlineConsistencyStatus, 'CONFLICTING');
  assert.equal(r.separatedClaims.recordedCustomerClaim.status, 'CONFLICTING');
  return 'Flagged CONFLICTING when external customer disagrees with on-chain log';
});

// 14. Different adapter version (unverified bytecode)
await runCase('S22', 'Unverified / different adapter version', async () => {
  const p = mkBasePair(123, CUST_A, CUST_A, CUST_A, ADAPTER, 2_000_000, 20_000);
  const cfg = { ...DEFAULT_PROTOCOL_CONFIGS[0], adapterVersion: 'custom-unverified-v9', adapterBytecodeVerified: false };
  const r = await resolvePayment({ chainId: 5042, protocol: 'arcbounty', jobId: '123', contractConfig: cfg, offline: { ...p, adapterSourceVerified: false } });
  assert.equal(r.attributionBasis, 'ADAPTER_DECLARED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'ADAPTER_DECLARED');
  return 'Refused DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS on unverified adapter';
});

// 15. Optional live RPC confirmation (mocked match + mocked conflict + pruned)
await runCase('S23', 'Live RPC confirm match vs conflict', async () => {
  const okFetch = async (_u, init) => {
    const body = JSON.parse(init.body);
    const h = body.params[0];
    const rc = h === job4Fix.fundingTx.hash ? job4Fix.fundingReceipt : job4Fix.settlementReceipt;
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: rc }));
  };
  const ok = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: { fundingTx: job4Fix.fundingTx, fundingReceipt: job4Fix.fundingReceipt, settlementTx: job4Fix.settlementTx, settlementReceipt: job4Fix.settlementReceipt },
    rpc: { url: 'http://mock.invalid', confirmLive: true, fetchFn: okFetch },
  });
  assert.equal(ok.liveRpcConfirmed, true);
  assert.equal(ok.sourceAuthenticationLevel, 'LIVE_RPC_CONFIRMED_TRUST_MODEL');
  assert.equal(ok.merkleInclusionProved, false);
  assert.equal(ok.metrics.rpcCallsMade, 2);

  const badFetch = async () => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { ...job4Fix.settlementReceipt, status: '0x0' } }));
  const bad = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    settlementTxHash: job4Fix.settlementTx.hash,
    offline: { settlementTx: job4Fix.settlementTx, settlementReceipt: job4Fix.settlementReceipt },
    rpc: { url: 'http://mock.invalid', confirmLive: true, fetchFn: badFetch },
  });
  assert.equal(bad.liveRpcConfirmed, false);
  assert.equal(bad.offlineConsistencyStatus, 'CONFLICTING');
  return `okCalls=${ok.metrics.rpcCallsMade}, okBytes=${ok.metrics.rpcBytesReceived}`;
});

// 16. Pruned receipt RPC
await runCase('S24', 'Pruned receipt on RPC returns null cleanly', async () => {
  const nullFetch = async () => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: null }));
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash,
    rpc: { url: 'http://mock.invalid', confirmLive: true, fetchFn: nullFetch },
  });
  assert.equal(r.liveRpcConfirmed, false);
  assert.equal(r.offlineConsistencyStatus, 'UNKNOWN');
  return 'Handled pruned historical receipt honestly without throwing';
});

// ─── Permanent Regression Suite for Confirmed Attribution Defects (R01-R08) ─
const clone = (o) => JSON.parse(JSON.stringify(o));

await runCase('R01', 'Regression: Original Job #4 full calldata -> ESTABLISHED', async () => {
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: job4Fix.fundingTx,
      fundingReceipt: job4Fix.fundingReceipt,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'ESTABLISHED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS');
  assert.equal(r.validationDetails?.fundingCalldataStatus, 'VALID_MATCHED');
  assert.equal(r.validationDetails?.escrowFundingEventObserved, 'BUDGET_SET_NOT_JOB_FUNDED');
  assert.equal(r.validationDetails?.bountyCreatedRequiredForJobBinding, true);
  assert.equal(r.ultimateEconomicCustomer, null);
  return 'Full ABI calldata decoded & cross-checked; BudgetSet distinguished from JobFunded';
});

await runCase('R02', 'Regression: Removing BountyCreated -> UNKNOWN / UNSUPPORTED', async () => {
  const fRec = clone(job4Fix.fundingReceipt);
  fRec.logs = fRec.logs.filter((l) => l.topics[0].toLowerCase() !== AB_TOPICS.BOUNTY_CREATED);
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: job4Fix.fundingTx,
      fundingReceipt: fRec,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.separatedClaims.transferOccurredToContract.status, 'ESTABLISHED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'UNSUPPORTED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'UNKNOWN');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.value, null);
  assert.equal(r.recordedCustomer, null);
  return 'Transfer occurrence kept ESTABLISHED while job binding correctly fell back to UNSUPPORTED/UNKNOWN';
});

await runCase('R03', 'Regression: Removing BudgetSet -> PARTIAL (ADAPTER_DECLARED)', async () => {
  const fRec = clone(job4Fix.fundingReceipt);
  fRec.logs = fRec.logs.filter((l) => l.topics[0].toLowerCase() !== AB_TOPICS.AC_BUDGET_SET);
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: job4Fix.fundingTx,
      fundingReceipt: fRec,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'PARTIAL');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'ADAPTER_DECLARED');
  assert.equal(r.validationDetails?.escrowFundingEventObserved, 'NONE');
  assert.ok(r.warnings.some((w) => w.includes('BudgetSet event missing')));
  return 'Correctly downgraded to PARTIAL when BudgetSet missing';
});

await runCase('R04', 'Regression: Changing adapter-declared customer -> PARTIAL', async () => {
  const fRec = clone(job4Fix.fundingReceipt);
  for (const lg of fRec.logs) {
    if (lg.topics[0].toLowerCase() === AB_TOPICS.BOUNTY_CREATED) {
      lg.topics[2] = padAddr(CUST_B);
    }
  }
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: job4Fix.fundingTx,
      fundingReceipt: fRec,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'PARTIAL');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'ADAPTER_DECLARED');
  assert.notEqual(r.recordedCustomer, r.originalObservedFunder);
  assert.ok(r.warnings.some((w) => w.includes('differs from observed funding sender')));
  return 'Mismatch between recorded poster and observed funder downgraded to PARTIAL';
});

await runCase('R05', 'Regression: Selector-only createBounty calldata -> UNSUPPORTED/UNKNOWN (NOT ESTABLISHED)', async () => {
  const fTx = { ...clone(job4Fix.fundingTx), input: '0x1a7eebca' };
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: fTx,
      fundingReceipt: job4Fix.fundingReceipt,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.validationDetails?.fundingCalldataStatus, 'INVALID_OR_TRUNCATED');
  assert.equal(r.separatedClaims.transferOccurredToContract.status, 'ESTABLISHED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'UNSUPPORTED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.basis, 'UNKNOWN');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.value, null);
  assert.notEqual(r.attributionBasis, 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS');
  assert.equal(r.offlineConsistencyStatus, 'PARTIAL');
  assert.ok(r.warnings.some((w) => w.includes('selector alone never establishes')));
  return 'Selector-only calldata rejected cleanly — never ESTABLISHED';
});

await runCase('R06', 'Regression: Truncated / zero-padded createBounty calldata -> UNSUPPORTED', async () => {
  const fTx = { ...clone(job4Fix.fundingTx), input: '0x1a7eebca' + '00'.repeat(64) };
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: fTx,
      fundingReceipt: job4Fix.fundingReceipt,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.validationDetails?.fundingCalldataStatus, 'INVALID_OR_TRUNCATED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'UNSUPPORTED');
  assert.equal(r.offlineConsistencyStatus, 'PARTIAL');
  return 'Truncated dummy calldata rejected cleanly';
});

await runCase('R07', 'Regression: Forged calldata reward != Transfer/BountyCreated -> UNSUPPORTED', async () => {
  const forgedInput = encodeCreateBountyCalldata({
    provider: '0x0000000000000000000000000000000000000000',
    reward: 999_000_000n, // contradicts 2_000_000 real transfer!
    deadline: BigInt('0x6ab13757'),
    ipfsDescHash: 'ipfs://Qmbrxqiu7AGkPa86nAvjHNDmBLTYuaZgaiTzTqFAEi2BJ1',
    category: 'content',
    tags: ['arc', 'summary', 'research'],
    agentOnly: false,
    humanOnly: false,
    requireWorkerBond: false,
  });
  const fTx = { ...clone(job4Fix.fundingTx), input: forgedInput };
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: fTx,
      fundingReceipt: job4Fix.fundingReceipt,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.validationDetails?.fundingCalldataStatus, 'INVALID_OR_TRUNCATED');
  assert.equal(r.separatedClaims.transferFundedSpecificJob.status, 'UNSUPPORTED');
  assert.ok(r.warnings.some((w) => w.includes('contradicts receipt evidence')));
  return 'Mismatched calldata reward rejected cleanly';
});

await runCase('R08', 'Regression: Unrecognized adapter version / mismatched chain config -> PARTIAL', async () => {
  const badCfg = { ...DEFAULT_PROTOCOL_CONFIGS[0], adapterVersion: 'bounty-adapter-unknown-v99' };
  const r = await resolvePayment({
    chainId: 5042, protocol: 'arcbounty', jobId: '4',
    contractConfig: badCfg,
    fundingTxHash: job4Fix.fundingTx.hash, settlementTxHash: job4Fix.settlementTx.hash,
    offline: {
      fundingTx: job4Fix.fundingTx,
      fundingReceipt: job4Fix.fundingReceipt,
      settlementTx: job4Fix.settlementTx,
      settlementReceipt: job4Fix.settlementReceipt,
    },
  });
  assert.equal(r.validationDetails?.contractConfigValidated, false);
  assert.notEqual(r.separatedClaims.transferFundedSpecificJob.status, 'ESTABLISHED');
  return 'Unrecognized adapter version refused verified semantics';
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(JSON.stringify({ total: results.length, passed, failed, results }, null, 2));
if (failed > 0) process.exit(1);
