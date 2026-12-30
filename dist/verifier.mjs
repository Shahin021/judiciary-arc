// Judiciary Arc — Standalone Auditable Verification Runtime (judiciary-verify-v5)
// Proposed license: Apache-2.0 (pending founder approval). Offline returns SELF_CONSISTENT.


// packages/verification/src/index.ts
import { z } from "zod";

// packages/core/dist/keccak.js
var RC = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n
];
var ROTC = [
  1,
  3,
  6,
  10,
  15,
  21,
  28,
  36,
  45,
  55,
  2,
  14,
  27,
  41,
  56,
  8,
  25,
  43,
  62,
  18,
  39,
  61,
  20,
  44
];
var PILN = [
  10,
  7,
  11,
  17,
  18,
  3,
  5,
  16,
  8,
  21,
  24,
  4,
  15,
  23,
  19,
  13,
  12,
  2,
  20,
  14,
  22,
  9,
  6,
  1
];
var MASK64 = 0xffffffffffffffffn;
function rotl64(x, n) {
  return (x << BigInt(n) | x >> BigInt(64 - n)) & MASK64;
}
function keccakF1600(st) {
  const bc = new Array(5);
  for (let round = 0; round < 24; round++) {
    for (let i = 0; i < 5; i++) {
      bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
    }
    for (let i = 0; i < 5; i++) {
      const t2 = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5)
        st[j + i] ^= t2;
    }
    let t = st[1];
    for (let i = 0; i < 24; i++) {
      const j = PILN[i];
      bc[0] = st[j];
      st[j] = rotl64(t, ROTC[i]);
      t = bc[0];
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i++)
        bc[i] = st[j + i];
      for (let i = 0; i < 5; i++) {
        st[j + i] ^= ~bc[(i + 1) % 5] & MASK64 & bc[(i + 2) % 5];
      }
    }
    st[0] ^= RC[round];
  }
}
function keccak256Bytes(data) {
  const rate = 136;
  const st = new Array(25).fill(0n);
  const blockCount = Math.floor(data.length / rate) + 1;
  const padded = new Uint8Array(blockCount * rate);
  padded.set(data);
  padded[data.length] = 1;
  padded[padded.length - 1] |= 128;
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) {
        lane |= BigInt(padded[off + i * 8 + b]) << BigInt(b * 8);
      }
      st[i] ^= lane;
    }
    keccakF1600(st);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) {
    let lane = st[i];
    for (let b = 0; b < 8; b++) {
      out[i * 8 + b] = Number(lane >> BigInt(b * 8) & 0xffn);
    }
  }
  return out;
}
function keccak256Hex(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = keccak256Bytes(bytes);
  let hex = "0x";
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, "0");
  }
  return hex;
}
function eventTopic0(signature) {
  return keccak256Hex(signature);
}

// packages/core/dist/types.js
var ARC_MAINNET_CHAIN_ID = 5042;
var RULE_VERSION_EIP7708 = "arc-eip7708-v1";
var RULE_VERSION_ATTRIBUTION = "judiciary-attribution-v3";
var RULE_VERSION_VERIFICATION = "judiciary-verify-v5";
var EVIDENCE_SCHEMA_VERSION = "judiciary-evidence/v2";
var EVIDENCE_SCHEMA_VERSION_V1 = "judiciary-evidence/v1";
var ARC_CONTRACTS = {
  USDC_ERC20: "0x3600000000000000000000000000000000000000",
  USDC_SYSTEM_EMITTER_7708: "0xfffffffffffffffffffffffffffffffffffffffe",
  EURC: "0xbef5f6d51cb62b58e6a8f77868681825c6fe21c1",
  USYC: "0x8a5d989bbb96929f689b0200f435f53da42bf490",
  CIRBTC: "0x171a4217b86a807a64eb94757db6849fb4bdbaa0",
  ERC8004_IDENTITY: "0x8004a169fb4a3325136eb29fa0ceb6d2e539a432",
  ERC8004_REPUTATION: "0x8004baa17c55a88189ae136b182e5fda19de9b63",
  ERC8004_VALIDATION: "0x8004cc8439f36fd5f9f049d9ff86523df6daab58",
  ARCBOUNTY_ADAPTER: "0x73c617e808ed5c7ca41413dfc6ee940ddcbb0b8d",
  ARCBOUNTY_ESCROW: "0x64ca39fc57315d0d488accac07c37c6e841cd058",
  ARCBOUNTY_FEE_RECIPIENT: "0xadac7534d3fe868e28c77df5cd930f2635bcb63a",
  ARC_JOBS: "0x7f9ff8ebf4f0869fcdd1507056f9b40d95f4edc4",
  MEMO: "0x5294e9927c3306dcbadb03fe70b92e01ccede505",
  MULTICALL3_FROM: "0x522faf9a91c41c443c66765030741e4aace147d0",
  ENTRYPOINT_V07: "0x0000000071727de22e5e9d8baf0edac6f37da032",
  GATEWAY_WALLET: "0x77777777dcc4d5a8b6e418fd04d8997ef11000ee",
  CCTP_MESSAGE_TRANSMITTER_V2: "0x81d40f21f12a8f0e3252bccb954d722d4c464b64",
  STABLEFX_ESCROW: "0xe2e5f173576b513d994073ccbdacbe027d43dfe6",
  ERC8183_TESTNET_REFERENCE: "0x0747eef0706327138c69792bf28cd525089e4583",
  ZERO_ADDRESS: "0x0000000000000000000000000000000000000000"
};
var ARC_TOPICS = {
  // ERC-20 & EIP-7708
  TRANSFER: "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
  // ERC-8183 AgenticCommerce Escrow (observed verbatim on blocks 21167547 / 21282670)
  ESCROW_JOB_CREATED: "0xb0f0239bfdd96453e24733e18bfc24b70d8fadf123dd977473518dd577ee79b9",
  ESCROW_JOB_FUNDED: "0x869e2577b006bf47ee981cf6fec2e25583548081c14b98deab587f77b5068038",
  ESCROW_JOB_COMPLETED: "0x0fd54bd364fa9e67f17b091aefe930932c09fe7651cf5ad02c71a418f3341444",
  ESCROW_PAYMENT_RELEASED: "0x21d71db5be59bb9fa133895586b7404307dd33fb93b16db09dc6f1d9d7d231b0",
  // ArcBounty BountyAdapter (V1–V4.7)
  ARCBOUNTY_CREATED: eventTopic0("BountyCreated(uint256,address,uint256,string,uint256)"),
  ARCBOUNTY_TAKEN: eventTopic0("BountyTaken(uint256,address,uint256)"),
  ARCBOUNTY_WORK_SUBMITTED: eventTopic0("WorkSubmitted(uint256,address,string)"),
  ARCBOUNTY_COMPLETED: eventTopic0("BountyCompleted(uint256,uint256,uint256)"),
  ARCBOUNTY_AUTO_APPROVED: eventTopic0("BountyAutoApproved(uint256,address)"),
  ARCBOUNTY_CANCELLED: eventTopic0("BountyCancelled(uint256,string)"),
  ARCBOUNTY_EXPIRED: eventTopic0("BountyExpired(uint256)"),
  ARCBOUNTY_FEE_PAID: eventTopic0("ProtocolFeePaid(uint256,address,uint256)"),
  ARCBOUNTY_REJECTION_PROPOSED: eventTopic0("RejectionProposed(uint256,address,string)"),
  ARCBOUNTY_REJECTION_FINALIZED: eventTopic0("RejectionFinalized(uint256)"),
  ARCBOUNTY_REJECTION_WITHDRAWN: eventTopic0("RejectionWithdrawn(uint256)"),
  ARCBOUNTY_DISPUTE_RAISED: eventTopic0("DisputeRaised(uint256,address,string)"),
  ARCBOUNTY_DISPUTE_RESOLVED: eventTopic0("DisputeResolved(uint256,bool,string,bool)"),
  ARCBOUNTY_ARBITRATOR_TIMEOUT: eventTopic0("ArbitratorTimeoutClaimed(uint256,uint256,uint256)"),
  ARCBOUNTY_EXTERNAL_REFUND: eventTopic0("ExternalRefundReconciled(uint256,address,address,uint256,uint256)"),
  ARCBOUNTY_PAYOUT_PARKED: eventTopic0("PayoutParked(uint256,address,uint256)"),
  ARCBOUNTY_WITHDRAWAL_CLAIMED: eventTopic0("WithdrawalClaimed(address,uint256)"),
  ARCBOUNTY_WORKER_BOND_POSTED: eventTopic0("WorkerBondPosted(uint256,address,uint256)"),
  ARCBOUNTY_WORKER_BOND_REFUNDED: eventTopic0("WorkerBondRefunded(uint256,address,uint256)"),
  ARCBOUNTY_WORKER_BOND_FORFEITED: eventTopic0("WorkerBondForfeited(uint256,address,uint256)"),
  // ArcJobs (immutable zero-fee ERC-8183 escrow)
  ARCJOBS_CREATED: eventTopic0("JobCreated(uint256,address,address,address,uint256,address,string)"),
  ARCJOBS_PROVIDER_SET: eventTopic0("ProviderSet(uint256,address)"),
  ARCJOBS_BUDGET_SET: eventTopic0("BudgetSet(uint256,uint256)"),
  ARCJOBS_FUNDED: eventTopic0("JobFunded(uint256,address,uint256)"),
  ARCJOBS_SUBMITTED: eventTopic0("JobSubmitted(uint256,address,bytes32)"),
  ARCJOBS_COMPLETED: eventTopic0("JobCompleted(uint256,address,bytes32)"),
  ARCJOBS_REJECTED: eventTopic0("JobRejected(uint256,address,bytes32)"),
  ARCJOBS_EXPIRED: eventTopic0("JobExpired(uint256)"),
  ARCJOBS_PAYMENT_RELEASED: eventTopic0("PaymentReleased(uint256,address,uint256)"),
  ARCJOBS_REFUNDED: eventTopic0("Refunded(uint256,address,uint256)"),
  // ERC-8004 Identity & Reputation Registries
  ERC8004_NEW_FEEDBACK: "0x6a4a61743519c9d648a14e6493f47dbe3ff1aa29e7785c96c8326a205e58febc",
  ERC8004_REGISTERED: eventTopic0("Registered(uint256,string,address)"),
  ERC8004_URI_UPDATED: eventTopic0("URIUpdated(uint256,string,address)"),
  ERC8004_METADATA_SET: eventTopic0("MetadataSet(uint256,string,string,bytes)")
};

// packages/core/dist/math.js
import { createHash } from "node:crypto";
var SCALE_18_TO_6 = 1000000000000n;
var BPS_DENOMINATOR = 10000n;
function formatBigIntUnits(raw, decimals, minFrac = 2) {
  const val = typeof raw === "bigint" ? raw : BigInt(raw);
  const negative = val < 0n;
  const abs = negative ? -val : val;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0");
  let trimmed = frac.replace(/0+$/, "");
  if (trimmed.length < minFrac)
    trimmed = frac.slice(0, minFrac);
  const out = trimmed.length > 0 ? `${whole.toString()}.${trimmed}` : whole.toString();
  return negative ? `-${out}` : out;
}
function formatUsdc6(raw6, minFrac = 2) {
  return formatBigIntUnits(raw6, 6, minFrac);
}
function formatUsdc18(raw18, minFrac = 2) {
  return formatBigIntUnits(raw18, 18, minFrac);
}
function scale6To18(raw6) {
  return (typeof raw6 === "bigint" ? raw6 : BigInt(raw6)) * SCALE_18_TO_6;
}
function scale18To6WithRemainder(raw18) {
  const v = typeof raw18 === "bigint" ? raw18 : BigInt(raw18);
  return { raw6: v / SCALE_18_TO_6, remainder18: v % SCALE_18_TO_6 };
}
function bpsOf(part, total) {
  if (total <= 0n)
    return 0;
  return Number((part * BPS_DENOMINATOR + total / 2n) / total);
}
function normalizeAddress(addr) {
  if (!addr)
    return "";
  return addr.trim().toLowerCase();
}
function normalizeHex(hex) {
  if (!hex)
    return "0x";
  const clean = hex.trim().toLowerCase();
  return clean.startsWith("0x") ? clean : `0x${clean}`;
}
function normalizeHexQuantity(hex) {
  if (hex === null || hex === void 0 || hex === "" || hex === "0x")
    return "0x0";
  const v = typeof hex === "bigint" ? hex : BigInt(hex);
  return "0x" + v.toString(16);
}
function normalizeTopic(topic) {
  if (!topic)
    return "";
  const clean = topic.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]+$/.test(clean))
    return "";
  return "0x" + clean.padStart(64, "0");
}
function topicToAddress(topic) {
  if (!topic)
    return "";
  const norm = normalizeTopic(topic);
  if (norm.length !== 66)
    return "";
  return ("0x" + norm.slice(-40)).toLowerCase();
}
function topicToUint256(topic) {
  if (!topic)
    return 0n;
  const norm = normalizeTopic(topic);
  if (!norm)
    return 0n;
  return BigInt(norm);
}
function decodeAbiUint256(hexData, wordIndex) {
  const clean = hexData.startsWith("0x") ? hexData.slice(2) : hexData;
  const start = wordIndex * 64;
  if (clean.length < start + 64)
    return 0n;
  return BigInt("0x" + clean.slice(start, start + 64));
}
function decodeAbiBool(hexData, wordIndex) {
  return decodeAbiUint256(hexData, wordIndex) !== 0n;
}
function hexToBigInt(hex) {
  if (!hex || hex === "0x")
    return 0n;
  return BigInt(hex);
}
function hexToNumber(hex) {
  if (!hex || hex === "0x")
    return 0;
  return Number(BigInt(hex));
}
function unixHexToIso(hex) {
  if (!hex || hex === "0x")
    return null;
  const sec = Number(BigInt(hex));
  if (!Number.isFinite(sec) || sec <= 0)
    return null;
  return new Date(sec * 1e3).toISOString();
}
function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint")
      return JSON.stringify(value.toString());
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  }
  const obj = value;
  const keys = Object.keys(obj).filter((k) => obj[k] !== void 0).sort();
  return "{" + keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",") + "}";
}
function sha256Hex(input) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}
function sha256Canonical(value) {
  return sha256Hex(canonicalJson(value));
}
function decodeAbiString(hexData, byteOffset) {
  const clean = hexData.startsWith("0x") ? hexData.slice(2) : hexData;
  const lenStart = byteOffset * 2;
  if (clean.length < lenStart + 64)
    return "";
  const length = Number(BigInt("0x" + clean.slice(lenStart, lenStart + 64)));
  const strStart = lenStart + 64;
  const strEnd = strStart + length * 2;
  if (!Number.isFinite(length) || length < 0 || clean.length < strEnd)
    return "";
  return Buffer.from(clean.slice(strStart, strEnd), "hex").toString("utf8");
}

// packages/normalization/dist/index.js
function parseUsdcTransferLog(log) {
  if (log.removed)
    return null;
  const emitter = normalizeAddress(log.address);
  const topic0 = normalizeAddress(log.topics?.[0]);
  if (topic0 !== ARC_TOPICS.TRANSFER)
    return null;
  if (!log.topics || log.topics.length < 3)
    return null;
  const isSystem7708 = emitter === ARC_CONTRACTS.USDC_SYSTEM_EMITTER_7708;
  const isErc20Usdc = emitter === ARC_CONTRACTS.USDC_ERC20;
  if (!isSystem7708 && !isErc20Usdc)
    return null;
  const rawAmount = hexToBigInt(log.data);
  let amount18;
  let amount6;
  let remainder18;
  if (isSystem7708) {
    amount18 = rawAmount;
    const scaled = scale18To6WithRemainder(rawAmount);
    amount6 = scaled.raw6;
    remainder18 = scaled.remainder18;
  } else {
    amount6 = rawAmount;
    amount18 = scale6To18(rawAmount);
    remainder18 = 0n;
  }
  return {
    emitter,
    isSystem7708,
    isErc20Usdc,
    txHash: normalizeAddress(log.transactionHash),
    blockNumber: hexToNumber(log.blockNumber),
    blockTimestampIso: unixHexToIso(log.blockTimestamp),
    logIndex: hexToNumber(log.logIndex),
    from: topicToAddress(log.topics[1]),
    to: topicToAddress(log.topics[2]),
    rawAmount,
    amount18,
    amount6,
    remainder18
  };
}
function normalizeTransactionLogs(receipt, chainId = ARC_MAINNET_CHAIN_ID) {
  const txHash = normalizeAddress(receipt.transactionHash);
  const blockNumber = hexToNumber(receipt.blockNumber);
  const statusSuccess = receipt.status === "0x1";
  const gasUsed = hexToBigInt(receipt.gasUsed);
  const effectiveGasPrice = hexToBigInt(receipt.effectiveGasPrice);
  const gasFeeRaw18 = gasUsed * effectiveGasPrice;
  const warnings = [];
  if (!statusSuccess) {
    warnings.push("Transaction reverted (status != 0x1); no settlement movements are credited. Gas fee was still consumed.");
    return {
      txHash,
      chainId,
      blockNumber,
      statusSuccess: false,
      gasFeeRaw18: gasFeeRaw18.toString(),
      gasFeeFormattedUsdc: formatUsdc18(gasFeeRaw18, 6),
      rawLogCount: receipt.logs.length,
      rawEip7708Count: 0,
      rawErc20Count: 0,
      matchedDuplicatePairs: 0,
      naiveSumRaw6: "0",
      naiveSumFormatted: "0.00",
      canonicalSumRaw18: "0",
      canonicalSumRaw6: "0",
      canonicalSumFormatted: "0.00",
      inflationRaw6: "0",
      inflationBps: 0,
      movements: [],
      warnings,
      ruleVersion: RULE_VERSION_EIP7708
    };
  }
  return normalizeLogSet({
    txHash,
    chainId,
    blockNumber,
    logs: receipt.logs,
    statusSuccess: true,
    gasFeeRaw18,
    warnings
  });
}
function normalizeLogSet(params) {
  const warnings = [...params.warnings ?? []];
  const parsedSys = [];
  const parsedErc = [];
  for (const log of params.logs) {
    const p = parseUsdcTransferLog(log);
    if (!p)
      continue;
    if (p.isSystem7708)
      parsedSys.push(p);
    else if (p.isErc20Usdc)
      parsedErc.push(p);
  }
  parsedSys.sort((a, b) => a.logIndex - b.logIndex);
  parsedErc.sort((a, b) => a.logIndex - b.logIndex);
  const ercQueues = /* @__PURE__ */ new Map();
  for (const e of parsedErc) {
    const key = `${e.txHash}|${e.from}|${e.to}|${e.amount18.toString()}`;
    const q = ercQueues.get(key) ?? [];
    q.push(e);
    ercQueues.set(key, q);
  }
  let matchedDuplicatePairs = 0;
  const matchedErcIds = /* @__PURE__ */ new Set();
  const movements = [];
  const multiplicityCounter = /* @__PURE__ */ new Map();
  const nextMultiplicity = (key) => {
    const next = (multiplicityCounter.get(key) ?? 0) + 1;
    multiplicityCounter.set(key, next);
    return next;
  };
  let canonicalSum18 = 0n;
  for (const s of parsedSys) {
    const key = `${s.txHash}|${s.from}|${s.to}|${s.amount18.toString()}`;
    const queue = ercQueues.get(key);
    let pairedErc = null;
    if (queue && queue.length > 0) {
      pairedErc = queue.shift();
      matchedErcIds.add(`${pairedErc.txHash}:${pairedErc.logIndex}`);
      matchedDuplicatePairs += 1;
    }
    const mult = nextMultiplicity(key);
    const isMint = s.from === ARC_CONTRACTS.ZERO_ADDRESS;
    const isBurn = s.to === ARC_CONTRACTS.ZERO_ADDRESS;
    const isZeroValue = s.amount18 === 0n;
    const isSelfTransfer = s.from === s.to;
    if (s.remainder18 > 0n) {
      warnings.push(`Sub-micro-USDC precision detected at log ${s.logIndex}: remainder ${s.remainder18.toString()} wei preserved in amountRaw18.`);
    }
    canonicalSum18 += s.amount18;
    movements.push({
      id: `${s.txHash}:${s.logIndex}`,
      txHash: s.txHash,
      blockNumber: s.blockNumber,
      blockTimestampIso: s.blockTimestampIso,
      asset: "USDC",
      from: s.from,
      to: s.to,
      amountRaw18: s.amount18.toString(),
      amountRaw6: s.amount6.toString(),
      subMicroRemainder18: s.remainder18.toString(),
      amountFormatted: formatUsdc6(s.amount6, 2),
      representation: pairedErc ? "PAIRED_EIP7708_AND_ERC20" : "EIP7708_SYSTEM_ONLY",
      systemLogIndex: s.logIndex,
      erc20LogIndex: pairedErc ? pairedErc.logIndex : null,
      isMint,
      isBurn,
      isZeroValue,
      isSelfTransfer,
      isDuplicateCollapsed: Boolean(pairedErc),
      ruleVersion: RULE_VERSION_EIP7708,
      multiplicityIndex: mult
    });
  }
  for (const e of parsedErc) {
    if (matchedErcIds.has(`${e.txHash}:${e.logIndex}`))
      continue;
    const key = `${e.txHash}|${e.from}|${e.to}|${e.amount18.toString()}`;
    const mult = nextMultiplicity(key);
    canonicalSum18 += e.amount18;
    warnings.push(`Unmatched ERC-20 USDC Transfer at log ${e.logIndex} (${formatUsdc6(e.amount6)} USDC) without paired EIP-7708 system event.`);
    movements.push({
      id: `${e.txHash}:erc20:${e.logIndex}`,
      txHash: e.txHash,
      blockNumber: e.blockNumber,
      blockTimestampIso: e.blockTimestampIso,
      asset: "USDC",
      from: e.from,
      to: e.to,
      amountRaw18: e.amount18.toString(),
      amountRaw6: e.amount6.toString(),
      subMicroRemainder18: "0",
      amountFormatted: formatUsdc6(e.amount6, 2),
      representation: "ERC20_ONLY",
      systemLogIndex: null,
      erc20LogIndex: e.logIndex,
      isMint: e.from === ARC_CONTRACTS.ZERO_ADDRESS,
      isBurn: e.to === ARC_CONTRACTS.ZERO_ADDRESS,
      isZeroValue: e.amount18 === 0n,
      isSelfTransfer: e.from === e.to,
      isDuplicateCollapsed: false,
      ruleVersion: RULE_VERSION_EIP7708,
      multiplicityIndex: mult
    });
  }
  const sysSum6 = parsedSys.reduce((acc, s) => acc + s.amount6, 0n);
  const ercSum6 = parsedErc.reduce((acc, e) => acc + e.amount6, 0n);
  const naiveSum6 = sysSum6 + ercSum6;
  const canonicalSum6 = scale18To6WithRemainder(canonicalSum18).raw6;
  const inflationRaw6 = naiveSum6 - canonicalSum6;
  const inflationBps = canonicalSum6 > 0n ? bpsOf(inflationRaw6, canonicalSum6) : 0;
  return {
    txHash: params.txHash,
    chainId: params.chainId,
    blockNumber: params.blockNumber,
    statusSuccess: params.statusSuccess,
    gasFeeRaw18: params.gasFeeRaw18.toString(),
    gasFeeFormattedUsdc: formatUsdc18(params.gasFeeRaw18, 6),
    rawLogCount: params.logs.length,
    rawEip7708Count: parsedSys.length,
    rawErc20Count: parsedErc.length,
    matchedDuplicatePairs,
    naiveSumRaw6: naiveSum6.toString(),
    naiveSumFormatted: formatUsdc6(naiveSum6, 2),
    canonicalSumRaw18: canonicalSum18.toString(),
    canonicalSumRaw6: canonicalSum6.toString(),
    canonicalSumFormatted: formatUsdc6(canonicalSum6, 2),
    inflationRaw6: inflationRaw6.toString(),
    inflationBps,
    movements,
    warnings,
    ruleVersion: RULE_VERSION_EIP7708
  };
}

// packages/attribution/dist/index.js
var KNOWN_SMART_ACCOUNT_EXECUTORS = /* @__PURE__ */ new Set([
  ARC_CONTRACTS.ENTRYPOINT_V07,
  ARC_CONTRACTS.MULTICALL3_FROM
]);
function matchesJobIdTopic(topic, expectedJobId) {
  if (!topic)
    return false;
  return topicToUint256(topic) === expectedJobId;
}
function listJobIdsInReceipt(receipt, eventTopics, allowedEmitter) {
  const found = /* @__PURE__ */ new Set();
  const emitter = normalizeAddress(allowedEmitter);
  for (const lg of receipt.logs) {
    if (normalizeAddress(lg.address) !== emitter)
      continue;
    const t0 = normalizeTopic(lg.topics?.[0]);
    if (eventTopics.has(t0) && lg.topics?.[1]) {
      found.add(topicToUint256(lg.topics[1]).toString());
    }
  }
  return found;
}
function reconstructArcBountyFromReceipts(params) {
  const targetJobId = BigInt(params.jobId);
  const adapterExpected = normalizeAddress(params.expectedAdapterAddress ?? ARC_CONTRACTS.ARCBOUNTY_ADAPTER);
  const escrowExpected = normalizeAddress(params.expectedEscrowAddress ?? ARC_CONTRACTS.ARCBOUNTY_ESCROW);
  const contractVersion = params.contractVersion ?? "bounty-adapter-v4.x";
  const provenance = params.provenance;
  const receiptConfidence = "SELF_CONSISTENT";
  const uncertaintyNotes = [];
  const explanation = [];
  const roles = [];
  const lifecycle = [];
  const flowEdges = [];
  const payoutRecipients = [];
  const refunds = [];
  const disputes = [];
  const arcBountyJobTopics = /* @__PURE__ */ new Set([
    ARC_TOPICS.ARCBOUNTY_CREATED,
    ARC_TOPICS.ARCBOUNTY_TAKEN,
    ARC_TOPICS.ARCBOUNTY_WORK_SUBMITTED,
    ARC_TOPICS.ARCBOUNTY_COMPLETED,
    ARC_TOPICS.ARCBOUNTY_AUTO_APPROVED,
    ARC_TOPICS.ARCBOUNTY_CANCELLED,
    ARC_TOPICS.ARCBOUNTY_EXPIRED,
    ARC_TOPICS.ARCBOUNTY_FEE_PAID,
    ARC_TOPICS.ARCBOUNTY_DISPUTE_RAISED,
    ARC_TOPICS.ARCBOUNTY_DISPUTE_RESOLVED,
    ARC_TOPICS.ARCBOUNTY_ARBITRATOR_TIMEOUT,
    ARC_TOPICS.ARCBOUNTY_EXTERNAL_REFUND,
    ARC_TOPICS.ARCBOUNTY_PAYOUT_PARKED,
    ARC_TOPICS.ARCBOUNTY_WORKER_BOND_POSTED,
    ARC_TOPICS.ARCBOUNTY_WORKER_BOND_REFUNDED,
    ARC_TOPICS.ARCBOUNTY_WORKER_BOND_FORFEITED
  ]);
  let recordedCustomer = null;
  let originalFunder = null;
  let escrowAddress = escrowExpected;
  let feeRecipient = null;
  let workerAddress = null;
  let workerAgentId = null;
  let reputationScore = null;
  let reputationTag = null;
  let evaluatorAddress = null;
  let grossReward6 = 0n;
  let fee6 = 0n;
  let workerPayout6 = 0n;
  let refund6 = 0n;
  let parked6 = 0n;
  let rawTransferSum6 = 0n;
  let canonicalHopSum6 = 0n;
  let hasCreationEvent = false;
  let hasFundingReceipt = false;
  let hasSettlementReceipt = false;
  let hasProtocolEvents = false;
  let hasRefundReceipt = false;
  let hasDisputeReceipt = false;
  let smartAccountExecutorDetected = false;
  let multipleJobsInTx = false;
  let isSettled = false;
  let isRefunded = false;
  let isDisputed = false;
  let fundingBlock = null;
  let settlementBlock = null;
  let fundingTs = null;
  let settlementTs = null;
  let fundingGasFeeUsdc = null;
  let settlementGasFeeUsdc = null;
  let refundTxHash = null;
  const missingEvidence = [];
  if (params.fundingReceipt) {
    const fRec = params.fundingReceipt;
    const fNorm = normalizeTransactionLogs(fRec);
    fundingBlock = hexToNumber(fRec.blockNumber);
    fundingTs = unixHexToIso(params.fundingTx?.blockTimestamp ?? fRec.logs[0]?.blockTimestamp);
    fundingGasFeeUsdc = fNorm.gasFeeFormattedUsdc;
    const txFrom = normalizeAddress(fRec.from);
    const txTo = normalizeAddress(fRec.to);
    if (KNOWN_SMART_ACCOUNT_EXECUTORS.has(txTo) || KNOWN_SMART_ACCOUNT_EXECUTORS.has(txFrom)) {
      smartAccountExecutorDetected = true;
      roles.push({
        role: "SMART_ACCOUNT_EXECUTOR",
        address: txFrom,
        label: "Smart Account / Bundler Executor",
        provenance,
        evidenceRef: `${fRec.transactionHash}:tx.from`,
        confidence: "PARTIAL",
        explanation: "Transaction submitted via smart account/multicall infrastructure; tx.from is NOT assumed to be the original funder."
      });
    }
    const jobsInFunding = listJobIdsInReceipt(fRec, arcBountyJobTopics, adapterExpected);
    if (jobsInFunding.size > 1)
      multipleJobsInTx = true;
    if (!fNorm.statusSuccess) {
      uncertaintyNotes.push(`Funding transaction ${fRec.transactionHash} reverted (status != 0x1).`);
    } else {
      hasFundingReceipt = true;
      let createdReward6 = 0n;
      let matchedCreationInReceipt = false;
      for (const lg of fRec.logs) {
        if (lg.removed)
          continue;
        const emitter = normalizeAddress(lg.address);
        const t0 = normalizeTopic(lg.topics?.[0]);
        const logIdx = hexToNumber(lg.logIndex);
        if (t0 === ARC_TOPICS.ESCROW_JOB_CREATED && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
          if (emitter === escrowExpected) {
            escrowAddress = emitter;
            hasProtocolEvents = true;
          } else {
            uncertaintyNotes.push(`Unexpected escrow emitter ${emitter} on JobCreated (expected ${escrowExpected}).`);
          }
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_CREATED && emitter === adapterExpected && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
          hasCreationEvent = true;
          hasProtocolEvents = true;
          matchedCreationInReceipt = true;
          recordedCustomer = topicToAddress(lg.topics?.[2]);
          createdReward6 = decodeAbiUint256(lg.data, 0);
          grossReward6 = createdReward6;
          lifecycle.push({
            stage: "CREATION",
            eventName: "BountyCreated",
            timestampIso: fundingTs,
            blockNumber: fundingBlock,
            txHash: fRec.transactionHash,
            logIndex: logIdx,
            actor: recordedCustomer,
            amountRaw6: createdReward6.toString(),
            provenance,
            summary: `Bounty #${params.jobId} created by ${recordedCustomer} with gross reward ${formatUsdc6(createdReward6)} USDC.`
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_TAKEN && emitter === adapterExpected && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
          const takenProvider = topicToAddress(lg.topics?.[2]);
          const takenAgent = Number(decodeAbiUint256(lg.data, 0));
          workerAddress = takenProvider;
          if (takenAgent > 0)
            workerAgentId = takenAgent;
          hasProtocolEvents = true;
          lifecycle.push({
            stage: "ASSIGNMENT",
            eventName: "BountyTaken",
            timestampIso: fundingTs,
            blockNumber: fundingBlock,
            txHash: fRec.transactionHash,
            logIndex: logIdx,
            actor: takenProvider,
            amountRaw6: null,
            provenance,
            summary: `Bounty #${params.jobId} assigned to ${takenProvider}${takenAgent > 0 ? ` (Agent #${takenAgent})` : ""}.`
          });
        } else if (t0 === ARC_TOPICS.ESCROW_JOB_FUNDED && emitter === escrowExpected && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
          hasProtocolEvents = true;
          const fundedAmt = decodeAbiUint256(lg.data, 0);
          if (grossReward6 === 0n)
            grossReward6 = fundedAmt;
          lifecycle.push({
            stage: "FUNDING",
            eventName: "JobFunded",
            timestampIso: fundingTs,
            blockNumber: fundingBlock,
            txHash: fRec.transactionHash,
            logIndex: logIdx,
            actor: recordedCustomer,
            amountRaw6: fundedAmt.toString(),
            provenance,
            summary: `Escrow locked ${formatUsdc6(fundedAmt)} USDC for job #${params.jobId}.`
          });
        }
      }
      const incomingTransfersToAdapter = fNorm.movements.filter((m) => m.to === adapterExpected && !m.isZeroValue && m.from !== escrowExpected);
      if (recordedCustomer) {
        const directFunderMv = incomingTransfersToAdapter.find((m) => m.from === recordedCustomer && (!matchedCreationInReceipt || BigInt(m.amountRaw6) === createdReward6));
        if (directFunderMv && !smartAccountExecutorDetected) {
          originalFunder = directFunderMv.from;
          roles.push({
            role: "ORIGINAL_FUNDER",
            address: originalFunder,
            label: "Original Source of Funds",
            provenance,
            evidenceRef: `${fRec.transactionHash}:log:${directFunderMv.systemLogIndex ?? directFunderMv.erc20LogIndex}`,
            confidence: receiptConfidence,
            explanation: `Direct ERC-20/EIP-7708 transfer of ${formatUsdc6(directFunderMv.amountRaw6)} USDC from ${originalFunder} to adapter matched BountyCreated reward.`
          });
        } else if (incomingTransfersToAdapter.length === 1 && !multipleJobsInTx) {
          originalFunder = incomingTransfersToAdapter[0].from;
          roles.push({
            role: "ORIGINAL_FUNDER",
            address: originalFunder,
            label: "Observed Funding Transfer Sender",
            provenance,
            evidenceRef: `${fRec.transactionHash}:log:${incomingTransfersToAdapter[0].systemLogIndex ?? incomingTransfersToAdapter[0].erc20LogIndex}`,
            confidence: "PARTIAL",
            explanation: `Transfer sender (${originalFunder}) differs from recorded poster (${recordedCustomer}) or arrived via intermediary/smart account.`
          });
        } else {
          uncertaintyNotes.push("Original funding owner could not be uniquely correlated with a single transfer log (multiple jobs or smart-account relay).");
        }
        roles.push({
          role: "RECORDED_CUSTOMER",
          address: recordedCustomer,
          label: "Recorded Job Poster",
          provenance,
          evidenceRef: `${fRec.transactionHash}:BountyCreated`,
          confidence: receiptConfidence,
          explanation: `Explicitly emitted as indexed poster (topic[2]) in BountyCreated on verified adapter ${adapterExpected} for job #${params.jobId}.`
        });
        flowEdges.push({
          id: `edge-fund-${params.jobId}`,
          from: originalFunder ?? recordedCustomer,
          fromLabel: originalFunder === recordedCustomer ? "Recorded Customer" : "Funding Sender",
          to: adapterExpected,
          toLabel: "BountyAdapter",
          amountRaw6: grossReward6.toString(),
          amountFormatted: formatUsdc6(grossReward6),
          kind: "FUNDING",
          txHash: fRec.transactionHash,
          provenance,
          evidenceRef: `${fRec.transactionHash}:BountyCreated`,
          isEconomicOutcome: false,
          confidence: directFunderMv ? receiptConfidence : "PARTIAL"
        });
      }
      if (txFrom && !smartAccountExecutorDetected) {
        roles.push({
          role: "INITIATOR",
          address: txFrom,
          label: "Funding Tx Sender",
          provenance,
          evidenceRef: `${fRec.transactionHash}:tx.from`,
          confidence: receiptConfidence,
          explanation: `Signed the transaction containing job creation at block ${fundingBlock}. Note: transaction initiator does not automatically prove economic ownership.`
        });
      }
    }
  } else {
    missingEvidence.push("funding_receipt");
  }
  const postReceipts = [];
  if (params.settlementReceipt)
    postReceipts.push(params.settlementReceipt);
  if (params.extraReceipts)
    postReceipts.push(...params.extraReceipts);
  if (!params.settlementReceipt) {
    missingEvidence.push("settlement_receipt");
  }
  for (const rec of postReceipts) {
    const isPrimarySettlement = rec === params.settlementReceipt;
    const norm = normalizeTransactionLogs(rec);
    const blockNum = hexToNumber(rec.blockNumber);
    const ts = unixHexToIso((isPrimarySettlement ? params.settlementTx?.blockTimestamp : void 0) ?? rec.logs[0]?.blockTimestamp);
    if (isPrimarySettlement) {
      settlementBlock = blockNum;
      settlementTs = ts;
      settlementGasFeeUsdc = norm.gasFeeFormattedUsdc;
      evaluatorAddress = normalizeAddress(rec.from);
      rawTransferSum6 += BigInt(norm.naiveSumRaw6);
      canonicalHopSum6 += BigInt(norm.canonicalSumRaw6);
    }
    const jobsInSettle = listJobIdsInReceipt(rec, arcBountyJobTopics, adapterExpected);
    if (jobsInSettle.size > 1) {
      multipleJobsInTx = true;
      uncertaintyNotes.push(`Transaction ${rec.transactionHash} contains events for multiple jobs (${[...jobsInSettle].join(", ")}); transfer correlation restricted to job #${params.jobId} events.`);
    }
    if (!norm.statusSuccess) {
      uncertaintyNotes.push(`Settlement/post-funding tx ${rec.transactionHash} reverted (status != 0x1); no economic outcomes credited.`);
      continue;
    }
    if (isPrimarySettlement)
      hasSettlementReceipt = true;
    let txFeeForThisJob = 0n;
    let txFeeRecipientForThisJob = null;
    let txEscrowReleasedForThisJob = 0n;
    let txHasThisJobCompletion = false;
    let txHasThisJobRefund = false;
    let txHasThisJobParked = false;
    let txRefundAmountForThisJob = 0n;
    let txExplicitProviderPayoutForThisJob = 0n;
    let txParkedAmountForThisJob = 0n;
    let txParkedRecipients = [];
    let txRefundRecipients = [];
    for (const lg of rec.logs) {
      if (lg.removed)
        continue;
      const emitter = normalizeAddress(lg.address);
      const t0 = normalizeTopic(lg.topics?.[0]);
      const logIdx = hexToNumber(lg.logIndex);
      if (emitter === escrowExpected && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
        hasProtocolEvents = true;
        escrowAddress = emitter;
        if (t0 === ARC_TOPICS.ESCROW_JOB_COMPLETED) {
          lifecycle.push({
            stage: "APPROVAL",
            eventName: "JobCompleted",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: evaluatorAddress,
            amountRaw6: null,
            provenance,
            summary: `ERC-8183 escrow recorded completion for job #${params.jobId}.`
          });
        } else if (t0 === ARC_TOPICS.ESCROW_PAYMENT_RELEASED) {
          const amt = decodeAbiUint256(lg.data, 0);
          txEscrowReleasedForThisJob += amt;
          if (grossReward6 === 0n)
            grossReward6 = amt;
          lifecycle.push({
            stage: "SETTLEMENT",
            eventName: "PaymentReleased",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: escrowExpected,
            amountRaw6: amt.toString(),
            provenance,
            summary: `ERC-8183 escrow released ${formatUsdc6(amt)} USDC to adapter intermediary.`
          });
          flowEdges.push({
            id: `edge-escrow-release-${params.jobId}-${logIdx}`,
            from: escrowExpected,
            fromLabel: "ERC-8183 Escrow",
            to: adapterExpected,
            toLabel: "BountyAdapter",
            amountRaw6: amt.toString(),
            amountFormatted: formatUsdc6(amt),
            kind: "ESCROW_RELEASE",
            txHash: rec.transactionHash,
            provenance,
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`,
            isEconomicOutcome: false,
            confidence: receiptConfidence
          });
        }
      }
      if (emitter === adapterExpected && matchesJobIdTopic(lg.topics?.[1], targetJobId)) {
        hasProtocolEvents = true;
        if (t0 === ARC_TOPICS.ARCBOUNTY_FEE_PAID) {
          txFeeRecipientForThisJob = topicToAddress(lg.topics?.[2]);
          const amt = decodeAbiUint256(lg.data, 0);
          txFeeForThisJob += amt;
          feeRecipient = txFeeRecipientForThisJob;
          fee6 += amt;
          payoutRecipients.push({
            address: txFeeRecipientForThisJob,
            amountRaw6: amt.toString(),
            kind: "FEE",
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`
          });
          roles.push({
            role: "FEE_RECIPIENT",
            address: txFeeRecipientForThisJob,
            label: "Protocol Fee Treasury",
            provenance,
            evidenceRef: `${rec.transactionHash}:ProtocolFeePaid:log:${logIdx}`,
            confidence: receiptConfidence,
            explanation: `Explicitly emitted in ProtocolFeePaid event on adapter ${adapterExpected}: ${formatUsdc6(amt)} USDC.`
          });
          lifecycle.push({
            stage: "FEE_DISTRIBUTION",
            eventName: "ProtocolFeePaid",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: adapterExpected,
            amountRaw6: amt.toString(),
            provenance,
            summary: `Protocol fee of ${formatUsdc6(amt)} USDC emitted for ${txFeeRecipientForThisJob}.`
          });
          flowEdges.push({
            id: `edge-fee-${params.jobId}-${logIdx}`,
            from: adapterExpected,
            fromLabel: "BountyAdapter",
            to: txFeeRecipientForThisJob,
            toLabel: "Fee Recipient",
            amountRaw6: amt.toString(),
            amountFormatted: formatUsdc6(amt),
            kind: "PROTOCOL_FEE",
            txHash: rec.transactionHash,
            provenance,
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`,
            isEconomicOutcome: true,
            confidence: receiptConfidence
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_COMPLETED) {
          txHasThisJobCompletion = true;
          isSettled = true;
          const aid = Number(decodeAbiUint256(lg.data, 0));
          workerAgentId = aid > 0 ? aid : null;
          reputationScore = Number(decodeAbiUint256(lg.data, 1));
          lifecycle.push({
            stage: "RESOLUTION",
            eventName: "BountyCompleted",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: adapterExpected,
            amountRaw6: null,
            provenance,
            summary: `BountyCompleted emitted for job #${params.jobId} (agentId=${aid}, score=${reputationScore}).`
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_AUTO_APPROVED) {
          txHasThisJobCompletion = true;
          isSettled = true;
          workerAddress = topicToAddress(lg.topics?.[2]);
          lifecycle.push({
            stage: "APPROVAL",
            eventName: "BountyAutoApproved",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: workerAddress,
            amountRaw6: null,
            provenance,
            summary: `Auto-approved after timeout for worker ${workerAddress}.`
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_DISPUTE_RAISED) {
          isDisputed = true;
          hasDisputeReceipt = true;
          const init = topicToAddress(lg.topics?.[2]);
          disputes.push({
            initiator: init,
            status: "RAISED",
            rulingSummary: null,
            txHash: rec.transactionHash,
            blockNumber: blockNum,
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`
          });
          roles.push({
            role: "ARBITRATOR",
            address: adapterExpected,
            label: "Dispute Resolution Rail",
            provenance,
            evidenceRef: `${rec.transactionHash}:DisputeRaised:log:${logIdx}`,
            confidence: "PARTIAL",
            explanation: "Dispute raised; actual arbitrator address requires resolver event or state read."
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_DISPUTE_RESOLVED) {
          isDisputed = true;
          hasDisputeReceipt = true;
          const payProvider = decodeAbiBool(lg.data, 0);
          const defaultRuling = decodeAbiBool(lg.data, 2);
          disputes.push({
            initiator: null,
            status: "RESOLVED",
            rulingSummary: `${payProvider ? "Paid provider" : "Refunded poster"} (defaultRuling=${defaultRuling})`,
            txHash: rec.transactionHash,
            blockNumber: blockNum,
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`
          });
          if (payProvider) {
            txHasThisJobCompletion = true;
            isSettled = true;
          } else {
            txHasThisJobRefund = true;
            isRefunded = true;
          }
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_ARBITRATOR_TIMEOUT) {
          isDisputed = true;
          hasDisputeReceipt = true;
          const posterAmt = decodeAbiUint256(lg.data, 0);
          const providerAmt = decodeAbiUint256(lg.data, 1);
          txRefundAmountForThisJob += posterAmt;
          txExplicitProviderPayoutForThisJob += providerAmt;
          refund6 += posterAmt;
          txHasThisJobRefund = posterAmt > 0n;
          txHasThisJobCompletion = providerAmt > 0n;
          isRefunded = posterAmt > 0n;
          isSettled = providerAmt > 0n;
          disputes.push({
            initiator: null,
            status: "TIMEOUT_SPLIT",
            rulingSummary: `Arbitrator timeout 50/50 split: poster=${formatUsdc6(posterAmt)}, worker=${formatUsdc6(providerAmt)}`,
            txHash: rec.transactionHash,
            blockNumber: blockNum,
            evidenceRef: `${rec.transactionHash}:log:${logIdx}`
          });
          if (posterAmt > 0n) {
            refundTxHash = rec.transactionHash;
            hasRefundReceipt = true;
            txRefundRecipients.push({
              address: recordedCustomer ?? "",
              amount: posterAmt,
              ref: `${rec.transactionHash}:log:${logIdx}`,
              reason: "ArbitratorTimeoutClaimed"
            });
          }
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_EXTERNAL_REFUND) {
          const poster = topicToAddress(lg.topics?.[2]);
          const worker = topicToAddress(lg.topics?.[3]);
          const posterAmt = decodeAbiUint256(lg.data, 0);
          const workerAmt = decodeAbiUint256(lg.data, 1);
          hasRefundReceipt = true;
          refundTxHash = rec.transactionHash;
          if (posterAmt > 0n) {
            isRefunded = true;
            txHasThisJobRefund = true;
            refund6 += posterAmt;
            txRefundAmountForThisJob += posterAmt;
            txRefundRecipients.push({
              address: poster,
              amount: posterAmt,
              ref: `${rec.transactionHash}:log:${logIdx}`,
              reason: "ExternalRefundReconciled"
            });
          }
          if (workerAmt > 0n) {
            txHasThisJobParked = true;
            parked6 += workerAmt;
            txParkedRecipients.push({
              address: worker,
              amount: workerAmt,
              ref: `${rec.transactionHash}:log:${logIdx}`
            });
          }
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_PAYOUT_PARKED) {
          const payee = topicToAddress(lg.topics?.[2]);
          const amt = decodeAbiUint256(lg.data, 0);
          txHasThisJobParked = true;
          parked6 += amt;
          txParkedAmountForThisJob += amt;
          txParkedRecipients.push({
            address: payee,
            amount: amt,
            ref: `${rec.transactionHash}:log:${logIdx}`
          });
          lifecycle.push({
            stage: "PAYOUT_PARKED",
            eventName: "PayoutParked",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: payee,
            amountRaw6: amt.toString(),
            provenance,
            summary: `Direct transfer failed; ${formatUsdc6(amt)} USDC credited to pendingWithdrawals[${payee}].`
          });
        } else if (t0 === ARC_TOPICS.ARCBOUNTY_CANCELLED || t0 === ARC_TOPICS.ARCBOUNTY_EXPIRED) {
          txHasThisJobRefund = true;
          isRefunded = true;
          refundTxHash = rec.transactionHash;
          hasRefundReceipt = true;
          lifecycle.push({
            stage: "REFUND",
            eventName: t0 === ARC_TOPICS.ARCBOUNTY_CANCELLED ? "BountyCancelled" : "BountyExpired",
            timestampIso: ts,
            blockNumber: blockNum,
            txHash: rec.transactionHash,
            logIndex: logIdx,
            actor: recordedCustomer,
            amountRaw6: null,
            provenance,
            summary: t0 === ARC_TOPICS.ARCBOUNTY_CANCELLED ? "Bounty cancelled." : "Bounty expired."
          });
        }
      }
      if (t0 === ARC_TOPICS.ERC8004_NEW_FEEDBACK && normalizeAddress(lg.address) === ARC_CONTRACTS.ERC8004_REPUTATION && topicToAddress(lg.topics?.[2]) === adapterExpected && (workerAgentId === null || Number(topicToUint256(lg.topics?.[1])) === workerAgentId)) {
        const tag = decodeAbiString(lg.data, 8 * 32);
        if (tag)
          reputationTag = tag;
      }
    }
    for (const rr of txRefundRecipients) {
      refunds.push({
        recipient: rr.address,
        amountRaw6: rr.amount.toString(),
        txHash: rec.transactionHash,
        blockNumber: blockNum,
        reason: rr.reason,
        evidenceRef: rr.ref
      });
      if (rr.address) {
        roles.push({
          role: "REFUND_RECIPIENT",
          address: rr.address,
          label: "Refund Recipient",
          provenance,
          evidenceRef: rr.ref,
          confidence: receiptConfidence,
          explanation: `Received ${formatUsdc6(rr.amount)} USDC refund per ${rr.reason} event.`
        });
        flowEdges.push({
          id: `edge-refund-${params.jobId}-${rr.address.slice(0, 8)}-${rr.amount}`,
          from: adapterExpected,
          fromLabel: "BountyAdapter",
          to: rr.address,
          toLabel: "Refund Recipient",
          amountRaw6: rr.amount.toString(),
          amountFormatted: formatUsdc6(rr.amount),
          kind: "REFUND",
          txHash: rec.transactionHash,
          provenance,
          evidenceRef: rr.ref,
          isEconomicOutcome: true,
          confidence: receiptConfidence
        });
      }
    }
    for (const pp of txParkedRecipients) {
      payoutRecipients.push({
        address: pp.address,
        amountRaw6: pp.amount.toString(),
        kind: "PARKED_PAYOUT",
        evidenceRef: pp.ref
      });
      if (!workerAddress)
        workerAddress = pp.address;
      workerPayout6 += pp.amount;
      flowEdges.push({
        id: `edge-parked-${params.jobId}-${pp.address.slice(0, 8)}`,
        from: adapterExpected,
        fromLabel: "BountyAdapter",
        to: pp.address,
        toLabel: "Pending Withdrawal",
        amountRaw6: pp.amount.toString(),
        amountFormatted: formatUsdc6(pp.amount),
        kind: "PARKED_PAYOUT",
        txHash: rec.transactionHash,
        provenance,
        evidenceRef: pp.ref,
        isEconomicOutcome: true,
        confidence: receiptConfidence
      });
    }
    const expectedNetBound = txExplicitProviderPayoutForThisJob > 0n ? txExplicitProviderPayoutForThisJob : txEscrowReleasedForThisJob > 0n ? txEscrowReleasedForThisJob - txFeeForThisJob - txRefundAmountForThisJob - txParkedAmountForThisJob : grossReward6 > 0n ? grossReward6 - txFeeForThisJob - txRefundAmountForThisJob - txParkedAmountForThisJob : 0n;
    const outgoingAdapterMvs = norm.movements.filter((m) => m.from === adapterExpected && m.to !== txFeeRecipientForThisJob && m.to !== feeRecipient && m.to !== escrowExpected && m.to !== ARC_CONTRACTS.ZERO_ADDRESS && !m.isZeroValue);
    if (txHasThisJobCompletion && !txHasThisJobParked) {
      let candidateMvs = outgoingAdapterMvs;
      if (multipleJobsInTx && expectedNetBound > 0n) {
        const exactMatch = outgoingAdapterMvs.find((m) => BigInt(m.amountRaw6) === expectedNetBound);
        candidateMvs = exactMatch ? [exactMatch] : [];
        if (!exactMatch) {
          uncertaintyNotes.push(`Multiple jobs in tx ${rec.transactionHash} prevented unambiguous matching of worker transfer for job #${params.jobId} (expected net ${formatUsdc6(expectedNetBound)} USDC).`);
        }
      } else if (txHasThisJobRefund && expectedNetBound > 0n) {
        if (recordedCustomer) {
          candidateMvs = outgoingAdapterMvs.filter((m) => m.to !== recordedCustomer);
        } else if (txRefundAmountForThisJob > 0n) {
          const matchNet = outgoingAdapterMvs.filter((m) => BigInt(m.amountRaw6) === expectedNetBound);
          if (matchNet.length === 1) {
            candidateMvs = matchNet;
          } else if (matchNet.length > 1) {
            candidateMvs = [matchNet[matchNet.length - 1]];
            uncertaintyNotes.push("Exact 50/50 split without funding receipt; poster vs worker recipient assignment inferred from log order and requires funding receipt confirmation.");
          }
        }
        const refundMvs = outgoingAdapterMvs.filter((m) => recordedCustomer && m.to === recordedCustomer);
        for (const rm of refundMvs) {
          const rAmt = BigInt(rm.amountRaw6);
          if (txRefundRecipients.length === 0) {
            refund6 += rAmt;
            txRefundAmountForThisJob += rAmt;
            isRefunded = true;
            hasRefundReceipt = true;
            refunds.push({
              recipient: rm.to,
              amountRaw6: rm.amountRaw6,
              txHash: rec.transactionHash,
              blockNumber: blockNum,
              reason: "Partial refund transfer to recorded customer",
              evidenceRef: `${rec.transactionHash}:log:${rm.systemLogIndex ?? rm.erc20LogIndex}`
            });
          }
        }
      }
      const isSplit = candidateMvs.length > 1;
      for (const mv of candidateMvs) {
        const amt = BigInt(mv.amountRaw6);
        workerPayout6 += amt;
        if (!workerAddress)
          workerAddress = mv.to;
        const ref = `${rec.transactionHash}:log:${mv.systemLogIndex ?? mv.erc20LogIndex}`;
        payoutRecipients.push({
          address: mv.to,
          amountRaw6: mv.amountRaw6,
          kind: isSplit ? "SPLIT_PAYOUT" : "WORKER_PAYOUT",
          evidenceRef: ref
        });
        const payoutConfidence = !multipleJobsInTx && expectedNetBound > 0n && candidateMvs.reduce((a, x) => a + BigInt(x.amountRaw6), 0n) === expectedNetBound ? receiptConfidence : "PARTIAL";
        flowEdges.push({
          id: `edge-payout-${params.jobId}-${mv.systemLogIndex ?? mv.erc20LogIndex}`,
          from: adapterExpected,
          fromLabel: "BountyAdapter",
          to: mv.to,
          toLabel: isSplit ? `Split Recipient (${mv.to.slice(0, 6)}\u2026)` : `Worker${workerAgentId !== null ? ` (Agent #${workerAgentId})` : ""}`,
          amountRaw6: mv.amountRaw6,
          amountFormatted: formatUsdc6(amt),
          kind: "WORKER_PAYOUT",
          txHash: rec.transactionHash,
          provenance,
          evidenceRef: ref,
          isEconomicOutcome: true,
          confidence: payoutConfidence
        });
      }
    } else if (txHasThisJobRefund && txRefundRecipients.length === 0) {
      for (const mv of outgoingAdapterMvs) {
        if (recordedCustomer && mv.to === recordedCustomer) {
          refund6 += BigInt(mv.amountRaw6);
          refunds.push({
            recipient: mv.to,
            amountRaw6: mv.amountRaw6,
            txHash: rec.transactionHash,
            blockNumber: blockNum,
            reason: "Refund transfer to recorded customer",
            evidenceRef: `${rec.transactionHash}:log:${mv.systemLogIndex ?? mv.erc20LogIndex}`
          });
          flowEdges.push({
            id: `edge-refund-${params.jobId}-${mv.systemLogIndex ?? mv.erc20LogIndex}`,
            from: adapterExpected,
            fromLabel: "BountyAdapter",
            to: mv.to,
            toLabel: "Recorded Customer (Refund)",
            amountRaw6: mv.amountRaw6,
            amountFormatted: formatUsdc6(mv.amountRaw6),
            kind: "REFUND",
            txHash: rec.transactionHash,
            provenance,
            evidenceRef: `${rec.transactionHash}:log:${mv.systemLogIndex ?? mv.erc20LogIndex}`,
            isEconomicOutcome: true,
            confidence: multipleJobsInTx ? "PARTIAL" : receiptConfidence
          });
        }
      }
    }
  }
  if (escrowAddress) {
    roles.push({
      role: "ESCROW_INFRASTRUCTURE",
      address: escrowAddress,
      label: "ERC-8183 Escrow Contract",
      provenance: hasProtocolEvents ? provenance : "INFERRED",
      evidenceRef: params.settlementReceipt ? `${params.settlementReceipt.transactionHash}:PaymentReleased` : params.fundingReceipt ? `${params.fundingReceipt.transactionHash}:JobCreated` : `config:escrow`,
      confidence: hasProtocolEvents ? receiptConfidence : "PARTIAL",
      explanation: `Escrow contract holding funds during execution (${escrowAddress}).`
    });
  }
  roles.push({
    role: "CONTRACT_INTERMEDIARY",
    address: adapterExpected,
    label: "ArcBounty BountyAdapter",
    provenance: hasProtocolEvents ? provenance : "INFERRED",
    evidenceRef: params.settlementReceipt ? `${params.settlementReceipt.transactionHash}:adapter_transfers` : `config:adapter`,
    confidence: hasProtocolEvents ? receiptConfidence : "PARTIAL",
    explanation: `Intermediary router (${adapterExpected}). Naive Transfer-log indexers mistakenly label this contract as payer/client.`
  });
  const workerPayouts = payoutRecipients.filter((p) => p.kind === "WORKER_PAYOUT" || p.kind === "SPLIT_PAYOUT" || p.kind === "PARKED_PAYOUT");
  const accountingBalanced = grossReward6 > 0n && grossReward6 === fee6 + workerPayout6 + refund6;
  for (const wp of workerPayouts) {
    const conf = hasSettlementReceipt && accountingBalanced && !multipleJobsInTx ? receiptConfidence : "PARTIAL";
    roles.push({
      role: "ASSIGNED_PROVIDER",
      address: wp.address,
      label: workerPayouts.length > 1 ? "Split Payout Recipient" : "Payout Worker Wallet",
      provenance,
      evidenceRef: wp.evidenceRef,
      confidence: conf,
      explanation: `Received ${formatUsdc6(wp.amountRaw6)} USDC (${wp.kind}) from adapter contract.`
    });
    roles.push({
      role: "BENEFICIARY",
      address: wp.address,
      label: workerPayouts.length > 1 ? "Partial Economic Beneficiary" : "Ultimate Economic Beneficiary",
      provenance,
      evidenceRef: wp.evidenceRef,
      confidence: conf,
      explanation: `Net economic recipient after intermediary forwarding and fee/refund reconciliation. Note: on-chain receipt cannot prove off-chain forwarding.`
    });
  }
  if (workerAgentId !== null && workerAddress) {
    roles.push({
      role: "PERFORMING_AGENT",
      address: workerAddress,
      agentId: workerAgentId,
      registry: ARC_CONTRACTS.ERC8004_IDENTITY,
      label: `ERC-8004 Agent #${workerAgentId}`,
      provenance,
      evidenceRef: params.settlementReceipt ? `${params.settlementReceipt.transactionHash}:BountyCompleted` : `job:${params.jobId}:agentId`,
      confidence: hasSettlementReceipt ? receiptConfidence : "PARTIAL",
      explanation: `Explicitly emitted in BountyCompleted event for job #${params.jobId} (score=${reputationScore ?? "n/a"}, tag=${reputationTag ?? "n/a"}).`
    });
  }
  if (evaluatorAddress && hasSettlementReceipt) {
    roles.push({
      role: "EVALUATOR",
      address: evaluatorAddress,
      label: "Settlement Caller",
      provenance,
      evidenceRef: `${params.settlementReceipt.transactionHash}:tx.from`,
      confidence: "PARTIAL",
      explanation: `Signed the settlement transaction at block ${settlementBlock}. May be poster, autoApprove caller, or arbitrator depending on method.`
    });
  }
  const presentSignals = [
    hasCreationEvent,
    hasFundingReceipt,
    hasSettlementReceipt,
    hasProtocolEvents
  ].filter(Boolean).length;
  const completenessScoreBps = Math.round(presentSignals / 4 * 1e4);
  if (hasSettlementReceipt) {
    explanation.push(`Raw transfer logs summed naively equal ${formatUsdc6(rawTransferSum6)} USDC; after EIP-7708 deduplication, canonical hop sum is ${formatUsdc6(canonicalHopSum6)} USDC.`);
    explanation.push(`Reconstructed economic breakdown: gross=${formatUsdc6(grossReward6)} USDC, fee=${formatUsdc6(fee6)} USDC, worker payout=${formatUsdc6(workerPayout6)} USDC, refund=${formatUsdc6(refund6)} USDC.`);
  }
  uncertaintyNotes.push("On-chain receipts verify fund movement and event emissions, NOT real-world party independence.");
  if (params.knownCustomerCaveat) {
    uncertaintyNotes.push(params.knownCustomerCaveat);
  }
  return {
    protocol: "arcbounty",
    jobId: params.jobId,
    contractVersion,
    fundingTxHash: params.fundingReceipt?.transactionHash ?? null,
    settlementTxHash: params.settlementReceipt?.transactionHash ?? null,
    refundTxHash,
    fundingBlock,
    settlementBlock,
    fundingTimestampIso: fundingTs,
    settlementTimestampIso: settlementTs,
    recordedCustomer,
    originalFunder,
    escrowAddress,
    adapterAddress: adapterExpected,
    feeRecipient,
    workerAddress,
    workerAgentId,
    reputationScore,
    reputationTag,
    grossRewardRaw6: grossReward6.toString(),
    protocolFeeRaw6: fee6.toString(),
    workerPayoutRaw6: workerPayout6.toString(),
    refundRaw6: refund6.toString(),
    parkedPayoutRaw6: parked6.toString(),
    rawTransferSumRaw6: rawTransferSum6.toString(),
    canonicalHopSumRaw6: canonicalHopSum6.toString(),
    fundingGasFeeUsdc,
    settlementGasFeeUsdc,
    payoutRecipients,
    refunds,
    disputes,
    roles,
    lifecycle,
    flowEdges,
    coverage: {
      hasCreationEvent,
      hasFundingReceipt,
      hasSettlementReceipt,
      hasProtocolEvents,
      hasRefundReceipt,
      hasDisputeReceipt,
      missingEvidence,
      completenessScoreBps
    },
    smartAccountExecutorDetected,
    isSettled,
    isRefunded,
    isDisputed,
    multipleJobsInTx,
    explanation,
    uncertaintyNotes,
    ruleVersion: RULE_VERSION_ATTRIBUTION
  };
}
function reconstructArcJobsFromReceipts(params) {
  const targetJobId = BigInt(params.jobId);
  const contractAddr = normalizeAddress(params.expectedContract ?? ARC_CONTRACTS.ARC_JOBS);
  const provenance = params.provenance;
  const receiptConfidence = "SELF_CONSISTENT";
  const roles = [];
  const lifecycle = [];
  const flowEdges = [];
  const payoutRecipients = [];
  const refunds = [];
  const uncertaintyNotes = ["On-chain receipts verify fund movement and event emissions, NOT real-world party independence."];
  const explanation = [];
  const missingEvidence = [];
  let recordedCustomer = null;
  let workerAddress = null;
  let evaluatorAddress = null;
  let gross6 = 0n;
  let payout6 = 0n;
  let refund6 = 0n;
  let rawSum6 = 0n;
  let canonSum6 = 0n;
  let hasCreationEvent = false;
  let hasFundingReceipt = false;
  let hasSettlementReceipt = false;
  let hasProtocolEvents = false;
  let hasRefundReceipt = false;
  let isSettled = false;
  let isRefunded = false;
  let fundingBlock = null;
  let settlementBlock = null;
  if (params.fundingReceipt) {
    const fNorm = normalizeTransactionLogs(params.fundingReceipt);
    fundingBlock = hexToNumber(params.fundingReceipt.blockNumber);
    hasFundingReceipt = fNorm.statusSuccess;
    for (const lg of params.fundingReceipt.logs) {
      if (normalizeAddress(lg.address) !== contractAddr)
        continue;
      const t0 = normalizeTopic(lg.topics?.[0]);
      if (!matchesJobIdTopic(lg.topics?.[1], targetJobId))
        continue;
      hasProtocolEvents = true;
      if (t0 === ARC_TOPICS.ARCJOBS_CREATED) {
        hasCreationEvent = true;
        recordedCustomer = topicToAddress(lg.topics?.[2]);
        workerAddress = topicToAddress(lg.topics?.[3]);
        evaluatorAddress = topicToAddress("0x" + lg.data.slice(2, 66));
        lifecycle.push({
          stage: "CREATION",
          eventName: "JobCreated",
          timestampIso: unixHexToIso(params.fundingTx?.blockTimestamp),
          blockNumber: fundingBlock,
          txHash: params.fundingReceipt.transactionHash,
          logIndex: hexToNumber(lg.logIndex),
          actor: recordedCustomer,
          amountRaw6: null,
          provenance,
          summary: `ArcJobs #${params.jobId} created by ${recordedCustomer}.`
        });
      } else if (t0 === ARC_TOPICS.ARCJOBS_FUNDED) {
        recordedCustomer = recordedCustomer ?? topicToAddress(lg.topics?.[2]);
        gross6 = decodeAbiUint256(lg.data, 0);
        lifecycle.push({
          stage: "FUNDING",
          eventName: "JobFunded",
          timestampIso: unixHexToIso(params.fundingTx?.blockTimestamp),
          blockNumber: fundingBlock,
          txHash: params.fundingReceipt.transactionHash,
          logIndex: hexToNumber(lg.logIndex),
          actor: recordedCustomer,
          amountRaw6: gross6.toString(),
          provenance,
          summary: `ArcJobs #${params.jobId} funded with ${formatUsdc6(gross6)} USDC (0% fee contract).`
        });
      }
    }
  } else {
    missingEvidence.push("funding_receipt");
  }
  if (params.settlementReceipt) {
    const sNorm = normalizeTransactionLogs(params.settlementReceipt);
    settlementBlock = hexToNumber(params.settlementReceipt.blockNumber);
    rawSum6 = BigInt(sNorm.naiveSumRaw6);
    canonSum6 = BigInt(sNorm.canonicalSumRaw6);
    hasSettlementReceipt = sNorm.statusSuccess;
    for (const lg of params.settlementReceipt.logs) {
      if (normalizeAddress(lg.address) !== contractAddr)
        continue;
      const t0 = normalizeTopic(lg.topics?.[0]);
      if (!matchesJobIdTopic(lg.topics?.[1], targetJobId))
        continue;
      hasProtocolEvents = true;
      if (t0 === ARC_TOPICS.ARCJOBS_PAYMENT_RELEASED) {
        const provider = topicToAddress(lg.topics?.[2]);
        const amt = decodeAbiUint256(lg.data, 0);
        workerAddress = provider;
        payout6 += amt;
        if (gross6 === 0n)
          gross6 = amt;
        isSettled = true;
        const ref = `${params.settlementReceipt.transactionHash}:log:${hexToNumber(lg.logIndex)}`;
        payoutRecipients.push({ address: provider, amountRaw6: amt.toString(), kind: "WORKER_PAYOUT", evidenceRef: ref });
        flowEdges.push({
          id: `edge-arcjobs-payout-${params.jobId}`,
          from: contractAddr,
          fromLabel: "ArcJobs Escrow",
          to: provider,
          toLabel: "Provider",
          amountRaw6: amt.toString(),
          amountFormatted: formatUsdc6(amt),
          kind: "WORKER_PAYOUT",
          txHash: params.settlementReceipt.transactionHash,
          provenance,
          evidenceRef: ref,
          isEconomicOutcome: true,
          confidence: "SELF_CONSISTENT"
        });
      } else if (t0 === ARC_TOPICS.ARCJOBS_REFUNDED) {
        const client = topicToAddress(lg.topics?.[2]);
        const amt = decodeAbiUint256(lg.data, 0);
        refund6 += amt;
        if (gross6 === 0n)
          gross6 = amt;
        isRefunded = true;
        hasRefundReceipt = true;
        const ref = `${params.settlementReceipt.transactionHash}:log:${hexToNumber(lg.logIndex)}`;
        refunds.push({ recipient: client, amountRaw6: amt.toString(), txHash: params.settlementReceipt.transactionHash, blockNumber: settlementBlock, reason: "Refunded", evidenceRef: ref });
      }
    }
  } else {
    missingEvidence.push("settlement_receipt");
  }
  roles.push({
    role: "ESCROW_INFRASTRUCTURE",
    address: contractAddr,
    label: "ArcJobs Immutable Escrow (0% fee)",
    provenance: hasProtocolEvents ? provenance : "CONTRACT_STATE",
    evidenceRef: `${contractAddr}:erc8183`,
    confidence: hasProtocolEvents ? "SELF_CONSISTENT" : "PARTIAL",
    explanation: "Immutable zero-fee ERC-8183 escrow contract on Arc Mainnet."
  });
  if (recordedCustomer) {
    roles.push({
      role: "RECORDED_CUSTOMER",
      address: recordedCustomer,
      label: "Client",
      provenance,
      evidenceRef: `arcjobs:${params.jobId}:client`,
      confidence: hasCreationEvent ? "SELF_CONSISTENT" : "PARTIAL",
      explanation: "Client address emitted in ArcJobs JobCreated/JobFunded."
    });
  }
  if (workerAddress && payout6 > 0n) {
    roles.push({
      role: "BENEFICIARY",
      address: workerAddress,
      label: "Provider",
      provenance,
      evidenceRef: `arcjobs:${params.jobId}:PaymentReleased`,
      confidence: hasSettlementReceipt ? "VERIFIED" : "PARTIAL",
      explanation: `Received ${formatUsdc6(payout6)} USDC with 0% protocol fee.`
    });
  }
  return {
    protocol: "arcjobs",
    jobId: params.jobId,
    contractVersion: "arcjobs-immutable-v1",
    fundingTxHash: params.fundingReceipt?.transactionHash ?? null,
    settlementTxHash: params.settlementReceipt?.transactionHash ?? null,
    refundTxHash: isRefunded ? params.settlementReceipt?.transactionHash ?? null : null,
    fundingBlock,
    settlementBlock,
    fundingTimestampIso: unixHexToIso(params.fundingTx?.blockTimestamp),
    settlementTimestampIso: unixHexToIso(params.settlementTx?.blockTimestamp),
    recordedCustomer,
    originalFunder: recordedCustomer,
    escrowAddress: contractAddr,
    adapterAddress: null,
    feeRecipient: null,
    workerAddress,
    workerAgentId: null,
    reputationScore: null,
    reputationTag: null,
    grossRewardRaw6: gross6.toString(),
    protocolFeeRaw6: "0",
    workerPayoutRaw6: payout6.toString(),
    refundRaw6: refund6.toString(),
    parkedPayoutRaw6: "0",
    rawTransferSumRaw6: rawSum6.toString(),
    canonicalHopSumRaw6: canonSum6.toString(),
    fundingGasFeeUsdc: null,
    settlementGasFeeUsdc: null,
    payoutRecipients,
    refunds,
    disputes: [],
    roles,
    lifecycle,
    flowEdges,
    coverage: {
      hasCreationEvent,
      hasFundingReceipt,
      hasSettlementReceipt,
      hasProtocolEvents,
      hasRefundReceipt,
      hasDisputeReceipt: false,
      missingEvidence,
      completenessScoreBps: Math.round([hasCreationEvent, hasFundingReceipt, hasSettlementReceipt, hasProtocolEvents].filter(Boolean).length / 4 * 1e4)
    },
    smartAccountExecutorDetected: false,
    isSettled,
    isRefunded,
    isDisputed: false,
    multipleJobsInTx: false,
    explanation,
    uncertaintyNotes,
    ruleVersion: RULE_VERSION_ATTRIBUTION
  };
}

// packages/evidence/dist/index.js
function computeBundleDigest(bundle) {
  const { integrity: _ignored, ...rest } = bundle;
  return sha256Canonical(rest);
}
function isSupportedEvidenceSchemaVersion(v) {
  return v === EVIDENCE_SCHEMA_VERSION || v === EVIDENCE_SCHEMA_VERSION_V1;
}

// packages/verification/src/index.ts
var RawLogSchema = z.object({
  address: z.string(),
  topics: z.array(z.string()),
  data: z.string(),
  blockHash: z.string().optional(),
  blockNumber: z.string(),
  blockTimestamp: z.string().optional(),
  transactionHash: z.string(),
  transactionIndex: z.string(),
  logIndex: z.string(),
  removed: z.boolean().optional()
});
var RawReceiptSchema = z.object({
  type: z.string().optional(),
  status: z.string(),
  transactionHash: z.string(),
  transactionIndex: z.string().optional(),
  blockHash: z.string().optional(),
  blockNumber: z.string(),
  from: z.string(),
  to: z.string().nullable(),
  gasUsed: z.string(),
  effectiveGasPrice: z.string(),
  cumulativeGasUsed: z.string().optional(),
  contractAddress: z.string().nullable().optional(),
  logs: z.array(RawLogSchema)
});
var BundleStructuralSchema = z.object({
  schemaVersion: z.string(),
  id: z.string().min(1),
  subjectType: z.string().min(1),
  subjectId: z.string().min(1),
  network: z.literal("arc-mainnet"),
  chainId: z.number().int(),
  transactions: z.array(
    z.object({
      hash: z.string(),
      role: z.string(),
      blockHash: z.string().nullable().optional(),
      blockNumber: z.number().int().nullable(),
      from: z.string().nullable(),
      to: z.string().nullable(),
      statusSuccess: z.boolean().nullable(),
      logCount: z.number().int().nullable(),
      rawTx: z.record(z.unknown()).nullable().optional(),
      rawReceipt: RawReceiptSchema.nullable().optional()
    })
  ),
  assertions: z.array(
    z.object({
      key: z.string(),
      label: z.string().optional(),
      value: z.string(),
      status: z.string().optional(),
      basis: z.string().optional()
    })
  ).default([]),
  derivedTotals: z.object({
    asset: z.literal("USDC"),
    decimals: z.number().int().optional(),
    grossRewardRaw6: z.string(),
    protocolFeeRaw6: z.string(),
    netPayoutRaw6: z.string(),
    refundRaw6: z.string(),
    rawLogTransferSumRaw6: z.string().optional(),
    canonicalHopSumRaw6: z.string().optional()
  }),
  provenance: z.object({
    kind: z.string(),
    sources: z.array(z.object({ label: z.string(), url: z.string(), observedAtIso: z.string() })).default([])
  }).optional(),
  integrity: z.object({
    algorithm: z.string(),
    digest: z.string(),
    canonicalization: z.string()
  }).optional()
});
var KNOWN_ARC_EMITTERS = /* @__PURE__ */ new Set([
  ARC_CONTRACTS.USDC_ERC20,
  ARC_CONTRACTS.USDC_SYSTEM_EMITTER_7708,
  ARC_CONTRACTS.ARCBOUNTY_ADAPTER,
  ARC_CONTRACTS.ARCBOUNTY_ESCROW,
  ARC_CONTRACTS.ARC_JOBS,
  ARC_CONTRACTS.ERC8004_IDENTITY,
  ARC_CONTRACTS.ERC8004_REPUTATION,
  ARC_CONTRACTS.ERC8004_VALIDATION,
  ARC_CONTRACTS.ENTRYPOINT_V07
]);
function inferProtocolAndJobId(bundle) {
  if (bundle.protocol && bundle.protocolJobId) {
    return { protocol: bundle.protocol.toLowerCase(), jobId: String(bundle.protocolJobId) };
  }
  const sid = String(bundle.subjectId ?? "");
  const m = sid.match(/^([a-z0-9_-]+):(\d+)$/i);
  if (m) return { protocol: m[1].toLowerCase(), jobId: m[2] };
  return { protocol: "unknown", jobId: null };
}
function emptyDimensions() {
  return {
    FILE_INTEGRITY: "UNKNOWN",
    RECEIPT_CONSISTENCY: "UNKNOWN",
    ECONOMIC_CONSISTENCY: "UNKNOWN",
    IDENTITY_CONSISTENCY: "UNKNOWN",
    RECOGNIZED_CONTRACTS: "UNKNOWN",
    SOURCE_AUTHENTICITY: "UNKNOWN",
    LIVE_RPC_CONFIRMATION: "UNKNOWN",
    CRYPTOGRAPHIC_INCLUSION_PROOF: "UNKNOWN",
    EVIDENCE_COMPLETENESS: "UNKNOWN"
  };
}
function aggregateDimension(checks, dim) {
  const dc = checks.filter((c) => c.dimension === dim).map((c) => c.status);
  if (dc.length === 0) return "UNKNOWN";
  if (dc.includes("CONFLICTING")) return "CONFLICTING";
  if (dc.every((s) => s === "VERIFIED")) return "VERIFIED";
  if (dc.every((s) => s === "VERIFIED" || s === "SELF_CONSISTENT")) return "SELF_CONSISTENT";
  if (dc.some((s) => s === "VERIFIED" || s === "SELF_CONSISTENT" || s === "PARTIAL")) return "PARTIAL";
  return "UNKNOWN";
}
function computeOverallStatus(dims, mode) {
  const conflictCritical = [
    "FILE_INTEGRITY",
    "RECEIPT_CONSISTENCY",
    "ECONOMIC_CONSISTENCY",
    "IDENTITY_CONSISTENCY",
    "RECOGNIZED_CONTRACTS",
    "SOURCE_AUTHENTICITY",
    "LIVE_RPC_CONFIRMATION"
  ];
  for (const d of conflictCritical) {
    if (dims[d] === "CONFLICTING") return "CONFLICTING";
  }
  if (dims.EVIDENCE_COMPLETENESS === "PARTIAL" || dims.EVIDENCE_COMPLETENESS === "UNKNOWN") {
    if (dims.ECONOMIC_CONSISTENCY === "VERIFIED" || dims.ECONOMIC_CONSISTENCY === "SELF_CONSISTENT" || dims.ECONOMIC_CONSISTENCY === "PARTIAL" || dims.RECEIPT_CONSISTENCY === "VERIFIED") {
      return "PARTIAL";
    }
    return "UNKNOWN";
  }
  const coreConsistent = [
    dims.FILE_INTEGRITY,
    dims.RECEIPT_CONSISTENCY,
    dims.ECONOMIC_CONSISTENCY,
    dims.IDENTITY_CONSISTENCY,
    dims.EVIDENCE_COMPLETENESS
  ].every((s) => s === "VERIFIED" || s === "SELF_CONSISTENT");
  if (mode === "OFFLINE") {
    if (coreConsistent) return "SELF_CONSISTENT";
    if (Object.values(dims).some((s) => s === "VERIFIED" || s === "SELF_CONSISTENT" || s === "PARTIAL")) {
      return "PARTIAL";
    }
    return "UNKNOWN";
  }
  if (dims.LIVE_RPC_CONFIRMATION !== "VERIFIED" || dims.SOURCE_AUTHENTICITY !== "VERIFIED") {
    if (dims.ECONOMIC_CONSISTENCY === "VERIFIED" || dims.ECONOMIC_CONSISTENCY === "SELF_CONSISTENT" || dims.ECONOMIC_CONSISTENCY === "PARTIAL" || dims.RECEIPT_CONSISTENCY === "VERIFIED") {
      return "PARTIAL";
    }
    return "UNKNOWN";
  }
  if (coreConsistent) {
    return "VERIFIED";
  }
  if (Object.values(dims).some((s) => s === "VERIFIED" || s === "SELF_CONSISTENT" || s === "PARTIAL")) return "PARTIAL";
  return "UNKNOWN";
}
function computeAssuranceLevel(overallStatus, dims, mode, hasReceipts) {
  if (overallStatus === "CONFLICTING") return "CONFLICTING_EVIDENCE";
  if (mode === "ONLINE_RPC" && dims.LIVE_RPC_CONFIRMATION === "VERIFIED" && dims.SOURCE_AUTHENTICITY === "VERIFIED" && dims.ECONOMIC_CONSISTENCY === "VERIFIED" && overallStatus === "VERIFIED") {
    return "LIVE_RPC_CONFIRMED";
  }
  if (hasReceipts && dims.RECEIPT_CONSISTENCY === "VERIFIED" && dims.ECONOMIC_CONSISTENCY === "VERIFIED") {
    return "SELF_CONSISTENT_OFFLINE";
  }
  if (dims.FILE_INTEGRITY === "VERIFIED" || dims.ECONOMIC_CONSISTENCY === "PARTIAL") {
    return "INTERNAL_MATH_ONLY";
  }
  return "NONE";
}
function compareMonetary(field, claimed, reconstructed, comparisons, checks) {
  const claimedStr = claimed ?? null;
  if (claimedStr === null) return;
  const ok = BigInt(claimedStr) === BigInt(reconstructed);
  comparisons.push({
    field,
    claimed: claimedStr,
    reconstructed,
    status: ok ? "VERIFIED" : "CONFLICTING",
    detail: ok ? `Matches reconstructed receipt value: ${formatUsdc6(reconstructed)} USDC (${reconstructed} raw6).` : `CONTRADICTS RECEIPT: bundle claims ${formatUsdc6(claimedStr)} USDC (${claimedStr} raw6), but receipts reconstruct ${formatUsdc6(reconstructed)} USDC (${reconstructed} raw6).`
  });
  checks.push({
    check: `reconcile_${field}`,
    layer: 9,
    dimension: "ECONOMIC_CONSISTENCY",
    status: ok ? "VERIFIED" : "CONFLICTING",
    detail: ok ? `${field} matches receipt reconstruction (${formatUsdc6(reconstructed)} USDC).` : `ECONOMIC MISMATCH on ${field}: claimed ${claimedStr}, reconstructed ${reconstructed}.`
  });
}
function compareIdentity(field, claimed, reconstructed, comparisons, checks) {
  if (claimed === null || claimed === "") return;
  if (reconstructed === null || reconstructed === "") {
    comparisons.push({
      field,
      claimed,
      reconstructed: null,
      status: "UNKNOWN",
      detail: `Bundle asserts ${field}=${claimed}, but available receipts do not independently establish it.`
    });
    return;
  }
  const cNorm = normalizeAddress(claimed);
  const rNorm = normalizeAddress(reconstructed);
  const ok = cNorm === rNorm;
  comparisons.push({
    field,
    claimed: cNorm,
    reconstructed: rNorm,
    status: ok ? "VERIFIED" : "CONFLICTING",
    detail: ok ? `Matches receipt-reconstructed ${field}: ${rNorm}.` : `IDENTITY MISMATCH on ${field}: claimed ${cNorm}, reconstructed ${rNorm}.`
  });
  checks.push({
    check: `identity_${field}`,
    layer: 10,
    dimension: "IDENTITY_CONSISTENCY",
    status: ok ? "VERIFIED" : "CONFLICTING",
    detail: ok ? `${field} confirmed against protocol event/transfer evidence.` : `IDENTITY CONTRADICTION on ${field}: claimed ${cNorm}, reconstructed ${rNorm}.`
  });
}
function reconstructFromReceiptSet(params) {
  if (!params.jobId) return null;
  if (params.protocol === "arcbounty") {
    return reconstructArcBountyFromReceipts({
      jobId: params.jobId,
      expectedAdapterAddress: params.expectedContract ?? ARC_CONTRACTS.ARCBOUNTY_ADAPTER,
      expectedEscrowAddress: params.expectedEscrow ?? ARC_CONTRACTS.ARCBOUNTY_ESCROW,
      fundingTx: params.fundingTx,
      fundingReceipt: params.fundingReceipt,
      settlementTx: params.settlementTx,
      settlementReceipt: params.settlementReceipt,
      extraReceipts: params.extraReceipts,
      provenance: params.provenance
    });
  }
  if (params.protocol === "arcjobs") {
    return reconstructArcJobsFromReceipts({
      jobId: params.jobId,
      expectedContract: params.expectedContract ?? ARC_CONTRACTS.ARC_JOBS,
      fundingTx: params.fundingTx,
      fundingReceipt: params.fundingReceipt,
      settlementTx: params.settlementTx,
      settlementReceipt: params.settlementReceipt,
      provenance: params.provenance
    });
  }
  return null;
}
function runSemanticReconciliation(params) {
  const { bundle, checks, comparisons, limitations } = params;
  const { protocol, jobId } = inferProtocolAndJobId(bundle);
  const dt = bundle.derivedTotals;
  const hasAnyReceipt = Boolean(params.fundingReceipt || params.settlementReceipt || (params.extraReceipts?.length ?? 0) > 0);
  if (!hasAnyReceipt) {
    checks.push({
      check: "economic_reconstruction",
      layer: 7,
      dimension: "ECONOMIC_CONSISTENCY",
      status: "UNKNOWN",
      detail: "No raw receipts available; cannot independently reconstruct economic totals from blockchain events."
    });
    limitations.push("Economic amounts could not be independently verified because no transaction receipts were provided.");
    return { attr: null, reconstructedTotals: null, reconstructedIdentity: null };
  }
  const allReceipts = [params.fundingReceipt, params.settlementReceipt, ...params.extraReceipts ?? []].filter(
    (r) => Boolean(r)
  );
  const allLogs = allReceipts.flatMap((r) => r.logs.filter((lg) => !lg.removed));
  let unknownEmitterCount = 0;
  for (const lg of allLogs) {
    if (!KNOWN_ARC_EMITTERS.has(normalizeAddress(lg.address))) {
      unknownEmitterCount += 1;
    }
  }
  checks.push({
    check: "recognized_contract_addresses",
    layer: 5,
    dimension: "RECOGNIZED_CONTRACTS",
    status: allLogs.length === 0 ? "UNKNOWN" : unknownEmitterCount === 0 ? "VERIFIED" : "PARTIAL",
    detail: allLogs.length === 0 ? "No contract event logs present in receipts to compare against the known Arc contract registry." : unknownEmitterCount === 0 ? "All event emitters match known Arc/protocol contract registry addresses. Note: recognized addresses alone do NOT authenticate source evidence." : `${unknownEmitterCount} log(s) came from emitters outside the core recognized contract registry.`
  });
  const attr = reconstructFromReceiptSet({
    protocol,
    jobId,
    expectedContract: bundle.expectedContract,
    expectedEscrow: bundle.expectedEscrow,
    fundingTx: params.fundingTx,
    fundingReceipt: params.fundingReceipt,
    settlementTx: params.settlementTx,
    settlementReceipt: params.settlementReceipt,
    extraReceipts: params.extraReceipts,
    provenance: params.provenance
  });
  if (!attr) {
    const normList = allReceipts.map((r) => normalizeTransactionLogs(r, ARC_MAINNET_CHAIN_ID));
    const canonSum = normList.reduce((a, n) => a + BigInt(n.canonicalSumRaw6), 0n);
    const rawSum = normList.reduce((a, n) => a + BigInt(n.naiveSumRaw6), 0n);
    checks.push({
      check: "generic_movement_reconstruction",
      layer: 7,
      dimension: "ECONOMIC_CONSISTENCY",
      status: "UNKNOWN",
      detail: `Protocol decoder unavailable for "${protocol}". Observed ${normList.reduce((a, n) => a + n.movements.length, 0)} canonical USDC movement(s) (raw sum ${formatUsdc6(rawSum)}, canonical sum ${formatUsdc6(canonSum)} USDC) across ${allReceipts.length} receipt(s); protocol-level settlement cannot be classified.`
    });
    limitations.push(`No verified protocol adapter exists for "${protocol}"; raw receipt presence does not prove protocol settlement semantics.`);
    return {
      attr: null,
      reconstructedTotals: null,
      reconstructedIdentity: null
    };
  }
  const reconstructedTotals = {
    asset: "USDC",
    grossRewardRaw6: attr.grossRewardRaw6,
    protocolFeeRaw6: attr.protocolFeeRaw6,
    netPayoutRaw6: attr.workerPayoutRaw6,
    refundRaw6: attr.refundRaw6,
    rawLogTransferSumRaw6: attr.rawTransferSumRaw6,
    canonicalHopSumRaw6: attr.canonicalHopSumRaw6
  };
  if (attr.coverage.hasProtocolEvents) {
    compareMonetary("grossRewardRaw6", dt.grossRewardRaw6, attr.grossRewardRaw6, comparisons, checks);
    if (attr.coverage.hasSettlementReceipt || attr.coverage.hasRefundReceipt) {
      compareMonetary("protocolFeeRaw6", dt.protocolFeeRaw6, attr.protocolFeeRaw6, comparisons, checks);
      compareMonetary("netPayoutRaw6", dt.netPayoutRaw6, attr.workerPayoutRaw6, comparisons, checks);
      compareMonetary("refundRaw6", dt.refundRaw6, attr.refundRaw6, comparisons, checks);
    } else {
      checks.push({
        check: "settlement_reconstruction_incomplete",
        layer: 9,
        dimension: "ECONOMIC_CONSISTENCY",
        status: "PARTIAL",
        detail: "Funding receipt decoded, but settlement/refund receipt is missing; fee, net payout, and refund cannot be independently verified."
      });
    }
    if (dt.rawLogTransferSumRaw6 && attr.coverage.hasSettlementReceipt) {
      compareMonetary("rawLogTransferSumRaw6", dt.rawLogTransferSumRaw6, attr.rawTransferSumRaw6, comparisons, checks);
    }
    if (dt.canonicalHopSumRaw6 && attr.coverage.hasSettlementReceipt) {
      compareMonetary("canonicalHopSumRaw6", dt.canonicalHopSumRaw6, attr.canonicalHopSumRaw6, comparisons, checks);
    }
  } else {
    checks.push({
      check: "protocol_events_missing",
      layer: 6,
      dimension: "ECONOMIC_CONSISTENCY",
      status: "CONFLICTING",
      detail: `Receipts contained NO matching ${protocol} events for job #${jobId}. Cannot support claimed settlement totals.`
    });
  }
  const assertionMap = /* @__PURE__ */ new Map();
  for (const a of bundle.assertions ?? []) assertionMap.set(a.key, a.value);
  const claimedCustomer = assertionMap.get("recorded_customer") ?? null;
  if (claimedCustomer) {
    compareIdentity("recorded_customer", claimedCustomer, attr.recordedCustomer, comparisons, checks);
  }
  const claimedWorker = assertionMap.get("assigned_worker") ?? assertionMap.get("worker_address") ?? null;
  if (claimedWorker) {
    compareIdentity("assigned_worker", claimedWorker, attr.workerAddress, comparisons, checks);
  }
  const claimedFeeRecipient = assertionMap.get("fee_recipient") ?? null;
  if (claimedFeeRecipient) {
    compareIdentity("fee_recipient", claimedFeeRecipient, attr.feeRecipient, comparisons, checks);
  }
  const claimedAgentId = assertionMap.get("worker_agent_id");
  if (claimedAgentId !== void 0 && attr.coverage.hasSettlementReceipt) {
    const reconstructedAgent = attr.workerAgentId !== null ? String(attr.workerAgentId) : "NONE (wallet-only)";
    const normClaimed = /^\d+$/.test(claimedAgentId.trim()) ? claimedAgentId.trim() : claimedAgentId.startsWith("NONE") ? "NONE (wallet-only)" : claimedAgentId;
    const ok = normClaimed === reconstructedAgent;
    comparisons.push({
      field: "worker_agent_id",
      claimed: claimedAgentId,
      reconstructed: reconstructedAgent,
      status: ok ? "VERIFIED" : "CONFLICTING",
      detail: ok ? `Matches BountyCompleted event agentId (${reconstructedAgent}).` : `AGENT ID MISMATCH: bundle claims "${claimedAgentId}", receipt reconstructed "${reconstructedAgent}".`
    });
    checks.push({
      check: "identity_worker_agent_id",
      layer: 10,
      dimension: "IDENTITY_CONSISTENCY",
      status: ok ? "VERIFIED" : "CONFLICTING",
      detail: ok ? `Agent ID verified (${reconstructedAgent}).` : `Agent ID mismatch: claimed ${claimedAgentId}, reconstructed ${reconstructedAgent}.`
    });
  }
  if (!checks.some((c) => c.dimension === "IDENTITY_CONSISTENCY")) {
    checks.push({
      check: "identity_baseline",
      layer: 10,
      dimension: "IDENTITY_CONSISTENCY",
      status: attr.recordedCustomer && attr.workerAddress ? "VERIFIED" : "PARTIAL",
      detail: `Reconstructed customer=${attr.recordedCustomer ?? "unknown"}, worker=${attr.workerAddress ?? "unknown"}, agentId=${attr.workerAgentId ?? "none"}.`
    });
  }
  return {
    attr,
    reconstructedTotals,
    reconstructedIdentity: {
      recordedCustomer: attr.recordedCustomer,
      originalFunder: attr.originalFunder,
      workerAddress: attr.workerAddress,
      workerAgentId: attr.workerAgentId,
      feeRecipient: attr.feeRecipient,
      escrowAddress: attr.escrowAddress,
      adapterAddress: attr.adapterAddress
    }
  };
}
function verifyEvidenceBundleOffline(input) {
  const checkedAtIso = (/* @__PURE__ */ new Date()).toISOString();
  const checks = [];
  const comparisons = [];
  const limitations = [
    "Offline verification checks schema, SHA-256 integrity, receipt consistency, and independent economic reconstruction from embedded evidence. It returns SELF_CONSISTENT (never VERIFIED) because independent blockchain source authenticity is NOT established offline.",
    "Recognized contract emitter addresses and user-declared provenance metadata do NOT establish source authenticity.",
    "Cryptographic Merkle receipt-trie inclusion proofs are NOT implemented (merkleInclusionProved: false)."
  ];
  const emptyCoverage = {
    hasFundingReceipt: false,
    hasSettlementReceipt: false,
    hasProtocolEvents: false,
    embeddedReceiptCount: 0,
    declaredTransactionCount: 0,
    missingEvidence: ["valid_bundle"]
  };
  const parsed = BundleStructuralSchema.safeParse(input);
  if (!parsed.success) {
    checks.push({
      check: "structural_schema",
      layer: 1,
      dimension: "FILE_INTEGRITY",
      status: "CONFLICTING",
      detail: `Schema validation failed: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`
    });
    const dimensions2 = emptyDimensions();
    dimensions2.FILE_INTEGRITY = "CONFLICTING";
    return {
      overallStatus: "CONFLICTING",
      assuranceLevel: "CONFLICTING_EVIDENCE",
      trustModel: "UNAUTHENTICATED_OFFLINE",
      independentSourceAuthenticated: false,
      recognizedContractAddressesOnly: false,
      ruleVersion: RULE_VERSION_VERIFICATION,
      mode: "OFFLINE",
      rpcUrl: null,
      checkedAtIso,
      bundleId: null,
      expectedDigest: null,
      computedDigest: null,
      lifecycleState: "UNKNOWN",
      evidenceCompleteness: "MISSING_EVIDENCE",
      accountingBreakdown: null,
      dimensions: dimensions2,
      comparisons,
      reconstructedTotals: null,
      reconstructedIdentity: null,
      coverage: emptyCoverage,
      checks,
      limitations,
      merkleInclusionProved: false
    };
  }
  const b = input;
  if (isSupportedEvidenceSchemaVersion(b.schemaVersion) && b.chainId === ARC_MAINNET_CHAIN_ID) {
    checks.push({
      check: "schema_version",
      layer: 1,
      dimension: "FILE_INTEGRITY",
      status: "VERIFIED",
      detail: `Supported schema ${b.schemaVersion} (latest: ${EVIDENCE_SCHEMA_VERSION}; backward-compat: ${EVIDENCE_SCHEMA_VERSION_V1}).`
    });
    checks.push({
      check: "chain_identity",
      layer: 3,
      dimension: "FILE_INTEGRITY",
      status: "VERIFIED",
      detail: `Bundle header declares Arc Mainnet chainId ${b.chainId} (header declaration only \u2014 confirm live via RPC).`
    });
  } else {
    checks.push({
      check: "schema_version",
      layer: 1,
      dimension: "FILE_INTEGRITY",
      status: "CONFLICTING",
      detail: `Unsupported schemaVersion (${String(b.schemaVersion)}) or chainId (${String(b.chainId)}). Expected Arc Mainnet (${ARC_MAINNET_CHAIN_ID}).`
    });
  }
  const expectedDigest = b.integrity?.digest ?? null;
  let computedDigest = null;
  if (!expectedDigest) {
    checks.push({
      check: "integrity_digest",
      layer: 2,
      dimension: "FILE_INTEGRITY",
      status: "UNKNOWN",
      detail: "Evidence bundle lacks integrity.digest; file integrity cannot be confirmed."
    });
  } else {
    computedDigest = computeBundleDigest(b);
    const matches = computedDigest === expectedDigest;
    checks.push({
      check: "integrity_digest",
      layer: 2,
      dimension: "FILE_INTEGRITY",
      status: matches ? "VERIFIED" : "CONFLICTING",
      detail: matches ? `SHA-256 canonical digest matches (${computedDigest.slice(0, 16)}\u2026). Note: checksum proves file integrity ONLY, not semantic truth.` : `FILE TAMPER DETECTED: expected digest ${expectedDigest.slice(0, 16)}\u2026, computed ${computedDigest.slice(0, 16)}\u2026.`
    });
  }
  const txs = Array.isArray(b.transactions) ? b.transactions : [];
  const hasClosingTxDeclared = txs.some((t) => t.role === "SETTLEMENT" || t.role === "REFUND");
  const hasFundingTxDeclared = txs.some((t) => t.role === "FUNDING");
  const hasClosingReceipt = txs.some((t) => (t.role === "SETTLEMENT" || t.role === "REFUND") && Boolean(t.rawReceipt));
  const { protocol: declaredProtocol } = inferProtocolAndJobId(b);
  const isSupportedProtocol = declaredProtocol === "arcbounty" || declaredProtocol === "arcjobs";
  const dt = b.derivedTotals;
  let declaredGross = 0n;
  let declaredFee = 0n;
  let declaredNet = 0n;
  let declaredRefund = 0n;
  let parsedMonetaryOk = false;
  try {
    declaredGross = BigInt(dt.grossRewardRaw6);
    declaredFee = BigInt(dt.protocolFeeRaw6);
    declaredNet = BigInt(dt.netPayoutRaw6);
    declaredRefund = BigInt(dt.refundRaw6);
    parsedMonetaryOk = true;
    const hasExplicitClosingAmounts = declaredFee > 0n || declaredNet > 0n || declaredRefund > 0n;
    const isClosedClaim = isSupportedProtocol && hasClosingReceipt || hasExplicitClosingAmounts;
    if (declaredGross < 0n || declaredFee < 0n || declaredNet < 0n || declaredRefund < 0n) {
      checks.push({
        check: "monetary_invariant",
        layer: 9,
        dimension: "ECONOMIC_CONSISTENCY",
        status: "CONFLICTING",
        detail: "Monetary totals contain negative values."
      });
    } else if (declaredGross === 0n && declaredFee === 0n && declaredNet === 0n && declaredRefund === 0n) {
      checks.push({
        check: "monetary_invariant",
        layer: 9,
        dimension: "ECONOMIC_CONSISTENCY",
        status: isSupportedProtocol && txs.some((t) => t.rawReceipt) ? "PARTIAL" : "UNKNOWN",
        detail: "All declared monetary totals are 0 USDC (unpaid, open, or insufficient evidence)."
      });
    } else if (!isClosedClaim && declaredGross > 0n) {
      if (!isSupportedProtocol && !hasClosingReceipt) {
        checks.push({
          check: "monetary_invariant",
          layer: 9,
          dimension: "ECONOMIC_CONSISTENCY",
          status: "UNKNOWN",
          detail: `Unsupported protocol "${declaredProtocol}" with no closing settlement/refund receipt evidence (declared gross ${formatUsdc6(declaredGross)} USDC). Missing evidence is NOT treated as zero payout or contradiction.`
        });
      } else if (hasFundingTxDeclared || txs.some((t) => t.role === "FUNDING" && t.rawReceipt)) {
        checks.push({
          check: "monetary_invariant",
          layer: 9,
          dimension: "ECONOMIC_CONSISTENCY",
          status: "PARTIAL",
          detail: `Open/funded lifecycle observed (${formatUsdc6(declaredGross)} USDC funding); settlement/refund evidence not yet observed. Unobserved balance: ${formatUsdc6(declaredGross)} USDC. Closing equation gross == fee + net + refund applies only when closing evidence exists.`
        });
      } else {
        checks.push({
          check: "monetary_invariant",
          layer: 9,
          dimension: "ECONOMIC_CONSISTENCY",
          status: "UNKNOWN",
          detail: `Declared gross ${formatUsdc6(declaredGross)} USDC without funding or closing receipt evidence; cannot apply closing settlement invariant.`
        });
      }
    } else if (declaredGross === declaredFee + declaredNet + declaredRefund) {
      checks.push({
        check: "monetary_invariant",
        layer: 9,
        dimension: "ECONOMIC_CONSISTENCY",
        status: "VERIFIED",
        detail: `Internal BigInt balance holds: ${formatUsdc6(declaredGross)} = ${formatUsdc6(declaredFee)} + ${formatUsdc6(declaredNet)} + ${formatUsdc6(declaredRefund)} USDC (must ALSO match receipts).`
      });
    } else {
      checks.push({
        check: "monetary_invariant",
        layer: 9,
        dimension: "ECONOMIC_CONSISTENCY",
        status: "CONFLICTING",
        detail: `Internal accounting mismatch: gross (${formatUsdc6(declaredGross)}) != fee (${formatUsdc6(declaredFee)}) + net (${formatUsdc6(declaredNet)}) + refund (${formatUsdc6(declaredRefund)}).`
      });
    }
  } catch (err) {
    checks.push({
      check: "monetary_invariant",
      layer: 9,
      dimension: "ECONOMIC_CONSISTENCY",
      status: "CONFLICTING",
      detail: `Invalid integer monetary string: ${err instanceof Error ? err.message : String(err)}`
    });
  }
  let fundingTx = null;
  let fundingReceipt = null;
  let settlementTx = null;
  let settlementReceipt = null;
  const extraReceipts = [];
  let embeddedReceiptCount = 0;
  for (const tx of txs) {
    if (!tx.rawReceipt) continue;
    embeddedReceiptCount += 1;
    const rc = tx.rawReceipt;
    const hashOk = normalizeAddress(rc.transactionHash) === normalizeAddress(tx.hash);
    const blockOk = tx.blockNumber === null || Number(BigInt(rc.blockNumber)) === tx.blockNumber;
    const blockHashOk = !tx.blockHash || !rc.blockHash || normalizeAddress(tx.blockHash) === normalizeAddress(rc.blockHash);
    const fromOk = !tx.from || normalizeAddress(rc.from) === normalizeAddress(tx.from);
    const toOk = tx.to === null || normalizeAddress(rc.to) === normalizeAddress(tx.to);
    const logsOk = tx.logCount === null || rc.logs.length === tx.logCount;
    const norm = normalizeTransactionLogs(rc, ARC_MAINNET_CHAIN_ID);
    if (!hashOk || !blockOk || !blockHashOk || !fromOk || !toOk || !logsOk) {
      checks.push({
        check: `receipt_consistency_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "RECEIPT_CONSISTENCY",
        status: "CONFLICTING",
        detail: `Receipt metadata mismatch on ${tx.role} tx ${tx.hash.slice(0, 12)}\u2026 (hash=${hashOk}, block=${blockOk}, blockHash=${blockHashOk}, from=${fromOk}, to=${toOk}, logs=${logsOk}).`
      });
    } else if (!norm.statusSuccess) {
      checks.push({
        check: `receipt_status_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "RECEIPT_CONSISTENCY",
        status: "CONFLICTING",
        detail: `Transaction ${tx.hash.slice(0, 12)}\u2026 reverted on-chain (status != 0x1).`
      });
    } else {
      checks.push({
        check: `receipt_consistency_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "RECEIPT_CONSISTENCY",
        status: "VERIFIED",
        detail: `Embedded ${tx.role} receipt consistent (${rc.logs.length} logs, ${norm.matchedDuplicatePairs} EIP-7708 pair(s) collapsed, gas ${norm.gasFeeFormattedUsdc} USDC).`
      });
    }
    if (tx.role === "FUNDING") {
      fundingTx = tx.rawTx ?? null;
      fundingReceipt = rc;
    } else if (tx.role === "SETTLEMENT") {
      settlementTx = tx.rawTx ?? null;
      settlementReceipt = rc;
    } else {
      extraReceipts.push(rc);
    }
  }
  const { attr, reconstructedTotals, reconstructedIdentity } = runSemanticReconciliation({
    bundle: b,
    fundingTx,
    fundingReceipt,
    settlementTx,
    settlementReceipt,
    extraReceipts,
    provenance: b.provenance?.kind === "LIVE_RPC" ? "LIVE_RPC" : "ARCHIVED_RPC_FIXTURE",
    checks,
    comparisons,
    limitations
  });
  const missingEvidence = [];
  if (!fundingReceipt) missingEvidence.push("funding_receipt");
  if (!settlementReceipt) missingEvidence.push("settlement_receipt");
  if (embeddedReceiptCount === 0) missingEvidence.push("embedded_receipts");
  const hasProtocolEvents = attr?.coverage.hasProtocolEvents ?? false;
  if (embeddedReceiptCount > 0 && !hasProtocolEvents) missingEvidence.push("protocol_lifecycle_events");
  const coverage = {
    hasFundingReceipt: Boolean(fundingReceipt),
    hasSettlementReceipt: Boolean(settlementReceipt),
    hasProtocolEvents,
    embeddedReceiptCount,
    declaredTransactionCount: txs.length,
    missingEvidence
  };
  checks.push({
    check: "evidence_completeness",
    layer: 12,
    dimension: "EVIDENCE_COMPLETENESS",
    status: fundingReceipt && settlementReceipt && hasProtocolEvents ? "VERIFIED" : embeddedReceiptCount > 0 ? "PARTIAL" : "UNKNOWN",
    detail: missingEvidence.length === 0 ? "Complete funding + settlement receipts and protocol lifecycle events embedded." : `Missing evidence: ${missingEvidence.join(", ")}.`
  });
  const KNOWN_PROVENANCE_KINDS = /* @__PURE__ */ new Set([
    "LIVE_RPC",
    "ARCHIVED_RPC_FIXTURE",
    "PROTOCOL_API",
    "CONTRACT_STATE",
    "INFERRED",
    "UNVERIFIED"
  ]);
  if (b.provenance?.kind) {
    const validKind = KNOWN_PROVENANCE_KINDS.has(b.provenance.kind);
    const invalidSourceUrls = (b.provenance.sources ?? []).filter(
      (s) => !/^https?:\/\/\S+$/i.test(String(s.url ?? ""))
    );
    checks.push({
      check: "provenance_disclosure",
      layer: 5,
      dimension: "SOURCE_AUTHENTICITY",
      status: "UNKNOWN",
      detail: !validKind ? `Unrecognized user-declared provenance kind "${b.provenance.kind}". Declared metadata is unauthenticated and cannot establish source authenticity.` : invalidSourceUrls.length > 0 ? `Declared provenance "${b.provenance.kind}" contains ${invalidSourceUrls.length} malformed source URL(s). Declared metadata is unauthenticated.` : `Declared provenance "${b.provenance.kind}" (${b.provenance.sources?.length ?? 0} source reference(s)) is unauthenticated metadata. Independent source confirmation requires an approved live RPC check.`
    });
    if (!validKind || invalidSourceUrls.length > 0) {
      limitations.push("Bundle provenance metadata is malformed or unrecognized; treated strictly as unauthenticated.");
    } else if (b.provenance.kind === "ARCHIVED_RPC_FIXTURE") {
      limitations.push("Provenance declares an archived RPC fixture; run online verification against an approved archive-capable RPC provider for independent confirmation.");
    } else if (b.provenance.kind === "LIVE_RPC") {
      limitations.push('Bundle declares provenance.kind="LIVE_RPC", but offline mode cannot authenticate that declaration. Re-verify online against an approved Arc RPC.');
    }
  } else {
    checks.push({
      check: "provenance_disclosure",
      layer: 5,
      dimension: "SOURCE_AUTHENTICITY",
      status: "UNKNOWN",
      detail: "No provenance metadata declared. Source authenticity is UNKNOWN offline."
    });
  }
  checks.push({
    check: "live_rpc_confirmation",
    layer: 4,
    dimension: "LIVE_RPC_CONFIRMATION",
    status: "UNKNOWN",
    detail: "Skipped in offline mode. No live Arc Mainnet RPC query performed."
  });
  checks.push({
    check: "cryptographic_inclusion_proof",
    layer: 13,
    dimension: "CRYPTOGRAPHIC_INCLUSION_PROOF",
    status: "UNKNOWN",
    detail: "Receipt-trie Merkle inclusion proofs against finalized state roots are not implemented (merkleInclusionProved: false)."
  });
  const dimensions = {
    FILE_INTEGRITY: checks.find((c) => c.check === "integrity_digest")?.status === "UNKNOWN" && aggregateDimension(checks, "FILE_INTEGRITY") !== "CONFLICTING" ? "UNKNOWN" : aggregateDimension(checks, "FILE_INTEGRITY"),
    RECEIPT_CONSISTENCY: aggregateDimension(checks, "RECEIPT_CONSISTENCY"),
    ECONOMIC_CONSISTENCY: aggregateDimension(checks, "ECONOMIC_CONSISTENCY"),
    IDENTITY_CONSISTENCY: aggregateDimension(checks, "IDENTITY_CONSISTENCY"),
    RECOGNIZED_CONTRACTS: aggregateDimension(checks, "RECOGNIZED_CONTRACTS"),
    SOURCE_AUTHENTICITY: "UNKNOWN",
    LIVE_RPC_CONFIRMATION: "UNKNOWN",
    CRYPTOGRAPHIC_INCLUSION_PROOF: "UNKNOWN",
    EVIDENCE_COMPLETENESS: aggregateDimension(checks, "EVIDENCE_COMPLETENESS")
  };
  const overallStatus = computeOverallStatus(dimensions, "OFFLINE");
  const assuranceLevel = computeAssuranceLevel(overallStatus, dimensions, "OFFLINE", embeddedReceiptCount > 0);
  let lifecycleState = "UNKNOWN";
  if (attr) {
    const netN = BigInt(attr.workerPayoutRaw6);
    const refN = BigInt(attr.refundRaw6);
    if (attr.isDisputed) lifecycleState = "DISPUTED";
    else if (attr.isSettled && netN > 0n && refN > 0n) lifecycleState = "PARTIALLY_REFUNDED";
    else if (attr.isSettled && netN > 0n) lifecycleState = "SETTLED";
    else if (attr.isRefunded) lifecycleState = "REFUNDED";
    else if (attr.coverage.hasFundingReceipt || attr.coverage.hasCreationEvent) lifecycleState = "FUNDED";
    else if (hasClosingTxDeclared) lifecycleState = "SETTLED";
    else if (hasFundingTxDeclared) lifecycleState = "FUNDED";
  } else if (hasClosingReceipt) {
    lifecycleState = "SETTLED";
  } else if (fundingReceipt || hasFundingTxDeclared) {
    lifecycleState = "FUNDED";
  }
  const evidenceCompleteness = fundingReceipt && settlementReceipt && hasProtocolEvents ? "COMPLETE" : fundingReceipt && !settlementReceipt && !hasClosingReceipt ? "FUNDING_ONLY" : embeddedReceiptCount > 0 ? "PARTIAL_EVIDENCE" : "MISSING_EVIDENCE";
  const accountingBreakdown = reconstructedTotals ? (() => {
    const hasSettleOrRefund = Boolean(attr?.coverage.hasSettlementReceipt || attr?.coverage.hasRefundReceipt || hasClosingReceipt);
    const obsGross = BigInt(reconstructedTotals.grossRewardRaw6);
    const obsFee = hasSettleOrRefund ? BigInt(reconstructedTotals.protocolFeeRaw6) : 0n;
    const obsNet = hasSettleOrRefund ? BigInt(reconstructedTotals.netPayoutRaw6) : 0n;
    const obsRef = hasSettleOrRefund ? BigInt(reconstructedTotals.refundRaw6) : 0n;
    const rem = obsGross - obsFee - obsNet - obsRef;
    return {
      asset: "USDC",
      observedFundingRaw6: attr?.coverage.hasFundingReceipt || attr?.coverage.hasCreationEvent ? reconstructedTotals.grossRewardRaw6 : null,
      observedGrossObligationRaw6: reconstructedTotals.grossRewardRaw6,
      confirmedPayoutRaw6: hasSettleOrRefund ? reconstructedTotals.netPayoutRaw6 : null,
      confirmedFeesRaw6: hasSettleOrRefund ? reconstructedTotals.protocolFeeRaw6 : null,
      confirmedRefundsRaw6: hasSettleOrRefund ? reconstructedTotals.refundRaw6 : null,
      confirmedOutstandingEscrowRaw6: null,
      unobservedBalanceRaw6: !hasSettleOrRefund && rem > 0n ? rem.toString() : hasSettleOrRefund && rem !== 0n ? rem.toString() : "0"
    };
  })() : parsedMonetaryOk ? {
    asset: "USDC",
    observedFundingRaw6: hasFundingTxDeclared ? declaredGross.toString() : null,
    observedGrossObligationRaw6: declaredGross.toString(),
    confirmedPayoutRaw6: null,
    confirmedFeesRaw6: null,
    confirmedRefundsRaw6: null,
    confirmedOutstandingEscrowRaw6: null,
    unobservedBalanceRaw6: declaredGross > 0n && !hasClosingReceipt ? declaredGross.toString() : null
  } : null;
  return {
    overallStatus,
    assuranceLevel,
    trustModel: "UNAUTHENTICATED_OFFLINE",
    independentSourceAuthenticated: false,
    recognizedContractAddressesOnly: dimensions.RECOGNIZED_CONTRACTS === "VERIFIED",
    ruleVersion: RULE_VERSION_VERIFICATION,
    mode: "OFFLINE",
    rpcUrl: null,
    checkedAtIso,
    bundleId: b.id ?? null,
    expectedDigest,
    computedDigest,
    lifecycleState,
    evidenceCompleteness,
    accountingBreakdown,
    dimensions,
    comparisons,
    reconstructedTotals,
    reconstructedIdentity,
    coverage,
    checks,
    limitations,
    merkleInclusionProved: false
  };
}
function compareLogsStrictly(embeddedLogs, liveLogs) {
  const mismatches = [];
  if (embeddedLogs.length !== liveLogs.length) {
    mismatches.push(`logCount mismatch: embedded=${embeddedLogs.length}, live=${liveLogs.length}`);
    return { match: false, mismatches };
  }
  const sortByIndex = (arr) => [...arr].sort((a, b) => Number(BigInt(a.logIndex || "0x0")) - Number(BigInt(b.logIndex || "0x0")));
  const eSorted = sortByIndex(embeddedLogs);
  const lSorted = sortByIndex(liveLogs);
  for (let i = 0; i < eSorted.length; i++) {
    const e = eSorted[i];
    const l = lSorted[i];
    if (normalizeAddress(e.address) !== normalizeAddress(l.address)) {
      mismatches.push(`log[${i}] emitter mismatch: embedded=${normalizeAddress(e.address)}, live=${normalizeAddress(l.address)}`);
    }
    if (normalizeHexQuantity(e.logIndex) !== normalizeHexQuantity(l.logIndex)) {
      mismatches.push(`log[${i}] logIndex mismatch: embedded=${e.logIndex}, live=${l.logIndex}`);
    }
    if (e.topics.length !== l.topics.length) {
      mismatches.push(`log[${i}] topic count mismatch: embedded=${e.topics.length}, live=${l.topics.length}`);
    } else {
      for (let t = 0; t < e.topics.length; t++) {
        if (normalizeTopic(e.topics[t]) !== normalizeTopic(l.topics[t])) {
          mismatches.push(`log[${i}].topics[${t}] mismatch: embedded=${e.topics[t]}, live=${l.topics[t]}`);
        }
      }
    }
    if (normalizeHex(e.data) !== normalizeHex(l.data)) {
      mismatches.push(`log[${i}] data mismatch`);
    }
    if (Boolean(e.removed) !== Boolean(l.removed)) {
      mismatches.push(`log[${i}] removed flag mismatch`);
    }
  }
  return { match: mismatches.length === 0, mismatches };
}
async function safeJsonRpcPost(rpcUrl, method, params, opts) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await opts.fetchFn(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "JudiciaryArc-Verifier/1.0.0-RC5" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      redirect: "error",
      signal: controller.signal
    });
    if (!res.ok) {
      return {
        httpStatus: res.status,
        error: { code: res.status, message: res.status === 429 ? "RPC rate limited (HTTP 429)" : `RPC HTTP error ${res.status}` }
      };
    }
    const text = await res.text();
    if (text.length > opts.maxResponseBytes) {
      return { error: { code: -32099, message: `RPC response exceeded limit (${opts.maxResponseBytes} bytes)` } };
    }
    const json = JSON.parse(text);
    return json;
  } catch (err) {
    return { error: { code: -1, message: err instanceof Error ? err.message : String(err) } };
  } finally {
    clearTimeout(timer);
  }
}
async function verifyEvidenceBundleOnline(input, rpcUrl, fetchOrOpts) {
  const opts = typeof fetchOrOpts === "function" ? { fetchFn: fetchOrOpts } : fetchOrOpts ?? {};
  const fetchFn = opts.fetchFn ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 1e4;
  const maxResponseBytes = opts.maxResponseBytes ?? 2097152;
  const maxReceipts = opts.maxReceipts ?? 10;
  const base = verifyEvidenceBundleOffline(input);
  const checks = base.checks.filter((c) => c.check !== "live_rpc_confirmation");
  const comparisons = [...base.comparisons];
  const limitations = [...base.limitations];
  const isHttps = /^https:\/\//i.test(rpcUrl);
  const isLocal = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(rpcUrl);
  if (!isHttps && !(opts.allowLocalhost !== false && isLocal)) {
    checks.push({
      check: "rpc_endpoint_policy",
      layer: 3,
      dimension: "LIVE_RPC_CONFIRMATION",
      status: "CONFLICTING",
      detail: "Only HTTPS RPC endpoints (or local loopback test endpoints) are permitted."
    });
    const dimensions2 = {
      ...base.dimensions,
      LIVE_RPC_CONFIRMATION: "CONFLICTING",
      SOURCE_AUTHENTICITY: "UNKNOWN"
    };
    return {
      ...base,
      mode: "ONLINE_RPC",
      rpcUrl,
      providerId: opts.providerId ?? null,
      trustModel: "APPROVED_LIVE_RPC_TRUST_MODEL",
      independentSourceAuthenticated: false,
      recognizedContractAddressesOnly: base.recognizedContractAddressesOnly,
      dimensions: dimensions2,
      overallStatus: "CONFLICTING",
      assuranceLevel: "CONFLICTING_EVIDENCE",
      checks,
      limitations
    };
  }
  const b = input;
  const txs = Array.isArray(b.transactions) ? b.transactions.slice(0, maxReceipts) : [];
  const cidResp = await safeJsonRpcPost(rpcUrl, "eth_chainId", [], { timeoutMs, maxResponseBytes, fetchFn });
  if (cidResp.error) {
    checks.push({
      check: "rpc_chain_id",
      layer: 3,
      dimension: "LIVE_RPC_CONFIRMATION",
      status: "UNKNOWN",
      detail: `Failed to verify chainId on ${rpcUrl}: ${cidResp.error.message} (code ${cidResp.error.code}).`
    });
    limitations.push("Online RPC endpoint unreachable or errored; offline results remain intact.");
    const dimensions2 = {
      ...base.dimensions,
      LIVE_RPC_CONFIRMATION: "UNKNOWN",
      SOURCE_AUTHENTICITY: "UNKNOWN"
    };
    return {
      ...base,
      mode: "ONLINE_RPC",
      rpcUrl,
      providerId: opts.providerId ?? null,
      trustModel: "APPROVED_LIVE_RPC_TRUST_MODEL",
      independentSourceAuthenticated: false,
      recognizedContractAddressesOnly: base.recognizedContractAddressesOnly,
      dimensions: dimensions2,
      overallStatus: computeOverallStatus(dimensions2, "ONLINE_RPC"),
      assuranceLevel: computeAssuranceLevel(computeOverallStatus(dimensions2, "ONLINE_RPC"), dimensions2, "ONLINE_RPC", base.coverage.embeddedReceiptCount > 0),
      checks,
      limitations
    };
  }
  let remoteChainId = 0;
  try {
    remoteChainId = Number(BigInt(cidResp.result));
  } catch {
    remoteChainId = -1;
  }
  if (remoteChainId !== ARC_MAINNET_CHAIN_ID) {
    checks.push({
      check: "rpc_chain_id",
      layer: 3,
      dimension: "LIVE_RPC_CONFIRMATION",
      status: "CONFLICTING",
      detail: `RPC chainId mismatch: got ${remoteChainId}, expected Arc Mainnet (${ARC_MAINNET_CHAIN_ID}).`
    });
    const dimensions2 = {
      ...base.dimensions,
      LIVE_RPC_CONFIRMATION: "CONFLICTING",
      SOURCE_AUTHENTICITY: "CONFLICTING"
    };
    return {
      ...base,
      mode: "ONLINE_RPC",
      rpcUrl,
      providerId: opts.providerId ?? null,
      trustModel: "APPROVED_LIVE_RPC_TRUST_MODEL",
      independentSourceAuthenticated: false,
      recognizedContractAddressesOnly: base.recognizedContractAddressesOnly,
      dimensions: dimensions2,
      overallStatus: "CONFLICTING",
      assuranceLevel: "CONFLICTING_EVIDENCE",
      checks,
      limitations
    };
  }
  checks.push({
    check: "rpc_chain_id",
    layer: 3,
    dimension: "LIVE_RPC_CONFIRMATION",
    status: "VERIFIED",
    detail: `Connected to Arc Mainnet (chainId ${remoteChainId}) at ${rpcUrl}.`
  });
  let liveFundingReceipt = null;
  let liveSettlementReceipt = null;
  const liveExtraReceipts = [];
  let prunedCount = 0;
  let mismatchCount = 0;
  for (const tx of txs) {
    const rcResp = await safeJsonRpcPost(
      rpcUrl,
      "eth_getTransactionReceipt",
      [tx.hash],
      { timeoutMs, maxResponseBytes, fetchFn }
    );
    if (rcResp.error) {
      prunedCount += 1;
      const errCode = rcResp.error.code;
      const hint = errCode === -32014 ? "Arc head-lag (-32014)" : errCode === -32012 ? "Range limit (-32012)" : errCode === 429 ? "Provider rate limit (429)" : `RPC error (${errCode})`;
      checks.push({
        check: `rpc_tx_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "LIVE_RPC_CONFIRMATION",
        status: "UNKNOWN",
        detail: `${hint}: ${rcResp.error.message} for ${tx.hash.slice(0, 12)}\u2026.`
      });
      continue;
    }
    if (!rcResp.result) {
      prunedCount += 1;
      checks.push({
        check: `rpc_tx_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "LIVE_RPC_CONFIRMATION",
        status: "UNKNOWN",
        detail: `Historical receipt unavailable / pruned on ${rpcUrl} for ${tx.hash.slice(0, 12)}\u2026. Offline checks preserved; try an archive-capable provider (e.g. dRPC).`
      });
      limitations.push(`Transaction ${tx.hash} was not retained (pruned) by ${rpcUrl}.`);
      continue;
    }
    const liveRc = rcResp.result;
    const fieldMismatches = [];
    if (normalizeAddress(liveRc.transactionHash) !== normalizeAddress(tx.hash)) {
      fieldMismatches.push(`txHash mismatch`);
    }
    const liveBlock = Number(BigInt(liveRc.blockNumber ?? "0x0"));
    if (tx.blockNumber !== null && tx.blockNumber !== liveBlock) {
      fieldMismatches.push(`blockNumber mismatch (${tx.blockNumber} vs ${liveBlock})`);
    }
    if (tx.blockHash && liveRc.blockHash && normalizeAddress(tx.blockHash) !== normalizeAddress(liveRc.blockHash)) {
      fieldMismatches.push(`blockHash mismatch`);
    }
    if (tx.rawReceipt?.blockHash && liveRc.blockHash && normalizeAddress(tx.rawReceipt.blockHash) !== normalizeAddress(liveRc.blockHash)) {
      fieldMismatches.push(`embedded rawReceipt.blockHash mismatch`);
    }
    if (tx.statusSuccess !== null && liveRc.status === "0x1" !== tx.statusSuccess) {
      fieldMismatches.push(`status mismatch (${tx.statusSuccess} vs ${liveRc.status})`);
    }
    if (tx.from && normalizeAddress(tx.from) !== normalizeAddress(liveRc.from)) {
      fieldMismatches.push(`from mismatch (${normalizeAddress(tx.from)} vs ${normalizeAddress(liveRc.from)})`);
    }
    if (tx.to !== null && normalizeAddress(tx.to) !== normalizeAddress(liveRc.to)) {
      fieldMismatches.push(`to mismatch (${normalizeAddress(tx.to)} vs ${normalizeAddress(liveRc.to)})`);
    }
    if (tx.rawReceipt) {
      if (normalizeHexQuantity(tx.rawReceipt.gasUsed) !== normalizeHexQuantity(liveRc.gasUsed)) {
        fieldMismatches.push(`gasUsed mismatch`);
      }
      if (normalizeHexQuantity(tx.rawReceipt.effectiveGasPrice) !== normalizeHexQuantity(liveRc.effectiveGasPrice)) {
        fieldMismatches.push(`effectiveGasPrice mismatch`);
      }
      const logCmp = compareLogsStrictly(tx.rawReceipt.logs, liveRc.logs ?? []);
      if (!logCmp.match) {
        fieldMismatches.push(...logCmp.mismatches.slice(0, 4));
      }
    } else if (tx.logCount !== null && (liveRc.logs?.length ?? 0) !== tx.logCount) {
      fieldMismatches.push(`logCount mismatch (${tx.logCount} vs ${liveRc.logs?.length ?? 0})`);
    }
    if (fieldMismatches.length > 0) {
      mismatchCount += 1;
      checks.push({
        check: `rpc_tx_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "LIVE_RPC_CONFIRMATION",
        status: "CONFLICTING",
        detail: `LIVE RPC MISMATCH on ${tx.hash.slice(0, 12)}\u2026: ${fieldMismatches.join("; ")}`
      });
    } else {
      checks.push({
        check: `rpc_tx_${tx.role.toLowerCase()}`,
        layer: 4,
        dimension: "LIVE_RPC_CONFIRMATION",
        status: "VERIFIED",
        detail: `Live RPC matched ${tx.role} tx ${tx.hash.slice(0, 12)}\u2026 byte-for-byte on block ${liveBlock}, blockHash, status, sender/recipient, and all ${liveRc.logs?.length ?? 0} logs.`
      });
    }
    if (tx.role === "FUNDING") liveFundingReceipt = liveRc;
    else if (tx.role === "SETTLEMENT") liveSettlementReceipt = liveRc;
    else liveExtraReceipts.push(liveRc);
  }
  if (liveFundingReceipt || liveSettlementReceipt || liveExtraReceipts.length > 0) {
    const liveChecks = [];
    const liveComparisons = [];
    const liveReconstructed = runSemanticReconciliation({
      bundle: b,
      fundingReceipt: liveFundingReceipt,
      settlementReceipt: liveSettlementReceipt,
      extraReceipts: liveExtraReceipts,
      provenance: "LIVE_RPC",
      checks: liveChecks,
      comparisons: liveComparisons,
      limitations
    });
    for (const lc of liveChecks) {
      if (lc.dimension === "ECONOMIC_CONSISTENCY" || lc.dimension === "IDENTITY_CONSISTENCY") {
        checks.push({
          ...lc,
          check: `live_${lc.check}`,
          dimension: "LIVE_RPC_CONFIRMATION",
          detail: `[LIVE RPC] ${lc.detail}`
        });
      }
    }
    if (liveReconstructed.reconstructedTotals && mismatchCount === 0 && prunedCount === 0) {
      comparisons.splice(0, comparisons.length, ...liveComparisons);
    }
  }
  const dimensions = {
    ...base.dimensions,
    LIVE_RPC_CONFIRMATION: aggregateDimension(checks, "LIVE_RPC_CONFIRMATION")
  };
  if (mismatchCount > 0) {
    dimensions.LIVE_RPC_CONFIRMATION = "CONFLICTING";
  } else if (prunedCount > 0 && dimensions.LIVE_RPC_CONFIRMATION !== "CONFLICTING") {
    dimensions.LIVE_RPC_CONFIRMATION = "UNKNOWN";
  }
  const liveConfirmedAll = txs.length > 0 && mismatchCount === 0 && prunedCount === 0 && dimensions.LIVE_RPC_CONFIRMATION === "VERIFIED";
  const filteredChecks = checks.filter((c) => c.check !== "provenance_disclosure");
  if (mismatchCount > 0) {
    dimensions.SOURCE_AUTHENTICITY = "CONFLICTING";
    filteredChecks.push({
      check: "independent_source_authentication",
      layer: 5,
      dimension: "SOURCE_AUTHENTICITY",
      status: "CONFLICTING",
      detail: `Approved live RPC endpoint (${rpcUrl}) contradicted embedded receipt evidence.`
    });
  } else if (liveConfirmedAll) {
    dimensions.SOURCE_AUTHENTICITY = "VERIFIED";
    filteredChecks.push({
      check: "independent_source_authentication",
      layer: 5,
      dimension: "SOURCE_AUTHENTICITY",
      status: "VERIFIED",
      detail: `Receipts independently confirmed against approved live Arc Mainnet RPC (${rpcUrl}) under the RPC trust model. Note: NOT trustless cryptographic/Merkle inclusion proof.`
    });
  } else {
    dimensions.SOURCE_AUTHENTICITY = "UNKNOWN";
    filteredChecks.push({
      check: "independent_source_authentication",
      layer: 5,
      dimension: "SOURCE_AUTHENTICITY",
      status: "UNKNOWN",
      detail: `Live RPC confirmation incomplete or unavailable (${rpcUrl}); independent source authenticity NOT established.`
    });
  }
  const overallStatus = computeOverallStatus(dimensions, "ONLINE_RPC");
  const assuranceLevel = computeAssuranceLevel(
    overallStatus,
    dimensions,
    "ONLINE_RPC",
    base.coverage.embeddedReceiptCount > 0 || Boolean(liveFundingReceipt || liveSettlementReceipt)
  );
  return {
    ...base,
    mode: "ONLINE_RPC",
    rpcUrl,
    providerId: opts.providerId ?? null,
    trustModel: "APPROVED_LIVE_RPC_TRUST_MODEL",
    independentSourceAuthenticated: liveConfirmedAll,
    recognizedContractAddressesOnly: !liveConfirmedAll && dimensions.RECOGNIZED_CONTRACTS === "VERIFIED",
    dimensions,
    overallStatus,
    assuranceLevel,
    comparisons,
    checks: filteredChecks,
    limitations: [
      ...limitations.filter((l) => !l.startsWith("Offline verification checks schema")),
      liveConfirmedAll ? "Online verification confirmed receipts against an approved live Arc Mainnet RPC endpoint under the RPC trust model. This is NOT a trustless cryptographic Merkle inclusion proof (merkleInclusionProved: false)." : "Online RPC verification did not confirm all receipts; independent source authenticity remains unestablished."
    ]
  };
}
function deriveJobVerificationClassification(job, evidence, opts) {
  const legacyRawStatus = job.legacySnapshotVerificationStatus ?? job.verificationStatus;
  const cov = job.evidenceCoverage;
  const hasFunding = Boolean(
    cov?.hasFundingReceipt ?? evidence?.transactions.some((t) => t.role === "FUNDING" && Boolean(t.rawReceipt))
  );
  const hasSettlement = Boolean(
    cov?.hasSettlementReceipt ?? evidence?.transactions.some((t) => t.role === "SETTLEMENT" && Boolean(t.rawReceipt))
  );
  const hasProtocolEvents = Boolean(cov?.hasProtocolEvents ?? (job.lifecycle?.length ?? 0) > 0);
  const receiptAvailability = hasFunding && hasSettlement ? "FUNDING_AND_SETTLEMENT" : hasFunding ? "FUNDING_ONLY" : hasSettlement ? "SETTLEMENT_ONLY" : "NONE";
  const gross6 = BigInt(job.grossRewardRaw6 || "0");
  const fee6 = BigInt(job.protocolFeeRaw6 || "0");
  const net6 = BigInt(job.netPayoutRaw6 || "0");
  const refund6 = BigInt(job.refundRaw6 || "0");
  const accountingBalanced = !job.isPaid || gross6 === fee6 + net6 + refund6;
  let economicReconstructionStatus;
  if (legacyRawStatus === "CONFLICTING" || !accountingBalanced) {
    economicReconstructionStatus = "CONFLICTING";
  } else if (hasFunding && hasSettlement && hasProtocolEvents && accountingBalanced) {
    economicReconstructionStatus = "RECONSTRUCTED";
  } else if (hasFunding || hasSettlement || job.provenance === "PROTOCOL_API" || job.provenance === "CONTRACT_STATE") {
    economicReconstructionStatus = "PARTIAL";
  } else {
    economicReconstructionStatus = "UNKNOWN";
  }
  let internalEvidenceConsistency;
  let offlineReport = null;
  if (evidence) {
    offlineReport = verifyEvidenceBundleOffline(evidence);
    internalEvidenceConsistency = offlineReport.overallStatus === "VERIFIED" ? "SELF_CONSISTENT" : offlineReport.overallStatus;
  } else if (economicReconstructionStatus === "CONFLICTING") {
    internalEvidenceConsistency = "CONFLICTING";
  } else if (economicReconstructionStatus === "RECONSTRUCTED") {
    internalEvidenceConsistency = "SELF_CONSISTENT";
  } else if (economicReconstructionStatus === "PARTIAL") {
    internalEvidenceConsistency = "PARTIAL";
  } else {
    internalEvidenceConsistency = "UNKNOWN";
  }
  const rpcSources = (evidence?.provenance?.sources ?? []).filter(
    (s) => /^https?:\/\//i.test(s.url) && /rpc/i.test(s.url)
  );
  const crossCheckSource = (evidence?.provenance?.sources ?? []).find(
    (s) => /cross-check|sigvara|pr #416/i.test(`${s.label} ${s.url}`)
  );
  const hasHistoricalEvidence = receiptAvailability === "FUNDING_AND_SETTLEMENT" && rpcSources.length > 0 && Boolean(rpcSources[0]?.observedAtIso);
  const historicalConfirmation = hasHistoricalEvidence ? {
    confirmed: true,
    status: "CONFIRMED",
    method: crossCheckSource ? "HISTORICAL_RPC_RECEIPT_FETCH_WITH_ARCHIVED_CROSS_CHECK" : "HISTORICAL_RPC_RECEIPT_FETCH",
    source: [
      ...rpcSources.map((s) => s.url),
      ...crossCheckSource ? [crossCheckSource.url] : []
    ].join(" ; "),
    confirmedAtIso: rpcSources[0].observedAtIso,
    note: "Previously captured historical RPC confirmation preserved with original method and timestamp. NOT a newly performed live RPC confirmation."
  } : {
    confirmed: false,
    status: job.provenance === "LIVE_RPC" ? "UNVERIFIED" : "NONE",
    method: null,
    source: null,
    confirmedAtIso: null,
    note: "No complete historical RPC confirmation record (receipts + method + timestamp) is attached."
  };
  let liveRpcConfirmationStatus = "NOT_PERFORMED";
  let independentSourceAuthenticated = false;
  if (opts?.liveConfirmation && opts.liveConfirmation.mode === "ONLINE_RPC") {
    const liveDim = opts.liveConfirmation.dimensions.LIVE_RPC_CONFIRMATION;
    liveRpcConfirmationStatus = liveDim === "SELF_CONSISTENT" ? "PARTIAL" : liveDim;
    independentSourceAuthenticated = opts.liveConfirmation.independentSourceAuthenticated;
  }
  let customerAttributionAssurance;
  if (!job.recordedCustomer && !job.originalFunder) {
    customerAttributionAssurance = "UNKNOWN";
  } else if (!job.adapterAddress && job.escrowAddress && job.recordedCustomer && hasFunding) {
    customerAttributionAssurance = "DIRECT_ESCROW_CLIENT";
  } else if (job.adapterAddress && hasFunding && job.originalFunder && job.originalFunder === job.recordedCustomer) {
    customerAttributionAssurance = "ADAPTER_EVENT_TRUSTED";
  } else if (job.provenance === "PROTOCOL_API" || job.provenance === "CONTRACT_STATE") {
    customerAttributionAssurance = "API_DECLARED_ONLY";
  } else {
    customerAttributionAssurance = "UNKNOWN";
  }
  let effectiveVerificationStatus;
  if (internalEvidenceConsistency === "CONFLICTING" || economicReconstructionStatus === "CONFLICTING" || liveRpcConfirmationStatus === "CONFLICTING") {
    effectiveVerificationStatus = "CONFLICTING";
  } else if (independentSourceAuthenticated && liveRpcConfirmationStatus === "VERIFIED" && economicReconstructionStatus === "RECONSTRUCTED") {
    effectiveVerificationStatus = "VERIFIED";
  } else if (economicReconstructionStatus === "RECONSTRUCTED" && internalEvidenceConsistency === "SELF_CONSISTENT") {
    effectiveVerificationStatus = "SELF_CONSISTENT";
  } else if (internalEvidenceConsistency === "PARTIAL" || economicReconstructionStatus === "PARTIAL") {
    effectiveVerificationStatus = "PARTIAL";
  } else {
    effectiveVerificationStatus = "UNKNOWN";
  }
  const note = effectiveVerificationStatus === "VERIFIED" ? "Confirmed against an approved live RPC endpoint under the RPC trust model (not a trustless Merkle inclusion proof)." : effectiveVerificationStatus === "SELF_CONSISTENT" ? historicalConfirmation.confirmed ? `Internally consistent archived record (${RULE_VERSION_VERIFICATION}); historical RPC confirmation recorded at ${historicalConfirmation.confirmedAtIso}. Not newly confirmed live.` : `Internally consistent record (${RULE_VERSION_VERIFICATION}); independent live source authentication has not been performed.` : effectiveVerificationStatus === "CONFLICTING" ? "Conflicting evidence or accounting mismatch detected." : effectiveVerificationStatus === "PARTIAL" ? "Partial evidence only; complete funding/settlement receipts or live confirmation are missing." : "Insufficient evidence.";
  return {
    ruleVersion: RULE_VERSION_VERIFICATION,
    effectiveVerificationStatus,
    legacySnapshotVerificationStatus: legacyRawStatus !== effectiveVerificationStatus ? legacyRawStatus : null,
    economicReconstructionStatus,
    receiptAvailability,
    internalEvidenceConsistency,
    historicalConfirmation,
    liveRpcConfirmationStatus,
    customerAttributionAssurance,
    cryptographicInclusionProof: "UNKNOWN",
    merkleInclusionProved: false,
    independentSourceAuthenticated,
    note
  };
}
function applyDerivedClassificationToJob(job, evidence) {
  const cls = deriveJobVerificationClassification(job, evidence);
  return {
    ...job,
    legacySnapshotVerificationStatus: cls.legacySnapshotVerificationStatus,
    verificationStatus: cls.effectiveVerificationStatus,
    verificationClassification: cls
  };
}
export {
  applyDerivedClassificationToJob,
  deriveJobVerificationClassification,
  verifyEvidenceBundleOffline,
  verifyEvidenceBundleOnline
};
