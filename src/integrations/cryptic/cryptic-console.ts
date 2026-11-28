/**
 * CRYPTIC v0.9.3 — CrypticConsole Public Interface
 *
 * Preserves public interfaces:
 * - CrypticConsole.exec("status")
 * - CrypticConsole.telemetry.snapshot()
 * - CrypticConsole.telemetry.send("manual")
 */

import { CrypticBus } from './cryptic-bus.ts';
import type { CrypticEnvelope } from './cryptic-types.ts';

function invalidArg(command: string, message: string): CrypticEnvelope {
  return {
    status: 'error',
    ok: false,
    command,
    data: null,
    error: {
      code: 'INVALID_ARGUMENT',
      message,
    },
    correlationId: `cor_con_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
}

export class CrypticConsoleClient {
  public async exec(command: string, args?: Record<string, unknown>): Promise<CrypticEnvelope> {
    if (typeof command !== 'string' || !command.trim()) {
      return invalidArg('exec', 'Invalid argument: "command" must be a non-empty string.');
    }

    const trimmed = command.trim().toLowerCase();
    if (trimmed === 'status' || trimmed === 'registry' || trimmed === 'firebase' || trimmed === 'firebase.config') {
      return CrypticBus.command(trimmed, args);
    }
    if (trimmed === 'bridge.health' || trimmed === 'bridge.status' || trimmed === 'git.status') {
      return CrypticBus.bridge(trimmed === 'bridge.health' ? 'health' : trimmed === 'bridge.status' ? 'status' : 'git.status', args);
    }
    if (trimmed === 'telemetry.snapshot') {
      return this.telemetry.snapshot(typeof args?.label === 'string' ? args.label : 'console');
    }

    return invalidArg(
      `exec:${trimmed}`,
      `Invalid argument: unknown CrypticConsole.exec("${command}"). Supported: status, registry, firebase.config, bridge.health, bridge.status, git.status, telemetry.snapshot.`
    );
  }

  public readonly telemetry = {
    snapshot: async (label = 'console'): Promise<CrypticEnvelope> => {
      if (typeof label !== 'string' || !label.trim()) {
        return invalidArg('telemetry.snapshot', 'Invalid argument: "label" must be a non-empty string.');
      }
      return CrypticBus.aggregate('telemetry.snapshot', { label: label.trim() });
    },

    send: async (source = 'manual', metadata?: Record<string, unknown>): Promise<CrypticEnvelope> => {
      if (typeof source !== 'string' || !/^[a-zA-Z0-9._:-]{1,64}$/.test(source.trim())) {
        return invalidArg(
          'telemetry.send',
          'Invalid argument: "source" must be a 1-64 character alphanumeric/._:- string.'
        );
      }

      const correlationId = `cor_tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        const res = await fetch(CrypticBus.resolveUrl('/api/telemetry/send'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Correlation-Id': correlationId,
          },
          body: JSON.stringify({ source: source.trim(), metadata: metadata || {} }),
        });
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (!res.ok) {
          return {
            status: 'error',
            ok: false,
            command: 'telemetry.send',
            data: json,
            error: {
              code: String(json?.errorCode || `HTTP_${res.status}`),
              message: String(json?.error || res.statusText || 'Telemetry send failed'),
            },
            correlationId,
            timestamp: new Date().toISOString(),
          };
        }
        return {
          status: 'success',
          ok: true,
          command: 'telemetry.send',
          data: json,
          correlationId: String(json?.correlationId || correlationId),
          timestamp: new Date().toISOString(),
        };
      } catch (err: unknown) {
        return {
          status: 'error',
          ok: false,
          command: 'telemetry.send',
          data: null,
          error: {
            code: 'NETWORK_ERROR',
            message: err instanceof Error ? err.message : 'Telemetry send network failure',
          },
          correlationId,
          timestamp: new Date().toISOString(),
        };
      }
    },
  };
}

export const CrypticConsole = new CrypticConsoleClient();
