/**
 * CRYPTIC v0.9.3 — Canonical Network & Service Registry
 * Project: Hamiltonian Test / GAIA / NEXUS
 * Baseline: CRYPTIC v0.9.2
 *
 * Single source of truth for service ports, transports, and origins.
 * Note: Legacy unexplained port 8768 health-probe assumptions are explicitly removed.
 */

export interface ServiceEndpointEntry {
  id: 'cryptic_express' | 'cryptic_bridge' | 'axs_rust_engine' | 'cryptic_api_upstream';
  name: string;
  port: number | null;
  protocol: string;
  transport: string;
  origin: string;
  bindHost: string;
  publicExposure: 'hosted_gateway' | 'localhost_outbound_only' | 'local_loopback_only' | 'external_upstream';
  healthPath: string;
  notes: string;
}

export interface NetworkRegistrySnapshot {
  registryVersion: string;
  baselineVersion: string;
  project: string;
  architect: string;
  generatedAt: string;
  removedAssumptions: string[];
  services: Record<ServiceEndpointEntry['id'], ServiceEndpointEntry>;
  allowedCorsOrigins: string[];
}

export const DEFAULT_ALLOWED_CORS_ORIGINS = [
  'https://ais-dev-uwemcvdxsixuf6dxebrold-697850819377.us-east1.run.app',
  'https://ais-pre-uwemcvdxsixuf6dxebrold-697850819377.us-east1.run.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback;
}

function getEnvRecord(): Record<string, string | undefined> {
  if (typeof process !== 'undefined' && process?.env) {
    return process.env;
  }
  return {};
}

export function resolveNetworkRegistry(envOverride?: Record<string, string | undefined>): NetworkRegistrySnapshot {
  const env = envOverride ?? getEnvRecord();

  const crypticPort = parsePort(env.CRYPTIC_PORT ?? env.PORT, 3000);
  const bridgePort = parsePort(env.CRYPTIC_BRIDGE_PORT, 7331);
  const axsEnginePort = parsePort(env.AXS_ENGINE_PORT, 8767);
  const bridgeTransport = (env.CRYPTIC_BRIDGE_TRANSPORT || 'outbound-https-hmac').trim();
  const apiOrigin = (env.CRYPTIC_API_ORIGIN || 'https://api.crypticnews.org').trim().replace(/\/+$/, '');
  const appUrl = (env.APP_URL || '').trim().replace(/\/+$/, '');

  const extraCors = (env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const originSet = new Set<string>([
    ...DEFAULT_ALLOWED_CORS_ORIGINS,
    `http://localhost:${crypticPort}`,
    `http://127.0.0.1:${crypticPort}`,
    ...extraCors,
  ]);
  if (appUrl) {
    originSet.add(appUrl);
  }

  return {
    registryVersion: '0.9.3',
    baselineVersion: '0.9.2',
    project: 'Hamiltonian Test / GAIA / NEXUS',
    architect: 'The Architect / Nexus / Cryptic News LLC',
    generatedAt: new Date().toISOString(),
    removedAssumptions: [
      'Port 8768 unverified health-probe assumption removed in CRYPTIC v0.9.3; all clients must resolve via canonical registry.',
    ],
    services: {
      cryptic_express: {
        id: 'cryptic_express',
        name: 'CRYPTIC Express Gateway & UI Server',
        port: crypticPort,
        protocol: 'HTTP/1.1',
        transport: 'same-origin-express',
        origin: appUrl || `http://localhost:${crypticPort}`,
        bindHost: '0.0.0.0',
        publicExposure: 'hosted_gateway',
        healthPath: '/api/cryptic/status',
        notes: 'Primary AI Studio / Cloud Run Express entry point with same-origin proxies and MCP HTTP transport.',
      },
      cryptic_bridge: {
        id: 'cryptic_bridge',
        name: 'CRYPTIC Local Bridge Federation Agent',
        port: bridgePort,
        protocol: 'HTTPS / HMAC-SHA-256',
        transport: bridgeTransport,
        origin: `http://127.0.0.1:${bridgePort}`,
        bindHost: '127.0.0.1',
        publicExposure: 'localhost_outbound_only',
        healthPath: '/api/bridge/health',
        notes: 'Initiates outbound authenticated HMAC challenge-response connection to hosted gateway; never publicly exposed.',
      },
      axs_rust_engine: {
        id: 'axs_rust_engine',
        name: 'AXS Rust Accessibility & Solver Engine',
        port: axsEnginePort,
        protocol: 'HTTP / IPC',
        transport: 'local-loopback',
        origin: `http://127.0.0.1:${axsEnginePort}`,
        bindHost: '127.0.0.1',
        publicExposure: 'local_loopback_only',
        healthPath: '/health',
        notes: 'Registered local AXS Rust engine port (8767). Replaces prior erroneous 8768 probe assumption.',
      },
      cryptic_api_upstream: {
        id: 'cryptic_api_upstream',
        name: 'Cryptic News Upstream Control API',
        port: null,
        protocol: 'HTTPS',
        transport: 'server-side-proxy',
        origin: apiOrigin,
        bindHost: 'remote',
        publicExposure: 'external_upstream',
        healthPath: '/status',
        notes: 'Accessed exclusively through same-origin backend proxy GET /api/cryptic/status to satisfy Cloud Run CORS.',
      },
    },
    allowedCorsOrigins: Array.from(originSet),
  };
}

export function resolveServiceOrigin(
  serviceId: ServiceEndpointEntry['id'],
  envOverride?: Record<string, string | undefined>
): string {
  const registry = resolveNetworkRegistry(envOverride);
  return registry.services[serviceId].origin;
}
