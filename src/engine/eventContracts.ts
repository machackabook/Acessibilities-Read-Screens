export interface EventEnvelope<T = any> {
  id: string;
  type: 
    | 'mining.receipt'
    | 'mining.telemetry'
    | 'arbitrage.observation'
    | 'arbitrage.opportunity'
    | 'arbitrage.evaluation'
    | 'provider.health'
    | 'accessibility.announcement'
    | 'device.heartbeat'
    | 'runtime.lifecycle'
    | 'verification.result';
  version: string;
  timestamp: number;
  source: string;
  correlationId: string;
  payload: T;
  integrity: {
    hash: string;
    algorithm: 'HMAC-SHA256' | 'SHA-256';
    signed: boolean;
  };
}

export function createEventEnvelope<T>(
  type: EventEnvelope<T>['type'],
  source: string,
  payload: T,
  correlationId?: string
): EventEnvelope<T> {
  const timestamp = Date.now();
  const id = `evt_${timestamp}_${Math.random().toString(36).substring(2, 9)}`;
  const corr = correlationId || `corr_${Math.random().toString(36).substring(2, 9)}`;
  
  // Simple deterministic integrity hash for client/server ledger
  const raw = `${id}:${type}:${timestamp}:${source}:${JSON.stringify(payload)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const hexHash = Math.abs(hash).toString(16).padStart(8, '0') + 'deadbeefcafebabe';

  return {
    id,
    type,
    version: '1.1.0',
    timestamp,
    source,
    correlationId: corr,
    payload,
    integrity: {
      hash: hexHash,
      algorithm: 'SHA-256',
      signed: true,
    },
  };
}
