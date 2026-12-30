import { decodeWordAddress, decodeWordUint256, hexToInt, normAddr, normTopic, topicToAddress, topicToUint256 } from '../abi-utils.js';
import { extractUsdcTransfers } from '../transfer-parser.js';
/**
 * Independent protocol adapter: ArcJobs (sajal24375-wq/arc-jobs, MIT).
 * Different codebase, NO adapter intermediary, immutable zero-fee ERC-8183 escrow.
 *
 * Notice how clean attribution is when the protocol does NOT interpose a pooling
 * adapter: ERC-8183 escrow directly records client, provider, evaluator, and
 * emits JobFunded(jobId, client, amount) + PaymentReleased(jobId, provider, amount).
 */
export const ARCJOBS_TOPICS = {
    JOB_CREATED: '0xb090faec600b3bae0f586505ab22e8934d8c031b6094eae2eaf4d11f7f7fef84',
    JOB_FUNDED: '0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3',
    JOB_SUBMITTED: '0x80c17db79857f338a6a6df68a6883ecc0ce78e2202fe61ed979733573f40538e',
    JOB_COMPLETED: '0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444',
    PAYMENT_RELEASED: '0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0',
    REFUNDED: '0xae7362b1af91f449',
};
export const arcJobsV1Adapter = {
    id: 'arcjobs-immutable-erc8183',
    supportedProtocols: ['arcjobs'],
    resolve({ input, chain, config, fundingReceipt, settlementReceipt, extraReceipts }) {
        const targetJobId = BigInt(input.jobId);
        const escrowAddr = normAddr(config.escrowAddress);
        const evidenceRefs = [];
        const warnings = [];
        const assumptionsRemaining = [];
        const unresolvedClaims = [];
        const limitations = [];
        const finalBeneficiaries = [];
        const refundRecipients = [];
        let recordedCustomer = null;
        let originalObservedFunder = null;
        let gross6 = 0n;
        let refund6 = 0n;
        let hasFundingReceipt = false;
        let hasSettlementReceipt = false;
        let fundingTransferOccurred = false;
        let hasJobFundedEvent = false;
        let hasJobCreatedEvent = false;
        // Inspect creation logs if provided in extraReceipts
        for (const ex of extraReceipts ?? []) {
            if (ex.status !== '0x1')
                continue;
            for (const lg of ex.logs ?? []) {
                if (normAddr(lg.address) !== escrowAddr)
                    continue;
                if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                    continue;
                if (normTopic(lg.topics[0]) === ARCJOBS_TOPICS.JOB_CREATED) {
                    hasJobCreatedEvent = true;
                    recordedCustomer = topicToAddress(lg.topics[2]);
                    evidenceRefs.push(`log:extra:JobCreated:${hexToInt(lg.logIndex)}`);
                }
            }
        }
        if (fundingReceipt && fundingReceipt.status === '0x1') {
            hasFundingReceipt = true;
            evidenceRefs.push(`tx:funding:${fundingReceipt.transactionHash}`);
            const fParsed = extractUsdcTransfers(fundingReceipt, chain);
            warnings.push(...fParsed.warnings);
            for (const lg of fundingReceipt.logs ?? []) {
                if (normAddr(lg.address) !== escrowAddr)
                    continue;
                if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                    continue;
                if (normTopic(lg.topics[0]) === ARCJOBS_TOPICS.JOB_CREATED) {
                    hasJobCreatedEvent = true;
                    recordedCustomer = topicToAddress(lg.topics[2]);
                    evidenceRefs.push(`log:funding:JobCreated:${hexToInt(lg.logIndex)}`);
                }
                else if (normTopic(lg.topics[0]) === ARCJOBS_TOPICS.JOB_FUNDED) {
                    hasJobFundedEvent = true;
                    recordedCustomer = recordedCustomer ?? topicToAddress(lg.topics[2]);
                    gross6 = decodeWordUint256(lg.data, 0);
                    evidenceRefs.push(`log:funding:JobFunded:${hexToInt(lg.logIndex)}`);
                }
            }
            const toEscrow = fParsed.transfers.filter((t) => t.to === escrowAddr && t.amountRaw6 > 0n);
            if (toEscrow.length === 1) {
                fundingTransferOccurred = true;
                originalObservedFunder = toEscrow[0].from;
                if (gross6 === 0n)
                    gross6 = toEscrow[0].amountRaw6;
                evidenceRefs.push(`log:funding:transfer:${toEscrow[0].logIndices.join('/')}`);
            }
            else if (toEscrow.length > 1) {
                fundingTransferOccurred = true;
                warnings.push(`Multiple funding transfers (${toEscrow.length}) into ArcJobs escrow in one tx.`);
            }
        }
        if (settlementReceipt && settlementReceipt.status === '0x1') {
            hasSettlementReceipt = true;
            evidenceRefs.push(`tx:settlement:${settlementReceipt.transactionHash}`);
            const sParsed = extractUsdcTransfers(settlementReceipt, chain);
            warnings.push(...sParsed.warnings);
            let providerFromEvent = null;
            for (const lg of settlementReceipt.logs ?? []) {
                if (normAddr(lg.address) !== escrowAddr)
                    continue;
                if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                    continue;
                const t0 = normTopic(lg.topics[0]);
                if (t0 === ARCJOBS_TOPICS.PAYMENT_RELEASED) {
                    providerFromEvent = topicToAddress(lg.topics[2]);
                    const amt = decodeWordUint256(lg.data, 0);
                    if (gross6 === 0n)
                        gross6 = amt;
                    evidenceRefs.push(`log:settlement:PaymentReleased:${hexToInt(lg.logIndex)}`);
                }
                else if (t0.startsWith(ARCJOBS_TOPICS.REFUNDED)) {
                    const client = decodeWordAddress(lg.data, 0) || topicToAddress(lg.topics[2]);
                    const amt = decodeWordUint256(lg.data, 0);
                    refund6 += amt;
                    refundRecipients.push({ address: client, amountRaw6: amt.toString() });
                }
            }
            const out = sParsed.transfers.filter((t) => t.from === escrowAddr && t.amountRaw6 > 0n);
            for (const mv of out) {
                if (!providerFromEvent || mv.to === providerFromEvent) {
                    finalBeneficiaries.push({ address: mv.to, amountRaw6: mv.amountRaw6.toString(), kind: 'WORKER_PAYOUT' });
                    evidenceRefs.push(`log:settlement:payout:${mv.logIndices.join('/')}`);
                }
            }
        }
        const net6 = finalBeneficiaries.reduce((a, b) => a + BigInt(b.amountRaw6), 0n);
        const balanced = gross6 > 0n && hasSettlementReceipt && net6 + refund6 === gross6;
        const directMatch = hasJobFundedEvent && originalObservedFunder !== null && originalObservedFunder === recordedCustomer;
        unresolvedClaims.push('Ultimate economic customer behind the client wallet cannot be proven purely on-chain.');
        unresolvedClaims.push('Commercial independence between client and provider cannot be proven purely on-chain.');
        assumptionsRemaining.push('No adapter intermediary exists; client, provider, and evaluator are recorded directly in the immutable ERC-8183 escrow.');
        limitations.push('ArcJobs v1 has no ERC-8004 identity/reputation registry linkage.');
        return {
            schemaVersion: 'escrow-attribution-poc/v1',
            chainId: chain.chainId,
            chainName: chain.name,
            protocol: 'arcjobs',
            adapterVersion: config.adapterVersion,
            jobId: String(input.jobId),
            transactionInitiator: {
                funding: fundingReceipt ? normAddr(fundingReceipt.from) : null,
                settlement: settlementReceipt ? normAddr(settlementReceipt.from) : null,
            },
            originalObservedFunder,
            recordedCustomer,
            ultimateEconomicCustomer: null,
            escrowContract: escrowAddr,
            intermediaryContracts: [escrowAddr],
            finalBeneficiaries,
            feeRecipient: null,
            refundRecipients,
            grossRewardRaw6: gross6.toString(),
            protocolFeeRaw6: '0',
            refundRaw6: refund6.toString(),
            netPayoutRaw6: net6.toString(),
            workerBondPostedRaw6: '0',
            accountingBalanced: balanced,
            historicalAgentIdentity: {
                registry: null,
                agentId: null,
                basis: 'UNKNOWN',
                note: 'ArcJobs v1 does not emit ERC-8004 agent IDs.',
            },
            separatedClaims: {
                transferOccurredToContract: {
                    claimId: 'claim-1-transfer-occurred',
                    statement: `USDC transfer occurred directly to immutable ArcJobs escrow (${escrowAddr}).`,
                    value: fundingTransferOccurred,
                    basis: fundingTransferOccurred ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: fundingTransferOccurred ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.startsWith('log:funding:transfer:')),
                },
                transferFundedSpecificJob: {
                    claimId: 'claim-2-transfer-funded-job',
                    statement: `Funding transfer locked USDC directly into ArcJobs job #${input.jobId}.`,
                    value: directMatch ? true : null,
                    basis: directMatch ? 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS' : hasJobFundedEvent ? 'CORROBORATED_BY_MULTIPLE_SOURCES' : 'UNKNOWN',
                    status: directMatch ? 'ESTABLISHED' : hasJobFundedEvent ? 'PARTIAL' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('JobFunded')),
                    caveat: 'Immutable, ownerless, non-upgradeable ERC-8183 escrow directly correlates Transfer.from with JobFunded.client.',
                },
                recordedCustomerClaim: {
                    claimId: 'claim-3-recorded-customer',
                    statement: `Client recorded directly in immutable ERC-8183 escrow for job #${input.jobId}.`,
                    value: recordedCustomer,
                    basis: hasJobFundedEvent || hasJobCreatedEvent ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: recordedCustomer ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('JobCreated') || r.includes('JobFunded')),
                },
                ultimateEconomicCustomerClaim: {
                    claimId: 'claim-4-ultimate-economic-customer',
                    statement: `Ultimate real-world economic customer for ArcJobs #${input.jobId}.`,
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: 'On-chain client wallet could still be sponsored, a multisig, or controlled by the same real-world entity as provider.',
                },
                beneficiaryReceivedPayment: {
                    claimId: 'claim-5-beneficiary-received-payment',
                    statement: `Provider received full net payout (0% fee) for ArcJobs #${input.jobId}.`,
                    value: finalBeneficiaries.length > 0,
                    basis: finalBeneficiaries.length > 0 ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: finalBeneficiaries.length > 0 && balanced ? 'ESTABLISHED' : 'PARTIAL',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes(':payout:')),
                },
                partiesCommerciallyIndependent: {
                    claimId: 'claim-6-commercial-independence',
                    statement: 'Client and provider are commercially independent real-world entities.',
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: 'Note: ArcJobs #1 is documented in its README as an author mainnet demo job.',
                },
            },
            attributionBasis: directMatch ? 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS' : 'UNKNOWN',
            offlineConsistencyStatus: balanced && hasFundingReceipt ? 'SELF_CONSISTENT' : hasFundingReceipt || hasSettlementReceipt ? 'PARTIAL' : 'UNKNOWN',
            evidenceReferences: [...new Set(evidenceRefs)],
            assumptionsRemaining,
            unresolvedClaims,
            limitations,
            warnings,
        };
    },
};
