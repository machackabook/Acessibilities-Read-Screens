/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Tools & Strict Argument Validators
 *
 * Implements read-only tools:
 * - cryptic_status
 * - cryptic_telemetry_snapshot
 * - cryptic_bridge_health
 * - cryptic_nodes_list
 * - cryptic_git_status
 * - cryptic_service_registry
 */

import { execFileSync } from 'node:child_process';
import { resolveNetworkRegistry } from '../registry/network-registry.ts';
import { localBridgeService } from '../bridge/bridge-service.ts';
import type { McpToolDefinition, SafeMcpToolName } from './mcp-types.ts';

export interface CrypticRuntimeContextProvider {
  getMeshNodes: () => Array<{ id: string; name: string; port: string; status: string; protocol: string }>;
  getTelemetrySnapshot: (label?: string) => Record<string, unknown>;
  getUpstreamStatus: () => Promise<Record<string, unknown>>;
}

export const MCP_TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'cryptic_status',
    version: '1.0.0',
    description: 'Inspect CRYPTIC v0.9.3 gateway status, registry version, upstream reachability, and bridge aggregate state (read-only).',
    requiredScope: 'cryptic:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        includeUpstream: {
          type: 'boolean',
          description: 'Whether to perform a live server-side check against upstream api.crypticnews.org.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'cryptic_telemetry_snapshot',
    version: '1.0.0',
    description: 'Capture a structured read-only telemetry snapshot from the active CRYPTIC runtime and bridge federation.',
    requiredScope: 'telemetry:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        label: {
          type: 'string',
          description: 'Optional alphanumeric tag for correlating the snapshot (e.g. "console" or "chatgpt").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'cryptic_bridge_health',
    version: '1.0.0',
    description: 'Query local bridge federation health, registered device states, heartbeat TTL, and outbound transport diagnostics.',
    requiredScope: 'bridge:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        includeDevices: {
          type: 'boolean',
          description: 'Include sanitized device summary entries without credentials.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'cryptic_nodes_list',
    version: '1.0.0',
    description: 'List active GAIA/NEXUS joiner mesh microservice nodes and protocols.',
    requiredScope: 'cryptic:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        statusFilter: {
          type: 'string',
          description: 'Filter nodes by status.',
          enum: ['all', 'online', 'degraded', 'offline'],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'cryptic_git_status',
    version: '1.0.0',
    description: 'Inspect read-only working tree git branch and short status for the workspace repository.',
    requiredScope: 'git:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        maxEntries: {
          type: 'number',
          description: 'Maximum number of changed path entries to return (1-100).',
          minimum: 1,
          maximum: 100,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'cryptic_service_registry',
    version: '1.0.0',
    description: 'Return the canonical CRYPTIC v0.9.3 network service registry, ports (3000, 7331, 8767), and allowed origins.',
    requiredScope: 'cryptic:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      properties: {
        serviceId: {
          type: 'string',
          description: 'Optional specific service ID to inspect.',
          enum: ['cryptic_express', 'cryptic_bridge', 'axs_rust_engine', 'cryptic_api_upstream'],
        },
      },
      additionalProperties: false,
    },
  },
];

export class InvalidMcpArgumentError extends Error {
  public readonly code = 'INVALID_ARGUMENT';
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMcpArgumentError';
  }
}

function assertPlainObject(val: unknown): Record<string, unknown> {
  if (val === undefined || val === null) return {};
  if (typeof val !== 'object' || Array.isArray(val)) {
    throw new InvalidMcpArgumentError('Invalid argument: tool arguments must be a JSON object.');
  }
  return val as Record<string, unknown>;
}

function assertAllowedKeys(obj: Record<string, unknown>, allowed: string[]) {
  const unknownKeys = Object.keys(obj).filter((k) => !allowed.includes(k));
  if (unknownKeys.length > 0) {
    throw new InvalidMcpArgumentError(
      `Invalid argument: unsupported parameter(s): ${unknownKeys.join(', ')}.`
    );
  }
}

export function getSafeGitStatus(maxEntries = 30): {
  available: boolean;
  branch: string | null;
  clean: boolean;
  entries: string[];
  error?: string;
} {
  try {
    const raw = execFileSync('git', ['status', '--short', '--branch'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const branchLine = lines[0]?.startsWith('## ') ? lines[0].slice(3).trim() : 'unknown';
    const fileLines = (lines[0]?.startsWith('## ') ? lines.slice(1) : lines).slice(0, maxEntries);
    return {
      available: true,
      branch: branchLine,
      clean: fileLines.length === 0,
      entries: fileLines,
    };
  } catch (err: unknown) {
    return {
      available: false,
      branch: null,
      clean: false,
      entries: [],
      error: err instanceof Error ? err.message : 'Git status unavailable',
    };
  }
}

export async function executeAllowlistedMcpTool(
  toolName: SafeMcpToolName,
  rawArgs: unknown,
  ctx: CrypticRuntimeContextProvider,
  correlationId: string
): Promise<Record<string, unknown>> {
  const args = assertPlainObject(rawArgs);

  switch (toolName) {
    case 'cryptic_status': {
      assertAllowedKeys(args, ['includeUpstream']);
      if (args.includeUpstream !== undefined && typeof args.includeUpstream !== 'boolean') {
        throw new InvalidMcpArgumentError('Invalid argument: "includeUpstream" must be a boolean.');
      }
      const includeUpstream = args.includeUpstream === true;
      const registry = resolveNetworkRegistry();
      const bridge = localBridgeService.getHealthSummary(correlationId);
      const upstream = includeUpstream ? await ctx.getUpstreamStatus() : undefined;

      return {
        status: 'ok',
        project: registry.project,
        version: registry.registryVersion,
        baseline: registry.baselineVersion,
        bridgeState: bridge.state,
        nodesCount: ctx.getMeshNodes().length,
        upstream,
        correlationId,
        timestamp: new Date().toISOString(),
      };
    }

    case 'cryptic_telemetry_snapshot': {
      assertAllowedKeys(args, ['label']);
      if (args.label !== undefined) {
        if (typeof args.label !== 'string' || !/^[a-zA-Z0-9._:-]{1,64}$/.test(args.label)) {
          throw new InvalidMcpArgumentError(
            'Invalid argument: "label" must be a 1-64 character alphanumeric/._:- string.'
          );
        }
      }
      const label = typeof args.label === 'string' ? args.label : 'mcp';
      return {
        status: 'ok',
        label,
        snapshot: ctx.getTelemetrySnapshot(label),
        correlationId,
        timestamp: new Date().toISOString(),
      };
    }

    case 'cryptic_bridge_health': {
      assertAllowedKeys(args, ['includeDevices']);
      if (args.includeDevices !== undefined && typeof args.includeDevices !== 'boolean') {
        throw new InvalidMcpArgumentError('Invalid argument: "includeDevices" must be a boolean.');
      }
      const data =
        args.includeDevices === true
          ? localBridgeService.getDetailedStatus(correlationId)
          : localBridgeService.getHealthSummary(correlationId);
      return {
        status: 'ok',
        bridge: data,
        correlationId,
      };
    }

    case 'cryptic_nodes_list': {
      assertAllowedKeys(args, ['statusFilter']);
      const allowedFilters = ['all', 'online', 'degraded', 'offline'];
      if (args.statusFilter !== undefined && (typeof args.statusFilter !== 'string' || !allowedFilters.includes(args.statusFilter))) {
        throw new InvalidMcpArgumentError(
          `Invalid argument: "statusFilter" must be one of ${allowedFilters.join(', ')}.`
        );
      }
      const filter = (args.statusFilter as string | undefined) ?? 'all';
      const nodes = ctx.getMeshNodes();
      const filtered = filter === 'all' ? nodes : nodes.filter((n) => n.status === filter);
      return {
        status: 'ok',
        filter,
        count: filtered.length,
        nodes: filtered,
        correlationId,
        timestamp: new Date().toISOString(),
      };
    }

    case 'cryptic_git_status': {
      assertAllowedKeys(args, ['maxEntries']);
      let maxEntries = 30;
      if (args.maxEntries !== undefined) {
        if (typeof args.maxEntries !== 'number' || !Number.isInteger(args.maxEntries) || args.maxEntries < 1 || args.maxEntries > 100) {
          throw new InvalidMcpArgumentError(
            'Invalid argument: "maxEntries" must be an integer between 1 and 100.'
          );
        }
        maxEntries = args.maxEntries;
      }
      const git = getSafeGitStatus(maxEntries);
      return {
        status: git.available ? 'ok' : 'degraded',
        git,
        correlationId,
        timestamp: new Date().toISOString(),
      };
    }

    case 'cryptic_service_registry': {
      assertAllowedKeys(args, ['serviceId']);
      const registry = resolveNetworkRegistry();
      if (args.serviceId !== undefined) {
        if (typeof args.serviceId !== 'string' || !(args.serviceId in registry.services)) {
          throw new InvalidMcpArgumentError(
            `Invalid argument: "serviceId" must be one of ${Object.keys(registry.services).join(', ')}.`
          );
        }
        const id = args.serviceId as keyof typeof registry.services;
        return {
          status: 'ok',
          registryVersion: registry.registryVersion,
          service: registry.services[id],
          correlationId,
        };
      }
      return {
        status: 'ok',
        registry,
        correlationId,
      };
    }
  }
}
