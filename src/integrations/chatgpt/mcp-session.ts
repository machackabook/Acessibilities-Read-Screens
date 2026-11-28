/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Session Manager
 *
 * Manages MCP session lifecycle, expiration, and explicit revocation.
 */

import crypto from 'node:crypto';
import type { McpPrincipal, McpSessionRecord } from './mcp-types.ts';

export class McpSessionStore {
  private readonly sessions = new Map<string, McpSessionRecord>();
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs = 3_600_000) {
    this.defaultTtlMs = defaultTtlMs;
  }

  public createSession(principal: McpPrincipal, clientName = 'ChatGPT-MCP-Client', protocolVersion = '2025-03-26'): McpSessionRecord {
    const now = Date.now();
    const sessionId = `mcps_${now}_${crypto.randomBytes(10).toString('hex')}`;
    const record: McpSessionRecord = {
      sessionId,
      actorId: principal.actorId,
      clientName: clientName.slice(0, 80),
      protocolVersion: protocolVersion.slice(0, 32),
      scopes: [...principal.scopes],
      createdAt: new Date(now).toISOString(),
      lastActivityAt: new Date(now).toISOString(),
      expiresAt: new Date(now + this.defaultTtlMs).toISOString(),
      revoked: false,
    };
    this.sessions.set(sessionId, record);
    return record;
  }

  public validateSession(sessionId: string): {
    ok: true;
    session: McpSessionRecord;
  } | {
    ok: false;
    statusCode: 404 | 401 | 410;
    errorCode: 'SESSION_NOT_FOUND' | 'SESSION_REVOKED' | 'SESSION_EXPIRED';
    error: string;
  } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return {
        ok: false,
        statusCode: 404,
        errorCode: 'SESSION_NOT_FOUND',
        error: `MCP session "${sessionId}" does not exist.`,
      };
    }

    if (session.revoked) {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'SESSION_REVOKED',
        error: `MCP session "${sessionId}" has been revoked${session.revokedReason ? `: ${session.revokedReason}` : '.'}`,
      };
    }

    if (Date.now() > Date.parse(session.expiresAt)) {
      return {
        ok: false,
        statusCode: 410,
        errorCode: 'SESSION_EXPIRED',
        error: `MCP session "${sessionId}" expired at ${session.expiresAt}.`,
      };
    }

    session.lastActivityAt = new Date().toISOString();
    return { ok: true, session };
  }

  public revokeSession(sessionId: string, reason = 'Revoked by client or administrator'): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    session.revoked = true;
    session.revokedReason = reason;
    return true;
  }

  public listSessions(): McpSessionRecord[] {
    return Array.from(this.sessions.values()).slice(-50);
  }
}

export const mcpSessionStore = new McpSessionStore();
