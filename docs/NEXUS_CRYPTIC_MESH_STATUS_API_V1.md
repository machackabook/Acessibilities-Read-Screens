# NEXUS / CRYPTIC Mesh Status API v1

**Status:** integration contract. The endpoint is not claimed to be deployed.

## Purpose

The Accessibility Read Screen consumes a read-only status projection from the NEXUS / CRYPTIC mesh. It does not control workers or mint assets. UI-local demo values must never be mistaken for mining telemetry or proof.

## Configuration

Set the frontend build variable:

```env
VITE_NEXUS_MESH_API_URL=https://your-authorized-mesh-host
```

The client requests `GET /v1/mesh/status`. The endpoint is implemented on the CRYPTIC Neutronality integration branch in PR #57. Schema 1.1 adds aggregate device-node counts. Authenticated `GET /v1/nodes` returns the detailed inventory; `GET /v1/nodes/alerts` returns state-change and repository-revision alerts. Nodes report a checked-out commit on each signed heartbeat, so the next heartbeat after `git pull` emits a `mesh.node.software_revision_changed` event. The endpoint still reports DEGRADED/YELLOW with no mining profiles, mint disabled, and replay verification unavailable until real adapters register. For a separate browser origin, the local service requires an exact NEXUS_MESH_ALLOWED_ORIGIN setting; wildcard CORS is not supported. Remote use still requires an explicitly authorized TLS tunnel. The browser client sends no credentials.

## Response schema 1.0

```json
{
  "schemaVersion": "1.0",
  "observedAt": "2026-12-08T00:00:00Z",
  "mesh": { "status": "READY", "nodeId": "node-id", "environment": "production" },
  "mining": {
    "profiles": [
      { "id": "ncsv-bitcoin-sha256d-v1.6", "algorithm": "SHA256d/Bitcoin-80", "status": "READY", "activeJobs": 0, "workers": 0, "pendingReceipts": 0 }
    ],
    "activeJobs": 0,
    "verifiedReceipts": 0,
    "unverifiedReceipts": 0,
    "coverage": "UNKNOWN"
  },
  "mint": { "status": "DISABLED", "pendingMints": 0, "finalizedMints": 0 },
  "provenance": { "appendOnlyLedger": "UNAVAILABLE", "replayVerifier": "UNAVAILABLE", "lastReceiptHash": null },
  "governance": { "gate": "YELLOW", "stage": "OBSERVE" }
}
```

The values above define field shape only; they are not live state or a test receipt. Production responses must be populated from authoritative service records. Counts must be non-negative integers. Timestamps must be RFC 3339. Unknown or missing evidence must remain UNKNOWN / UNAVAILABLE rather than being coerced to GREEN.

## Algorithm identity boundary

- `ncsv-bitcoin-sha256d-v1.6`: Bitcoin 80-byte header, nonce in bytes 76–79 little-endian, SHA256(SHA256(header)), target comparison using the Bitcoin displayed-hash integer convention.
- `cryptic-four-lane-sha256-v1`: CRYPTIC reference miner's documented preimage and nonce width/byte order. It is not interchangeable with Bitcoin SHA-256d.
- `hccgn-work-v1`: active only when its own signed job profile and independent verifier are present.

A shared mesh may schedule these profiles and route their receipts, but it must never reinterpret one profile's digest as another profile's consensus proof.

## Receipt lifecycle

`COMPUTED_UNVERIFIED -> REPLAY_VERIFIED -> NODE_ACCEPTED`

- COMPUTED_UNVERIFIED: worker-reported computation; not trusted.
- REPLAY_VERIFIED: independent verifier replayed the exact job/header/range and reconciled candidate hits and coverage.
- NODE_ACCEPTED: upstream chain or pool accepted the submission. This is distinct from local replay.

Receipt records bind job ID, profile ID, exact preimage/header digest, target, lane and range, worker identity, sequence, previous receipt hash, software revision, and verification outcome. Authenticated signatures and durable append-only persistence are required before claiming trusted provenance.

## Mesh ownership

- Mining adapters obtain authorized jobs and perform profile-specific work.
- NCSV / scheduler partitions bounded work and reconciles non-overlapping coverage.
- CRYPTIC Universal Mining performs bounded read-only discovery; it is not a wallet unlocker.
- CRYPTIC Mint owns asset lifecycle and mint authorization, separately gated from mining.
- Nexus receipt lineage owns append-only receipt persistence and replay references.
- ADAM applies Observe -> Propose -> Validate -> Promote.
- Accessibility Read Screen provides the read-only operator projection and accessible announcements.

## Security and accessibility

The status endpoint must not return private keys, seed phrases, credentials, access tokens, raw authentication headers, or private wallet recovery material. Public identifiers and transaction references require policy approval. The UI exposes text labels in addition to color, keyboard focus, semantic tables, and polite live announcements. Refresh is read-only.

## Activation gates

1. Implement and authenticate the service-side status projection.
2. Bind each profile to a versioned algorithm/preimage specification.
3. Add signed worker identity and durable checkpoint/receipt storage.
4. Verify receipt ranges independently and reconcile lane coverage.
5. Confirm upstream node/pool acceptance before reporting NODE_ACCEPTED.
6. Gate mint actions with separate asset authorization and idempotency controls.
7. Run repository CI, API contract tests, and accessibility audits before promotion.
