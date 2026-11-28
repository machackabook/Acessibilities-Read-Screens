/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Express Router (Streamable HTTP)
 *
 * Implements:
 * - GET /.well-known/oauth-protected-resource
 * - POST /api/mcp (JSON-RPC 2.0 Streamable HTTP: initialize, tools/list, tools/call, ping)
 * - GET /api/mcp (Authenticated session status / SSE stream)
 * - DELETE /api/mcp (Explicit session revocation)
 * - GET /api/mcp/audit (Authorized MCP audit inspection)
 * - POST /api/mcp/token (Authenticated/allowlisted read-only operator token mint for UI)
 */

import express from 'express';
import crypto from 'node:crypto';
import { mcpAuthService } from './mcp-auth.ts';
import { mcpSessionStore } from './mcp-session.ts';
import { mcpAuditStore } from './mcp-audit.ts';
import { evaluateMcpToolPolicy } from './mcp-policy.ts';
import {
  MCP_TOOL_DEFINITIONS,
  InvalidMcpArgumentError,
  executeAllowlistedMcpTool,
  type CrypticRuntimeContextProvider,
} from './mcp-tools.ts';
import type { JsonRpcRequestEnvelope, SafeMcpToolName } from './mcp-types.ts';
import { evaluateOrigin } from '../cors/cors-policy.ts';

function jsonRpcError(
  id: string | number | null | undefined,
  code: number,
  message: string,
  data?: Record<string, unknown>
) {
  return {
    jsonrpc: '2.0' as const,
    id: id ?? null,
    error: {
      code,
      message,
      ...(data ? { data } : {}),
    },
  };
}

export function createChatGptMcpRouter(runtimeCtx: CrypticRuntimeContextProvider) {
  const router = express.Router();

  // OAuth 2.0 Protected Resource Metadata (RFC 9728)
  router.get('/.well-known/oauth-protected-resource', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = req.headers.host || 'localhost:3000';
    const origin = `${proto}://${host}`;
    res.json(mcpAuthService.getProtectedResourceMetadata(origin));
  });

  // Allowlisted same-origin UI operator token mint (read-only scopes only; requires allowlisted UI origin or local loopback + explicit header)
  router.post('/api/mcp/operator-token', (req, res) => {
    const correlationId =
      (req.headers['x-correlation-id'] as string) || `cor_mcptok_${Date.now()}`;
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const originEval = evaluateOrigin(rawOrigin);

    if (originEval.hasOriginHeader && !originEval.allowed) {
      return res.status(403).json({
        status: 'error',
        ok: false,
        errorCode: 'ORIGIN_FORBIDDEN',
        error: 'Origin not allowed to mint UI operator MCP token.',
        correlationId,
      });
    }

    if (req.headers['x-cryptic-operator'] !== 'workstation-ui') {
      return res.status(401).json({
        status: 'error',
        ok: false,
        errorCode: 'OPERATOR_HEADER_REQUIRED',
        error: 'Explicit operator session header required.',
        correlationId,
      });
    }

    const issued = mcpAuthService.issueScopedToken({
      actorId: 'workstation-ui-operator',
      client: 'operator-session',
      scopes: ['cryptic:read', 'telemetry:read', 'bridge:read', 'git:read', 'audit:read'],
      ttlSeconds: 1800,
    });

    return res.json({
      status: 'ok',
      ok: true,
      ...issued,
      correlationId,
    });
  });

  // Authorized audit log inspection
  router.get('/api/mcp/audit', (req, res) => {
    const correlationId = (req.headers['x-correlation-id'] as string) || `cor_aud_${Date.now()}`;
    const auth = mcpAuthService.authenticateBearerHeader(req.headers.authorization);
    if (!auth.ok) {
      res.setHeader('WWW-Authenticate', 'Bearer resource_metadata="/.well-known/oauth-protected-resource"');
      return res.status(auth.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: auth.errorCode,
        error: auth.error,
        correlationId,
      });
    }

    if (!auth.principal.scopes.includes('audit:read')) {
      return res.status(403).json({
        status: 'error',
        ok: false,
        errorCode: 'INSUFFICIENT_SCOPE',
        error: 'Scope "audit:read" is required to inspect MCP audit logs.',
        correlationId,
      });
    }

    const records = mcpAuditStore.list(50);
    return res.json({
      status: 'ok',
      ok: true,
      count: records.length,
      records,
      sessions: mcpSessionStore.listSessions(),
      correlationId,
    });
  });

  // Streamable HTTP MCP Endpoint (POST JSON-RPC 2.0)
  router.post('/api/mcp', async (req, res) => {
    const startMs = Date.now();
    const correlationId =
      (typeof req.headers['x-correlation-id'] === 'string' && req.headers['x-correlation-id']) ||
      `cor_mcp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const sessionHeader =
      (typeof req.headers['mcp-session-id'] === 'string' && req.headers['mcp-session-id'].trim()) ||
      (typeof req.headers['x-mcp-session-id'] === 'string' && req.headers['x-mcp-session-id'].trim()) ||
      null;

    // 1. Authenticate Bearer Token
    const auth = mcpAuthService.authenticateBearerHeader(req.headers.authorization);
    if (!auth.ok) {
      mcpAuditStore.record({
        correlationId,
        sessionId: sessionHeader,
        actorId: 'unauthenticated',
        method: String((req.body as JsonRpcRequestEnvelope | undefined)?.method || 'unknown'),
        decision: 'denied',
        status: 'error',
        errorCode: auth.errorCode,
        durationMs: Date.now() - startMs,
      });
      res.setHeader('WWW-Authenticate', 'Bearer resource_metadata="/.well-known/oauth-protected-resource"');
      return res.status(auth.statusCode).json(
        jsonRpcError((req.body as JsonRpcRequestEnvelope | undefined)?.id, -32001, auth.error, {
          errorCode: auth.errorCode,
          correlationId,
        })
      );
    }

    // 2. Validate JSON-RPC 2.0 envelope
    const body = req.body as Partial<JsonRpcRequestEnvelope> | undefined;
    if (!body || typeof body !== 'object' || body.jsonrpc !== '2.0' || typeof body.method !== 'string' || !body.method.trim()) {
      return res.status(400).json(
        jsonRpcError(body?.id, -32600, 'Invalid Request: expected JSON-RPC 2.0 object with string "method".', {
          errorCode: 'INVALID_ARGUMENT',
          correlationId,
        })
      );
    }

    const method = body.method.trim();
    const params = body.params && typeof body.params === 'object' ? body.params : {};

    // 3. Validate existing session if supplied (except initialize)
    if (method !== 'initialize' && sessionHeader) {
      const sessCheck = mcpSessionStore.validateSession(sessionHeader);
      if (!sessCheck.ok) {
        mcpAuditStore.record({
          correlationId,
          sessionId: sessionHeader,
          actorId: auth.principal.actorId,
          method,
          decision: 'denied',
          status: 'error',
          errorCode: sessCheck.errorCode,
          durationMs: Date.now() - startMs,
        });
        return res.status(sessCheck.statusCode).json(
          jsonRpcError(body.id, -32001, sessCheck.error, {
            errorCode: sessCheck.errorCode,
            correlationId,
          })
        );
      }
    }

    // 4. Route MCP Methods
    if (method === 'initialize') {
      const clientInfo = (params.clientInfo as Record<string, unknown> | undefined) || {};
      const clientName = typeof clientInfo.name === 'string' ? clientInfo.name : 'ChatGPT-Remote-MCP';
      const protocolVersion =
        typeof params.protocolVersion === 'string' ? params.protocolVersion : '2025-03-26';

      const session = mcpSessionStore.createSession(auth.principal, clientName, protocolVersion);
      res.setHeader('Mcp-Session-Id', session.sessionId);

      mcpAuditStore.record({
        correlationId,
        sessionId: session.sessionId,
        actorId: auth.principal.actorId,
        method,
        decision: 'allowed',
        status: 'ok',
        durationMs: Date.now() - startMs,
      });

      return res.json({
        jsonrpc: '2.0',
        id: body.id ?? 1,
        result: {
          protocolVersion: session.protocolVersion,
          sessionId: session.sessionId,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'cryptic-chatgpt-remote-mcp',
            version: '0.9.3',
          },
          scopes: session.scopes,
          correlationId,
        },
      });
    }

    if (method === 'notifications/initialized' || method === 'ping') {
      return res.json({
        jsonrpc: '2.0',
        id: body.id ?? null,
        result: { ok: true, pong: method === 'ping', correlationId },
      });
    }

    if (method === 'tools/list') {
      const visibleTools = MCP_TOOL_DEFINITIONS.map((t) => ({
        name: t.name,
        version: t.version,
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: {
          readOnlyHint: t.readOnlyHint,
          destructiveHint: t.destructiveHint,
          requiredScope: t.requiredScope,
        },
      }));

      mcpAuditStore.record({
        correlationId,
        sessionId: sessionHeader,
        actorId: auth.principal.actorId,
        method,
        decision: 'allowed',
        status: 'ok',
        durationMs: Date.now() - startMs,
      });

      return res.json({
        jsonrpc: '2.0',
        id: body.id ?? null,
        result: {
          tools: visibleTools,
          correlationId,
        },
      });
    }

    if (method === 'tools/call') {
      const toolName = typeof params.name === 'string' ? params.name.trim() : '';
      if (!toolName) {
        return res.status(400).json(
          jsonRpcError(body.id, -32602, 'Invalid argument: params.name string is required for tools/call.', {
            errorCode: 'INVALID_ARGUMENT',
            correlationId,
          })
        );
      }

      const policyDecision = evaluateMcpToolPolicy(toolName, auth.principal.scopes);
      if (!policyDecision.allowed) {
        const httpStatus = policyDecision.code === 'INSUFFICIENT_SCOPE' ? 403 : policyDecision.code === 'TOOL_POLICY_BLOCKED' ? 403 : 404;
        const rpcCode = policyDecision.code === 'TOOL_NOT_FOUND' ? -32601 : -32002;
        mcpAuditStore.record({
          correlationId,
          sessionId: sessionHeader,
          actorId: auth.principal.actorId,
          method,
          toolName,
          decision: 'denied',
          status: 'error',
          errorCode: policyDecision.code,
          durationMs: Date.now() - startMs,
        });
        return res.status(httpStatus).json(
          jsonRpcError(body.id, rpcCode, policyDecision.reason || 'Tool call denied by policy.', {
            errorCode: policyDecision.code,
            correlationId,
          })
        );
      }

      try {
        const toolResult = await executeAllowlistedMcpTool(
          toolName as SafeMcpToolName,
          params.arguments,
          runtimeCtx,
          correlationId
        );

        mcpAuditStore.record({
          correlationId,
          sessionId: sessionHeader,
          actorId: auth.principal.actorId,
          method,
          toolName,
          argsSummary:
            params.arguments && typeof params.arguments === 'object'
              ? (params.arguments as Record<string, unknown>)
              : {},
          decision: 'allowed',
          status: 'ok',
          durationMs: Date.now() - startMs,
        });

        return res.json({
          jsonrpc: '2.0',
          id: body.id ?? null,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(toolResult, null, 2),
              },
            ],
            structuredContent: toolResult,
            isError: false,
          },
        });
      } catch (err: unknown) {
        if (err instanceof InvalidMcpArgumentError) {
          mcpAuditStore.record({
            correlationId,
            sessionId: sessionHeader,
            actorId: auth.principal.actorId,
            method,
            toolName,
            decision: 'denied',
            status: 'error',
            errorCode: 'INVALID_ARGUMENT',
            durationMs: Date.now() - startMs,
          });
          return res.status(400).json(
            jsonRpcError(body.id, -32602, err.message, {
              errorCode: 'INVALID_ARGUMENT',
              correlationId,
            })
          );
        }

        const msg = err instanceof Error ? err.message : 'Tool execution error';
        mcpAuditStore.record({
          correlationId,
          sessionId: sessionHeader,
          actorId: auth.principal.actorId,
          method,
          toolName,
          decision: 'allowed',
          status: 'error',
          errorCode: 'TOOL_EXECUTION_ERROR',
          durationMs: Date.now() - startMs,
        });
        return res.status(500).json(
          jsonRpcError(body.id, -32603, msg, {
            errorCode: 'TOOL_EXECUTION_ERROR',
            correlationId,
          })
        );
      }
    }

    return res.status(404).json(
      jsonRpcError(body.id, -32601, `Method "${method}" is not supported by CRYPTIC MCP server.`, {
        errorCode: 'METHOD_NOT_FOUND',
        correlationId,
      })
    );
  });

  // Streamable HTTP GET (Authenticated MCP endpoint descriptor or SSE keepalive)
  router.get('/api/mcp', (req, res) => {
    const auth = mcpAuthService.authenticateBearerHeader(req.headers.authorization);
    if (!auth.ok) {
      res.setHeader('WWW-Authenticate', 'Bearer resource_metadata="/.well-known/oauth-protected-resource"');
      return res.status(auth.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: auth.errorCode,
        error: auth.error,
      });
    }

    const sessionId = typeof req.headers['mcp-session-id'] === 'string' ? req.headers['mcp-session-id'].trim() : '';
    if (sessionId) {
      const check = mcpSessionStore.validateSession(sessionId);
      if (!check.ok) {
        return res.status(check.statusCode).json({
          status: 'error',
          ok: false,
          errorCode: check.errorCode,
          error: check.error,
        });
      }
    }

    if (req.headers.accept?.includes('text/event-stream')) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write(`event: ready\ndata: ${JSON.stringify({ server: 'cryptic-chatgpt-remote-mcp', version: '0.9.3', actor: auth.principal.actorId })}\n\n`);
      const timer = setInterval(() => {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      }, 15000);
      req.on('close', () => clearInterval(timer));
      return;
    }

    return res.json({
      status: 'ok',
      server: 'cryptic-chatgpt-remote-mcp',
      version: '0.9.3',
      transport: 'streamable-http',
      actor: auth.principal.actorId,
      scopes: auth.principal.scopes,
      toolsCount: MCP_TOOL_DEFINITIONS.length,
    });
  });

  // Session revocation
  router.delete('/api/mcp', (req, res) => {
    const auth = mcpAuthService.authenticateBearerHeader(req.headers.authorization);
    if (!auth.ok) {
      return res.status(auth.statusCode).json({
        status: 'error',
        ok: false,
        errorCode: auth.errorCode,
        error: auth.error,
      });
    }

    const sessionId =
      (typeof req.headers['mcp-session-id'] === 'string' && req.headers['mcp-session-id'].trim()) ||
      (typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()) ||
      '';

    if (!sessionId) {
      return res.status(400).json({
        status: 'error',
        ok: false,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: Mcp-Session-Id header or sessionId body field is required.',
      });
    }

    const revoked = mcpSessionStore.revokeSession(sessionId, `Revoked by ${auth.principal.actorId}`);
    if (!revoked) {
      return res.status(404).json({
        status: 'error',
        ok: false,
        errorCode: 'SESSION_NOT_FOUND',
        error: `MCP session "${sessionId}" not found.`,
      });
    }

    return res.json({
      status: 'ok',
      ok: true,
      revoked: true,
      sessionId,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
