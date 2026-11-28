/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Gateway Types
 */

export type McpScope =
  | 'cryptic:read'
  | 'telemetry:read'
  | 'bridge:read'
  | 'git:read'
  | 'audit:read';

export type SafeMcpToolName =
  | 'cryptic_status'
  | 'cryptic_telemetry_snapshot'
  | 'cryptic_bridge_health'
  | 'cryptic_nodes_list'
  | 'cryptic_git_status'
  | 'cryptic_service_registry';

export interface McpPrincipal {
  actorId: string;
  client: 'chatgpt-remote-mcp' | 'cryptic-service-token' | 'operator-session';
  scopes: McpScope[];
  tokenSource: 'bearer-hmac' | 'configured-token';
  issuedAt: string;
}

export interface McpSessionRecord {
  sessionId: string;
  actorId: string;
  clientName: string;
  protocolVersion: string;
  scopes: McpScope[];
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedReason?: string;
}

export interface McpAuditRecord {
  auditId: string;
  correlationId: string;
  sessionId: string | null;
  actorId: string;
  method: string;
  toolName?: string;
  argsSummary?: Record<string, unknown>;
  decision: 'allowed' | 'denied';
  status: 'ok' | 'error';
  errorCode?: string;
  durationMs: number;
  timestamp: string;
}

export interface McpToolDefinition {
  name: SafeMcpToolName;
  version: string;
  description: string;
  requiredScope: McpScope;
  readOnlyHint: true;
  destructiveHint: false;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[]; maximum?: number; minimum?: number }>;
    additionalProperties: false;
    required?: string[];
  };
}

export interface JsonRpcRequestEnvelope {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}
