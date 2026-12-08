# NCSV-1 v1.6 — NEXUS Continuous Stride Verification

Status: **implementation branch / review required**  
Branch: `feat/ncsv-1.6-integration`

## Purpose

NCSV-1.6 provides deterministic nonce-lane allocation, bounded lane cursors,
Bitcoin 80-byte header SHA-256d evaluation, checkpoint validation, and complete
range replay for receipts. It is a computation and evidence protocol, not a
promise of a winning nonce.

## Integration module

`src/engine/ncsv1_6.ts`

Exports:
- `allocateLane`: creates a lane bound to a job and canonical header identity.
- `nonceAt`: deterministically maps a lane index to a uint32 nonce.
- `advanceCheckpoint` / `validateCheckpoint`: advances and validates durable cursors.
- `evaluateBitcoinHeader`: writes the nonce little-endian at bytes 76–79 and computes SHA-256d.
- `scanLane`: processes a bounded range and emits a receipt marked `COMPUTED_UNVERIFIED`.
- `independentlyVerifyReceipt`: recomputes every candidate in the receipt's claimed range and compares the complete set of target hits.

## Lane partition invariant

The stride is the lane count:

`nonce(i,k) = (nonceOrigin + i + k * laneCount) mod 2^32`

To guarantee disjoint residue classes over the uint32 nonce ring, v1.6 currently
requires `laneCount` to be a positive power of two. Each lane is bounded to
`2^32 / laneCount` indices. Arbitrary lane counts are rejected rather than
silently risking overlap after uint32 wraparound.

## Bitcoin header and target rules

- Input must be the complete 80-byte block header.
- The nonce is encoded little-endian at byte offset 76.
- The module computes SHA256(SHA256(header)).
- The digest is byte-reversed to the conventional displayed block-hash form
  before numeric comparison with the 256-bit target.
- The caller must obtain the header and target from an authorized, trusted
  mining job or node. A block hash alone is not sufficient to reconstruct a
  header or recover a nonce.

## Evidence semantics

A receipt is **computed, not trusted**. Its status remains
`COMPUTED_UNVERIFIED` until an independent verifier replays the entire claimed
range and an upstream node independently validates any candidate submission.
Coverage receipts prove only the range actually replayed; they do not prove
network acceptance or guarantee a block.

The current `MiningOrchestrator` and `MiningWorkspace` contain seeded/random
telemetry and candidate values. Those values are demonstration data, not
real mining telemetry or proof-of-work. The new NCSV module is deliberately
separate so the live UI must be wired to a real job source and worker runtime
before production mining claims are made.

## Required production follow-up

1. Add a trusted Stratum/job adapter that validates job identity, previous hash,
   coinbase data, Merkle branches, version, nBits/target, and timestamp policy.
2. Construct the coinbase transaction and Merkle root from the assigned job;
   do not infer these from a block hash.
3. Persist checkpoints and append-only receipts in the NEXUS receipt service.
4. Bind worker identity and receipt signatures to authenticated node credentials.
5. Add known-answer tests for SHA-256d, byte order, target comparison, lane
   partitioning, wraparound, interruption/resume, and full-range replay.
6. Run independent node validation before reporting a candidate as accepted.

## Safety and integrity boundaries

NCSV-1.6 does not reverse SHA-256, predict a winning nonce, bypass proof of work,
or guarantee mining rewards. It guarantees deterministic allocation and
replayability only when the supplied inputs, worker execution, and evidence
are valid and independently checked.
