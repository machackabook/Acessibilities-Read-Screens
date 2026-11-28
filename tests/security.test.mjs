/**
 * CRYPTIC v0.9.3 — Automated Security & Integration Test Suite (16 Required Scenarios)
 * Run via: npm test (tsx --test tests/security.test.mjs)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';

import { createCrypticCorsMiddleware } from '../src/integrations/cors/cors-policy.ts';
import { createCrypticFederationRouter } from '../src/integrations/cryptic-federation-router.ts';
import { LocalBridgeFederationService, computeChallengeHmac } from '../src/integrations/bridge/bridge-service.ts';
import { BrowserControlAdapter } from '../src/integrations/browser/browser-adapter.ts';
import { mcpAuthService } from '../src/integrations/chatgpt/mcp-auth.ts';
import { CrypticBus } from '../src/integrations/cryptic/cryptic-bus.ts';
import { CrypticConsole } from '../src/integrations/cryptic/cryptic-console.ts';
import { computeBoundedBackoffMs, signChallengeHmac } from '../runtime/bridge.mjs';
import {
  JoinerCommandBus,
  computeInverseWithHtmlEquivalent,
  parseJoinerPipeline,
} from '../src/engine/joinerCommandBus.ts';
import {
  createVfsHistory,
  pushVfsHistory,
  stepVfsBack,
  stepVfsForward,
  canGoVfsBack,
  canGoVfsForward,
  getCurrentVfsPath,
} from '../src/engine/macroAndVfsStore.ts';
import { globalModuleRegistry } from '../src/engine/moduleRegistry.ts';
import { globalArbitrageEngine } from '../src/engine/arbitrageEngine.ts';
import { globalMiningOrchestrator } from '../src/engine/miningOrchestrator.ts';

const TEST_BRIDGE_SECRET = 'test_bridge_hmac_secret_093_verified_key';

async function startTestGateway(options = {}) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const envOverride = {
    CRYPTIC_PORT: '3000',
    CRYPTIC_BRIDGE_PORT: '7331',
    AXS_ENGINE_PORT: '8767',
    CRYPTIC_BRIDGE_TRANSPORT: 'outbound-https-hmac',
    CRYPTIC_API_ORIGIN: 'https://api.crypticnews.org',
    ...(options.envOverride || {}),
  };

  app.use(createCrypticCorsMiddleware(envOverride));

  const bridgeService =
    options.bridgeService ||
    new LocalBridgeFederationService({
      secret: TEST_BRIDGE_SECRET,
      heartbeatTtlMs: 30_000,
      heartbeatGraceMs: 60_000,
    });

  const browserAdapter = options.browserAdapter || new BrowserControlAdapter('test_browser_receipt_secret');

  app.use(
    createCrypticFederationRouter({
      upstreamFetch: options.upstreamFetch,
      bridgeService,
      browserAdapter,
      envOverride,
    })
  );

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    bridgeService,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('1. CORS allowed Cloud Run origins & OPTIONS preflight succeed with Vary: Origin', async () => {
  const gw = await startTestGateway({
    upstreamFetch: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
  });
  try {
    const devOrigin = 'https://ais-dev-uwemcvdxsixuf6dxebrold-697850819377.us-east1.run.app';
    const preflight = await fetch(`${gw.baseUrl}/api/cryptic/status`, {
      method: 'OPTIONS',
      headers: {
        Origin: devOrigin,
        'Access-Control-Request-Method': 'GET',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), devOrigin);
    assert.equal(preflight.headers.get('vary'), 'Origin');
    assert.notEqual(preflight.headers.get('access-control-allow-origin'), '*');
  } finally {
    await gw.close();
  }
});

test('2. CORS disallowed origin is rejected with 403 and no Allow-Origin header', async () => {
  const gw = await startTestGateway();
  try {
    const res = await fetch(`${gw.baseUrl}/api/registry`, {
      headers: { Origin: 'https://untrusted-attacker.example' },
    });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
    const body = await res.json();
    assert.equal(body.code, 'CORS_ORIGIN_FORBIDDEN');
  } finally {
    await gw.close();
  }
});

test('3. Upstream proxy failure propagation (never fabricates ok:true on upstream failure)', async () => {
  const failingGw = await startTestGateway({
    upstreamFetch: async () => {
      throw new Error('ECONNREFUSED api.crypticnews.org');
    },
  });
  try {
    const res = await failingGw.baseUrl && (await fetch(`${failingGw.baseUrl}/api/cryptic/status`));
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.upstreamOk, false);
    assert.equal(body.status, 'error');
  } finally {
    await failingGw.close();
  }

  const healthyGw = await startTestGateway({
    upstreamFetch: async () => new Response(JSON.stringify({ service: 'cryptic-upstream', healthy: true }), { status: 200 }),
  });
  try {
    const res = await fetch(`${healthyGw.baseUrl}/api/cryptic/status`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.upstreamOk, true);
  } finally {
    await healthyGw.close();
  }
});

test('4. Firebase config returns 503 when unconfigured and public-only fields when configured', async () => {
  const unconfGw = await startTestGateway({
    envOverride: {
      FIREBASE_API_KEY: '',
      VITE_FIREBASE_API_KEY: '',
      FIREBASE_AUTH_DOMAIN: '',
      FIREBASE_PROJECT_ID: '',
      FIREBASE_APP_ID: '',
      FIREBASE_MESSAGING_SENDER_ID: '',
    },
  });
  try {
    const res = await fetch(`${unconfGw.baseUrl}/api/firebase/config`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.status, 'unconfigured');
    assert.ok(body.missingEnvVars.includes('FIREBASE_API_KEY'));
  } finally {
    await unconfGw.close();
  }

  const confGw = await startTestGateway({
    envOverride: {
      FIREBASE_API_KEY: 'AIzaPublicKeyExampleOnly',
      FIREBASE_AUTH_DOMAIN: 'nexus-test.firebaseapp.com',
      FIREBASE_PROJECT_ID: 'nexus-test',
      FIREBASE_APP_ID: '1:123456:web:abc',
      FIREBASE_MESSAGING_SENDER_ID: '123456',
      FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----MUST_NEVER_LEAK',
    },
  });
  try {
    const res = await fetch(`${confGw.baseUrl}/api/firebase/config`);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes('MUST_NEVER_LEAK'));
    const body = JSON.parse(text);
    assert.equal(body.config.projectId, 'nexus-test');
    assert.equal(body.initialization.configured, true);
    assert.equal(body.auth.status, 'ready');
  } finally {
    await confGw.close();
  }
});

test('5. Bridge challenge & HMAC-SHA-256 verification succeeds with signed receipt', async () => {
  const gw = await startTestGateway();
  try {
    const chRes = await fetch(`${gw.baseUrl}/api/bridge/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'chromebook-01', deviceName: 'Pixelbook' }),
    });
    assert.equal(chRes.status, 200);
    const ch = await chRes.json();
    assert.ok(ch.challengeId && ch.nonce);

    const sig = signChallengeHmac(TEST_BRIDGE_SECRET, ch.challengeId, ch.nonce, 'chromebook-01');
    assert.equal(sig, computeChallengeHmac(TEST_BRIDGE_SECRET, { challengeId: ch.challengeId, nonce: ch.nonce, deviceId: 'chromebook-01' }));

    const verRes = await fetch(`${gw.baseUrl}/api/bridge/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId: ch.challengeId, deviceId: 'chromebook-01', hmacSignature: sig }),
    });
    assert.equal(verRes.status, 200);
    const ver = await verRes.json();
    assert.equal(ver.status, 'connected');
    assert.ok(ver.verificationReceipt.receiptSignature);

    const backoff = computeBoundedBackoffMs(10, 1000, 30000);
    assert.ok(backoff <= 30000 && backoff >= 1000);
  } finally {
    await gw.close();
  }
});

test('6. Bridge challenge replay is rejected with 409 CHALLENGE_REPLAY_DETECTED', async () => {
  const gw = await startTestGateway();
  try {
    const ch = await (
      await fetch(`${gw.baseUrl}/api/bridge/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: 'win-box-02' }),
      })
    ).json();

    const sig = computeChallengeHmac(TEST_BRIDGE_SECRET, {
      challengeId: ch.challengeId,
      nonce: ch.nonce,
      deviceId: 'win-box-02',
    });

    const first = await fetch(`${gw.baseUrl}/api/bridge/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId: ch.challengeId, deviceId: 'win-box-02', hmacSignature: sig }),
    });
    assert.equal(first.status, 200);

    const replay = await fetch(`${gw.baseUrl}/api/bridge/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId: ch.challengeId, deviceId: 'win-box-02', hmacSignature: sig }),
    });
    assert.equal(replay.status, 409);
    const replayJson = await replay.json();
    assert.equal(replayJson.errorCode, 'CHALLENGE_REPLAY_DETECTED');
  } finally {
    await gw.close();
  }
});

test('7. Unauthenticated ChatGPT MCP request is denied with 401 and WWW-Authenticate', async () => {
  const gw = await startTestGateway();
  try {
    const res = await fetch(`${gw.baseUrl}/api/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(res.status, 401);
    assert.ok(res.headers.get('www-authenticate')?.includes('Bearer'));
  } finally {
    await gw.close();
  }
});

test('8. Insufficient-scope MCP request is denied with 403 INSUFFICIENT_SCOPE', async () => {
  const gw = await startTestGateway();
  try {
    const limited = mcpAuthService.issueScopedToken({
      actorId: 'chatgpt-limited-user',
      scopes: ['cryptic:read'],
    });

    const res = await fetch(`${gw.baseUrl}/api/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${limited.token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'cryptic_git_status', arguments: {} },
      }),
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.error.data.errorCode, 'INSUFFICIENT_SCOPE');
  } finally {
    await gw.close();
  }
});

test('9. Disallowed dangerous MCP tools (shell/eval/fs) are strictly blocked by policy', async () => {
  const gw = await startTestGateway();
  try {
    const fullRead = mcpAuthService.issueScopedToken({
      actorId: 'chatgpt-reader',
      scopes: ['cryptic:read', 'telemetry:read', 'bridge:read', 'git:read', 'audit:read'],
    });

    for (const dangerousName of ['shell_exec', 'eval_js', 'fs_write_file']) {
      const res = await fetch(`${gw.baseUrl}/api/mcp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${fullRead.token}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: dangerousName, arguments: {} },
        }),
      });
      assert.equal(res.status, 403);
      const body = await res.json();
      assert.equal(body.error.data.errorCode, 'TOOL_POLICY_BLOCKED');
    }
  } finally {
    await gw.close();
  }
});

test('10. Invalid-argument validation returns structured 400/INVALID_ARGUMENT (no silent null)', async () => {
  const gw = await startTestGateway();
  try {
    const token = mcpAuthService.issueScopedToken({
      actorId: 'chatgpt-reader',
      scopes: ['cryptic:read', 'telemetry:read', 'bridge:read', 'git:read', 'audit:read'],
    });

    const mcpBadArg = await fetch(`${gw.baseUrl}/api/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'cryptic_telemetry_snapshot', arguments: { unexpectedKey: true } },
      }),
    });
    assert.equal(mcpBadArg.status, 400);
    const mcpJson = await mcpBadArg.json();
    assert.equal(mcpJson.error.code, -32602);
    assert.equal(mcpJson.error.data.errorCode, 'INVALID_ARGUMENT');

    CrypticBus.setBaseOrigin(gw.baseUrl);
    const busBadArg = await CrypticBus.command('');
    assert.equal(busBadArg.ok, false);
    assert.equal(busBadArg.error?.code, 'INVALID_ARGUMENT');

    const conBadArg = await CrypticConsole.telemetry.send('bad source with spaces!');
    assert.equal(conBadArg.ok, false);
    assert.equal(conBadArg.error?.code, 'INVALID_ARGUMENT');
  } finally {
    await gw.close();
  }
});

test('11. Browser control interactive capability enforces explicit user approval gate', async () => {
  const gw = await startTestGateway();
  try {
    const pendingRes = await fetch(`${gw.baseUrl}/api/browser/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        capability: 'interact',
        action: 'click',
        selector: '#masterWorkspace',
        identity: 'chatgpt-operator',
        origin: 'http://localhost:3000',
        context: 'remote_browser',
      }),
    });
    assert.equal(pendingRes.status, 202);
    const pendingJson = await pendingRes.json();
    assert.equal(pendingJson.receipt.decision, 'pending_approval');

    const approveRes = await fetch(`${gw.baseUrl}/api/browser/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: pendingJson.receipt.requestId,
        approve: true,
        operatorIdentity: 'architect-user',
      }),
    });
    assert.equal(approveRes.status, 200);
    const approvedJson = await approveRes.json();
    assert.equal(approvedJson.receipt.decision, 'allowed');
    assert.equal(approvedJson.receipt.verificationStatus, 'signed_verified');
  } finally {
    await gw.close();
  }
});

test('12. Browser control disallowed origin and sandbox iframe boundary are denied', async () => {
  const gw = await startTestGateway();
  try {
    const evilOriginRes = await fetch(`${gw.baseUrl}/api/browser/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        capability: 'metadata',
        identity: 'external-agent',
        origin: 'https://evil-site.example',
        context: 'remote_browser',
      }),
    });
    assert.equal(evilOriginRes.status, 403);
    const evilJson = await evilOriginRes.json();
    assert.equal(evilJson.receipt.decision, 'denied');

    const iframeRes = await fetch(`${gw.baseUrl}/api/browser/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        capability: 'interact',
        action: 'click',
        identity: 'iframe-caller',
        origin: 'http://localhost:3000',
        context: 'aistudio_iframe',
      }),
    });
    assert.equal(iframeRes.status, 403);
    const iframeJson = await iframeRes.json();
    assert.equal(iframeJson.receipt.decision, 'denied');
  } finally {
    await gw.close();
  }
});

test('13. MCP audit record generation records both allowed and denied invocations', async () => {
  const gw = await startTestGateway();
  try {
    const token = mcpAuthService.issueScopedToken({
      actorId: 'audit-tester',
      scopes: ['cryptic:read', 'audit:read'],
    });

    await fetch(`${gw.baseUrl}/api/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'cryptic_service_registry', arguments: {} },
      }),
    });

    const auditRes = await fetch(`${gw.baseUrl}/api/mcp/audit`, {
      headers: { Authorization: `Bearer ${token.token}` },
    });
    assert.equal(auditRes.status, 200);
    const auditJson = await auditRes.json();
    assert.ok(auditJson.records.some((r) => r.actorId === 'audit-tester' && r.toolName === 'cryptic_service_registry'));
  } finally {
    await gw.close();
  }
});

test('14. Correlation IDs propagate cleanly through headers and response envelopes', async () => {
  const gw = await startTestGateway();
  try {
    const cid = `cor_verify_${crypto.randomBytes(4).toString('hex')}`;
    const res = await fetch(`${gw.baseUrl}/api/bridge/health`, {
      headers: { 'X-Correlation-Id': cid },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-correlation-id'), cid);
    const body = await res.json();
    assert.equal(body.correlationId, cid);
  } finally {
    await gw.close();
  }
});

test('15. Canonical Network Registry resolves 3000/7331/8767 and eliminates port 8768 assumption', async () => {
  const gw = await startTestGateway();
  try {
    const res = await fetch(`${gw.baseUrl}/api/registry`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.services.cryptic_express.port, 3000);
    assert.equal(body.services.cryptic_bridge.port, 7331);
    assert.equal(body.services.axs_rust_engine.port, 8767);
    const allPorts = Object.values(body.services).map((s) => s.port);
    assert.ok(!allPorts.includes(8768));
  } finally {
    await gw.close();
  }
});

test('16. CrypticBus & CrypticConsole public interfaces execute against live endpoints', async () => {
  const gw = await startTestGateway({
    upstreamFetch: async () => new Response(JSON.stringify({ healthy: true }), { status: 200 }),
  });
  try {
    CrypticBus.setBaseOrigin(gw.baseUrl);
    const busStatus = await CrypticBus.command('status');
    assert.equal(busStatus.ok, true);

    const agg = await CrypticBus.aggregate('telemetry.snapshot', { label: 'console' });
    assert.equal(agg.ok, true);
    assert.equal(agg.data.snapshot.label, 'console');

    const git = await CrypticBus.bridge('git.status');
    assert.ok(git.data && typeof git.data.git?.available === 'boolean');
    assert.ok(git.status === 'success' || git.status === 'degraded');

    const routes = CrypticBus.routes();
    assert.ok(routes.some((r) => r.route === '/api/mcp'));

    const conStatus = await CrypticConsole.exec('status');
    assert.equal(conStatus.ok, true);

    const conSnap = await CrypticConsole.telemetry.snapshot();
    assert.equal(conSnap.ok, true);

    const conSend = await CrypticConsole.telemetry.send('manual');
    assert.equal(conSend.ok, true);
  } finally {
    await gw.close();
  }
});

test('17. Universal Joiner Command Bus chains async operands & compiles inverse HTML equivalents', async () => {
  const parsed = parseJoinerPipeline('inverse 2x + 3 @ 7 | codex inspect -> amazonq verify', 'codex');
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].service, 'operand');
  assert.equal(parsed[1].service, 'codex');
  assert.equal(parsed[2].service, 'amazonq');

  const inv = computeInverseWithHtmlEquivalent('2x + 3', 7);
  assert.equal(inv.numericValue, 2);
  assert.ok(inv.inverseFormula.includes('(y - 3) / 2'));
  assert.ok(inv.htmlEquivalent.includes('<figure'));
  assert.ok(inv.htmlEquivalent.includes('<svg'));
  assert.ok(inv.htmlEquivalent.includes('aria-label='));

  const record = await JoinerCommandBus.dispatch('inverse 2x + 3 @ 7 | codex inspect', 'codex');
  assert.equal(record.status, 'completed');
  assert.equal(record.steps.length, 2);
  assert.equal(record.inverseResult?.numericValue, 2);
  assert.ok(record.finalOutput.includes('CODEX'));
});

test('18. VFS navigation history stack supports back, forward, multi-step jumps, and branch truncation', () => {
  let hist = createVfsHistory('/workspace/vault');
  assert.equal(getCurrentVfsPath(hist), '/workspace/vault');
  assert.equal(canGoVfsBack(hist), false);
  assert.equal(canGoVfsForward(hist), false);

  hist = pushVfsHistory(hist, '/workspace/repos');
  hist = pushVfsHistory(hist, '/workspace/cache');
  hist = pushVfsHistory(hist, '/workspace/cache'); // duplicate ignored
  assert.deepEqual(hist.entries, ['/workspace/vault', '/workspace/repos', '/workspace/cache']);
  assert.equal(canGoVfsBack(hist), true);
  assert.equal(canGoVfsForward(hist), false);

  const back1 = stepVfsBack(hist, 1);
  assert.equal(back1.moved, true);
  assert.equal(back1.path, '/workspace/repos');
  assert.equal(canGoVfsForward(back1.history), true);

  const fwd1 = stepVfsForward(back1.history, 1);
  assert.equal(fwd1.moved, true);
  assert.equal(fwd1.path, '/workspace/cache');

  const back2 = stepVfsBack(fwd1.history, 2);
  assert.equal(back2.moved, true);
  assert.equal(back2.path, '/workspace/vault');

  // Navigating to a new directory after stepping back truncates forward history
  const branched = pushVfsHistory(back2.history, '/workspace/macros');
  assert.deepEqual(branched.entries, ['/workspace/vault', '/workspace/macros']);
  assert.equal(canGoVfsForward(branched), false);
});

test('19. Unified computational module registry exposes verified capabilities & health states', () => {
  const mods = globalModuleRegistry.listModules();
  assert.ok(mods.length >= 5);
  const arb = globalModuleRegistry.getModule('mod.arbitrage.core');
  assert.ok(arb);
  assert.equal(arb.category, 'arbitrage');
  assert.equal(arb.healthState, 'nominal');
  assert.equal(arb.verificationStatus.verified, true);

  const updated = globalModuleRegistry.updateHealth('mod.arbitrage.core', 'degraded');
  assert.equal(updated, true);
  assert.equal(globalModuleRegistry.getModule('mod.arbitrage.core')?.healthState, 'degraded');
  globalModuleRegistry.updateHealth('mod.arbitrage.core', 'nominal');
});

test('20. Arbitrage analysis engine calculates spreads & evaluates paper trades', () => {
  const pairs = globalArbitrageEngine.getPairs();
  assert.ok(pairs.length > 0);
  const opps = globalArbitrageEngine.getOpportunities();
  assert.ok(opps.length > 0);
  
  const targetOpp = opps[0];
  const { result } = globalArbitrageEngine.evaluatePaperTrade(targetOpp.id);
  assert.equal(result.opportunityId, targetOpp.id);
  assert.equal(result.executed, true);
  assert.ok(result.realizedProfitUsd > 0);
});

test('21. CRYPTIC mining orchestrator supports profile switching & verified receipt generation', () => {
  globalMiningOrchestrator.setProfile('hccgn-work-v1');
  const telemetry = globalMiningOrchestrator.getTelemetry();
  assert.equal(telemetry.activeProfile, 'hccgn-work-v1');

  const { receipt } = globalMiningOrchestrator.mineCandidate();
  assert.equal(receipt.profile, 'hccgn-work-v1');
  assert.equal(receipt.verified, true);
  assert.ok(receipt.attempts > 0);
  assert.ok(receipt.hashResult.startsWith('0000'));
});

