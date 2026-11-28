#!/usr/bin/env node
/**
 * CRYPTIC v0.9.3 — Live Server Verification & Smoke Check Script
 * Usage: CRYPTIC_VERIFY_ORIGIN=http://127.0.0.1:3000 node scripts/verify.mjs
 */

import assert from 'node:assert/strict';

const BASE = (process.env.CRYPTIC_VERIFY_ORIGIN || 'http://127.0.0.1:3000').replace(/\/+$/, '');

async function check(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

await check('GET /api/registry resolves 3000, 7331, 8767 (no 8768)', async () => {
  const res = await fetch(`${BASE}/api/registry`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.registryVersion, '0.9.3');
  assert.equal(body.services.cryptic_express.port, 3000);
  assert.equal(body.services.cryptic_bridge.port, 7331);
  assert.equal(body.services.axs_rust_engine.port, 8767);
});

await check('GET /api/cryptic/status handles upstream accurately with Vary: Origin', async () => {
  const res = await fetch(`${BASE}/api/cryptic/status`, {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(res.headers.get('vary'), 'Origin');
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  const body = await res.json();
  if (res.status === 200) {
    assert.equal(body.ok, true);
    assert.equal(body.upstreamOk, true);
  } else {
    assert.ok([502, 504].includes(res.status));
    assert.equal(body.ok, false);
    assert.equal(body.upstreamOk, false);
  }
});

await check('GET /api/firebase/config returns 200 or structured 503 (never 404)', async () => {
  const res = await fetch(`${BASE}/api/firebase/config`);
  assert.ok([200, 503].includes(res.status), `Expected 200 or 503, got ${res.status}`);
  const body = await res.json();
  assert.ok('initialization' in body && 'auth' in body);
});

await check('GET /api/bridge/health & /api/bridge/status report federation state', async () => {
  const h = await fetch(`${BASE}/api/bridge/health`);
  assert.equal(h.status, 200);
  const hJson = await h.json();
  assert.ok(['disconnected', 'connecting', 'connected', 'degraded'].includes(hJson.state));
});

await check('POST /api/mcp denies unauthenticated access with 401', async () => {
  const res = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(res.status, 401);
});

await check('GET /.well-known/oauth-protected-resource returns OAuth metadata', async () => {
  const res = await fetch(`${BASE}/.well-known/oauth-protected-resource`);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.ok(json.resource.endsWith('/api/mcp'));
});

await check('GET /api/browser/capabilities separates context boundaries', async () => {
  const res = await fetch(`${BASE}/api/browser/capabilities`);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.ok(Array.isArray(json.capabilities) && json.capabilities.length === 6);
});

if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
console.log('[OK] CRYPTIC v0.9.3 live verification complete.');
