/**
 * CRYPTIC v0.9.3 — Unified Express Federation Router
 *
 * Mounts:
 * - GET  /api/registry
 * - GET  /api/cryptic/status (same-origin upstream proxy with strict error propagation)
 * - GET  /api/firebase/config (public client config; 503 structured envelope if missing)
 * - GET  /api/bridge/health
 * - POST /api/bridge/challenge
 * - POST /api/bridge/verify
 * - POST /api/bridge/heartbeat
 * - GET  /api/bridge/status
 * - GET  /api/telemetry/snapshot
 * - POST /api/telemetry/send
 * - GET  /api/git/status
 * - GET  /api/browser/capabilities
 * - POST /api/browser/execute
 * - POST /api/browser/approve
 * - GET  /api/browser/receipts
 * - ChatGPT Remote MCP router (/api/mcp, /.well-known/oauth-protected-resource, /api/mcp/audit)
 */

import express from 'express';
import { resolveNetworkRegistry } from './registry/network-registry.ts';
import { resolvePublicFirebaseConfig } from './firebase/firebase-config.ts';
import { localBridgeService, type LocalBridgeFederationService } from './bridge/bridge-service.ts';
import { createChatGptMcpRouter } from './chatgpt/mcp-server.ts';
import { getSafeGitStatus } from './chatgpt/mcp-tools.ts';
import { browserControlAdapter, type BrowserControlAdapter } from './browser/browser-adapter.ts';
import type { BrowserControlRequest } from './browser/browser-types.ts';

export interface FederationRouterOptions {
  upstreamFetch?: typeof fetch;
  bridgeService?: LocalBridgeFederationService;
  browserAdapter?: BrowserControlAdapter;
  envOverride?: Record<string, string | undefined>;
  getMeshNodes?: () => Array<{ id: string; name: string; port: string; status: string; protocol: string }>;
  getCommandCount?: () => number;
}

interface TelemetryEventRecord {
  eventId: string;
  source: string;
  metadata: Record<string, unknown>;
  correlationId: string;
  timestamp: string;
}

export function createCrypticFederationRouter(options: FederationRouterOptions = {}) {
  const router = express.Router();
  const bridge = options.bridgeService ?? localBridgeService;
  const browser = options.browserAdapter ?? browserControlAdapter;
  const fetchImpl = options.upstreamFetch ?? fetch;
  const telemetryEvents: TelemetryEventRecord[] = [];

  const getNodes =
    options.getMeshNodes ??
    (() => [
      { id: 'codex', name: 'Codex Instance', port: '8080', status: 'online', protocol: 'HTTP/2' },
      { id: 'gemini', name: 'Gemini w/ Jules', port: '8081', status: 'online', protocol: 'gRPC/GenAI' },
      { id: 'amazonq', name: 'Amazon Q Dispatcher', port: '8082', status: 'online', protocol: 'REST/WSS' },
      { id: 'operand', name: 'Von Neumann Math Operand Engine', port: '8083', status: 'online', protocol: 'Compute/WebGL' },
    ]);

  async function probeUpstreamStatus(correlationId: string) {
    const registry = resolveNetworkRegistry(options.envOverride);
    const upstreamOrigin = registry.services.cryptic_api_upstream.origin;
    const env = options.envOverride ?? process.env;
    const timeoutMs = Math.max(
      250,
      Math.min(15000, Number.parseInt(env.CRYPTIC_API_TIMEOUT_MS || '4000', 10) || 4000)
    );

    const targetUrl = `${upstreamOrigin}/status`;
    const startedAt = Date.now();

    try {
      const response = await fetchImpl(targetUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'cryptic-v0.9.3-gateway',
          'X-Correlation-Id': correlationId,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      const latencyMs = Date.now() - startedAt;
      const rawText = await response.text().catch(() => '');
      let parsedBody: unknown = null;
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText);
        } catch {
          parsedBody = { rawPreview: rawText.slice(0, 200) };
        }
      }

      if (!response.ok) {
        return {
          httpStatus: 502,
          envelope: {
            status: 'error' as const,
            ok: false,
            upstreamOk: false,
            upstreamOrigin,
            upstreamUrl: targetUrl,
            upstreamStatus: response.status,
            latencyMs,
            errorCode: 'UPSTREAM_HTTP_ERROR',
            error: `Upstream "${targetUrl}" responded with HTTP ${response.status}.`,
            upstreamPayload: parsedBody,
            registryVersion: registry.registryVersion,
            bridgeState: bridge.getAggregateState(),
            correlationId,
            timestamp: new Date().toISOString(),
          },
        };
      }

      return {
        httpStatus: 200,
        envelope: {
          status: 'ok' as const,
          ok: true,
          upstreamOk: true,
          upstreamOrigin,
          upstreamUrl: targetUrl,
          upstreamStatus: response.status,
          latencyMs,
          upstreamPayload: parsedBody,
          registryVersion: registry.registryVersion,
          bridgeState: bridge.getAggregateState(),
          correlationId,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - startedAt;
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError' || /timeout|aborted/i.test(err.message));

      return {
        httpStatus: isTimeout ? 504 : 502,
        envelope: {
          status: 'error' as const,
          ok: false,
          upstreamOk: false,
          upstreamOrigin,
          upstreamUrl: targetUrl,
          upstreamStatus: null,
          latencyMs,
          errorCode: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
          error: err instanceof Error ? err.message : 'Failed to connect to upstream api.crypticnews.org',
          registryVersion: registry.registryVersion,
          bridgeState: bridge.getAggregateState(),
          correlationId,
          timestamp: new Date().toISOString(),
        },
      };
    }
  }

  function buildTelemetrySnapshot(label = 'console') {
    const registry = resolveNetworkRegistry(options.envOverride);
    const bridgeHealth = bridge.getHealthSummary();
    return {
      label,
      project: registry.project,
      version: registry.registryVersion,
      bridgeState: bridgeHealth.state,
      registeredDevices: bridgeHealth.registeredDevices,
      connectedDevices: bridgeHealth.connectedDevices,
      meshNodesOnline: getNodes().filter((n) => n.status === 'online').length,
      commandCount: options.getCommandCount ? options.getCommandCount() : 0,
      recentTelemetryEvents: telemetryEvents.slice(0, 10),
      processUptimeSec: Math.round(process.uptime()),
      capturedAt: new Date().toISOString(),
    };
  }

  // Canonical Network Registry
  router.get('/api/registry', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_reg_${Date.now()}`;
    const registry = resolveNetworkRegistry(options.envOverride);
    return res.json({
      status: 'ok',
      ok: true,
      ...registry,
      correlationId,
    });
  });

  // Phase 3: Same-Origin Status Proxy (NEVER fabricates success when upstream fails)
  router.get('/api/cryptic/status', async (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_stat_${Date.now()}`;
    const result = await probeUpstreamStatus(correlationId);
    return res.status(result.httpStatus).json(result.envelope);
  });

  // Phase 4: Public Firebase Client Configuration (503 when unconfigured, zero secrets)
  router.get('/api/firebase/config', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_fb_${Date.now()}`;
    const resolved = resolvePublicFirebaseConfig(options.envOverride, correlationId);
    return res.status(resolved.httpStatus).json({
      status: resolved.status,
      ok: resolved.ok,
      config: resolved.config,
      missingFields: resolved.missingFields,
      missingEnvVars: resolved.missingEnvVars,
      initialization: resolved.initialization,
      auth: resolved.auth,
      correlationId: resolved.correlationId,
      timestamp: resolved.timestamp,
    });
  });

  // Phase 5: Local Bridge Federation Routes
  router.get('/api/bridge/health', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bh_${Date.now()}`;
    const summary = bridge.getHealthSummary(correlationId);
    return res.json(summary);
  });

  router.get('/api/bridge/status', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bs_${Date.now()}`;
    const detail = bridge.getDetailedStatus(correlationId);
    return res.json(detail);
  });

  router.post('/api/bridge/challenge', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bc_${Date.now()}`;
    const result = bridge.issueChallenge({
      deviceId: req.body?.deviceId,
      deviceName: req.body?.deviceName,
      platform: req.body?.platform,
      capabilities: req.body?.capabilities,
      correlationId,
    });

    if (!result.ok) {
      return res.status(result.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: result.errorCode,
        error: result.error,
        correlationId: result.correlationId,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      ok: true,
      ...result.data,
    });
  });

  router.post('/api/bridge/verify', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bv_${Date.now()}`;
    const result = bridge.verifyChallenge({
      challengeId: req.body?.challengeId,
      deviceId: req.body?.deviceId,
      hmacSignature: req.body?.hmacSignature,
      correlationId,
    });

    if (!result.ok) {
      return res.status(result.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: result.errorCode,
        error: result.error,
        correlationId: result.correlationId,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      ok: true,
      ...result.data,
    });
  });

  router.post('/api/bridge/heartbeat', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bhb_${Date.now()}`;
    const authHeader = req.headers.authorization;
    const token = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];
    const result = bridge.recordHeartbeat({
      bridgeToken: token,
      deviceId: req.body?.deviceId,
      degraded: req.body?.degraded,
      degradedReason: req.body?.degradedReason,
      correlationId,
    });

    if (!result.ok) {
      return res.status(result.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: result.errorCode,
        error: result.error,
        correlationId: result.correlationId,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(200).json({
      ok: true,
      ...result.data,
    });
  });

  // Telemetry & Git Read-Only Endpoints (Backing CrypticBus & CrypticConsole)
  router.get('/api/telemetry/snapshot', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_ts_${Date.now()}`;
    const rawLabel = req.query.label !== undefined ? String(req.query.label) : 'console';
    if (!/^[a-zA-Z0-9._:-]{1,64}$/.test(rawLabel)) {
      return res.status(400).json({
        status: 'error',
        ok: false,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "label" query parameter must match ^[a-zA-Z0-9._:-]{1,64}$.',
        correlationId,
      });
    }

    return res.json({
      status: 'ok',
      ok: true,
      snapshot: buildTelemetrySnapshot(rawLabel),
      correlationId,
    });
  });

  router.post('/api/telemetry/send', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_td_${Date.now()}`;
    const source = req.body?.source;
    if (typeof source !== 'string' || !/^[a-zA-Z0-9._:-]{1,64}$/.test(source.trim())) {
      return res.status(400).json({
        status: 'error',
        ok: false,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "source" body string (1-64 safe chars) is required.',
        correlationId,
      });
    }

    const metadata =
      req.body?.metadata && typeof req.body.metadata === 'object' && !Array.isArray(req.body.metadata)
        ? (req.body.metadata as Record<string, unknown>)
        : {};

    const entry: TelemetryEventRecord = {
      eventId: `tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: source.trim(),
      metadata,
      correlationId,
      timestamp: new Date().toISOString(),
    };
    telemetryEvents.unshift(entry);
    if (telemetryEvents.length > 50) telemetryEvents.length = 50;

    return res.json({
      status: 'ok',
      ok: true,
      accepted: true,
      event: entry,
      correlationId,
    });
  });

  router.get('/api/git/status', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_git_${Date.now()}`;
    const git = getSafeGitStatus(40);
    return res.json({
      status: git.available ? 'ok' : 'degraded',
      ok: git.available,
      git,
      correlationId,
      timestamp: new Date().toISOString(),
    });
  });

  // Phase 7: Capability-Based Browser Control Adapter Routes
  router.get('/api/browser/capabilities', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_brc_${Date.now()}`;
    return res.json({
      ok: true,
      ...browser.getCapabilitiesSummary(),
      correlationId,
    });
  });

  router.post('/api/browser/execute', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bre_${Date.now()}`;
    const body = (req.body || {}) as Partial<BrowserControlRequest>;
    const outcome = browser.execute(body);
    return res.status(outcome.statusCode).json({
      status: outcome.receipt.decision === 'denied' ? 'error' : outcome.receipt.decision === 'pending_approval' ? 'pending_approval' : 'ok',
      ok: outcome.receipt.decision === 'allowed',
      receipt: outcome.receipt,
      approvalRequired: outcome.approvalRequired ?? null,
      correlationId,
    });
  });

  router.post('/api/browser/approve', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_bra_${Date.now()}`;
    const { requestId, approve, operatorIdentity } = req.body || {};
    if (typeof approve !== 'boolean') {
      return res.status(400).json({
        status: 'error',
        ok: false,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "approve" boolean is required.',
        correlationId,
      });
    }
    const resolved = browser.resolveApproval(
      String(requestId || ''),
      approve,
      typeof operatorIdentity === 'string' && operatorIdentity.trim() ? operatorIdentity.trim() : 'workstation-operator'
    );
    if (!resolved.ok) {
      return res.status(resolved.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: 'INVALID_ARGUMENT',
        error: resolved.error,
        correlationId,
      });
    }
    return res.status(resolved.statusCode).json({
      status: 'ok',
      ok: true,
      approved: resolved.approved,
      receipt: resolved.receipt,
      correlationId,
    });
  });

  router.get('/api/browser/receipts', (req, res) => {
    const correlationId = (res.getHeader('X-Correlation-Id') as string) || `cor_brr_${Date.now()}`;
    return res.json({
      status: 'ok',
      ok: true,
      receipts: browser.getReceipts(50),
      correlationId,
    });
  });

  // Phase 6: ChatGPT Remote MCP Gateway
  router.use(
    createChatGptMcpRouter({
      getMeshNodes: getNodes,
      getTelemetrySnapshot: buildTelemetrySnapshot,
      getUpstreamStatus: async () => {
        const res = await probeUpstreamStatus(`cor_mcp_up_${Date.now()}`);
        return res.envelope;
      },
    })
  );

  return router;
}
