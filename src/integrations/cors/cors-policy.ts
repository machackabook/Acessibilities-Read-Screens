/**
 * CRYPTIC v0.9.3 — Strict CORS Policy & Preflight Middleware
 *
 * Enforces explicit origin allowlisting for Cloud Run / AI Studio origins
 * and localhost development, Vary: Origin, clean preflight OPTIONS handling,
 * and zero wildcard-with-credentials exposure.
 */

import type { Request, Response, NextFunction } from 'express';
import { resolveNetworkRegistry } from '../registry/network-registry.ts';

export interface CorsEvaluation {
  hasOriginHeader: boolean;
  origin: string | null;
  allowed: boolean;
  allowlist: string[];
}

export function evaluateOrigin(originHeader: string | undefined, envOverride?: Record<string, string | undefined>): CorsEvaluation {
  const registry = resolveNetworkRegistry(envOverride);
  const allowlist = registry.allowedCorsOrigins;

  if (!originHeader || !originHeader.trim()) {
    // Same-origin / server-to-server / curl requests without an Origin header are allowed at transport layer.
    return {
      hasOriginHeader: false,
      origin: null,
      allowed: true,
      allowlist,
    };
  }

  const normalized = originHeader.trim().replace(/\/+$/, '');
  const allowed = allowlist.includes(normalized);
  return {
    hasOriginHeader: true,
    origin: normalized,
    allowed,
    allowlist,
  };
}

export function applyStrictCorsHeaders(
  req: Request,
  res: Response,
  evaluation: CorsEvaluation
): void {
  // Always vary on Origin so CDN/browser caches never poison CORS headers across origins.
  res.setHeader('Vary', 'Origin');

  if (!evaluation.hasOriginHeader || !evaluation.origin) {
    return;
  }

  if (evaluation.allowed) {
    // Strict allowlisted origin reflection — NEVER '*' when credentials are allowed.
    res.setHeader('Access-Control-Allow-Origin', evaluation.origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Correlation-Id, X-MCP-Session-Id, Mcp-Session-Id, X-Cryptic-Signature, X-Bridge-Device-Id'
    );
    res.setHeader('Access-Control-Expose-Headers', 'X-Correlation-Id, Mcp-Session-Id, X-Registry-Version');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

export function createCrypticCorsMiddleware(envOverride?: Record<string, string | undefined>) {
  return function crypticCorsMiddleware(req: Request, res: Response, next: NextFunction) {
    const correlationId =
      (typeof req.headers['x-correlation-id'] === 'string' && req.headers['x-correlation-id'].trim()) ||
      `cor_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    res.setHeader('X-Correlation-Id', correlationId);
    res.setHeader('X-Registry-Version', '0.9.3');

    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const evaluation = evaluateOrigin(rawOrigin, envOverride);
    applyStrictCorsHeaders(req, res, evaluation);

    const isApiRoute = req.path.startsWith('/api/') || req.path.startsWith('/.well-known/');

    if (evaluation.hasOriginHeader && !evaluation.allowed && isApiRoute) {
      return res.status(403).json({
        status: 'error',
        ok: false,
        code: 'CORS_ORIGIN_FORBIDDEN',
        error: `Origin "${evaluation.origin}" is not in the CRYPTIC strict CORS allowlist.`,
        correlationId,
        timestamp: new Date().toISOString(),
      });
    }

    if (req.method === 'OPTIONS' && isApiRoute) {
      return res.status(204).end();
    }

    return next();
  };
}
