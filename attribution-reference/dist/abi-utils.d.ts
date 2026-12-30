export declare function normAddr(addr: string | null | undefined): string;
export declare function normTopic(topic: string | null | undefined): string;
export declare function hexToInt(hex: string | null | undefined): number;
export declare function hexToBigInt(hex: string | null | undefined): bigint;
export declare function topicToAddress(topic: string | undefined): string;
export declare function topicToUint256(topic: string | undefined): bigint;
export declare function decodeWordUint256(data: string, wordIndex: number): bigint;
export declare function decodeWordAddress(data: string, wordIndex: number): string;
export interface DecodedCreateBountyParams {
    provider: string;
    reward: bigint;
    deadline: bigint;
    ipfsDescHash: string;
    category: string;
    tags: string[];
    agentOnly: boolean;
    humanOnly: boolean;
    requireWorkerBond: boolean;
}
export interface DecodedBountyCreatedEvent {
    reward: bigint;
    category: string;
    deadline: bigint;
}
export interface DecodedApproveBountyParams {
    jobId: bigint;
    reputationScore: number;
}
/**
 * Strictly decode Sofiia7/ARC BountyAdapter.createBounty(CreateParams) calldata.
 * Returns null if selector is wrong, calldata is truncated, offsets are invalid,
 * padding is non-zero, or ABI types/bounds are malformed.
 */
export declare function decodeCreateBountyCalldata(input: string | null | undefined): {
    ok: true;
    params: DecodedCreateBountyParams;
} | {
    ok: false;
    reason: string;
};
/**
 * Strictly decode BountyCreated(uint256 indexed jobId, address indexed poster,
 * uint256 reward, string category, uint256 deadline) event data payload.
 */
export declare function decodeBountyCreatedData(data: string | null | undefined): DecodedBountyCreatedEvent | null;
/**
 * Strictly decode BountyAdapter.approveBounty(uint256 jobId, uint8 reputationScore).
 */
export declare function decodeApproveBountyCalldata(input: string | null | undefined): {
    ok: true;
    params: DecodedApproveBountyParams;
} | {
    ok: false;
    reason: string;
};
/**
 * Encode BountyAdapter.createBounty(CreateParams) calldata (for deterministic test fixtures).
 */
export declare function encodeCreateBountyCalldata(p: DecodedCreateBountyParams): string;
export declare function formatUsdc6(raw6: bigint | string): string;
