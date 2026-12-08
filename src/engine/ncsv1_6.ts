/**
 * NCSV-1 v1.6 — NEXUS Continuous Stride Verification
 *
 * Deterministic nonce-lane planning, Bitcoin 80-byte header SHA256d evaluation,
 * checkpoint validation, and independent receipt verification.
 *
 * This module does not invent jobs, targets, headers, or winning nonces.
 * Callers must supply an authorized, complete 80-byte Bitcoin header and
 * the corresponding compact-target expansion from a trusted node/job source.
 */

export const NCSV_PROTOCOL = "NCSV-1" as const;
export const NCSV_VERSION = "1.6.0" as const;
export const NONCE_SPACE = 0x1_0000_0000;
export const MAX_CANDIDATES_PER_SCAN = 1_000_000;

export interface NcsvLane {
  jobId: string;
  headerSha256: string;
  laneId: number;
  laneCount: number;
  startIndex: number;
  nextIndex: number;
  completed: number;
  nonceOrigin: number;
}

export interface NcsvCheckpoint extends NcsvLane {
  protocol: typeof NCSV_PROTOCOL;
  version: typeof NCSV_VERSION;
  sequence: number;
  previousReceiptHash: string | null;
}

export interface NcsvCandidateResult {
  nonce: number;
  nonceHexLE: string;
  digestHex: string;
  displayedHash: string;
  meetsTarget: boolean;
}

export interface NcsvReceipt {
  protocol: typeof NCSV_PROTOCOL;
  version: typeof NCSV_VERSION;
  jobId: string;
  headerSha256: string;
  laneId: number;
  laneCount: number;
  nonceOrigin: number;
  stride: number;
  startIndex: number;
  endIndexExclusive: number;
  completed: number;
  firstNonce: number | null;
  nextNonce: number | null;
  target: string;
  candidateHits: NcsvCandidateResult[];
  receiptStatus: "COMPUTED_UNVERIFIED";
}

const assertUInt32 = (n: number, label: string): void => {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) {
    throw new RangeError(label + " must be an unsigned 32-bit integer");
  }
};

const isPowerOfTwoLaneCount = (n: number): boolean =>
  Number.isSafeInteger(n) && n >= 1 && n <= NONCE_SPACE && Number.isInteger(Math.log2(n));

function assertLaneCore(lane: Pick<NcsvLane, "nonceOrigin" | "laneId" | "laneCount">): void {
  assertUInt32(lane.nonceOrigin, "nonceOrigin");
  if (!isPowerOfTwoLaneCount(lane.laneCount)) throw new RangeError("laneCount must be a power of two from 1 through 2^32");
  if (!Number.isSafeInteger(lane.laneId) || lane.laneId < 0 || lane.laneId >= lane.laneCount) {
    throw new RangeError("laneId outside laneCount");
  }
}

function assertLaneCursor(lane: NcsvLane): void {
  assertLaneCore(lane);
  if (typeof lane.jobId !== "string" || !lane.jobId.trim()) throw new TypeError("jobId is required");
  const capacity = NONCE_SPACE / lane.laneCount;
  if (!Number.isSafeInteger(lane.startIndex) || lane.startIndex < 0 || lane.startIndex > capacity) throw new RangeError("startIndex outside lane capacity");
  if (!Number.isSafeInteger(lane.nextIndex) || lane.nextIndex < lane.startIndex || lane.nextIndex > capacity) throw new RangeError("nextIndex outside lane capacity");
  if (!Number.isSafeInteger(lane.completed) || lane.completed < 0 || lane.nextIndex - lane.startIndex !== lane.completed) {
    throw new RangeError("lane cursor and completed count disagree");
  }
  assertHex256(lane.headerSha256, "headerSha256");
}

const assertHex256 = (s: string, label: string): string => {
  const v = s.toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(v)) throw new TypeError(label + " must be 32-byte hex");
  return v;
};

export function allocateLane(
  jobId: string,
  headerSha256: string,
  nonceOrigin: number,
  laneId: number,
  laneCount: number,
  startIndex = 0
): NcsvLane {
  assertUInt32(nonceOrigin, "nonceOrigin");
  if (!jobId.trim()) throw new TypeError("jobId is required");
  if (!isPowerOfTwoLaneCount(laneCount)) throw new RangeError("laneCount must be a power of two from 1 through 2^32 so modulo-2^32 lanes form a disjoint partition");
  if (!Number.isSafeInteger(laneId) || laneId < 0 || laneId >= laneCount) throw new RangeError("laneId outside laneCount");
  if (!Number.isSafeInteger(startIndex) || startIndex < 0 || startIndex > NONCE_SPACE / laneCount) throw new RangeError("startIndex outside lane capacity");
  return {
    jobId,
    headerSha256: assertHex256(headerSha256, "headerSha256"),
    nonceOrigin,
    laneId,
    laneCount,
    startIndex,
    nextIndex: startIndex,
    completed: 0
  };
}

export function nonceAt(lane: Pick<NcsvLane, "nonceOrigin" | "laneId" | "laneCount">, index: number): number {
  assertLaneCore(lane);
  const capacity = NONCE_SPACE / lane.laneCount;
  if (!Number.isSafeInteger(index) || index < 0 || index >= capacity) throw new RangeError("index outside lane capacity");
  return (lane.nonceOrigin + lane.laneId + index * lane.laneCount) % NONCE_SPACE;
}

export function advanceCheckpoint(cp: NcsvCheckpoint, completed: number): NcsvCheckpoint {
  if (!validateCheckpoint(cp)) throw new TypeError("Cannot advance an invalid checkpoint");
  if (!Number.isSafeInteger(completed) || completed < 0) throw new RangeError("completed must be non-negative");
  const nextIndex = cp.nextIndex + completed;
  if (!Number.isSafeInteger(nextIndex) || nextIndex > NONCE_SPACE / cp.laneCount) throw new RangeError("checkpoint advance exceeds lane capacity");
  if (!Number.isSafeInteger(cp.sequence + 1)) throw new RangeError("checkpoint sequence overflow");
  return { ...cp, completed: cp.completed + completed, nextIndex, sequence: cp.sequence + 1 };
}

export function validateCheckpoint(cp: NcsvCheckpoint): boolean {
  try {
    if (cp.protocol !== NCSV_PROTOCOL || cp.version !== NCSV_VERSION) return false;
    if (typeof cp.jobId !== "string" || !cp.jobId.trim() || !Number.isSafeInteger(cp.sequence) || cp.sequence < 0) return false;
    if (cp.previousReceiptHash !== null) assertHex256(cp.previousReceiptHash, "previousReceiptHash");
    if (!Number.isSafeInteger(cp.completed) || cp.completed < 0) return false;
    if (!Number.isSafeInteger(cp.nextIndex) || cp.nextIndex < cp.startIndex) return false;
    if (cp.nextIndex - cp.startIndex !== cp.completed) return false;
    assertLaneCursor(cp);
    return true;
  } catch {
    return false;
  }
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(bytes);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", copy));
}

export async function sha256d(bytes: Uint8Array): Promise<Uint8Array> {
  return sha256(await sha256(bytes));
}

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

const reverseHexBytes = (hex: string): string =>
  (hex.match(/.{2}/g) || []).reverse().join("");

export async function evaluateBitcoinHeader(
  header80: Uint8Array,
  nonce: number,
  targetHex: string
): Promise<NcsvCandidateResult> {
  if (header80.length !== 80) throw new RangeError("Bitcoin block header must be exactly 80 bytes");
  assertUInt32(nonce, "nonce");
  const target = assertHex256(targetHex, "target");
  const header = new Uint8Array(header80);
  new DataView(header.buffer, header.byteOffset, header.byteLength).setUint32(76, nonce, true);
  const digest = await sha256d(header);
  const digestHex = toHex(digest);
  const displayedHash = reverseHexBytes(digestHex);
  const nonceBytes = new Uint8Array(4);
  new DataView(nonceBytes.buffer).setUint32(0, nonce, true);
  return {
    nonce,
    nonceHexLE: toHex(nonceBytes),
    digestHex,
    displayedHash,
    meetsTarget: BigInt("0x" + displayedHash) <= BigInt("0x" + target)
  };
}

export async function scanLane(
  header80: Uint8Array,
  lane: NcsvLane,
  targetHex: string,
  maxCandidates: number
): Promise<{ nextLane: NcsvLane; receipt: NcsvReceipt }> {
  if (header80.length !== 80) throw new RangeError("Bitcoin block header must be exactly 80 bytes");
  assertLaneCursor(lane);
  if (!Number.isSafeInteger(maxCandidates) || maxCandidates < 0 || maxCandidates > MAX_CANDIDATES_PER_SCAN) {
    throw new RangeError("maxCandidates must be between 0 and MAX_CANDIDATES_PER_SCAN");
  }
  assertHex256(targetHex, "target");
  const headerSha = toHex(await sha256(header80));
  if (headerSha !== lane.headerSha256) throw new Error("Header identity mismatch: lane cannot be reused for a different job header");

  const hits: NcsvCandidateResult[] = [];
  const startIndex = lane.nextIndex;
  for (let j = 0; j < maxCandidates; j++) {
    const index = startIndex + j;
    if (index >= NONCE_SPACE / lane.laneCount) break;
    const nonce = nonceAt(lane, index);
    const result = await evaluateBitcoinHeader(header80, nonce, targetHex);
    if (result.meetsTarget) hits.push(result);
  }
  const completed = Math.min(maxCandidates, Math.max(0, NONCE_SPACE / lane.laneCount - startIndex));
  const nextLane = { ...lane, nextIndex: startIndex + completed, completed: lane.completed + completed };
  const receipt: NcsvReceipt = {
    protocol: NCSV_PROTOCOL,
    version: NCSV_VERSION,
    jobId: lane.jobId,
    headerSha256: lane.headerSha256,
    laneId: lane.laneId,
    laneCount: lane.laneCount,
    nonceOrigin: lane.nonceOrigin,
    stride: lane.laneCount,
    startIndex,
    endIndexExclusive: nextLane.nextIndex,
    completed,
    firstNonce: completed ? nonceAt(lane, startIndex) : null,
    nextNonce: nextLane.nextIndex < NONCE_SPACE / lane.laneCount ? nonceAt(lane, nextLane.nextIndex) : null,
    target: assertHex256(targetHex, "target"),
    candidateHits: hits,
    receiptStatus: "COMPUTED_UNVERIFIED"
  };
  return { nextLane, receipt };
}

export async function independentlyVerifyReceipt(
  header80: Uint8Array,
  receipt: NcsvReceipt
): Promise<boolean> {
  try {
    if (!(header80 instanceof Uint8Array) || header80.length !== 80) return false;
    if (!receipt || receipt.protocol !== NCSV_PROTOCOL || receipt.version !== NCSV_VERSION) return false;
    if (typeof receipt.jobId !== "string" || !receipt.jobId.trim()) return false;
    if (receipt.receiptStatus !== "COMPUTED_UNVERIFIED") return false;
    const laneCore = {
      nonceOrigin: receipt.nonceOrigin,
      laneId: receipt.laneId,
      laneCount: receipt.laneCount
    };
    assertLaneCore(laneCore);
    if (receipt.stride !== receipt.laneCount) return false;
    if (!Number.isSafeInteger(receipt.startIndex) || !Number.isSafeInteger(receipt.endIndexExclusive) ||
        !Number.isSafeInteger(receipt.completed) || receipt.startIndex < 0 ||
        receipt.endIndexExclusive < receipt.startIndex ||
        receipt.endIndexExclusive > NONCE_SPACE / receipt.laneCount ||
        receipt.completed !== receipt.endIndexExclusive - receipt.startIndex) return false;
    if (!Array.isArray(receipt.candidateHits)) return false;
    assertHex256(receipt.headerSha256, "headerSha256");
    assertHex256(receipt.target, "target");
    if (toHex(await sha256(header80)) !== receipt.headerSha256) return false;

    const capacity = NONCE_SPACE / receipt.laneCount;
    const expectedFirst = receipt.completed > 0 ? nonceAt(laneCore, receipt.startIndex) : null;
    const expectedNext = receipt.endIndexExclusive < capacity ? nonceAt(laneCore, receipt.endIndexExclusive) : null;
    if (receipt.firstNonce !== expectedFirst || receipt.nextNonce !== expectedNext) return false;

    const replayedHits: NcsvCandidateResult[] = [];
    for (let index = receipt.startIndex; index < receipt.endIndexExclusive; index++) {
      const actualNonce = nonceAt(laneCore, index);
      const replay = await evaluateBitcoinHeader(header80, actualNonce, receipt.target);
      if (replay.meetsTarget) replayedHits.push(replay);
    }
    if (replayedHits.length !== receipt.candidateHits.length) return false;
    return replayedHits.every((replay, i) => {
      const claimed = receipt.candidateHits[i];
      return !!claimed && replay.nonce === claimed.nonce && replay.digestHex === claimed.digestHex &&
        replay.displayedHash === claimed.displayedHash && replay.nonceHexLE === claimed.nonceHexLE &&
        replay.meetsTarget === claimed.meetsTarget;
    });
  } catch {
    return false;
  }
}
