#!/usr/bin/env node
/**
 * CRYPTIC v0.9.3 — Outbound Local Bridge Agent (runtime/bridge.mjs)
 *
 * Runs on Chromebook / Windows / Linux localhost (127.0.0.1:7331) and establishes
 * an OUTBOUND authenticated connection to the hosted CRYPTIC Cloud Run gateway.
 *
 * Why outbound? Cloud Run cannot connect back to a user's 127.0.0.1 address.
 * Security: Never binds 0.0.0.0; verifies challenges via HMAC-SHA-256 and
 * reconnects using bounded exponential backoff.
 */

import crypto from 'node:crypto';
import http from 'node:http';

const BRIDGE_PORT = Number.parseInt(process.env.CRYPTIC_BRIDGE_PORT || '7331', 10);
const GATEWAY_ORIGIN = (
  process.env.CRYPTIC_GATEWAY_ORIGIN ||
  process.env.APP_URL ||
  `http://127.0.0.1:${process.env.CRYPTIC_PORT || '3000'}`
).replace(/\/+$/, '');
const DEVICE_ID = process.env.CRYPTIC_BRIDGE_DEVICE_ID || `chromebook-${crypto.randomBytes(3).toString('hex')}`;
const DEVICE_NAME = process.env.CRYPTIC_BRIDGE_DEVICE_NAME || 'CRYPTIC-Local-Bridge';
const SHARED_SECRET = process.env.CRYPTIC_BRIDGE_SECRET || '';
const ONCE_MODE = process.argv.includes('--once');

let currentState = 'disconnected';
let activeToken = null;
let lastReceipt = null;
let attempt = 0;

export function computeBoundedBackoffMs(attemptCount, minMs = 1000, maxMs = 30000) {
  const exp = Math.min(maxMs, minMs * Math.pow(2, Math.max(0, attemptCount)));
  const jitter = Math.floor(Math.random() * Math.min(500, exp * 0.2));
  return Math.min(maxMs, exp + jitter);
}

export function signChallengeHmac(secret, challengeId, nonce, deviceId) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${challengeId}:${nonce}:${deviceId}`)
    .digest('hex');
}

async function connectOutboundOnce() {
  if (!SHARED_SECRET) {
    throw new Error('CRYPTIC_BRIDGE_SECRET must be set to authenticate outbound bridge sessions.');
  }

  currentState = 'connecting';
  const chRes = await fetch(`${GATEWAY_ORIGIN}/api/bridge/challenge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: DEVICE_ID,
      deviceName: DEVICE_NAME,
      platform: process.platform,
      capabilities: ['telemetry.snapshot', 'git.status', 'health.ping'],
    }),
  });

  const chJson = await chRes.json();
  if (!chRes.ok) {
    throw new Error(`Challenge failed (${chRes.status}): ${chJson.error || chRes.statusText}`);
  }

  const hmacSignature = signChallengeHmac(SHARED_SECRET, chJson.challengeId, chJson.nonce, DEVICE_ID);
  const verRes = await fetch(`${GATEWAY_ORIGIN}/api/bridge/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId: chJson.challengeId,
      deviceId: DEVICE_ID,
      hmacSignature,
    }),
  });

  const verJson = await verRes.json();
  if (!verRes.ok) {
    throw new Error(`Verify failed (${verRes.status}): ${verJson.error || verRes.statusText}`);
  }

  activeToken = verJson.bridgeToken;
  lastReceipt = verJson.verificationReceipt;
  currentState = 'connected';
  attempt = 0;
  return verJson;
}

async function sendHeartbeat() {
  if (!activeToken) return false;
  const res = await fetch(`${GATEWAY_ORIGIN}/api/bridge/heartbeat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
    },
    body: JSON.stringify({ deviceId: DEVICE_ID }),
  });
  if (!res.ok) {
    currentState = 'degraded';
    return false;
  }
  currentState = 'connected';
  return true;
}

async function main() {
  // Loopback-only local diagnostic server (never 0.0.0.0)
  const localServer = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: currentState,
          deviceId: DEVICE_ID,
          gatewayOrigin: GATEWAY_ORIGIN,
          bridgePort: BRIDGE_PORT,
          lastReceiptId: lastReceipt?.receiptId || null,
        })
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  if (!ONCE_MODE) {
    localServer.listen(BRIDGE_PORT, '127.0.0.1', () => {
      console.log(`[CRYPTIC Bridge] Loopback health bound at http://127.0.0.1:${BRIDGE_PORT}/health`);
    });
  }

  while (true) {
    try {
      const connected = await connectOutboundOnce();
      console.log(`[CRYPTIC Bridge] Connected outbound to ${GATEWAY_ORIGIN} | Receipt: ${connected.verificationReceipt.receiptId}`);
      if (ONCE_MODE) {
        process.exit(0);
      }

      const intervalMs = connected.heartbeatIntervalMs || 20000;
      while (true) {
        await new Promise((r) => setTimeout(r, intervalMs));
        const ok = await sendHeartbeat();
        if (!ok) break;
      }
    } catch (err) {
      currentState = 'degraded';
      const delayMs = computeBoundedBackoffMs(attempt);
      attempt += 1;
      console.error(`[CRYPTIC Bridge] Connection degraded (${err.message}); retrying in ${delayMs}ms`);
      if (ONCE_MODE) {
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
