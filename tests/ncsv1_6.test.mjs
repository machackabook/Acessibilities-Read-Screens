import test from "node:test";
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import {
  allocateLane, nonceAt, advanceCheckpoint, validateCheckpoint, scanLane,
  independentlyVerifyReceipt, evaluateBitcoinHeader, NCSV_PROTOCOL, NCSV_VERSION, NONCE_SPACE, MAX_CANDIDATES_PER_SCAN
} from "../src/engine/ncsv1_6.ts";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const header = new Uint8Array(80);
const headerSha256 = createHash("sha256").update(header).digest("hex");
const targetMax = "f".repeat(64);

test("lane allocation creates disjoint nonce residue classes", () => {
  const lanes = Array.from({ length: 4 }, (_, laneId) => allocateLane("job-1", headerSha256, 0xfffffffe, laneId, 4));
  const values = lanes.flatMap(lane => Array.from({ length: 16 }, (_, i) => nonceAt(lane, i)));
  assert.equal(new Set(values).size, values.length);
  assert.equal(nonceAt(lanes[0], 0), 0xfffffffe);
  assert.equal(nonceAt(lanes[1], 0), 0xffffffff);
  assert.equal(nonceAt(lanes[2], 0), 0);
  assert.equal(nonceAt(lanes[3], 0), 1);
  assert.throws(() => allocateLane("job-1", headerSha256, 0, 0, 3), /power of two/);
});

test("Bitcoin header evaluator encodes nonce little-endian and compares full target", async () => {
  const result = await evaluateBitcoinHeader(header, 0x12345678, targetMax);
  assert.equal(result.nonceHexLE, "78563412");
  assert.equal(result.meetsTarget, true);
  assert.match(result.digestHex, /^[0-9a-f]{64}$/);
  assert.match(result.displayedHash, /^[0-9a-f]{64}$/);
});

test("checkpoint validation rejects inconsistent cursors", () => {
  const lane = allocateLane("job-2", headerSha256, 17, 1, 4);
  const checkpoint = { ...lane, protocol: NCSV_PROTOCOL, version: NCSV_VERSION, sequence: 0, previousReceiptHash: null };
  assert.equal(validateCheckpoint(checkpoint), true);
  assert.equal(validateCheckpoint({ ...checkpoint, completed: 1 }), false);
});

test("receipt verifier replays the exact range and rejects tampering", async () => {
  const lane = allocateLane("job-3", headerSha256, 99, 2, 4);
  const { receipt } = await scanLane(header, lane, targetMax, 8);
  assert.equal(receipt.receiptStatus, "COMPUTED_UNVERIFIED");
  assert.equal(await independentlyVerifyReceipt(header, receipt), true);
  const altered = { ...receipt, candidateHits: receipt.candidateHits.map((hit, index) => index === 0 ? { ...hit, digestHex: "0".repeat(64) } : hit) };
  assert.equal(await independentlyVerifyReceipt(header, altered), false);
  const forgedTargetFlag = { ...receipt, candidateHits: receipt.candidateHits.map(hit => ({ ...hit, meetsTarget: false })) };
  assert.equal(await independentlyVerifyReceipt(header, forgedTargetFlag), false);
  assert.equal(await independentlyVerifyReceipt(header, { ...receipt, nextNonce: receipt.nextNonce ^ 1 }), false);
  assert.equal(await independentlyVerifyReceipt(header, { ...receipt, laneCount: 3 }), false);
  assert.equal(await independentlyVerifyReceipt(header, { ...receipt, endIndexExclusive: receipt.endIndexExclusive + 1 }), false);
  assert.equal(await independentlyVerifyReceipt(header, { ...receipt, receiptStatus: "REPLAY_VERIFIED" }), false);
});

test("checkpoint advancement cannot cross the lane boundary", () => {
  const lane = allocateLane("job-4", headerSha256, 0, 0, 4);
  const checkpoint = { ...lane, protocol: NCSV_PROTOCOL, version: NCSV_VERSION, sequence: 0, previousReceiptHash: null };
  const advanced = advanceCheckpoint(checkpoint, 4);
  assert.equal(advanced.nextIndex, 4);
  assert.equal(advanced.completed, 4);
  assert.equal(validateCheckpoint(advanced), true);
  assert.throws(() => advanceCheckpoint(advanced, 0x40000000), /lane capacity/);
  assert.throws(() => nonceAt(lane, 0x40000000), /lane capacity/);
});

test("lane exhaustion is explicit and scan batches are bounded", async () => {
  const lane = allocateLane("job-5", headerSha256, 0xffffffff, 0, NONCE_SPACE);
  const { nextLane, receipt } = await scanLane(header, lane, targetMax, 1);
  assert.equal(nextLane.nextIndex, 1);
  assert.equal(receipt.nextNonce, null);
  assert.equal(await independentlyVerifyReceipt(header, receipt), true);
  await assert.rejects(
    scanLane(header, lane, targetMax, MAX_CANDIDATES_PER_SCAN + 1),
    /MAX_CANDIDATES_PER_SCAN/
  );
});
