# CRYPTIC Bridge Protocol (v0.9.3)

## Topology Constraint
Hosted Cloud Run containers cannot dial a user's Chromebook or Windows `127.0.0.1` loopback address directly. Therefore, the local bridge (`runtime/bridge.mjs`, default local diagnostic port `7331`) initiates an **outbound authenticated HTTPS connection** to the hosted gateway.

## Handshake & Lifecycle
1. **Challenge (`POST /api/bridge/challenge`)**: Agent identifies `deviceId`, `deviceName`, `platform`, and `capabilities`. Gateway issues unique `challengeId`, cryptographic `nonce`, and `expiresAt` TTL (`connecting`).
2. **HMAC-SHA-256 Verify (`POST /api/bridge/verify`)**: Agent computes `HMAC-SHA-256(CRYPTIC_BRIDGE_SECRET, "${challengeId}:${nonce}:${deviceId}")`.
   - Gateway validates device binding, challenge expiration, and single-use replay status (`409 CHALLENGE_REPLAY_DETECTED` on reuse).
   - Gateway transitions device to `connected`, issues a short-lived `bridgeToken`, and returns a signed `verificationReceipt`.
3. **Heartbeat (`POST /api/bridge/heartbeat`)**: Agent sends authenticated heartbeats. Missing heartbeats transition state cleanly through `degraded` to `disconnected`.
4. **Backoff**: `runtime/bridge.mjs` retries disconnected/degraded sessions with bounded exponential backoff + jitter (`1s` up to `30s`).
