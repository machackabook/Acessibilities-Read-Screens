/**
 * CRYPTIC v0.9.3 — ChatGPT Remote MCP Authentication & OAuth Bearer Verifier
 *
 * Implements scoped Bearer / OAuth verification with HMAC-SHA-256 signed tokens
 * and optional environment-configured static MCP bearer token.
 * Rejects unauthenticated or insufficient-scope requests deterministically.
 */

import crypto from 'node:crypto';
import type { McpPrincipal, McpScope } from './mcp-types.ts';

const ALL_SCOPES: McpScope[] = [
  'cryptic:read',
  'telemetry:read',
  'bridge:read',
  'git:read',
  'audit:read',
];

interface SignedTokenClaims {
  sub: string;
  client: McpPrincipal['client'];
  scopes: McpScope[];
  iat: number;
  exp: number;
}

export class McpAuthService {
  private readonly signingSecret: string;

  constructor(secretOverride?: string) {
    this.signingSecret =
      secretOverride?.trim() ||
      process.env.MCP_OAUTH_SECRET?.trim() ||
      process.env.CRYPTIC_MCP_SECRET?.trim() ||
      crypto.randomBytes(32).toString('hex');
  }

  public issueScopedToken(options: {
    actorId: string;
    client?: McpPrincipal['client'];
    scopes: McpScope[];
    ttlSeconds?: number;
  }): { token: string; expiresAt: string; scopes: McpScope[] } {
    const nowSec = Math.floor(Date.now() / 1000);
    const ttl = Math.max(60, Math.min(options.ttlSeconds ?? 3600, 86400));
    const claims: SignedTokenClaims = {
      sub: options.actorId,
      client: options.client ?? 'chatgpt-remote-mcp',
      scopes: options.scopes.filter((s) => ALL_SCOPES.includes(s)),
      iat: nowSec,
      exp: nowSec + ttl,
    };

    const payloadB64 = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
    const sigHex = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payloadB64)
      .digest('hex');

    return {
      token: `cmcp1.${payloadB64}.${sigHex}`,
      expiresAt: new Date(claims.exp * 1000).toISOString(),
      scopes: claims.scopes,
    };
  }

  public authenticateBearerHeader(authHeader: string | undefined): {
    ok: true;
    principal: McpPrincipal;
  } | {
    ok: false;
    statusCode: 401 | 403;
    errorCode: 'MCP_AUTH_REQUIRED' | 'MCP_TOKEN_INVALID' | 'MCP_TOKEN_EXPIRED';
    error: string;
  } {
    if (!authHeader || typeof authHeader !== 'string') {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_AUTH_REQUIRED',
        error: 'Authorization: Bearer <token> header is required for ChatGPT Remote MCP access.',
      };
    }

    const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_AUTH_REQUIRED',
        error: 'Malformed Authorization header. Expected Bearer token.',
      };
    }

    const rawToken = match[1].trim();

    // Check optional explicit environment bearer token (never defaulted to a hardcoded literal)
    const configuredToken = process.env.MCP_BEARER_TOKEN?.trim();
    if (configuredToken && configuredToken.length >= 16) {
      const a = Buffer.from(rawToken, 'utf8');
      const b = Buffer.from(configuredToken, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const envScopesRaw = (process.env.MCP_BEARER_SCOPES || 'cryptic:read,telemetry:read,bridge:read,git:read,audit:read')
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is McpScope => ALL_SCOPES.includes(s as McpScope));
        return {
          ok: true,
          principal: {
            actorId: 'env-configured-mcp-client',
            client: 'chatgpt-remote-mcp',
            scopes: envScopesRaw,
            tokenSource: 'configured-token',
            issuedAt: new Date().toISOString(),
          },
        };
      }
    }

    // Verify signed cmcp1.<payload>.<hmac> token
    const parts = rawToken.split('.');
    if (parts.length !== 3 || parts[0] !== 'cmcp1') {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_TOKEN_INVALID',
        error: 'Invalid or unrecognized MCP bearer token.',
      };
    }

    const [, payloadB64, providedHex] = parts;
    if (!/^[a-fA-F0-9]{64}$/.test(providedHex)) {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_TOKEN_INVALID',
        error: 'Invalid MCP token signature encoding.',
      };
    }

    const expectedHex = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payloadB64)
      .digest('hex');

    const providedBuf = Buffer.from(providedHex.toLowerCase(), 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_TOKEN_INVALID',
        error: 'MCP bearer token signature verification failed.',
      };
    }

    try {
      const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as SignedTokenClaims;
      const nowSec = Math.floor(Date.now() / 1000);
      if (typeof decoded.exp !== 'number' || nowSec > decoded.exp) {
        return {
          ok: false,
          statusCode: 401,
          errorCode: 'MCP_TOKEN_EXPIRED',
          error: 'MCP bearer token has expired.',
        };
      }

      const validScopes = Array.isArray(decoded.scopes)
        ? decoded.scopes.filter((s): s is McpScope => ALL_SCOPES.includes(s as McpScope))
        : [];

      return {
        ok: true,
        principal: {
          actorId: typeof decoded.sub === 'string' && decoded.sub ? decoded.sub : 'anonymous-mcp-actor',
          client: decoded.client || 'chatgpt-remote-mcp',
          scopes: validScopes,
          tokenSource: 'bearer-hmac',
          issuedAt: new Date((decoded.iat || nowSec) * 1000).toISOString(),
        },
      };
    } catch {
      return {
        ok: false,
        statusCode: 401,
        errorCode: 'MCP_TOKEN_INVALID',
        error: 'Failed to parse MCP token claims.',
      };
    }
  }

  public getProtectedResourceMetadata(origin: string) {
    const cleanOrigin = origin.replace(/\/+$/, '');
    return {
      resource: `${cleanOrigin}/api/mcp`,
      authorization_servers: [cleanOrigin],
      bearer_methods_supported: ['header'],
      scopes_supported: ALL_SCOPES,
      resource_documentation: `${cleanOrigin}/docs/CHATGPT-MCP-TOOLS.md`,
    };
  }
}

export const mcpAuthService = new McpAuthService();
