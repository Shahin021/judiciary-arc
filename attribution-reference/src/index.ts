import { formatUsdc6 } from './abi-utils.js';
import { arcBountyFamilyAdapter } from './adapters/arcbounty-v4.js';
import { arcJobsV1Adapter } from './adapters/arcjobs-v1.js';
import { virtualsAcpV3Adapter } from './adapters/virtuals-acp-v3.js';
import { CHAINS, DEFAULT_PROTOCOL_CONFIGS } from './chain-config.js';
import type {
  AttributionResult,
  BeneficiaryResolution,
  ProtocolAttributionAdapter,
  RawReceipt,
  RawTx,
  ResolveBeneficiaryInput,
  ResolvePaymentInput,
} from './types.js';

export * from './types.js';
export * from './chain-config.js';
export * from './abi-utils.js';
export * from './transfer-parser.js';
export { AB_TOPICS, arcBountyFamilyAdapter } from './adapters/arcbounty-v4.js';
export { ARCJOBS_TOPICS, arcJobsV1Adapter } from './adapters/arcjobs-v1.js';
export { VIRTUALS_ACP_TOPICS, virtualsAcpV3Adapter } from './adapters/virtuals-acp-v3.js';

const BUILTIN_ADAPTERS: ProtocolAttributionAdapter[] = [
  arcBountyFamilyAdapter,
  arcJobsV1Adapter,
  virtualsAcpV3Adapter,
];

function findAdapter(protocol: string, extraAdapters?: ProtocolAttributionAdapter[]): ProtocolAttributionAdapter | null {
  const p = protocol.toLowerCase();
  const pool = [...(extraAdapters ?? []), ...BUILTIN_ADAPTERS];
  return pool.find((a) => a.supportedProtocols.includes(p)) ?? null;
}

async function rpcCall<T>(
  url: string,
  method: string,
  params: unknown[],
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<{ result: T; bytes: number }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: ctrl.signal,
    });
    const text = await res.text();
    const json = JSON.parse(text) as { result?: T; error?: { message: string } };
    if (json.error) throw new Error(`RPC ${method} error: ${json.error.message}`);
    return { result: json.result as T, bytes: text.length };
  } finally {
    clearTimeout(timer);
  }
}

function receiptSubstantiveMatch(a: RawReceipt, b: RawReceipt): boolean {
  if (a.status.toLowerCase() !== b.status.toLowerCase()) return false;
  if (a.transactionHash.toLowerCase() !== b.transactionHash.toLowerCase()) return false;
  if (a.from.toLowerCase() !== b.from.toLowerCase()) return false;
  if ((a.to ?? '').toLowerCase() !== (b.to ?? '').toLowerCase()) return false;
  if ((a.logs?.length ?? 0) !== (b.logs?.length ?? 0)) return false;
  for (let i = 0; i < (a.logs?.length ?? 0); i++) {
    const la = a.logs[i];
    const lb = b.logs[i];
    if (la.address.toLowerCase() !== lb.address.toLowerCase()) return false;
    if (la.data.toLowerCase() !== lb.data.toLowerCase()) return false;
    if (la.topics.length !== lb.topics.length) return false;
    for (let j = 0; j < la.topics.length; j++) {
      if (la.topics[j].toLowerCase() !== lb.topics[j].toLowerCase()) return false;
    }
  }
  return true;
}

/**
 * Resolve economic payment attribution for a single escrow job.
 * Zero PostgreSQL dependency, zero mandatory network calls, explicit claim-level
 * epistemic basis, and strict separation of offline consistency vs live RPC confirmation.
 */
export async function resolvePayment(
  input: ResolvePaymentInput,
  opts?: { adapters?: ProtocolAttributionAdapter[] },
): Promise<AttributionResult> {
  const t0 = performance.now();
  const chain = CHAINS[input.chainId];
  if (!chain) {
    throw new Error(`Unsupported chainId: ${input.chainId}. Known: ${Object.keys(CHAINS).join(', ')}`);
  }

  const adapter = findAdapter(input.protocol, opts?.adapters);
  if (!adapter) {
    throw new Error(`No attribution adapter registered for protocol "${input.protocol}".`);
  }

  const config =
    input.contractConfig ??
    DEFAULT_PROTOCOL_CONFIGS.find(
      (c) => c.protocol === input.protocol.toLowerCase() && c.chainId === input.chainId,
    );
  if (!config) {
    throw new Error(`No contract config found for ${input.protocol} on chain ${input.chainId}. Supply input.contractConfig.`);
  }

  let fundingTx: RawTx | null = input.offline?.fundingTx ?? null;
  let fundingReceipt: RawReceipt | null = input.offline?.fundingReceipt ?? null;
  let settlementTx: RawTx | null = input.offline?.settlementTx ?? null;
  let settlementReceipt: RawReceipt | null = input.offline?.settlementReceipt ?? null;
  const extraReceipts: RawReceipt[] = input.offline?.extraReceipts ?? [];

  let rpcCallsMade = 0;
  let rpcBytesReceived = 0;
  let liveRpcConfirmed = false;
  let rpcMismatch = false;
  let rpcWarnings: string[] = [];

  // Optional read-only RPC fetch or live confirmation
  if (input.rpc?.url) {
    const fetchFn = input.rpc.fetchFn ?? globalThis.fetch;
    const timeoutMs = input.rpc.timeoutMs ?? 12_000;
    const shouldConfirm = Boolean(input.rpc.confirmLive);
    let confirmedAny = false;
    let failedAny = false;

    const handleTx = async (
      hash: string | null | undefined,
      role: 'funding' | 'settlement',
      localReceipt: RawReceipt | null,
      localTx: RawTx | null,
    ) => {
      if (!hash) return { tx: localTx, receipt: localReceipt };
      if (localReceipt && !shouldConfirm) return { tx: localTx, receipt: localReceipt };
      try {
        const rcRes = await rpcCall<RawReceipt | null>(input.rpc!.url, 'eth_getTransactionReceipt', [hash], fetchFn, timeoutMs);
        rpcCallsMade += 1;
        rpcBytesReceived += rcRes.bytes;
        if (!rcRes.result) {
          failedAny = true;
          rpcWarnings.push(`RPC returned null receipt for ${role} tx ${hash} (pruned or unknown).`);
          return { tx: localTx, receipt: localReceipt };
        }
        if (localReceipt && shouldConfirm) {
          if (!receiptSubstantiveMatch(localReceipt, rcRes.result)) {
            rpcMismatch = true;
            rpcWarnings.push(`CONFLICT: Live RPC contradicted offline ${role} receipt ${hash}.`);
          } else {
            confirmedAny = true;
          }
        } else {
          confirmedAny = true;
        }
        let nextTx = localTx;
        if (!nextTx) {
          const txRes = await rpcCall<RawTx | null>(input.rpc!.url, 'eth_getTransactionByHash', [hash], fetchFn, timeoutMs);
          rpcCallsMade += 1;
          rpcBytesReceived += txRes.bytes;
          nextTx = txRes.result ?? null;
        }
        return { tx: nextTx, receipt: localReceipt ?? rcRes.result };
      } catch (err) {
        failedAny = true;
        rpcWarnings.push(`RPC fetch failed for ${role} tx ${hash}: ${err instanceof Error ? err.message : String(err)}`);
        return { tx: localTx, receipt: localReceipt };
      }
    };

    const fRes = await handleTx(input.fundingTxHash, 'funding', fundingReceipt, fundingTx);
    fundingTx = fRes.tx;
    fundingReceipt = fRes.receipt;
    const sRes = await handleTx(input.settlementTxHash, 'settlement', settlementReceipt, settlementTx);
    settlementTx = sRes.tx;
    settlementReceipt = sRes.receipt;

    liveRpcConfirmed = confirmedAny && !failedAny && !rpcMismatch && Boolean(fundingReceipt || settlementReceipt);
  }

  const core = adapter.resolve({
    input,
    chain,
    config,
    fundingTx,
    fundingReceipt,
    settlementTx,
    settlementReceipt,
    extraReceipts,
  });

  const warnings = [...core.warnings, ...rpcWarnings];
  const offlineConsistencyStatus = rpcMismatch ? 'CONFLICTING' : core.offlineConsistencyStatus;

  return {
    ...core,
    offlineConsistencyStatus,
    warnings,
    sourceAuthenticationLevel: liveRpcConfirmed ? 'LIVE_RPC_CONFIRMED_TRUST_MODEL' : 'UNAUTHENTICATED_OFFLINE',
    merkleInclusionProved: false,
    liveRpcConfirmed,
    metrics: {
      executionTimeMs: Number((performance.now() - t0).toFixed(3)),
      rpcCallsMade,
      rpcBytesReceived,
    },
  };
}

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
export async function resolveBeneficiary(
  input: ResolveBeneficiaryInput,
  opts?: { adapters?: ProtocolAttributionAdapter[] },
): Promise<BeneficiaryResolution> {
  const extraReceipts = [
    ...(input.offline?.extraReceipts ?? []),
    ...(input.offline?.createReceipt ? [input.offline.createReceipt] : []),
  ];

  const full = await resolvePayment(
    {
      chainId: input.chainId,
      protocol: input.protocol,
      jobId: input.jobId,
      settlementTxHash: input.settlementTxHash ?? null,
      fundingTxHash: input.fundingTxHash ?? null,
      offline: input.offline
        ? {
            ...input.offline,
            extraReceipts,
          }
        : undefined,
      rpc: input.rpc,
      contractConfig: input.contractConfig,
    },
    opts,
  );

  const verificationStatus: BeneficiaryResolution['verificationStatus'] =
    full.offlineConsistencyStatus === 'CONFLICTING'
      ? 'CONFLICTING'
      : full.liveRpcConfirmed && full.offlineConsistencyStatus === 'SELF_CONSISTENT'
        ? 'VERIFIED'
        : full.offlineConsistencyStatus;

  const p = input.protocol.toLowerCase();
  const additionalInputsNote =
    p === 'arcbounty' || p === 'basebounty' || p === 'nadbounty'
      ? 'Settlement tx hash alone only shows the adapter payout. Supply fundingTxHash + fundingTx calldata to trace original observed funder; BountyCreated remains required to bind transfer to jobId.'
      : p === 'virtuals-acp-v3' || p === 'virtuals-acp'
        ? 'Settlement tx hash shows provider payout and fees; supply fundingTxHash to verify JobFunded sender (ERC-4337 tx.from is the bundler, not the client). Optional createReceipt cross-checks evaluator/provider.'
        : 'Supply both fundingTxHash and settlementTxHash for SELF_CONSISTENT lifecycle reconciliation; offline mode never sets VERIFIED.';

  return {
    schemaVersion: 'escrow-beneficiary/v1',
    chainId: full.chainId,
    chainName: full.chainName,
    protocol: full.protocol,
    jobId: full.jobId,
    beneficiaryAddress: full.finalBeneficiaries[0]?.address ?? null,
    beneficiaries: full.finalBeneficiaries,
    originalObservedFundingAddress: full.originalObservedFunder,
    recordedCustomer: full.recordedCustomer,
    grossAmount: formatUsdc6(full.grossRewardRaw6),
    grossAmountRaw6: full.grossRewardRaw6,
    protocolFee: formatUsdc6(full.protocolFeeRaw6),
    protocolFeeRaw6: full.protocolFeeRaw6,
    ...(full.feeBreakdown ? { feeBreakdown: full.feeBreakdown } : {}),
    netPayout: formatUsdc6(full.netPayoutRaw6),
    netPayoutRaw6: full.netPayoutRaw6,
    agentIdentifier: {
      registry: full.historicalAgentIdentity.registry,
      agentId: full.historicalAgentIdentity.agentId,
      basis: full.historicalAgentIdentity.basis,
    },
    accountingBalanced: full.accountingBalanced,
    evidenceReferences: full.evidenceReferences,
    attributionBasis: full.attributionBasis,
    verificationStatus,
    sourceAuthenticationLevel: full.sourceAuthenticationLevel,
    liveRpcConfirmed: full.liveRpcConfirmed,
    merkleInclusionProved: false,
    remainingUncertainties: [...new Set([...full.unresolvedClaims, ...full.assumptionsRemaining, ...full.warnings])],
    additionalInputsNote,
    metrics: full.metrics,
  };
}
