import { decodeApproveBountyCalldata, decodeBountyCreatedData, decodeCreateBountyCalldata, decodeWordAddress, decodeWordUint256, hexToInt, normAddr, normTopic, topicToAddress, topicToUint256, } from '../abi-utils.js';
import { ZERO_ADDRESS } from '../chain-config.js';
import { extractUsdcTransfers } from '../transfer-parser.js';
const KNOWN_VERIFIED_ADAPTER_VERSIONS = new Set([
    'bounty-adapter-v4.6',
    'bounty-adapter-v4.7',
    'bounty-adapter-v4.8.1',
]);
function isValidHexAddress(a) {
    return /^0x[0-9a-f]{40}$/.test(a) && a !== ZERO_ADDRESS;
}
/**
 * Verified Keccak-256 topics for Sofiia7/ARC BountyAdapter (V4.6 / V4.7 / V4.8.1)
 * and its ERC-8183 AgenticCommerce escrow instance.
 *
 * NOTE: Corrected forensic topic label vs legacy Judiciary types.ts:
 *   0x869e2577... = BudgetSet(uint256,uint256) (emitted during createBounty, NOT JobFunded!)
 *   0xe3fbcc1e... = JobFunded(uint256,address,uint256) (emitted during takeBounty!)
 */
export const AB_TOPICS = {
    // BountyAdapter V4.6 / V4.7 / V4.8.1 events
    BOUNTY_CREATED: '0x829381d257819f5798328cf5926092a2df2190a0d0fa7a5ed8fe7bf771683c4b',
    BOUNTY_TAKEN: '0x50ad3251cf757b7a05543e05c6a3821c0e4028d18a9f0fd392c1793884038067',
    BOUNTY_COMPLETED: '0x51e8d4f8aaf9c60ffae4405a481bb91e06484535112745e154a147feb6a30303',
    PROTOCOL_FEE_PAID: '0xe2dc319d02740d7f5da7acdbf749fa867feaba2b43abee72dcc24832f052694b',
    WORKER_BOND_POSTED: '0x03f700e483bf4492d91e23c95f4f51f1e3f9e73f9e3cf839e141f5785d40cf8c',
    // V4.8.1 Monad contest settlement event prefix observed on job2_pick (0xa0ffcc6b...)
    CONTEST_WINNER_PREFIX: '0xa0ffcc6b17f78ca4',
    // V4.8.1 BountyCancelled(uint256,string) observed on job3_refund
    BOUNTY_CANCELLED_V48_PREFIX: '0x472540f714dfe32a',
    // AgenticCommerce (ERC-8183 instance deployed by Sofiia7/ARC)
    AC_JOB_CREATED: '0xb0f0239bfdd96453e24733e18bfc24b70d8fadf123dd977473518dd577ee79b9',
    AC_BUDGET_SET: '0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038',
    AC_JOB_FUNDED: '0xe3fbcc1ea1bdc559ec7f0347efde7655e58b5f45a30b0e4470a583c3ef5496b3',
    AC_JOB_COMPLETED: '0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444',
    AC_PAYMENT_RELEASED: '0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0',
    AC_REFUNDED_PREFIX: '0x7ca5472b7ea78c2c',
    AC_JOB_REJECTED_PREFIX: '0xae7362b1af91f449',
    // ERC-8004 ReputationRegistry
    ERC8004_NEW_FEEDBACK: '0x6a4a61743519c9d648a14e6493f47dbe3ff1aa29e7785c96c8326a205e58febc',
};
const CREATE_BOUNTY_SELECTOR = '0x1a7eebca';
const APPROVE_BOUNTY_SELECTOR = '0x4afdcf58';
/**
 * Multi-chain adapter for the Sofiia7/ARC BountyAdapter family:
 *   - ArcBounty (Arc Mainnet, 5042, V4.7)
 *   - BaseBounty (Base Mainnet, 8453, V4.6 & V4.7)
 *   - NadBounty (Monad Mainnet, 143, V4.8.1)
 *
 * Strictly distinguishes:
 *   - Transaction initiator (tx.from)
 *   - Original observed funder (Transfer.from -> adapter)
 *   - Recorded customer (BountyCreated.poster)
 *   - Ultimate economic customer (UNKNOWN unless independently corroborated!)
 *   - Intermediary contracts (BountyAdapter, ERC-8183 proxy, smart accounts/relayers)
 *   - Final beneficiaries (Transfer.to from adapter; may differ from working wallet in V4.8.1!)
 *   - Party independence (always UNKNOWN from chain data alone!)
 */
export const arcBountyFamilyAdapter = {
    id: 'sofiia-arcbounty-family',
    supportedProtocols: ['arcbounty', 'basebounty', 'nadbounty'],
    resolve({ input, chain, config, fundingTx, fundingReceipt, settlementTx, settlementReceipt, extraReceipts }) {
        const targetJobId = BigInt(input.jobId);
        const adapterAddr = normAddr(config.adapterAddress);
        const escrowAddr = normAddr(config.escrowAddress);
        const adapterSourceVerified = input.offline?.adapterSourceVerified ?? config.adapterBytecodeVerified;
        const warnings = [];
        const assumptionsRemaining = [];
        const unresolvedClaims = [];
        const limitations = [];
        const evidenceRefs = [];
        const intermediaryContracts = [];
        if (adapterAddr)
            intermediaryContracts.push(adapterAddr);
        if (escrowAddr)
            intermediaryContracts.push(escrowAddr);
        let fundingInitiator = fundingReceipt ? normAddr(fundingReceipt.from) : null;
        let settlementInitiator = settlementReceipt ? normAddr(settlementReceipt.from) : null;
        let originalObservedFunder = null;
        let recordedCustomer = null;
        let feeRecipient = null;
        let workerAgentId = null;
        let grossReward6 = 0n;
        let fee6 = 0n;
        let refund6 = 0n;
        let workerBond6 = 0n;
        const finalBeneficiaries = [];
        const refundRecipients = [];
        let hasFundingReceipt = false;
        let hasSettlementReceipt = false;
        let hasBountyCreatedForJob = false;
        let bountyCreatedEvent = null;
        let hasEscrowJobCreatedForJob = false;
        let hasEscrowBudgetSetForJob = false;
        let hasEscrowJobFundedForJob = false;
        let escrowBudgetSetAmount6 = null;
        let hasEscrowPaymentReleasedForJob = false;
        let hasEscrowRefundedForJob = false;
        let hasBountyCompletedForJob = false;
        let hasSmartAccountOrRelayer = false;
        let multipleJobsInFunding = false;
        let multipleJobsInSettlement = false;
        let escrowClientWasAdapter = false;
        let isContestSettlement = false;
        let externalMetadataConflict = false;
        let funderMatchesCalldataVerifiedAdapter = false;
        let fundingTransferOccurred = false;
        let fundingTransferCountToAdapter = 0;
        let fundingCalldataStatus = 'ABSENT';
        let fundingCalldataReason;
        let settlementCalldataStatus = 'ABSENT';
        const contractConfigValidated = config.chainId === chain.chainId &&
            isValidHexAddress(adapterAddr) &&
            isValidHexAddress(escrowAddr) &&
            adapterAddr !== escrowAddr &&
            KNOWN_VERIFIED_ADAPTER_VERSIONS.has(config.adapterVersion);
        if (!contractConfigValidated) {
            warnings.push(`Contract configuration could not be validated against known Sofiia7/ARC versions (chainId=${config.chainId}, version=${config.adapterVersion}, adapter=${adapterAddr}, escrow=${escrowAddr}).`);
        }
        // ─── Helper: list distinct jobIds emitted by adapter in a receipt ───────
        const distinctAdapterJobs = (rc) => {
            const s = new Set();
            for (const lg of rc.logs ?? []) {
                if (lg.removed || normAddr(lg.address) !== adapterAddr)
                    continue;
                const t0 = normTopic(lg.topics?.[0]);
                if (t0 === AB_TOPICS.BOUNTY_CREATED ||
                    t0 === AB_TOPICS.BOUNTY_COMPLETED ||
                    t0 === AB_TOPICS.PROTOCOL_FEE_PAID ||
                    t0.startsWith(AB_TOPICS.BOUNTY_TAKEN.slice(0, 18)) ||
                    t0.startsWith(AB_TOPICS.CONTEST_WINNER_PREFIX) ||
                    t0.startsWith(AB_TOPICS.BOUNTY_CANCELLED_V48_PREFIX)) {
                    if (lg.topics?.[1])
                        s.add(topicToUint256(lg.topics[1]).toString());
                }
            }
            return s;
        };
        // ─── 1. Analyze FUNDING receipt ─────────────────────────────────────────
        if (fundingReceipt) {
            if (fundingReceipt.status !== '0x1') {
                warnings.push(`Funding transaction ${fundingReceipt.transactionHash} reverted.`);
            }
            else {
                hasFundingReceipt = true;
                evidenceRefs.push(`tx:funding:${fundingReceipt.transactionHash}`);
                const txTo = normAddr(fundingReceipt.to);
                if (chain.knownSmartAccountExecutors.includes(txTo) ||
                    (txTo && txTo !== adapterAddr)) {
                    hasSmartAccountOrRelayer = true;
                    if (!intermediaryContracts.includes(txTo))
                        intermediaryContracts.push(txTo);
                    warnings.push(`Funding tx destination (${txTo}) is not directly the BountyAdapter — relayer, smart-account wallet, multisig, or router detected.`);
                }
                const fJobs = distinctAdapterJobs(fundingReceipt);
                if (fJobs.size > 1) {
                    multipleJobsInFunding = true;
                    warnings.push(`Funding tx contains events for ${fJobs.size} jobs (${[...fJobs].join(', ')}); single-tx transfer conservation cannot uniquely bind one transfer to job #${input.jobId}.`);
                }
                const fParsed = extractUsdcTransfers(fundingReceipt, chain);
                warnings.push(...fParsed.warnings);
                const toAdapter = fParsed.transfers.filter((t) => t.to === adapterAddr && t.from !== escrowAddr && t.amountRaw6 > 0n);
                fundingTransferCountToAdapter = toAdapter.length;
                if (toAdapter.length > 0) {
                    fundingTransferOccurred = true;
                    evidenceRefs.push(`log:funding:transfer:${toAdapter[0].logIndices.join('/')}`);
                }
                for (const lg of fundingReceipt.logs ?? []) {
                    if (lg.removed)
                        continue;
                    const emitter = normAddr(lg.address);
                    const t0 = normTopic(lg.topics?.[0]);
                    const jMatch = lg.topics?.[1] && topicToUint256(lg.topics[1]) === targetJobId;
                    if (!jMatch)
                        continue;
                    if (emitter === escrowAddr && t0 === AB_TOPICS.AC_JOB_CREATED) {
                        hasEscrowJobCreatedForJob = true;
                        const c = topicToAddress(lg.topics[2]);
                        const p = topicToAddress(lg.topics[3]);
                        const ev = decodeWordAddress(lg.data, 0);
                        if (c === adapterAddr && p === adapterAddr && ev === adapterAddr) {
                            escrowClientWasAdapter = true;
                        }
                        evidenceRefs.push(`log:funding:escrow:JobCreated:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === escrowAddr && t0 === AB_TOPICS.AC_BUDGET_SET) {
                        hasEscrowBudgetSetForJob = true;
                        const amt = decodeWordUint256(lg.data, 0);
                        escrowBudgetSetAmount6 = amt;
                        if (grossReward6 === 0n)
                            grossReward6 = amt;
                        evidenceRefs.push(`log:funding:escrow:BudgetSet:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === escrowAddr && t0 === AB_TOPICS.AC_JOB_FUNDED) {
                        hasEscrowJobFundedForJob = true;
                        const amt = decodeWordUint256(lg.data, 0);
                        if (grossReward6 === 0n)
                            grossReward6 = amt;
                        evidenceRefs.push(`log:funding:escrow:JobFunded:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === adapterAddr && t0 === AB_TOPICS.BOUNTY_CREATED) {
                        hasBountyCreatedForJob = true;
                        recordedCustomer = topicToAddress(lg.topics[2]);
                        bountyCreatedEvent = decodeBountyCreatedData(lg.data);
                        grossReward6 = bountyCreatedEvent ? bountyCreatedEvent.reward : decodeWordUint256(lg.data, 0);
                        evidenceRefs.push(`log:funding:adapter:BountyCreated:${hexToInt(lg.logIndex)}`);
                    }
                }
                // Strict calldata decoding & cross-field validation (NEVER trust selector prefix alone!)
                let decodedCreateOk = false;
                let fundingTxEnvelopeMatches = true;
                if (fundingTx) {
                    if (fundingTx.hash && normAddr(fundingTx.hash) !== normAddr(fundingReceipt.transactionHash)) {
                        fundingTxEnvelopeMatches = false;
                        warnings.push(`Funding tx hash (${fundingTx.hash}) does not match funding receipt hash (${fundingReceipt.transactionHash}).`);
                    }
                    if (fundingTx.from && normAddr(fundingTx.from) !== fundingInitiator) {
                        fundingTxEnvelopeMatches = false;
                        warnings.push(`Funding tx.from (${fundingTx.from}) does not match funding receipt.from (${fundingReceipt.from}).`);
                    }
                    if (fundingTx.to && normAddr(fundingTx.to) !== txTo) {
                        fundingTxEnvelopeMatches = false;
                        warnings.push(`Funding tx.to (${fundingTx.to}) does not match funding receipt.to (${fundingReceipt.to}).`);
                    }
                    const rawInput = (fundingTx.input ?? '').trim().toLowerCase();
                    if (!rawInput || rawInput === '0x') {
                        fundingCalldataStatus = 'INVALID_OR_TRUNCATED';
                        fundingCalldataReason = 'empty funding calldata';
                        warnings.push('Funding tx input is empty — cannot verify createBounty arguments.');
                    }
                    else if (!rawInput.startsWith(CREATE_BOUNTY_SELECTOR)) {
                        fundingCalldataStatus = 'DIFFERENT_SELECTOR';
                        fundingCalldataReason = `selector ${rawInput.slice(0, 10)} != createBounty (${CREATE_BOUNTY_SELECTOR})`;
                        warnings.push(`Funding tx uses selector ${rawInput.slice(0, 10)}, not direct BountyAdapter.createBounty (${CREATE_BOUNTY_SELECTOR}).`);
                    }
                    else {
                        const decoded = decodeCreateBountyCalldata(fundingTx.input);
                        if (!decoded.ok) {
                            fundingCalldataStatus = 'INVALID_OR_TRUNCATED';
                            fundingCalldataReason = decoded.reason;
                            warnings.push(`Malformed or incomplete createBounty calldata: ${decoded.reason}. A function selector alone never establishes verified contract semantics.`);
                        }
                        else {
                            const p = decoded.params;
                            const mismatches = [];
                            if (bountyCreatedEvent) {
                                if (p.reward !== bountyCreatedEvent.reward) {
                                    mismatches.push(`calldata reward (${p.reward}) != BountyCreated.reward (${bountyCreatedEvent.reward})`);
                                }
                                if (p.category !== bountyCreatedEvent.category) {
                                    mismatches.push(`calldata category ("${p.category}") != BountyCreated.category ("${bountyCreatedEvent.category}")`);
                                }
                                if (p.deadline !== bountyCreatedEvent.deadline) {
                                    mismatches.push(`calldata deadline (${p.deadline}) != BountyCreated.deadline (${bountyCreatedEvent.deadline})`);
                                }
                            }
                            if (escrowBudgetSetAmount6 !== null && p.reward !== escrowBudgetSetAmount6) {
                                mismatches.push(`calldata reward (${p.reward}) != BudgetSet.amount (${escrowBudgetSetAmount6})`);
                            }
                            if (toAdapter.length === 1 && p.reward !== toAdapter[0].amountRaw6) {
                                mismatches.push(`calldata reward (${p.reward}) != Transfer.amount (${toAdapter[0].amountRaw6})`);
                            }
                            if (mismatches.length > 0) {
                                fundingCalldataStatus = 'INVALID_OR_TRUNCATED';
                                fundingCalldataReason = mismatches.join('; ');
                                warnings.push(`Decoded createBounty calldata contradicts receipt evidence: ${fundingCalldataReason}.`);
                            }
                            else {
                                decodedCreateOk = true;
                                fundingCalldataStatus = 'VALID_MATCHED';
                                evidenceRefs.push(`calldata:funding:createBounty:validated`);
                            }
                        }
                    }
                }
                else {
                    fundingCalldataStatus = 'ABSENT';
                }
                const directCallToAdapter = txTo === adapterAddr &&
                    fundingTxEnvelopeMatches &&
                    decodedCreateOk;
                if (toAdapter.length === 1 && !multipleJobsInFunding) {
                    originalObservedFunder = toAdapter[0].from;
                    if (contractConfigValidated &&
                        adapterSourceVerified &&
                        directCallToAdapter &&
                        hasBountyCreatedForJob &&
                        hasEscrowBudgetSetForJob &&
                        escrowBudgetSetAmount6 === grossReward6 &&
                        toAdapter[0].amountRaw6 === grossReward6 &&
                        fundingInitiator === originalObservedFunder &&
                        recordedCustomer === originalObservedFunder) {
                        funderMatchesCalldataVerifiedAdapter = true;
                    }
                    else if (recordedCustomer && originalObservedFunder && recordedCustomer !== originalObservedFunder) {
                        warnings.push(`Recorded customer (${recordedCustomer}) differs from observed funding sender (${originalObservedFunder}) — treasury, delegated, or spoofed poster attribution.`);
                    }
                }
                else if (toAdapter.length > 1) {
                    // Multiple transfers into adapter in the same tx (e.g. batched / treasury / partial / identical amounts)
                    const sameAmt = toAdapter.filter((t) => grossReward6 > 0n && t.amountRaw6 === grossReward6);
                    if (sameAmt.length === 1 && !multipleJobsInFunding) {
                        originalObservedFunder = sameAmt[0].from;
                        warnings.push('Multiple transfers into adapter in funding tx; only one matched reward amount, correlation marked INFERRED.');
                    }
                    else {
                        warnings.push(`Ambiguous funding: ${toAdapter.length} transfers entered adapter in one tx (identical amounts, split funding, or multi-job batch). Original funder kept UNKNOWN.`);
                    }
                }
            }
        }
        else {
            warnings.push('Funding receipt unavailable — original observed funder cannot be established from settlement tx alone.');
        }
        // ─── 2. Analyze EXTRA receipts (e.g. takeBounty, bond posted, JobFunded) ─
        for (const ex of extraReceipts ?? []) {
            if (ex.status !== '0x1')
                continue;
            evidenceRefs.push(`tx:extra:${ex.transactionHash}`);
            const exParsed = extractUsdcTransfers(ex, chain);
            for (const lg of ex.logs ?? []) {
                if (lg.removed)
                    continue;
                const emitter = normAddr(lg.address);
                const t0 = normTopic(lg.topics?.[0]);
                if (!lg.topics?.[1] || topicToUint256(lg.topics[1]) !== targetJobId)
                    continue;
                if (emitter === adapterAddr && t0.startsWith(AB_TOPICS.WORKER_BOND_POSTED.slice(0, 18))) {
                    workerBond6 += decodeWordUint256(lg.data, 0);
                    evidenceRefs.push(`log:extra:WorkerBondPosted:${hexToInt(lg.logIndex)}`);
                }
                else if (emitter === adapterAddr && t0.startsWith(AB_TOPICS.BOUNTY_TAKEN.slice(0, 18))) {
                    const aid = Number(decodeWordUint256(lg.data, 0));
                    if (aid > 0 && workerAgentId === null)
                        workerAgentId = aid;
                }
                else if (emitter === escrowAddr && t0 === AB_TOPICS.AC_JOB_FUNDED) {
                    hasEscrowJobFundedForJob = true;
                    evidenceRefs.push(`log:extra:escrow:JobFunded:${hexToInt(lg.logIndex)}`);
                }
            }
            // Track if bond transfer was mistakenly counted as job reward — we strictly exclude it!
            if (exParsed.transfers.some((t) => t.to === escrowAddr) && grossReward6 === 0n) {
                const escIn = exParsed.transfers.find((t) => t.to === escrowAddr);
                if (escIn)
                    grossReward6 = escIn.amountRaw6;
            }
        }
        // ─── 3. Analyze SETTLEMENT / REFUND receipt ─────────────────────────────
        if (settlementReceipt) {
            if (settlementReceipt.status !== '0x1') {
                warnings.push(`Settlement transaction ${settlementReceipt.transactionHash} reverted.`);
            }
            else {
                hasSettlementReceipt = true;
                evidenceRefs.push(`tx:settlement:${settlementReceipt.transactionHash}`);
                const sJobs = distinctAdapterJobs(settlementReceipt);
                if (sJobs.size > 1) {
                    multipleJobsInSettlement = true;
                    warnings.push(`Settlement tx contains events for ${sJobs.size} jobs (${[...sJobs].join(', ')}); outgoing beneficiary matching may be ambiguous.`);
                }
                const sParsed = extractUsdcTransfers(settlementReceipt, chain);
                warnings.push(...sParsed.warnings);
                let escrowReleased6 = 0n;
                for (const lg of settlementReceipt.logs ?? []) {
                    if (lg.removed)
                        continue;
                    const emitter = normAddr(lg.address);
                    const t0 = normTopic(lg.topics?.[0]);
                    const jMatch = lg.topics?.[1] && topicToUint256(lg.topics[1]) === targetJobId;
                    if (emitter === escrowAddr && jMatch && t0 === AB_TOPICS.AC_PAYMENT_RELEASED) {
                        hasEscrowPaymentReleasedForJob = true;
                        const amt = decodeWordUint256(lg.data, 0);
                        escrowReleased6 += amt;
                        if (grossReward6 === 0n)
                            grossReward6 = amt;
                        evidenceRefs.push(`log:settlement:escrow:PaymentReleased:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === escrowAddr && jMatch && t0.startsWith(AB_TOPICS.AC_REFUNDED_PREFIX)) {
                        hasEscrowRefundedForJob = true;
                        const amt = decodeWordUint256(lg.data, 0);
                        if (grossReward6 === 0n)
                            grossReward6 = amt;
                        evidenceRefs.push(`log:settlement:escrow:Refunded:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === adapterAddr && jMatch && t0 === AB_TOPICS.PROTOCOL_FEE_PAID) {
                        feeRecipient = topicToAddress(lg.topics[2]);
                        fee6 += decodeWordUint256(lg.data, 0);
                        evidenceRefs.push(`log:settlement:adapter:ProtocolFeePaid:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === adapterAddr && jMatch && t0 === AB_TOPICS.BOUNTY_COMPLETED) {
                        hasBountyCompletedForJob = true;
                        const aid = Number(decodeWordUint256(lg.data, 0));
                        workerAgentId = aid > 0 ? aid : null;
                        evidenceRefs.push(`log:settlement:adapter:BountyCompleted:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === adapterAddr && jMatch && t0.startsWith(AB_TOPICS.CONTEST_WINNER_PREFIX)) {
                        isContestSettlement = true;
                        hasBountyCompletedForJob = true;
                        evidenceRefs.push(`log:settlement:adapter:ContestWinner:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === adapterAddr && jMatch && t0.startsWith(AB_TOPICS.BOUNTY_CANCELLED_V48_PREFIX)) {
                        hasEscrowRefundedForJob = true;
                        evidenceRefs.push(`log:settlement:adapter:BountyCancelled:${hexToInt(lg.logIndex)}`);
                    }
                    else if (emitter === normAddr(config.reputationRegistry) && t0 === AB_TOPICS.ERC8004_NEW_FEEDBACK) {
                        const clientAddr = topicToAddress(lg.topics[2]);
                        if (clientAddr === adapterAddr && workerAgentId === null) {
                            const aid = Number(topicToUint256(lg.topics[1]));
                            if (aid > 0)
                                workerAgentId = aid;
                        }
                    }
                }
                // Outgoing transfers from adapter (excluding escrow!)
                const outTransfers = sParsed.transfers.filter((t) => t.from === adapterAddr && t.to !== escrowAddr && t.to !== ZERO_ADDRESS && t.amountRaw6 > 0n);
                if (hasEscrowRefundedForJob && !hasBountyCompletedForJob) {
                    // Pure refund settlement
                    const matchedRefunds = multipleJobsInSettlement && grossReward6 > 0n
                        ? outTransfers.filter((t) => t.amountRaw6 === grossReward6)
                        : outTransfers;
                    for (const rf of matchedRefunds) {
                        refund6 += rf.amountRaw6;
                        refundRecipients.push({ address: rf.to, amountRaw6: rf.amountRaw6.toString() });
                        evidenceRefs.push(`log:settlement:refund:${rf.logIndices.join('/')}`);
                    }
                    if (refundRecipients.length === 0 && hasEscrowRefundedForJob && multipleJobsInSettlement) {
                        warnings.push('Batched refund tx prevented unambiguous refund recipient attribution.');
                    }
                }
                else if (hasBountyCompletedForJob || hasEscrowPaymentReleasedForJob) {
                    // Separate fee transfer from beneficiary payout(s)
                    const nonFeeOut = outTransfers.filter((t) => t.to !== feeRecipient);
                    const expectedNet = escrowReleased6 > 0n ? escrowReleased6 - fee6 : grossReward6 > 0n ? grossReward6 - fee6 : 0n;
                    if (multipleJobsInSettlement) {
                        const exact = nonFeeOut.filter((t) => expectedNet > 0n && t.amountRaw6 === expectedNet);
                        if (exact.length === 1) {
                            finalBeneficiaries.push({ address: exact[0].to, amountRaw6: exact[0].amountRaw6.toString(), kind: 'WORKER_PAYOUT' });
                            evidenceRefs.push(`log:settlement:payout:${exact[0].logIndices.join('/')}`);
                        }
                        else {
                            warnings.push(`Batched settlement tx prevented unique beneficiary matching for job #${input.jobId} (expected net=${expectedNet.toString()}, candidates=${nonFeeOut.length}).`);
                        }
                    }
                    else if (nonFeeOut.length > 0) {
                        // Single or split payouts
                        const isSplit = nonFeeOut.length > 1;
                        for (const mv of nonFeeOut) {
                            finalBeneficiaries.push({
                                address: mv.to,
                                amountRaw6: mv.amountRaw6.toString(),
                                kind: isSplit ? 'SPLIT_PAYOUT' : 'WORKER_PAYOUT',
                            });
                            evidenceRefs.push(`log:settlement:payout:${mv.logIndices.join('/')}`);
                        }
                    }
                }
                if (settlementTx) {
                    const sInput = (settlementTx.input ?? '').trim().toLowerCase();
                    if (!sInput || sInput === '0x') {
                        settlementCalldataStatus = 'INVALID_OR_TRUNCATED';
                        warnings.push('Settlement tx calldata is empty.');
                    }
                    else if (sInput.startsWith(APPROVE_BOUNTY_SELECTOR)) {
                        const decApprove = decodeApproveBountyCalldata(settlementTx.input);
                        if (!decApprove.ok) {
                            settlementCalldataStatus = 'INVALID_OR_TRUNCATED';
                            warnings.push(`Malformed approveBounty calldata: ${decApprove.reason}.`);
                        }
                        else if (decApprove.params.jobId !== targetJobId) {
                            settlementCalldataStatus = 'INVALID_OR_TRUNCATED';
                            warnings.push(`approveBounty calldata jobId (${decApprove.params.jobId}) != target jobId (${targetJobId}).`);
                        }
                        else {
                            settlementCalldataStatus = 'VALID_MATCHED';
                            evidenceRefs.push(`calldata:settlement:approveBounty:validated`);
                        }
                    }
                    else {
                        settlementCalldataStatus = 'DIFFERENT_SELECTOR';
                    }
                }
                else {
                    settlementCalldataStatus = 'ABSENT';
                }
            }
        }
        // ─── 4. Check conflicting external customer metadata ────────────────────
        if (input.offline?.externalCustomerMetadata) {
            const extAddr = normAddr(input.offline.externalCustomerMetadata.address);
            if ((recordedCustomer && extAddr !== recordedCustomer) ||
                (originalObservedFunder && extAddr !== originalObservedFunder)) {
                externalMetadataConflict = true;
                warnings.push(`CONFLICT: External customer metadata (${extAddr} from ${input.offline.externalCustomerMetadata.source}) disagrees with on-chain observed poster/funder.`);
            }
        }
        // ─── 5. Exact accounting totals ─────────────────────────────────────────
        const netPayout6 = finalBeneficiaries.reduce((a, b) => a + BigInt(b.amountRaw6), 0n);
        const totalOut6 = fee6 + netPayout6 + refund6;
        const accountingBalanced = grossReward6 > 0n && hasSettlementReceipt && totalOut6 === grossReward6;
        // ─── 6. Epistemic basis & remaining assumptions ─────────────────────────
        if (config.escrowIsUpgradeableProxy) {
            assumptionsRemaining.push(`Escrow (${escrowAddr}) is an upgradeable UUPS proxy controlled by a governance Safe — bytecode is NOT immutable without checking historical implementation state.`);
        }
        if (escrowClientWasAdapter) {
            assumptionsRemaining.push('Underlying ERC-8183 escrow records the BountyAdapter as client, provider, AND evaluator (self_paid). The original customer identity is NOT represented inside the escrow registry.');
        }
        if (!input.offline?.historicalStateAvailable) {
            assumptionsRemaining.push('Historical contract storage (_bounties[jobId].poster / ERC-8004 ownerOf at settlement block) was not queried directly.');
        }
        if (!input.offline?.tracesAvailable) {
            assumptionsRemaining.push('Execution traces (debug_traceTransaction) unavailable; nested internal call routing relies on verified contract source semantics + logs.');
        }
        if (isContestSettlement) {
            assumptionsRemaining.push('V4.8.1 contest payout event differs from standard BountyCompleted; workerAgentId may require separate contest log decoding.');
        }
        if (config.adapterVersion === 'bounty-adapter-v4.8.1') {
            assumptionsRemaining.push('In NadBounty V4.8.1, ERC-8004 job rewards route to the identity owner wallet rather than the working wallet that posted the bond.');
        }
        const escrowFundingEventObserved = hasEscrowBudgetSetForJob && hasEscrowJobFundedForJob
            ? 'BOTH'
            : hasEscrowBudgetSetForJob
                ? 'BUDGET_SET_NOT_JOB_FUNDED'
                : hasEscrowJobFundedForJob
                    ? 'JOB_FUNDED'
                    : 'NONE';
        if (hasEscrowBudgetSetForJob && !hasEscrowJobFundedForJob) {
            assumptionsRemaining.push('Funding tx emitted ERC-8183 BudgetSet (0x869e2577...), NOT JobFunded (0xe3fbcc1e...). In BountyAdapter V4, funds stay in the adapter pool until takeBounty() calls escrow.fund().');
        }
        if (hasBountyCreatedForJob) {
            assumptionsRemaining.push('BountyCreated emitted by BountyAdapter remains necessary to bind the funding transaction transfer to this specific jobId (the ERC-8183 escrow records adapter as client/provider/evaluator).');
        }
        if (!hasEscrowBudgetSetForJob && hasFundingReceipt) {
            warnings.push('Escrow BudgetSet event missing from funding receipt — escrow budget commitment for this jobId was not observed.');
        }
        // Determine basis for claim #2 (transfer funded specific job)
        let transferFundedJobBasis = 'UNKNOWN';
        let transferFundedJobValue = null;
        let transferFundedJobStatus = 'UNKNOWN';
        if (hasFundingReceipt && fundingTransferOccurred) {
            if (fundingCalldataStatus === 'INVALID_OR_TRUNCATED') {
                // Malformed/truncated/selector-only calldata MUST NEVER establish verified semantics!
                transferFundedJobBasis = 'UNKNOWN';
                transferFundedJobValue = null;
                transferFundedJobStatus = 'UNSUPPORTED';
                unresolvedClaims.push(`Funding calldata failed ABI validation (${fundingCalldataReason ?? 'invalid/truncated'}); selector alone never establishes verified contract semantics.`);
            }
            else if (funderMatchesCalldataVerifiedAdapter && !hasSmartAccountOrRelayer && !multipleJobsInFunding) {
                transferFundedJobBasis = 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS';
                transferFundedJobValue = true;
                transferFundedJobStatus = 'ESTABLISHED';
            }
            else if (hasBountyCreatedForJob && !multipleJobsInFunding && fundingTransferCountToAdapter === 1) {
                transferFundedJobBasis = 'ADAPTER_DECLARED';
                transferFundedJobValue = true;
                transferFundedJobStatus = 'PARTIAL';
            }
            else {
                transferFundedJobBasis = 'UNKNOWN';
                transferFundedJobValue = null;
                transferFundedJobStatus = 'UNSUPPORTED';
                unresolvedClaims.push('Cannot uniquely prove which incoming transfer funded this specific job (multiple transfers, multi-job batch, or missing BountyCreated / verified adapter semantics).');
            }
        }
        else {
            unresolvedClaims.push('Funding receipt or transfer log missing; link between original funder and this specific job is UNKNOWN.');
        }
        // Determine basis for claim #3 (recorded customer)
        const recordedCustomerBasis = externalMetadataConflict
            ? 'ADAPTER_DECLARED'
            : hasBountyCreatedForJob
                ? 'ADAPTER_DECLARED'
                : 'UNKNOWN';
        // Determine overall attribution basis (strictly honest!)
        const overallBasis = externalMetadataConflict
            ? 'UNKNOWN'
            : fundingCalldataStatus === 'INVALID_OR_TRUNCATED'
                ? 'UNKNOWN'
                : funderMatchesCalldataVerifiedAdapter
                    ? 'DERIVED_FROM_VERIFIED_CONTRACT_SEMANTICS'
                    : originalObservedFunder && hasBountyCreatedForJob
                        ? 'ADAPTER_DECLARED'
                        : originalObservedFunder
                            ? 'DIRECTLY_OBSERVED'
                            : hasBountyCreatedForJob
                                ? 'ADAPTER_DECLARED'
                                : 'UNKNOWN';
        // Claim #4: Ultimate economic customer is ONLY equal to originalObservedFunder
        // if no relayer/multisig/AA/treasury/delegation ambiguity exists — STILL flagged
        // as UNSUPPORTED on-chain because off-chain funding delegation cannot be ruled out!
        unresolvedClaims.push('Ultimate economic customer (real-world payer behind the funding wallet, treasury, multisig, or sponsor) CANNOT be established purely from on-chain data.');
        unresolvedClaims.push('Commercial independence between customer and worker CANNOT be established purely from on-chain data.');
        if (!originalObservedFunder) {
            unresolvedClaims.push('Original observed funding address could not be uniquely determined.');
        }
        if (finalBeneficiaries.length === 0 && hasSettlementReceipt && !hasEscrowRefundedForJob) {
            unresolvedClaims.push('Final beneficiary transfer could not be uniquely matched to this job.');
        }
        // Consistency status
        let offlineConsistencyStatus;
        if (externalMetadataConflict || (hasSettlementReceipt && grossReward6 > 0n && totalOut6 !== grossReward6 && !multipleJobsInSettlement && !hasEscrowRefundedForJob)) {
            offlineConsistencyStatus = 'CONFLICTING';
        }
        else if (hasFundingReceipt &&
            hasSettlementReceipt &&
            accountingBalanced &&
            !multipleJobsInFunding &&
            !multipleJobsInSettlement &&
            originalObservedFunder &&
            fundingCalldataStatus !== 'INVALID_OR_TRUNCATED') {
            offlineConsistencyStatus = 'SELF_CONSISTENT';
        }
        else if (hasFundingReceipt || hasSettlementReceipt) {
            offlineConsistencyStatus = 'PARTIAL';
        }
        else {
            offlineConsistencyStatus = 'UNKNOWN';
        }
        if (!hasFundingReceipt)
            limitations.push('Missing funding receipt limits original funder attribution.');
        if (!hasSettlementReceipt)
            limitations.push('Missing settlement receipt limits beneficiary verification.');
        if (workerBond6 > 0n)
            limitations.push(`Worker bond of ${workerBond6.toString()} raw6 observed in extra receipt; excluded from customer reward & agent earnings.`);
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
            // Explicitly NEVER equate recordedCustomer or tx.from with ultimate real-world economic customer!
            ultimateEconomicCustomer: null,
            escrowContract: escrowAddr || null,
            intermediaryContracts,
            finalBeneficiaries,
            feeRecipient,
            refundRecipients,
            grossRewardRaw6: grossReward6.toString(),
            protocolFeeRaw6: fee6.toString(),
            refundRaw6: refund6.toString(),
            netPayoutRaw6: netPayout6.toString(),
            workerBondPostedRaw6: workerBond6.toString(),
            accountingBalanced,
            validationDetails: {
                fundingCalldataStatus,
                ...(fundingCalldataReason ? { fundingCalldataReason } : {}),
                settlementCalldataStatus,
                escrowFundingEventObserved,
                bountyCreatedRequiredForJobBinding: true,
                contractConfigValidated,
            },
            historicalAgentIdentity: {
                registry: config.identityRegistry ?? null,
                agentId: workerAgentId,
                basis: workerAgentId !== null ? 'ADAPTER_DECLARED' : 'UNKNOWN',
                note: workerAgentId !== null
                    ? 'Agent ID emitted by BountyAdapter event; historical ERC-8004 ownerOf at settlement block requires archival state query or recorded fixture.'
                    : 'No ERC-8004 agentId emitted in supplied receipts (wallet-only or contest event not decoded).',
            },
            separatedClaims: {
                transferOccurredToContract: {
                    claimId: 'claim-1-transfer-occurred',
                    statement: `USDC transfer occurred from funding address to BountyAdapter (${adapterAddr}).`,
                    value: fundingTransferOccurred,
                    basis: fundingTransferOccurred ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: fundingTransferOccurred ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: fundingTransferOccurred ? evidenceRefs.filter((r) => r.startsWith('log:funding:transfer:')) : [],
                    caveat: hasFundingReceipt ? undefined : 'Funding receipt not supplied.',
                },
                transferFundedSpecificJob: {
                    claimId: 'claim-2-transfer-funded-job',
                    statement: `Observed funding transfer specifically funded job #${input.jobId}.`,
                    value: transferFundedJobValue,
                    basis: transferFundedJobBasis,
                    status: transferFundedJobStatus,
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('BountyCreated') || r.includes('BudgetSet') || r.includes('createBounty')),
                    caveat: funderMatchesCalldataVerifiedAdapter
                        ? 'Derived from verified BountyAdapter.createBounty(CreateParams) ABI-decoded arguments matching Transfer, BudgetSet (NOT JobFunded), and BountyCreated. BountyCreated remains REQUIRED to bind the transfer to jobId; ERC-8183 escrow proxy is upgradeable and funds remain in the adapter pool until takeBounty().'
                        : fundingCalldataStatus === 'INVALID_OR_TRUNCATED'
                            ? `Funding calldata failed full ABI validation (${fundingCalldataReason ?? 'invalid/truncated'}). A function selector alone never establishes verified contract semantics.`
                            : 'Without full validated calldata, verified contract version/address, BudgetSet, BountyCreated, and single-job conservation, job binding depends on adapter event declaration or remains UNKNOWN.',
                },
                recordedCustomerClaim: {
                    claimId: 'claim-3-recorded-customer',
                    statement: `Address recorded as job poster/customer for job #${input.jobId}.`,
                    value: recordedCustomer,
                    basis: recordedCustomerBasis,
                    status: externalMetadataConflict ? 'CONFLICTING' : recordedCustomer ? 'ESTABLISHED' : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes('BountyCreated')),
                    caveat: 'Emitted by BountyAdapter — NOT by the underlying ERC-8183 escrow registry (where client=provider=evaluator=adapter).',
                },
                ultimateEconomicCustomerClaim: {
                    claimId: 'claim-4-ultimate-economic-customer',
                    statement: `Real-world/ultimate economic customer funding job #${input.jobId}.`,
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: 'Cannot rule out off-chain reimbursement, treasury/multisig funding, sponsored wallets, or delegated payment purely from on-chain data.',
                },
                beneficiaryReceivedPayment: {
                    claimId: 'claim-5-beneficiary-received-payment',
                    statement: `Final beneficiary received net payout for job #${input.jobId}.`,
                    value: finalBeneficiaries.length > 0,
                    basis: finalBeneficiaries.length > 0 ? 'DIRECTLY_OBSERVED' : 'UNKNOWN',
                    status: finalBeneficiaries.length > 0 && accountingBalanced && !multipleJobsInSettlement
                        ? 'ESTABLISHED'
                        : finalBeneficiaries.length > 0
                            ? 'PARTIAL'
                            : 'UNKNOWN',
                    evidenceRefs: evidenceRefs.filter((r) => r.includes(':payout:')),
                    caveat: 'On-chain Transfer proves receipt by the beneficiary wallet address, NOT absence of downstream off-chain forwarding.',
                },
                partiesCommerciallyIndependent: {
                    claimId: 'claim-6-commercial-independence',
                    statement: `Customer and worker are commercially independent real-world entities.`,
                    value: null,
                    basis: 'UNKNOWN',
                    status: 'UNSUPPORTED',
                    evidenceRefs: [],
                    caveat: 'Impossible to prove from on-chain data alone. Shared infrastructure never proves common ownership, and distinct addresses never prove independence.',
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
