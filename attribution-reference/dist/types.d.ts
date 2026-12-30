export type EpistemicBasis = 'DIRECTLY_OBSERVED' | 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS' | 'ADAPTER_DECLARED' | 'CORROBORATED_BY_MULTIPLE_SOURCES' | 'INFERRED' | 'UNKNOWN';
export type ClaimTruthStatus = 'ESTABLISHED' | 'PARTIAL' | 'UNSUPPORTED' | 'CONFLICTING' | 'UNKNOWN';
export type SourceAuthenticationLevel = 'UNAUTHENTICATED_OFFLINE' | 'LIVE_RPC_CONFIRMED_TRUST_MODEL' | 'CRYPTOGRAPHIC_MERKLE_PROOF';
export interface EvidencedClaim<T = string | boolean | null> {
    claimId: string;
    statement: string;
    value: T;
    basis: EpistemicBasis;
    status: ClaimTruthStatus;
    evidenceRefs: string[];
    caveat?: string;
}
export interface RawLog {
    address: string;
    topics: string[];
    data: string;
    blockHash?: string;
    blockNumber: string;
    blockTimestamp?: string;
    transactionHash: string;
    transactionIndex?: string;
    logIndex: string;
    removed?: boolean;
}
export interface RawReceipt {
    status: string;
    transactionHash: string;
    blockHash?: string;
    blockNumber: string;
    from: string;
    to: string | null;
    gasUsed?: string;
    effectiveGasPrice?: string;
    logs: RawLog[];
}
export interface RawTx {
    hash: string;
    from: string;
    to: string | null;
    input: string;
    value?: string;
    blockNumber?: string;
    blockHash?: string;
    blockTimestamp?: string;
}
export interface ChainProfile {
    chainId: number;
    name: string;
    usdcAddress: string;
    usdcDecimals: number;
    hasEip7708SystemEmitter: boolean;
    eip7708SystemEmitter?: string;
    eip7708Decimals?: number;
    knownSmartAccountExecutors: string[];
    knownRelayerContracts?: string[];
    defaultRpcUrl?: string;
}
export interface ProtocolContractConfig {
    protocol: string;
    chainId: number;
    adapterAddress: string | null;
    adapterVersion: string;
    escrowAddress: string;
    escrowIsUpgradeableProxy: boolean;
    adapterBytecodeVerified: boolean;
    adapterSourceRef?: string;
    expectedFeeRecipient?: string | null;
    expectedFeeBps?: number | null;
    identityRegistry?: string | null;
    reputationRegistry?: string | null;
}
export interface NormalizedTransfer {
    from: string;
    to: string;
    amountRaw6: bigint;
    representation: 'PAIRED_EIP7708_AND_ERC20' | 'EIP7708_SYSTEM_ONLY' | 'ERC20_ONLY';
    logIndices: number[];
    txHash: string;
}
export interface ResolvePaymentInput {
    chainId: number;
    protocol: string;
    jobId: string;
    settlementTxHash?: string | null;
    fundingTxHash?: string | null;
    /** Optional archived offline evidence bundle (zero network calls when provided). */
    offline?: {
        fundingTx?: RawTx | null;
        fundingReceipt?: RawReceipt | null;
        settlementTx?: RawTx | null;
        settlementReceipt?: RawReceipt | null;
        extraReceipts?: RawReceipt[];
        adapterSourceVerified?: boolean;
        historicalStateAvailable?: boolean;
        tracesAvailable?: boolean;
        externalCustomerMetadata?: {
            address: string;
            source: string;
        } | null;
    };
    /** Optional read-only RPC confirmation (disabled unless explicitly provided). */
    rpc?: {
        url: string;
        confirmLive?: boolean;
        timeoutMs?: number;
        fetchFn?: typeof fetch;
    };
    /** Optional custom contract config override (for testing new deployments / adapter versions). */
    contractConfig?: ProtocolContractConfig;
}
export interface AttributionResult {
    schemaVersion: 'escrow-attribution-poc/v1';
    chainId: number;
    chainName: string;
    protocol: string;
    adapterVersion: string;
    jobId: string;
    transactionInitiator: {
        funding: string | null;
        settlement: string | null;
    };
    originalObservedFunder: string | null;
    recordedCustomer: string | null;
    ultimateEconomicCustomer: string | null;
    escrowContract: string | null;
    intermediaryContracts: string[];
    finalBeneficiaries: {
        address: string;
        amountRaw6: string;
        kind: 'WORKER_PAYOUT' | 'SPLIT_PAYOUT' | 'PARKED_PAYOUT';
    }[];
    feeRecipient: string | null;
    refundRecipients: {
        address: string;
        amountRaw6: string;
    }[];
    grossRewardRaw6: string;
    protocolFeeRaw6: string;
    refundRaw6: string;
    netPayoutRaw6: string;
    workerBondPostedRaw6: string;
    accountingBalanced: boolean;
    feeBreakdown?: {
        platformFeeRaw6: string;
        platformFeeRecipient: string | null;
        evaluatorFeeRaw6: string;
        evaluatorFeeRecipient: string | null;
    };
    validationDetails?: {
        fundingCalldataStatus: 'VALID_MATCHED' | 'INVALID_OR_TRUNCATED' | 'ABSENT' | 'DIFFERENT_SELECTOR';
        fundingCalldataReason?: string;
        settlementCalldataStatus: 'VALID_MATCHED' | 'INVALID_OR_TRUNCATED' | 'ABSENT' | 'DIFFERENT_SELECTOR';
        escrowFundingEventObserved: 'BUDGET_SET_NOT_JOB_FUNDED' | 'JOB_FUNDED' | 'BOTH' | 'NONE';
        bountyCreatedRequiredForJobBinding: boolean;
        contractConfigValidated: boolean;
    };
    historicalAgentIdentity: {
        registry: string | null;
        agentId: number | null;
        basis: EpistemicBasis;
        note: string;
    };
    separatedClaims: {
        transferOccurredToContract: EvidencedClaim<boolean>;
        transferFundedSpecificJob: EvidencedClaim<boolean | null>;
        recordedCustomerClaim: EvidencedClaim<string | null>;
        ultimateEconomicCustomerClaim: EvidencedClaim<string | null>;
        beneficiaryReceivedPayment: EvidencedClaim<boolean>;
        partiesCommerciallyIndependent: EvidencedClaim<null>;
    };
    attributionBasis: EpistemicBasis;
    sourceAuthenticationLevel: SourceAuthenticationLevel;
    merkleInclusionProved: false;
    offlineConsistencyStatus: 'SELF_CONSISTENT' | 'PARTIAL' | 'CONFLICTING' | 'UNKNOWN';
    liveRpcConfirmed: boolean;
    evidenceReferences: string[];
    assumptionsRemaining: string[];
    unresolvedClaims: string[];
    limitations: string[];
    warnings: string[];
    metrics: {
        executionTimeMs: number;
        rpcCallsMade: number;
        rpcBytesReceived: number;
    };
}
export interface ResolveBeneficiaryInput {
    chainId: number;
    protocol: string;
    jobId: string;
    /** Settlement transaction hash (required for live RPC confirmation; optional when offline receipts are supplied). */
    settlementTxHash?: string | null;
    /** Funding transaction hash (strongly recommended for adapter-mediated protocols like ArcBounty). */
    fundingTxHash?: string | null;
    /** Optional creation receipt/tx hash (e.g., ERC-8183 protocols where JobCreated lives in a separate transaction). */
    createTxHash?: string | null;
    offline?: ResolvePaymentInput['offline'] & {
        createTx?: RawTx | null;
        createReceipt?: RawReceipt | null;
    };
    rpc?: ResolvePaymentInput['rpc'];
    contractConfig?: ProtocolContractConfig;
}
export interface BeneficiaryResolution {
    schemaVersion: 'escrow-beneficiary/v1';
    chainId: number;
    chainName: string;
    protocol: string;
    jobId: string;
    beneficiaryAddress: string | null;
    beneficiaries: AttributionResult['finalBeneficiaries'];
    originalObservedFundingAddress: string | null;
    recordedCustomer: string | null;
    grossAmount: string;
    grossAmountRaw6: string;
    protocolFee: string;
    protocolFeeRaw6: string;
    feeBreakdown?: AttributionResult['feeBreakdown'];
    netPayout: string;
    netPayoutRaw6: string;
    agentIdentifier: {
        registry: string | null;
        agentId: number | null;
        basis: EpistemicBasis;
    };
    accountingBalanced: boolean;
    evidenceReferences: string[];
    attributionBasis: EpistemicBasis;
    verificationStatus: 'VERIFIED' | 'SELF_CONSISTENT' | 'PARTIAL' | 'CONFLICTING' | 'UNKNOWN';
    sourceAuthenticationLevel: SourceAuthenticationLevel;
    liveRpcConfirmed: boolean;
    merkleInclusionProved: false;
    remainingUncertainties: string[];
    additionalInputsNote: string;
    metrics: AttributionResult['metrics'];
}
export interface ProtocolAttributionAdapter {
    readonly id: string;
    readonly supportedProtocols: string[];
    resolve(ctx: {
        input: ResolvePaymentInput;
        chain: ChainProfile;
        config: ProtocolContractConfig;
        fundingTx: RawTx | null;
        fundingReceipt: RawReceipt | null;
        settlementTx: RawTx | null;
        settlementReceipt: RawReceipt | null;
        extraReceipts: RawReceipt[];
    }): Omit<AttributionResult, 'sourceAuthenticationLevel' | 'merkleInclusionProved' | 'liveRpcConfirmed' | 'metrics'>;
}
