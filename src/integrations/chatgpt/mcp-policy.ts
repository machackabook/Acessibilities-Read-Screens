/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Security Policy
 *
 * Strictly enforces read-only initial tool allowlist and blocks arbitrary shell,
 * unrestricted filesystem access, or dynamic JS evaluation.
 */

import type { McpScope, SafeMcpToolName } from './mcp-types.ts';

export const ALLOWLISTED_MCP_TOOLS: ReadonlySet<SafeMcpToolName> = new Set<SafeMcpToolName>([
  'cryptic_status',
  'cryptic_telemetry_snapshot',
  'cryptic_bridge_health',
  'cryptic_nodes_list',
  'cryptic_git_status',
  'cryptic_service_registry',
]);

export const BLOCKED_CAPABILITY_PATTERNS: readonly RegExp[] = [
  /shell/i,
  /exec/i,
  /bash/i,
  /eval/i,
  /spawn/i,
  /fs_write/i,
  /file_write/i,
  /filesystem/i,
  /rm_/i,
  /sudo/i,
  /env_dump/i,
  /secret/i,
];

export const TOOL_REQUIRED_SCOPES: Record<SafeMcpToolName, McpScope> = {
  cryptic_status: 'cryptic:read',
  cryptic_telemetry_snapshot: 'telemetry:read',
  cryptic_bridge_health: 'bridge:read',
  cryptic_nodes_list: 'cryptic:read',
  cryptic_git_status: 'git:read',
  cryptic_service_registry: 'cryptic:read',
};

export interface ToolPolicyDecision {
  allowed: boolean;
  reason?: string;
  code?: 'TOOL_POLICY_BLOCKED' | 'TOOL_NOT_FOUND' | 'INSUFFICIENT_SCOPE';
}

export function evaluateMcpToolPolicy(toolName: string, actorScopes: McpScope[]): ToolPolicyDecision {
  if (typeof toolName !== 'string' || !toolName.trim()) {
    return {
      allowed: false,
      code: 'TOOL_NOT_FOUND',
      reason: 'Tool name must be a non-empty string.',
    };
  }

  for (const blocked of BLOCKED_CAPABILITY_PATTERNS) {
    if (blocked.test(toolName)) {
      return {
        allowed: false,
        code: 'TOOL_POLICY_BLOCKED',
        reason: `Tool "${toolName}" is blocked by security policy (unrestricted execution / filesystem / secret access forbidden).`,
      };
    }
  }

  if (!ALLOWLISTED_MCP_TOOLS.has(toolName as SafeMcpToolName)) {
    return {
      allowed: false,
      code: 'TOOL_NOT_FOUND',
      reason: `Tool "${toolName}" is not in the CRYPTIC v0.9.3 allowlisted read-only tool catalog.`,
    };
  }

  const requiredScope = TOOL_REQUIRED_SCOPES[toolName as SafeMcpToolName];
  if (!actorScopes.includes(requiredScope)) {
    return {
      allowed: false,
      code: 'INSUFFICIENT_SCOPE',
      reason: `Scope "${requiredScope}" is required to invoke "${toolName}".`,
    };
  }

  return { allowed: true };
}
