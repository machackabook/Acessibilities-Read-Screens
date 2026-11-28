/**
 * CRYPTIC v0.9.3 — CrypticBus & CrypticConsole Public Interface Types
 */

export type CrypticEnvelopeStatus = 'success' | 'degraded' | 'error';

export interface CrypticEnvelope<T = unknown> {
  status: CrypticEnvelopeStatus;
  ok: boolean;
  command: string;
  data: T | null;
  error?: {
    code: string;
    message: string;
  };
  correlationId: string;
  timestamp: string;
}

export interface CrypticRouteDescriptor {
  route: string;
  method: string;
  subsystem: 'status' | 'firebase' | 'bridge' | 'mcp' | 'browser' | 'telemetry' | 'registry';
  description: string;
}
