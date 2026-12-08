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
`2^32 / laneCount` indices. Each scan call is additionally capped at
`MAX_CANDIDATES_PER_SCAN = 1,000,000`; the coordinator resumes through
validated checkpoints instead of issuing unbounded work batches. Arbitrary
lane counts are rejected rather than silently risking overlap after uint32 wraparound.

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
network acceptance or guarantee a block. A lane's `nextNonce` is `null` when
its finite nonce interval is exhausted; zero is never used as an ambiguous
exhaustion sentinel. Independent replay validates the receipt's job/profile
identity, target, lane bounds, completed count, first/next cursor, and every
claimed target hit.

The visible `MiningWorkspace` has been replaced with an accessible,
read-only NEXUS mesh status view. The legacy `MiningOrchestrator` is disabled:
it reports `NOT_CONFIGURED`, zero counters, and no receipts; candidate
generation throws rather than fabricating a result. The UI reads only the
configured `GET /v1/mesh/status` endpoint. Until a real authorized job source,
worker runtime, receipt service, and status endpoint are deployed, no live
mining telemetry is available.

## Required production follow-up

1. Add a trusted Stratum/job adapter that validates job identity, previous hash,
   coinbase data, Merkle branches, version, nBits/target, and timestamp policy.
2. Construct the coinbase transaction and Merkle root from the assigned job;
   do not infer these from a block hash.
3. Persist checkpoints and append-only receipts in the NEXUS receipt service.
4. Bind worker identity and receipt signatures to authenticated node credentials.
5. Tests have been added for lane partitioning, uint32 wraparound, nonce
   byte order, target comparison, checkpoint tampering, bounded advancement,
   receipt replay, and forged cursor/status rejection. They still require a
   successful repository CI run before promotion.
6. Run independent node validation before reporting a candidate as accepted.

## Safety and integrity boundaries

NCSV-1.6 does not reverse SHA-256, predict a winning nonce, bypass proof of work,
or guarantee mining rewards. It guarantees deterministic allocation and
replayability only when the supplied inputs, worker execution, and evidence
are valid and independently checked.
