import { decodeWordAddress, decodeWordUint256, hexToInt, normAddr, normTopic, topicToAddress, topicToUint256, } from '../abi-utils.js';
import { ZERO_ADDRESS } from '../chain-config.js';
import { extractUsdcTransfers } from '../transfer-parser.js';
/**
 * Verified Keccak-256 event topics for Virtuals Protocol AgenticCommerceV3 (ERC-8183)
 * on Base Mainnet (chainId: 8453).
 *
 * Source: Virtual-Protocol/agent-commerce-protocol (MIT License),
 *         Sourcify exact_match on implementation 0x8e86fbef4a4c927561cb6447ced77fffbf3b77bc
 *         behind proxy 0x238E541BfefD82238730D00a2208E5497F1832E0.
 *
 * Independently developed codebase — NOT derived from Sofiia7/ARC.
 */
export const VIRTUALS_ACP_TOPICS = {
    JOB_CREATED: '0xb0f0239bfdd96453e24733e18bfc24b70d8fadf123dd977473518dd577ee79b9',
    BUDGET_SET: '0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038',
    JOB_FUNDED: '0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3',
    EVALUATOR_FEE_PAID: '0x253dd534010ac976fa263caa123bae79b9c50292adf7ce67bdc5ec309f784e61',
    JOB_COMPLETED: '0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444',
    PAYMENT_RELEASED: '0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0',
    REFUNDED_PREFIX: '0x7ca5472b7ea78c2c',
};
/**
 * Attribution adapter for Virtuals Protocol AgenticCommerceV3 (ERC-8183) on Base Mainnet.
 *
 * Key architectural differences from ArcBounty V4 (Sofiia7/ARC):
 *   1. Direct ERC-8183 job lifecycle (separate createJob, fund, complete transactions).
 *   2. Real JobFunded(jobId, client, amount) event emitted when USDC enters escrow.
 *   3. No BountyAdapter hiding the client — `JobCreated.client` and `JobFunded.client`
 *      record the funding smart account directly inside the escrow contract.
 *   4. Transactions are commonly relayed through ERC-4337 EntryPoint v0.7 bundlers,
 *      so `tx.from` is the bundler EOA — NOT the economic client!
 *   5. Settlement splits escrow balance across three recipients:
 *        platform treasury fee + evaluator fee + net provider payout.
 */
export const virtualsAcpV3Adapter = {
    id: 'virtuals-acp-v3',
    supportedProtocols: ['virtuals-acp', 'virtuals-acp-v3'],
    resolve({ input, chain, config, fundingReceipt, settlementReceipt, extraReceipts }) {
        const targetJobId = BigInt(input.jobId);
        const escrowAddr = normAddr(config.escrowAddress);
        const warnings = [];
        const assumptionsRemaining = [];
        const unresolvedClaims = [];
        const limitations = [];
        const evidenceRefs = [];
        const intermediaryContracts = [];
        if (escrowAddr)
            intermediaryContracts.push(escrowAddr);
        let fundingInitiator = fundingReceipt ? normAddr(fundingReceipt.from) : null;
        let settlementInitiator = settlementReceipt ? normAddr(settlementReceipt.from) : null;
        let originalObservedFunder = null;
        let recordedCustomer = null;
        let registeredProvider = null;
        let registeredEvaluator = null;
        let hookAddress = null;
        let grossReward6 = 0n;
        let fundedEventAmount6 = 0n;
        let platformFee6 = 0n;
        let platformFeeRecipient = null;
        let evaluatorFee6 = 0n;
        let evaluatorFeeRecipient = null;
        let refund6 = 0n;
        const finalBeneficiaries = [];
        const refundRecipients = [];
        let hasJobCreated = false;
        let hasJobFunded = false;
        let hasBudgetSet = false;
        let hasPaymentReleased = false;
        let hasRefunded = false;
        let fundingTransferOccurred = false;
        let usedSmartAccountBundler = false;
        let selfEvaluated = false;
        const inspectCreationLogs = (rc, label) => {
            if (!rc || rc.status !== '0x1')
                return;
            const to = normAddr(rc.to);
            if (chain.knownSmartAccountExecutors.includes(to)) {
                usedSmartAccountBundler = true;
                if (!intermediaryContracts.includes(to))
                    intermediaryContracts.push(to);
            }
            for (const lg of rc.logs ?? []) {
                if (lg.removed || normAddr(lg.address) !== escrowAddr)
                    continue;
                const t0 = normTopic(lg.topics?.[0]);
                if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                    continue;
                if (t0 === VIRTUALS_ACP_TOPICS.JOB_CREATED) {
                    hasJobCreated = true;
                    recordedCustomer = topicToAddress(lg.topics[2]);
                    registeredProvider = topicToAddress(lg.topics[3]);
                    registeredEvaluator = decodeWordAddress(lg.data, 0);
                    hookAddress = decodeWordAddress(lg.data, 2);
                    if (hookAddress && hookAddress !== ZERO_ADDRESS && !intermediaryContracts.includes(hookAddress)) {
                        intermediaryContracts.push(hookAddress);
                    }
                    evidenceRefs.push(`tx:${label}:${rc.transactionHash}`);
                    evidenceRefs.push(`log:${label}:escrow:JobCreated:${hexToInt(lg.logIndex)}`);
                }
                else if (t0 === VIRTUALS_ACP_TOPICS.BUDGET_SET) {
                    hasBudgetSet = true;
                    evidenceRefs.push(`log:${label}:escrow:BudgetSet:${hexToInt(lg.logIndex)}`);
                }
            }
        };
        for (const ex of extraReceipts ?? []) {
            inspectCreationLogs(ex, 'create');
        }
        inspectCreationLogs(fundingReceipt, 'funding');
        // ─── Analyze FUNDING receipt ────────────────────────────────────────────
        if (fundingReceipt) {
            if (fundingReceipt.status !== '0x1') {
                warnings.push(`Funding transaction ${fundingReceipt.transactionHash} reverted.`);
            }
            else {
                evidenceRefs.push(`tx:funding:${fundingReceipt.transactionHash}`);
                const txTo = normAddr(fundingReceipt.to);
                if (chain.knownSmartAccountExecutors.includes(txTo)) {
                    usedSmartAccountBundler = true;
                    if (!intermediaryContracts.includes(txTo))
                        intermediaryContracts.push(txTo);
                }
                const fParsed = extractUsdcTransfers(fundingReceipt, chain);
                warnings.push(...fParsed.warnings);
                const toEscrow = fParsed.transfers.filter((t) => t.to === escrowAddr && t.amountRaw6 > 0n);
                if (toEscrow.length > 0) {
                    fundingTransferOccurred = true;
                    evidenceRefs.push(`log:funding:transfer:${toEscrow[0].logIndices.join('/')}`);
                }
                if (toEscrow.length === 1) {
                    originalObservedFunder = toEscrow[0].from;
                    grossReward6 = toEscrow[0].amountRaw6;
                }
                else if (toEscrow.length > 1) {
                    warnings.push(`Multiple USDC transfers (${toEscrow.length}) entered escrow in funding tx; original funder ambiguous.`);
                }
                for (const lg of fundingReceipt.logs ?? []) {
                    if (lg.removed || normAddr(lg.address) !== escrowAddr)
                        continue;
                    const t0 = normTopic(lg.topics?.[0]);
                    if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                        continue;
                    if (t0 === VIRTUALS_ACP_TOPICS.JOB_FUNDED) {
                        hasJobFunded = true;
                        const evClient = topicToAddress(lg.topics[2]);
                        fundedEventAmount6 = decodeWordUint256(lg.data, 0);
                        if (!recordedCustomer)
                            recordedCustomer = evClient;
                        else if (recordedCustomer !== evClient) {
                            warnings.push(`JobCreated.client (${recordedCustomer}) != JobFunded.client (${evClient}).`);
                        }
                        if (grossReward6 === 0n)
                            grossReward6 = fundedEventAmount6;
                        evidenceRefs.push(`log:funding:escrow:JobFunded:${hexToInt(lg.logIndex)}`);
                    }
                }
            }
        }
        else {
            warnings.push('Funding receipt unavailable — original observed funder cannot be established from settlement tx alone.');
        }
        // ─── Analyze SETTLEMENT receipt ─────────────────────────────────────────
        if (settlementReceipt) {
            if (settlementReceipt.status !== '0x1') {
                warnings.push(`Settlement transaction ${settlementReceipt.transactionHash} reverted.`);
            }
            else {
                evidenceRefs.push(`tx:settlement:${settlementReceipt.transactionHash}`);
                const txTo = normAddr(settlementReceipt.to);
                if (chain.knownSmartAccountExecutors.includes(txTo)) {
                    usedSmartAccountBundler = true;
                    if (!intermediaryContracts.includes(txTo))
                        intermediaryContracts.push(txTo);
                }
                const sParsed = extractUsdcTransfers(settlementReceipt, chain);
                warnings.push(...sParsed.warnings);
                let providerReleasedAmt = 0n;
                let providerReleasedAddr = null;
                for (const lg of settlementReceipt.logs ?? []) {
                    if (lg.removed || normAddr(lg.address) !== escrowAddr)
                        continue;
                    const t0 = normTopic(lg.topics?.[0]);
                    if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                        continue;
                    if (t0 === VIRTUALS_ACP_TOPICS.EVALUATOR_FEE_PAID) {
                        evaluatorFeeRecipient = topicToAddress(lg.topics[2]);
                        evaluatorFee6 += decodeWordUint256(lg.data, 0);
                        evidenceRefs.push(`log:settlement:escrow:EvaluatorFeePaid:${hexToInt(lg.logIndex)}`);
                    }
                    else if (t0 === VIRTUALS_ACP_TOPICS.PAYMENT_RELEASED) {
                        hasPaymentReleased = true;
                        providerReleasedAddr = topicToAddress(lg.topics[2]);
                        providerReleasedAmt += decodeWordUint256(lg.data, 0);
                        evidenceRefs.push(`log:settlement:escrow:PaymentReleased:${hexToInt(lg.logIndex)}`);
                    }
                    else if (t0 === VIRTUALS_ACP_TOPICS.JOB_COMPLETED) {
                        const evalAddr = topicToAddress(lg.topics[2]);
                        if (!registeredEvaluator)
                            registeredEvaluator = evalAddr;
                        evidenceRefs.push(`log:settlement:escrow:JobCompleted:${hexToInt(lg.logIndex)}`);
                    }
                    else if (t0.startsWith(VIRTUALS_ACP_TOPICS.REFUNDED_PREFIX)) {
                        hasRefunded = true;
                        const refAddr = topicToAddress(lg.topics[2]);
                        const refAmt = decodeWordUint256(lg.data, 0);
                        refund6 += refAmt;
                        refundRecipients.push({ address: refAddr, amountRaw6: refAmt.toString() });
                        evidenceRefs.push(`log:settlement:escrow:Refunded:${hexToInt(lg.logIndex)}`);
                    }
                }
                // Cross-check outgoing USDC transfers directly from escrow
                const fromEscrow = sParsed.transfers.filter((t) => t.from === escrowAddr && t.to !== ZERO_ADDRESS && t.amountRaw6 > 0n);
                if (hasPaymentReleased && providerReleasedAddr && providerReleasedAmt > 0n) {
                    const matchedProv = fromEscrow.find((t) => t.to === providerReleasedAddr && t.amountRaw6 === providerReleasedAmt);
                    if (matchedProv) {
                        finalBeneficiaries.push({
                            address: matchedProv.to,
                            amountRaw6: matchedProv.amountRaw6.toString(),
                            kind: 'WORKER_PAYOUT',
                        });
                        evidenceRefs.push(`log:settlement:payout:${matchedProv.logIndices.join('/')}`);
                    }
                    else {
                        warnings.push(`PaymentReleased event (${providerReleasedAddr}, ${providerReleasedAmt}) did not match an exact outgoing USDC Transfer log.`);
                    }
                    // Identify platform fee transfer(s): outgoing from escrow that are neither provider payout nor evaluator fee
                    const remainingOut = fromEscrow.filter((t) => {
                        if (matchedProv && t.logIndices.join('/') === matchedProv.logIndices.join('/'))
                            return false;
                        if (evaluatorFeeRecipient && t.to === evaluatorFeeRecipient && t.amountRaw6 === evaluatorFee6)
                            return false;
                        return true;
                    });
                    for (const feeTx of remainingOut) {
                        platformFee6 += feeTx.amountRaw6;
                        platformFeeRecipient = feeTx.to;
                        evidenceRefs.push(`log:settlement:platformFee:${feeTx.logIndices.join('/')}`);
                    }
                }
            }
        }
        if (registeredEvaluator && recordedCustomer && registeredEvaluator === recordedCustomer) {
            selfEvaluated = true;
            warnings.push(`Self-evaluation observed: evaluator (${registeredEvaluator}) equals client (${recordedCustomer}) on job #${input.jobId}.`);
        }
        if (usedSmartAccountBundler) {
            assumptionsRemaining.push('Transactions were submitted via ERC-4337 EntryPoint v0.7 bundler; tx.from is the bundler relayer, NOT the economic client.');
        }
        if (config.escrowIsUpgradeableProxy) {
            assumptionsRemaining.push(`Escrow (${escrowAddr}) is an upgradeable proxy; historical EIP-1967 implementation slots were not queried automatically.`);
        }
        if (!input.offline?.tracesAvailable) {
            assumptionsRemaining.push('Execution traces unavailable; relies on verified AgenticCommerceV3 ABI + USDC Transfer + ERC-8183 event cross-checks.');
        }
        if (registeredProvider && finalBeneficiaries.length > 0 && finalBeneficiaries[0].address !== registeredProvider) {
            warnings.push(`Beneficiary (${finalBeneficiaries[0].address}) differs from JobCreated.provider (${registeredProvider}).`);
        }
        if (selfEvaluated) {
            assumptionsRemaining.push('Evaluator equals client (self-evaluated job); evaluator verdict does not represent independent third-party attestation.');
        }
        const totalFee6 = platformFee6 + evaluatorFee6;
        const netPayout6 = finalBeneficiaries.reduce((s, b) => s + BigInt(b.amountRaw6), 0n);
        const totalOut6 = totalFee6 + netPayout6 + refund6;
        const accountingBalanced = grossReward6 > 0n &&
            Boolean(settlementReceipt && settlementReceipt.status === '0x1') &&
            totalOut6 === grossReward6 &&
            (!hasJobFunded || fundedEventAmount6 === grossReward6);
        const funderMatchesEscrow = hasJobFunded &&
            fundingTransferOccurred &&
            Boolean(originalObservedFunder) &&
            Boolean(recordedCustomer) &&
            originalObservedFunder === recordedCustomer &&
            fundedEventAmount6 === grossReward6;
        const overallBasis = funderMatchesEscrow
            ? 'DIRECTLY_OBSERVED'
            : originalObservedFunder
                ? 'DIRECTLY_OBSERVED'
                : hasJobCreated || hasJobFunded
                    ? 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS'
                    : 'UNKNOWN';
        const offlineConsistencyStatus = settlementReceipt && fundingReceipt && accountingBalanced && funderMatchesEscrow
            ? 'SELF_CONSISTENT'
            : settlementReceipt || fundingReceipt
                ? 'PARTIAL'
                : 'UNKNOWN';
        unresolvedClaims.push('Ultimate real-world economic customer (who owns the ERC-4337 smart account) CANNOT be established purely from on-chain data.');
        unresolvedClaims.push('Commercial independence between client, evaluator, and provider CANNOT be established purely from on-chain data.');
        if (!hasJobCreated) {
            limitations.push('JobCreated receipt was not supplied; registered provider/evaluator cross-check skipped.');
        }
        if (evaluatorFee6 > 0n) {
            limitations.push(`Total fees (${totalFee6.toString()} raw6) combine platform treasury fee (${platformFee6.toString()} raw6) and evaluator fee (${evaluatorFee6.toString()} raw6).`);
        }
        return {
            schemaVersion: 'escrow-attribution-poc/v1',
            chainId: chain.chainId,
            chainName: chain.name,
            protocol: input.protocol.toLowerCase(),
            adapterVersion: config.adapterVersion,
            jobId: String(input.jobId),
            transactionInitiator: {
                funding: fundingInitiator,
                settlement: settlementInitiator,
            },
            originalObservedFunder,
            recordedCustomer,
            ultimateEconomicCustomer: null,
            escrowContract: escrowAddr || null,
            intermediaryContracts,
            finalBeneficiaries,
            feeRecipient: platformFeeRecipient,
            refundRecipients,
            grossRewardRaw6: grossReward6.toString(),
            protocolFeeRaw6: totalFee6.toString(),
            refundRaw6: refund6.toString(),
            netPayoutRaw6: netPayout6.toString(),
            workerBondPostedRaw6: '0',
            accountingBalanced,
            feeBreakdown: {
                platformFeeRaw6: platformFee6.toString(),
                platformFeeRecipient,
                evaluatorFeeRaw6: evaluatorFee6.toString(),
                evaluatorFeeRecipient,
            },
            validationDetails: {
                fundingCalldataStatus: 'ABSENT',
                settlementCalldataStatus: 'ABSENT',
                escrowFundingEventObserved: hasJobFunded && hasBudgetSet ? 'BOTH' : hasJobFunded ? 'JOB_FUNDED' : hasBudgetSet ? 'BUDGET_SET_NOT_JOB_FUNDED' : 'NONE',
                bountyCreatedRequiredForJobBinding: false,
                contractConfigValidated: config.chainId === 8453 && escrowAddr === '0x238e541bfefd82238730d00a2208e5497f1832e0',
            },
            historicalAgentIdentity: {
                registry: null,
                agentId: null,
                basis: 'UNKNOWN',
                note: 'Virtuals ACP v3 uses wallet/smart-account addresses directly rather than ERC-8004 agentIds in JobCreated/PaymentReleased.',
            },
            separatedClaims: {
                transferOccurredToContract: {
                    claimId: 'claim-1-transfer-occurred',
                    statement: `USDC transfer occurred into Virtuals ACP v3 escrow (${escrowAddr}).`,
                    value: fundingTransferOccurred,
                    basis: fundingTransferOccurred ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: fundingTransferOccurred ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: fundingTransferOccurred ? evidenceRefs.filter((r) => r.startsWith('log:funding:transfer:')) : [],
                },
                transferFundedSpecificJob: {
                    claimId: 'claim-2-transfer-funded-job',
                    statement: `Observed funding transfer directly funded Virtuals ACP v3 job #${input.jobId}.`,
                    value: funderMatchesEscrow ? true : hasJobFunded ? true : null,
                    basis: funderMatchesEscrow ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: funderMatchesEscrow ? 'ESTABLISHED' : hasJobFunded ? 'PARTIAL' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('JobFunded') || r.includes('JobCreated')),
                    caveat: 'Direct ERC-8183 JobFunded event emitted by verified escrow proxy (unlike ArcBounty V4, no adapter hides the client). Proxy upgradeability caveat still applies.',
                },
                recordedCustomerClaim: {
                    claimId: 'claim-3-recorded-customer',
                    statement: `Client recorded directly inside ERC-8183 escrow for job #${input.jobId}.`,
                    value: recordedCustomer,
                    basis: recordedCustomer ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: recordedCustomer ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('JobCreated') || r.includes('JobFunded')),
                    caveat: usedSmartAccountBundler ? 'Client is likely an ERC-4337 smart account operated via EntryPoint v0.7 bundler.' : undefined,
                },
                ultimateEconomicCustomerClaim: {
                    claimId: 'claim-4-ultimate-economic-customer',
                    statement: `Real-world owner/controller behind smart account funding job #${input.jobId}.`,
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: 'Cannot identify real-world smart account owner, sponsor, or paymaster funding source purely from on-chain data.',
                },
                beneficiaryReceivedPayment: {
                    claimId: 'claim-5-beneficiary-received-payment',
                    statement: `Provider wallet received net USDC payout for job #${input.jobId}.`,
                    value: finalBeneficiaries.length > 0,
                    basis: finalBeneficiaries.length > 0 ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: finalBeneficiaries.length > 0 && accountingBalanced ? 'ESTABLISHED' : finalBeneficiaries.length > 0 ? 'PARTIAL' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes(':payout:')),
                },
                partiesCommerciallyIndependent: {
                    claimId: 'claim-6-commercial-independence',
                    statement: `Client, evaluator, and provider are commercially independent entities.`,
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: selfEvaluated
                        ? 'Job was explicitly self-evaluated (evaluator == client); independence is NOT established.'
                        : 'Cannot be proved from on-chain addresses alone.',
                },
            },
            attributionBasis: overallBasis,
            offlineConsistencyStatus,
            evidenceReferences: [...new Set(evidenceRefs)],
            assumptionsRemaining,
            unresolvedClaims,
            limitations,
            warnings,
        };
    },
};
