export function normAddr(addr: string | null | undefined): string {
  if (!addr) return '';
  return addr.trim().toLowerCase();
}

export function normTopic(topic: string | null | undefined): string {
  if (!topic) return '';
  return topic.trim().toLowerCase();
}

export function hexToInt(hex: string | null | undefined): number {
  if (!hex || hex === '0x') return 0;
  return Number(BigInt(hex));
}

export function hexToBigInt(hex: string | null | undefined): bigint {
  if (!hex || hex === '0x') return 0n;
  return BigInt(hex);
}

export function topicToAddress(topic: string | undefined): string {
  if (!topic || topic.length < 42) return '';
  return '0x' + topic.slice(-40).toLowerCase();
}

export function topicToUint256(topic: string | undefined): bigint {
  if (!topic || topic === '0x') return 0n;
  return BigInt(topic);
}

export function decodeWordUint256(data: string, wordIndex: number): bigint {
  const clean = data.startsWith('0x') ? data.slice(2) : data;
  const start = wordIndex * 64;
  if (clean.length < start + 64) return 0n;
  return BigInt('0x' + clean.slice(start, start + 64));
}

export function decodeWordAddress(data: string, wordIndex: number): string {
  const clean = data.startsWith('0x') ? data.slice(2) : data;
  const start = wordIndex * 64;
  if (clean.length < start + 64) return '';
  return '0x' + clean.slice(start + 24, start + 64).toLowerCase();
}

function readWordHex(cleanHex: string, byteOffset: number): string | null {
  const start = byteOffset * 2;
  if (start < 0 || cleanHex.length < start + 64) return null;
  return cleanHex.slice(start, start + 64);
}

function isStrictAddressWord(wordHex: string): boolean {
  return wordHex.slice(0, 24) === '000000000000000000000000';
}

function isStrictBoolWord(wordHex: string): boolean {
  const v = BigInt('0x' + wordHex);
  return v === 0n || v === 1n;
}

function readStrictUint256(cleanHex: string, byteOffset: number): bigint | null {
  const w = readWordHex(cleanHex, byteOffset);
  if (!w) return null;
  return BigInt('0x' + w);
}

function readStrictOffset(cleanHex: string, baseOffset: number, wordByteOffset: number): number | null {
  const raw = readStrictUint256(cleanHex, wordByteOffset);
  if (raw === null) return null;
  const totalBytes = cleanHex.length / 2;
  if (raw > BigInt(totalBytes) || raw % 32n !== 0n) return null;
  const abs = baseOffset + Number(raw);
  if (abs < baseOffset || abs + 32 > totalBytes) return null;
  return abs;
}

function readStrictString(cleanHex: string, absByteOffset: number): string | null {
  const lenBig = readStrictUint256(cleanHex, absByteOffset);
  if (lenBig === null) return null;
  const totalBytes = cleanHex.length / 2;
  if (lenBig > BigInt(totalBytes)) return null;
  const len = Number(lenBig);
  const dataStart = absByteOffset + 32;
  const paddedLen = Math.ceil(len / 32) * 32;
  if (dataStart + paddedLen > totalBytes) return null;
  const bytesHex = cleanHex.slice(dataStart * 2, (dataStart + len) * 2);
  // Enforce zero-padded trailing bytes per Solidity ABI spec
  const padHex = cleanHex.slice((dataStart + len) * 2, (dataStart + paddedLen) * 2);
  if (!/^0*$/.test(padHex)) return null;
  try {
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = parseInt(bytesHex.slice(i * 2, i * 2 + 2), 16);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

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
export function decodeCreateBountyCalldata(input: string | null | undefined): {
  ok: true;
  params: DecodedCreateBountyParams;
} | {
  ok: false;
  reason: string;
} {
  if (!input || typeof input !== 'string') return { ok: false, reason: 'missing calldata' };
  const lower = input.trim().toLowerCase();
  if (!lower.startsWith('0x1a7eebca')) return { ok: false, reason: 'unexpected function selector' };
  const clean = lower.slice(10);
  if (clean.length === 0) return { ok: false, reason: 'selector-only calldata with no CreateParams arguments' };
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) {
    return { ok: false, reason: 'non-hex or odd-length calldata' };
  }
  const totalBytes = clean.length / 2;
  if (totalBytes < 32 * 10) {
    return { ok: false, reason: `truncated CreateParams calldata (${totalBytes} bytes < minimum 320 bytes)` };
  }

  // Head offset to CreateParams tuple must be 0x20 (32)
  const tupleStart = readStrictOffset(clean, 0, 0);
  if (tupleStart !== 32) {
    return { ok: false, reason: 'invalid top-level tuple offset (expected 32)' };
  }

  const providerWord = readWordHex(clean, tupleStart);
  if (!providerWord || !isStrictAddressWord(providerWord)) {
    return { ok: false, reason: 'invalid provider address encoding' };
  }
  const provider = '0x' + providerWord.slice(24, 64);

  const reward = readStrictUint256(clean, tupleStart + 32);
  const deadline = readStrictUint256(clean, tupleStart + 64);
  if (reward === null || deadline === null) {
    return { ok: false, reason: 'missing reward or deadline word' };
  }
  if (reward === 0n) {
    return { ok: false, reason: 'decoded reward is zero' };
  }
  if (deadline === 0n) {
    return { ok: false, reason: 'decoded deadline is zero' };
  }

  const ipfsOffset = readStrictOffset(clean, tupleStart, tupleStart + 96);
  const categoryOffset = readStrictOffset(clean, tupleStart, tupleStart + 128);
  const tagsOffset = readStrictOffset(clean, tupleStart, tupleStart + 160);
  if (ipfsOffset === null || categoryOffset === null || tagsOffset === null) {
    return { ok: false, reason: 'invalid dynamic field offset in CreateParams' };
  }

  const agentOnlyWord = readWordHex(clean, tupleStart + 192);
  const humanOnlyWord = readWordHex(clean, tupleStart + 224);
  const bondWord = readWordHex(clean, tupleStart + 256);
  if (!agentOnlyWord || !humanOnlyWord || !bondWord) {
    return { ok: false, reason: 'missing boolean flags in CreateParams' };
  }
  if (!isStrictBoolWord(agentOnlyWord) || !isStrictBoolWord(humanOnlyWord) || !isStrictBoolWord(bondWord)) {
    return { ok: false, reason: 'non-canonical boolean flag encoding in CreateParams' };
  }
  const agentOnly = BigInt('0x' + agentOnlyWord) === 1n;
  const humanOnly = BigInt('0x' + humanOnlyWord) === 1n;
  const requireWorkerBond = BigInt('0x' + bondWord) === 1n;
  if (agentOnly && humanOnly) {
    return { ok: false, reason: 'invalid flags: both agentOnly and humanOnly set' };
  }

  const ipfsDescHash = readStrictString(clean, ipfsOffset);
  const category = readStrictString(clean, categoryOffset);
  if (ipfsDescHash === null || category === null) {
    return { ok: false, reason: 'malformed UTF-8 or out-of-bounds string in CreateParams' };
  }

  const tagsLenBig = readStrictUint256(clean, tagsOffset);
  if (tagsLenBig === null || tagsLenBig > 10n) {
    return { ok: false, reason: 'invalid or oversized tags array in CreateParams' };
  }
  const tagsLen = Number(tagsLenBig);
  const tagsBase = tagsOffset + 32;
  const tags: string[] = [];
  for (let i = 0; i < tagsLen; i++) {
    const elemOffset = readStrictOffset(clean, tagsBase, tagsBase + i * 32);
    if (elemOffset === null) {
      return { ok: false, reason: `invalid tags[${i}] offset in CreateParams` };
    }
    const tagVal = readStrictString(clean, elemOffset);
    if (tagVal === null) {
      return { ok: false, reason: `malformed tags[${i}] string in CreateParams` };
    }
    tags.push(tagVal);
  }

  return {
    ok: true,
    params: {
      provider,
      reward,
      deadline,
      ipfsDescHash,
      category,
      tags,
      agentOnly,
      humanOnly,
      requireWorkerBond,
    },
  };
}

/**
 * Strictly decode BountyCreated(uint256 indexed jobId, address indexed poster,
 * uint256 reward, string category, uint256 deadline) event data payload.
 */
export function decodeBountyCreatedData(data: string | null | undefined): DecodedBountyCreatedEvent | null {
  if (!data || !data.startsWith('0x')) return null;
  const clean = data.slice(2).toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length < 32 * 4 * 2) return null;
  const reward = readStrictUint256(clean, 0);
  const categoryOffset = readStrictOffset(clean, 0, 32);
  const deadline = readStrictUint256(clean, 64);
  if (reward === null || categoryOffset === null || deadline === null) return null;
  const category = readStrictString(clean, categoryOffset);
  if (category === null) return null;
  return { reward, category, deadline };
}

/**
 * Strictly decode BountyAdapter.approveBounty(uint256 jobId, uint8 reputationScore).
 */
export function decodeApproveBountyCalldata(input: string | null | undefined): {
  ok: true;
  params: DecodedApproveBountyParams;
} | {
  ok: false;
  reason: string;
} {
  if (!input || typeof input !== 'string') return { ok: false, reason: 'missing calldata' };
  const lower = input.trim().toLowerCase();
  if (!lower.startsWith('0x4afdcf58')) return { ok: false, reason: 'unexpected selector' };
  const clean = lower.slice(10);
  if (!/^[0-9a-f]+$/.test(clean) || clean.length !== 128) {
    return { ok: false, reason: `invalid approveBounty argument length (${clean.length / 2} bytes != 64 bytes)` };
  }
  const jobId = readStrictUint256(clean, 0);
  const score = readStrictUint256(clean, 32);
  if (jobId === null || score === null || score > 100n) {
    return { ok: false, reason: 'invalid jobId or reputationScore > 100' };
  }
  return { ok: true, params: { jobId, reputationScore: Number(score) } };
}

/**
 * Encode BountyAdapter.createBounty(CreateParams) calldata (for deterministic test fixtures).
 */
export function encodeCreateBountyCalldata(p: DecodedCreateBountyParams): string {
  const word = (v: bigint | number) => BigInt(v).toString(16).padStart(64, '0');
  const addrWord = (a: string) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const encStr = (s: string) => {
    const bytes = new TextEncoder().encode(s);
    const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    const paddedLen = Math.max(32, Math.ceil(bytes.length / 32) * 32);
    return word(bytes.length) + hex.padEnd(paddedLen * 2, '0');
  };
  const ipfsEnc = encStr(p.ipfsDescHash);
  const catEnc = encStr(p.category);
  const tagEncs = p.tags.map(encStr);
  const tagsHeadsSize = p.tags.length * 32;
  let tagTailOffset = tagsHeadsSize;
  const tagHeads: string[] = [];
  for (const te of tagEncs) {
    tagHeads.push(word(tagTailOffset));
    tagTailOffset += te.length / 2;
  }
  const tagsEnc = word(p.tags.length) + tagHeads.join('') + tagEncs.join('');

  const tupleHeadSize = 9 * 32; // 288 bytes
  const ipfsOff = tupleHeadSize;
  const catOff = ipfsOff + ipfsEnc.length / 2;
  const tagsOff = catOff + catEnc.length / 2;

  return (
    '0x1a7eebca' +
    word(32) + // offset to CreateParams tuple
    addrWord(p.provider) +
    word(p.reward) +
    word(p.deadline) +
    word(ipfsOff) +
    word(catOff) +
    word(tagsOff) +
    word(p.agentOnly ? 1 : 0) +
    word(p.humanOnly ? 1 : 0) +
    word(p.requireWorkerBond ? 1 : 0) +
    ipfsEnc +
    catEnc +
    tagsEnc
  );
}

export function formatUsdc6(raw6: bigint | string): string {
  const v = typeof raw6 === 'bigint' ? raw6 : BigInt(raw6);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / 1_000_000n;
  const frac = (abs % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '').padEnd(2, '0');
  return `${neg ? '-' : ''}${whole.toString()}.${frac}`;
}
