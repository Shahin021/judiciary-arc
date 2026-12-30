import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePayment } from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const aj = JSON.parse(readFileSync(path.join(PKG_ROOT, 'fixtures', 'arcjobs-job1-receipts.json'), 'utf8').replace(/^\uFEFF/, ''));

const res = await resolvePayment({
  chainId: 5042,
  protocol: 'arcjobs',
  jobId: '1',
  fundingTxHash: aj.fund.receipt.transactionHash,
  settlementTxHash: aj.complete.receipt.transactionHash,
  offline: {
    fundingTx: aj.fund.tx,
    fundingReceipt: aj.fund.receipt,
    settlementTx: aj.complete.tx,
    settlementReceipt: aj.complete.receipt,
    extraReceipts: [aj.create.receipt, aj.submit.receipt],
  },
});

console.log(JSON.stringify({
  independentProtocol: 'ArcJobs (sajal24375-wq/arc-jobs, MIT)',
  contractAddress: res.escrowContract,
  coreRewritten: false,
  adapterUsed: 'arcjobs-immutable-erc8183 (~180 lines)',
  chainId: res.chainId,
  jobId: res.jobId,
  grossRewardRaw6: res.grossRewardRaw6,
  protocolFeeRaw6: res.protocolFeeRaw6,
  netPayoutRaw6: res.netPayoutRaw6,
  refundRaw6: res.refundRaw6,
  originalObservedFunder: res.originalObservedFunder,
  recordedCustomer: res.recordedCustomer,
  ultimateEconomicCustomer: res.ultimateEconomicCustomer,
  finalBeneficiaries: res.finalBeneficiaries,
  attributionBasis: res.attributionBasis,
  offlineConsistencyStatus: res.offlineConsistencyStatus,
  sourceAuthenticationLevel: res.sourceAuthenticationLevel,
  separatedClaims: res.separatedClaims,
  metrics: res.metrics,
}, null, 2));
