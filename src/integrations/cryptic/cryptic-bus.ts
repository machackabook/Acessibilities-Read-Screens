/**
 * CRYPTIC v0.9.3 — CrypticBus Client & Isomorphic Federation Dispatcher
 *
 * Preserves public interfaces:
 * - CrypticBus.command("status")
 * - CrypticBus.aggregate("telemetry.snapshot", { label: "console" })
 * - CrypticBus.bridge("git.status")
 * - CrypticBus.routes()
 */

import type { CrypticEnvelope, CrypticRouteDescriptor } from './cryptic-types.ts';

function makeCorrelationId(prefix = 'cor_bus'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function invalidArgEnvelope<T = null>(command: string, message: string, correlationId: string): CrypticEnvelope<T> {
  return {
    status: 'error',
    ok: false,
    command,
    data: null,
    error: {
      code: 'INVALID_ARGUMENT',
      message,
    },
    correlationId,
    timestamp: new Date().toISOString(),
  };
}

export class CrypticBusClient {
  private baseOrigin: string;

  constructor(baseOrigin = '') {
    this.baseOrigin = baseOrigin.replace(/\/+$/, '');
  }

  public setBaseOrigin(origin: string) {
    this.baseOrigin = origin.replace(/\/+$/, '');
  }

  public resolveUrl(path: string): string {
    if (this.baseOrigin) return `${this.baseOrigin}${path}`;
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${path}`;
    }
    return `http://127.0.0.1:3000${path}`;
  }

  private async fetchJson<T>(
    path: string,
    commandName: string,
    init: RequestInit = {}
  ): Promise<CrypticEnvelope<T>> {
    const correlationId = makeCorrelationId();
    try {
      const res = await fetch(this.resolveUrl(path), {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          'X-Correlation-Id': correlationId,
          ...(init.headers || {}),
        },
      });
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) {
        return {
          status: res.status >= 500 || res.status === 502 || res.status === 503 || res.status === 504 ? 'degraded' : 'error',
          ok: false,
          command: commandName,
          data: (json as T) ?? null,
          error: {
            code: String(json?.errorCode || json?.code || `HTTP_${res.status}`),
            message: String(json?.error || res.statusText || 'Request failed'),
          },
          correlationId: String(json?.correlationId || correlationId),
          timestamp: new Date().toISOString(),
        };
      }
      return {
        status: json?.status === 'degraded' ? 'degraded' : 'success',
        ok: true,
        command: commandName,
        data: json as T,
        correlationId: String(json?.correlationId || correlationId),
        timestamp: new Date().toISOString(),
      };
    } catch (err: unknown) {
      return {
        status: 'error',
        ok: false,
        command: commandName,
        data: null,
        error: {
          code: 'NETWORK_ERROR',
          message: err instanceof Error ? err.message : 'Failed to reach CRYPTIC backend',
        },
        correlationId,
        timestamp: new Date().toISOString(),
      };
    }
  }

  public async command(cmd: string, payload?: Record<string, unknown>): Promise<CrypticEnvelope> {
    const correlationId = makeCorrelationId('cor_cmd');
    if (typeof cmd !== 'string' || !cmd.trim()) {
      return invalidArgEnvelope('command', 'Invalid argument: "cmd" must be a non-empty string.', correlationId);
    }
    const normalized = cmd.trim().toLowerCase();

    if (normalized === 'status') {
      return this.fetchJson('/api/cryptic/status', 'command:status');
    }
    if (normalized === 'registry') {
      return this.fetchJson('/api/registry', 'command:registry');
    }
    if (normalized === 'firebase.config' || normalized === 'firebase') {
      return this.fetchJson('/api/firebase/config', 'command:firebase.config');
    }
    if (normalized === 'bridge.health') {
      return this.fetchJson('/api/bridge/health', 'command:bridge.health');
    }
    if (normalized === 'bridge.status') {
      return this.fetchJson('/api/bridge/status', 'command:bridge.status');
    }
    if (normalized === 'git.status') {
      return this.fetchJson('/api/git/status', 'command:git.status');
    }

    return invalidArgEnvelope(
      `command:${normalized}`,
      `Invalid argument: unknown CrypticBus.command("${cmd}"). Supported: status, registry, firebase.config, bridge.health, bridge.status, git.status.`,
      correlationId
    );
  }

  public async aggregate(topic: string, payload?: Record<string, unknown>): Promise<CrypticEnvelope> {
    const correlationId = makeCorrelationId('cor_agg');
    if (typeof topic !== 'string' || !topic.trim()) {
      return invalidArgEnvelope('aggregate', 'Invalid argument: "topic" must be a non-empty string.', correlationId);
    }
    if (payload !== undefined && (typeof payload !== 'object' || payload === null || Array.isArray(payload))) {
      return invalidArgEnvelope(`aggregate:${topic}`, 'Invalid argument: "payload" must be a plain object.', correlationId);
    }

    const normalized = topic.trim().toLowerCase();
    if (normalized === 'telemetry.snapshot') {
      const label = payload?.label !== undefined ? String(payload.label) : 'console';
      if (!/^[a-zA-Z0-9._:-]{1,64}$/.test(label)) {
        return invalidArgEnvelope(
          'aggregate:telemetry.snapshot',
          'Invalid argument: payload.label must match ^[a-zA-Z0-9._:-]{1,64}$.',
          correlationId
        );
      }
      return this.fetchJson(`/api/telemetry/snapshot?label=${encodeURIComponent(label)}`, 'aggregate:telemetry.snapshot');
    }

    return invalidArgEnvelope(
      `aggregate:${normalized}`,
      `Invalid argument: unsupported aggregate topic "${topic}". Supported: telemetry.snapshot.`,
      correlationId
    );
  }

  public async bridge(action: string, payload?: Record<string, unknown>): Promise<CrypticEnvelope> {
    const correlationId = makeCorrelationId('cor_br');
    if (typeof action !== 'string' || !action.trim()) {
      return invalidArgEnvelope('bridge', 'Invalid argument: "action" must be a non-empty string.', correlationId);
    }
    const normalized = action.trim().toLowerCase();

    if (normalized === 'git.status') {
      return this.fetchJson('/api/git/status', 'bridge:git.status');
    }
    if (normalized === 'health') {
      return this.fetchJson('/api/bridge/health', 'bridge:health');
    }
    if (normalized === 'status') {
      return this.fetchJson('/api/bridge/status', 'bridge:status');
    }
    if (normalized === 'challenge') {
      return this.fetchJson('/api/bridge/challenge', 'bridge:challenge', {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      });
    }
    if (normalized === 'verify') {
      return this.fetchJson('/api/bridge/verify', 'bridge:verify', {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      });
    }

    return invalidArgEnvelope(
      `bridge:${normalized}`,
      `Invalid argument: unsupported bridge action "${action}". Supported: git.status, health, status, challenge, verify.`,
      correlationId
    );
  }

  public routes(): CrypticRouteDescriptor[] {
    return [
      { route: '/api/registry', method: 'GET', subsystem: 'registry', description: 'Canonical CRYPTIC v0.9.3 network service registry' },
      { route: '/api/cryptic/status', method: 'GET', subsystem: 'status', description: 'Same-origin upstream api.crypticnews.org proxy' },
      { route: '/api/firebase/config', method: 'GET', subsystem: 'firebase', description: 'Public Firebase client config (503 when unconfigured)' },
      { route: '/api/bridge/health', method: 'GET', subsystem: 'bridge', description: 'Local bridge federation health summary' },
      { route: '/api/bridge/challenge', method: 'POST', subsystem: 'bridge', description: 'Issue unique HMAC-SHA-256 bridge challenge' },
      { route: '/api/bridge/verify', method: 'POST', subsystem: 'bridge', description: 'Verify challenge HMAC with replay protection & receipt' },
      { route: '/api/bridge/status', method: 'GET', subsystem: 'bridge', description: 'Detailed bridge device & federation state' },
      { route: '/api/mcp', method: 'POST', subsystem: 'mcp', description: 'ChatGPT Remote MCP Streamable HTTP JSON-RPC 2.0 endpoint' },
      { route: '/.well-known/oauth-protected-resource', method: 'GET', subsystem: 'mcp', description: 'OAuth 2.0 Protected Resource Metadata for MCP' },
      { route: '/api/browser/capabilities', method: 'GET', subsystem: 'browser', description: 'Capability-based browser control discovery & context tiers' },
      { route: '/api/browser/execute', method: 'POST', subsystem: 'browser', description: 'Execute origin-verified browser capability or request approval' },
      { route: '/api/browser/approve', method: 'POST', subsystem: 'browser', description: 'Approve or reject pending interactive browser action' },
      { route: '/api/telemetry/snapshot', method: 'GET', subsystem: 'telemetry', description: 'Structured runtime telemetry snapshot' },
      { route: '/api/telemetry/send', method: 'POST', subsystem: 'telemetry', description: 'Dispatch telemetry beacon event to federation log' },
      { route: '/api/git/status', method: 'GET', subsystem: 'bridge', description: 'Read-only working tree git status bridge inspection' },
    ];
  }
}

export const CrypticBus = new CrypticBusClient();
