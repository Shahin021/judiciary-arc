import { hexToBigInt, hexToInt, normAddr, normTopic, topicToAddress } from './abi-utils.js';
import { TRANSFER_TOPIC0 } from './chain-config.js';
/**
 * Chain-aware USDC Transfer extractor.
 * - On Arc Mainnet (chain 5042), pairs and deduplicates EIP-7708 system-emitter
 *   (18 dec) logs with ERC-20 interface (6 dec) logs using multiplicity-preserving
 *   FIFO matching so equal-value legitimate transfers are NEVER collapsed.
 * - On Base (8453) and Monad (143), reads standard 6-decimal ERC-20 Transfer logs
 *   only (zero Arc-specific EIP-7708 assumptions!).
 */
export function extractUsdcTransfers(receipt, chain) {
    if (!receipt || receipt.status !== '0x1') {
        return {
            transfers: [],
            rawEip7708Count: 0,
            rawErc20Count: 0,
            collapsedPairs: 0,
            warnings: receipt && receipt.status !== '0x1' ? [`Transaction ${receipt.transactionHash} reverted (status=${receipt.status}).`] : [],
        };
    }
    const usdc = normAddr(chain.usdcAddress);
    const sys = chain.hasEip7708SystemEmitter ? normAddr(chain.eip7708SystemEmitter) : null;
    const scaleFactor = chain.eip7708Decimals && chain.eip7708Decimals > chain.usdcDecimals
        ? 10n ** BigInt(chain.eip7708Decimals - chain.usdcDecimals)
        : 1n;
    const erc20Logs = [];
    const sysLogs = [];
    const warnings = [];
    for (const lg of receipt.logs ?? []) {
        if (lg.removed)
            continue;
        if (normTopic(lg.topics?.[0]) !== TRANSFER_TOPIC0)
            continue;
        if (!lg.topics?.[1] || !lg.topics?.[2])
            continue;
        const emitter = normAddr(lg.address);
        const from = topicToAddress(lg.topics[1]);
        const to = topicToAddress(lg.topics[2]);
        const logIndex = hexToInt(lg.logIndex);
        if (emitter === usdc) {
            erc20Logs.push({ from, to, amt6: hexToBigInt(lg.data), logIndex });
        }
        else if (sys && emitter === sys) {
            const raw18 = hexToBigInt(lg.data);
            const amt6 = raw18 / scaleFactor;
            if (raw18 % scaleFactor !== 0n) {
                warnings.push(`Sub-micro dust remainder (${raw18 % scaleFactor} wei) on EIP-7708 log #${logIndex}.`);
            }
            sysLogs.push({ from, to, amt6, logIndex });
        }
    }
    // Standard ERC-20 chain (Base, Monad): no pairing needed.
    if (!chain.hasEip7708SystemEmitter || sysLogs.length === 0) {
        return {
            transfers: erc20Logs.map((l) => ({
                from: l.from,
                to: l.to,
                amountRaw6: l.amt6,
                representation: 'ERC20_ONLY',
                logIndices: [l.logIndex],
                txHash: receipt.transactionHash,
            })),
            rawEip7708Count: sysLogs.length,
            rawErc20Count: erc20Logs.length,
            collapsedPairs: 0,
            warnings,
        };
    }
    // Arc EIP-7708 pairing: multiplicity-preserving FIFO queue keyed by (from, to, amt6)
    const queue = new Map();
    for (const s of sysLogs) {
        const key = `${s.from}|${s.to}|${s.amt6.toString()}`;
        const arr = queue.get(key) ?? [];
        arr.push(s);
        queue.set(key, arr);
    }
    const transfers = [];
    let collapsedPairs = 0;
    for (const e of erc20Logs) {
        const key = `${e.from}|${e.to}|${e.amt6.toString()}`;
        const arr = queue.get(key);
        if (arr && arr.length > 0) {
            const paired = arr.shift();
            collapsedPairs += 1;
            transfers.push({
                from: e.from,
                to: e.to,
                amountRaw6: e.amt6,
                representation: 'PAIRED_EIP7708_AND_ERC20',
                logIndices: [paired.logIndex, e.logIndex],
                txHash: receipt.transactionHash,
            });
        }
        else {
            transfers.push({
                from: e.from,
                to: e.to,
                amountRaw6: e.amt6,
                representation: 'ERC20_ONLY',
                logIndices: [e.logIndex],
                txHash: receipt.transactionHash,
            });
        }
    }
    // Remaining unpaired system logs (e.g. gas fee / native-only transfers)
    for (const arr of queue.values()) {
        for (const s of arr) {
            transfers.push({
                from: s.from,
                to: s.to,
                amountRaw6: s.amt6,
                representation: 'EIP7708_SYSTEM_ONLY',
                logIndices: [s.logIndex],
                txHash: receipt.transactionHash,
            });
        }
    }
    transfers.sort((a, b) => a.logIndices[0] - b.logIndices[0]);
    return {
        transfers,
        rawEip7708Count: sysLogs.length,
        rawErc20Count: erc20Logs.length,
        collapsedPairs,
        warnings,
    };
}
