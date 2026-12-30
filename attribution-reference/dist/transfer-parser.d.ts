import type { ChainProfile, NormalizedTransfer, RawReceipt } from './types.js';
/**
 * Chain-aware USDC Transfer extractor.
 * - On Arc Mainnet (chain 5042), pairs and deduplicates EIP-7708 system-emitter
 *   (18 dec) logs with ERC-20 interface (6 dec) logs using multiplicity-preserving
 *   FIFO matching so equal-value legitimate transfers are NEVER collapsed.
 * - On Base (8453) and Monad (143), reads standard 6-decimal ERC-20 Transfer logs
 *   only (zero Arc-specific EIP-7708 assumptions!).
 */
export declare function extractUsdcTransfers(receipt: RawReceipt | null, chain: ChainProfile): {
    transfers: NormalizedTransfer[];
    rawEip7708Count: number;
    rawErc20Count: number;
    collapsedPairs: number;
    warnings: string[];
};
