export const TRANSFER_TOPIC0 = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
export const CHAINS = {
    // Arc Mainnet — native USDC has BOTH EIP-7708 system emitter (18 dec) and ERC-20 interface (6 dec)!
    5042: {
        chainId: 5042,
        name: 'arc-mainnet',
        usdcAddress: '0x3600000000000000000000000000000000000000',
        usdcDecimals: 6,
        hasEip7708SystemEmitter: true,
        eip7708SystemEmitter: '0xfffffffffffffffffffffffffffffffffffffffe',
        eip7708Decimals: 18,
        knownSmartAccountExecutors: [
            '0x0000000071727de22e5e9d8baf0edac6f37da032', // ERC-4337 EntryPoint v0.7
            '0x522faf9a91c41c443c66765030741e4aace147d0', // Multicall3 / common bundler
            '0xca11bde05977b3631167028862be2a173976ca11', // Canonical Multicall3
        ],
        defaultRpcUrl: 'https://rpc.drpc.mainnet.arc.io',
    },
    // Base Mainnet — standard Circle ERC-20 USDC (6 decimals, NO EIP-7708 system emitter!)
    8453: {
        chainId: 8453,
        name: 'base-mainnet',
        usdcAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
        usdcDecimals: 6,
        hasEip7708SystemEmitter: false,
        knownSmartAccountExecutors: [
            '0x0000000071727de22e5e9d8baf0edac6f37da032',
            '0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789', // ERC-4337 EntryPoint v0.6
            '0xca11bde05977b3631167028862be2a173976ca11',
        ],
        defaultRpcUrl: 'https://mainnet.base.org',
    },
    // Monad Mainnet — native Circle ERC-20 USDC (6 decimals, NO EIP-7708 system emitter!)
    143: {
        chainId: 143,
        name: 'monad-mainnet',
        usdcAddress: '0x754704bc059f8c67012fed69bc8a327a5aafb603',
        usdcDecimals: 6,
        hasEip7708SystemEmitter: false,
        knownSmartAccountExecutors: [
            '0x0000000071727de22e5e9d8baf0edac6f37da032',
            '0xca11bde05977b3631167028862be2a173976ca11',
        ],
        defaultRpcUrl: 'https://rpc.monad.xyz',
    },
};
/** Verified public contract configurations (sourced from Sofiia7/ARC DEPLOYMENTS.md & ArcJobs README). */
export const DEFAULT_PROTOCOL_CONFIGS = [
    {
        protocol: 'arcbounty',
        chainId: 5042,
        adapterAddress: '0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d',
        adapterVersion: 'bounty-adapter-v4.7',
        escrowAddress: '0x64ca39fc57315d0d488accac07c37c6e841cd058',
        escrowIsUpgradeableProxy: true,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'https://repo.sourcify.dev/5042/0x73c617e808ED5c7Ca41413DFC6EE940dDcBb0b8D (documented exact_match; proxy admin is 2-of-3 Safe)',
        expectedFeeRecipient: '0xadac7534d3fe868e28c77df5cd930f2635bcb63a',
        expectedFeeBps: 100,
        identityRegistry: '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432',
        reputationRegistry: '0x8004baa17c55a88189ae136b182e5fda19de9b63',
    },
    {
        protocol: 'basebounty',
        chainId: 8453,
        adapterAddress: '0x32c215908a46eb5d34e4e5146c99891ed3014fee',
        adapterVersion: 'bounty-adapter-v4.7',
        escrowAddress: '0x6d9317ec0fca3afd5439d539064dba94197c4ac4',
        escrowIsUpgradeableProxy: true,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'Basescan verified 2026-09-28 (23,366 bytes live RPC match to Arc V4.7)',
        expectedFeeRecipient: '0xadac7534d3fe868e28c77df5cd930f2635bcb63a',
        expectedFeeBps: 100,
        identityRegistry: '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432',
        reputationRegistry: '0x8004baa17c55a88189ae136b182e5fda19de9b63',
    },
    {
        protocol: 'nadbounty',
        chainId: 143,
        adapterAddress: '0x5c38f98fb3f3ba3eb8206cb653eedc8c159e1be4',
        adapterVersion: 'bounty-adapter-v4.8.1',
        escrowAddress: '0x39b37466268c637617bc2573056d41d853372f36',
        escrowIsUpgradeableProxy: true,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'Sourcify exact_match on sourcify-api-monad.blockvision.org (proxy admin is 2-of-3 Safe)',
        expectedFeeRecipient: '0x74678c072ca546f11466cd44eb7e21730a312a54',
        expectedFeeBps: 100,
        identityRegistry: '0x8004a169fb4a3325136eb29fa0ceb6d2e539a432',
        reputationRegistry: '0x8004baa17c55a88189ae136b182e5fda19de9b63',
    },
    {
        protocol: 'arcjobs',
        chainId: 5042,
        adapterAddress: null, // Direct ERC-8183 escrow, NO adapter intermediary!
        adapterVersion: 'arcjobs-immutable-v1',
        escrowAddress: '0x7f9ff8ebf4f0869fcdd1507056f9b40d95f4edc4',
        escrowIsUpgradeableProxy: false,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'Sourcify exact_match (immutable, no owner, no proxy, 0% fee)',
        expectedFeeRecipient: null,
        expectedFeeBps: 0,
        identityRegistry: null,
        reputationRegistry: null,
    },
    {
        protocol: 'virtuals-acp-v3',
        chainId: 8453,
        adapterAddress: null, // Direct ERC-8183 escrow (often called via ERC-4337 EntryPoint v0.7)
        adapterVersion: 'agentic-commerce-v3',
        escrowAddress: '0x238e541bfefd82238730d00a2208e5497f1832e0',
        escrowIsUpgradeableProxy: true,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'Sourcify exact_match impl 0x8e86fbef4a4c927561cb6447ced77fffbf3b77bc (Virtual-Protocol/agent-commerce-protocol, MIT)',
        expectedFeeRecipient: null,
        expectedFeeBps: null,
        identityRegistry: null,
        reputationRegistry: null,
    },
    {
        protocol: 'virtuals-acp',
        chainId: 8453,
        adapterAddress: null,
        adapterVersion: 'agentic-commerce-v3',
        escrowAddress: '0x238e541bfefd82238730d00a2208e5497f1832e0',
        escrowIsUpgradeableProxy: true,
        adapterBytecodeVerified: true,
        adapterSourceRef: 'Sourcify exact_match impl 0x8e86fbef4a4c927561cb6447ced77fffbf3b77bc (Virtual-Protocol/agent-commerce-protocol, MIT)',
        expectedFeeRecipient: null,
        expectedFeeBps: null,
        identityRegistry: null,
        reputationRegistry: null,
    },
];
