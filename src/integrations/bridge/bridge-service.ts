/**
 * CRYPTIC v0.9.3 — Local Bridge Federation Service
 *
 * Implements outbound authenticated local bridge federation:
 * - Challenge-response HMAC-SHA-256 verification
 * - Unique challenge IDs & TTL expiration
 * - Single-use replay protection
 * - Device identity registration & heartbeat expiry
 * - Correlation IDs & signed verification receipts
 * - Explicit states: disconnected | connecting | connected | degraded
 */

import crypto from 'node:crypto';
import { resolveNetworkRegistry } from '../registry/network-registry.ts';

export type BridgeConnectionState = 'disconnected' | 'connecting' | 'connected' | 'degraded';

export interface BridgeChallengeRecord {
  challengeId: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
  used: boolean;
  correlationId: string;
  requestedCapabilities: string[];
}

export interface BridgeVerificationReceipt {
  receiptId: string;
  challengeId: string;
  deviceId: string;
  deviceName: string;
  verifiedAt: string;
  expiresAt: string;
  correlationId: string;
  algorithm: 'HMAC-SHA-256';
  status: 'verified';
  receiptSignature: string;
}

export interface BridgeDeviceRecord {
  deviceId: string;
  deviceName: string;
  platform: string;
  transport: string;
  state: BridgeConnectionState;
  capabilities: string[];
  registeredAt: string;
  lastHeartbeatAt: string;
  heartbeatCount: number;
  degradedReason?: string;
  lastReceipt?: BridgeVerificationReceipt;
  bridgeTokenHash: string;
}

export interface BridgeServiceConfig {
  secret?: string;
  challengeTtlMs?: number;
  heartbeatTtlMs?: number;
  heartbeatGraceMs?: number;
  allowedDevices?: string[];
}

export function computeChallengeHmac(
  secret: string,
  payload: { challengeId: string; nonce: string; deviceId: string }
): string {
  const canonical = `${payload.challengeId}:${payload.nonce}:${payload.deviceId}`;
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

export function signReceiptPayload(
  secret: string,
  payload: { receiptId: string; challengeId: string; deviceId: string; verifiedAt: string; correlationId: string }
): string {
  const canonical = `${payload.receiptId}|${payload.challengeId}|${payload.deviceId}|${payload.verifiedAt}|${payload.correlationId}`;
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

export class LocalBridgeFederationService {
  private readonly secret: string;
  private readonly secretSource: 'env' | 'ephemeral';
  private readonly challengeTtlMs: number;
  private readonly heartbeatTtlMs: number;
  private readonly heartbeatGraceMs: number;
  private readonly allowedDevices: Set<string> | null;

  private readonly challenges = new Map<string, BridgeChallengeRecord>();
  private readonly usedChallengeIds = new Set<string>();
  private readonly devices = new Map<string, BridgeDeviceRecord>();
  private readonly bridgeTokens = new Map<string, { deviceId: string; expiresAt: number }>();

  constructor(config: BridgeServiceConfig = {}) {
    const envSecret = process.env.CRYPTIC_BRIDGE_SECRET?.trim();
    if (config.secret) {
      this.secret = config.secret;
      this.secretSource = 'env';
    } else if (envSecret) {
      this.secret = envSecret;
      this.secretSource = 'env';
    } else {
      this.secret = crypto.randomBytes(32).toString('hex');
      this.secretSource = 'ephemeral';
    }

    this.challengeTtlMs = config.challengeTtlMs ?? 60_000;
    this.heartbeatTtlMs = config.heartbeatTtlMs ?? 45_000;
    this.heartbeatGraceMs = config.heartbeatGraceMs ?? 90_000;

    const envAllowed = (process.env.CRYPTIC_BRIDGE_ALLOWED_DEVICES || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const list = config.allowedDevices ?? (envAllowed.length > 0 ? envAllowed : null);
    this.allowedDevices = list ? new Set(list) : null;
  }

  private nowMs(): number {
    return Date.now();
  }

  private refreshDeviceStates(): void {
    const now = this.nowMs();
    for (const device of this.devices.values()) {
      const lastHb = Date.parse(device.lastHeartbeatAt);
      if (Number.isNaN(lastHb)) continue;
      const age = now - lastHb;
      if (device.state === 'connected' && age > this.heartbeatTtlMs) {
        device.state = age > this.heartbeatGraceMs ? 'disconnected' : 'degraded';
        device.degradedReason =
          age > this.heartbeatGraceMs
            ? `Heartbeat timeout exceeded (${Math.round(age / 1000)}s)`
            : `Heartbeat stale (${Math.round(age / 1000)}s > ${Math.round(this.heartbeatTtlMs / 1000)}s)`;
      } else if (device.state === 'degraded' && age > this.heartbeatGraceMs) {
        device.state = 'disconnected';
        device.degradedReason = `Connection expired after ${Math.round(age / 1000)}s without heartbeat`;
      }
    }
  }

  public getAggregateState(): BridgeConnectionState {
    this.refreshDeviceStates();
    if (this.devices.size === 0) {
      const hasPendingChallenge = Array.from(this.challenges.values()).some(
        (c) => !c.used && c.expiresAt > this.nowMs()
      );
      return hasPendingChallenge ? 'connecting' : 'disconnected';
    }

    const states = Array.from(this.devices.values()).map((d) => d.state);
    if (states.includes('connected')) return 'connected';
    if (states.includes('degraded')) return 'degraded';
    if (states.includes('connecting')) return 'connecting';
    return 'disconnected';
  }

  public issueChallenge(input: {
    deviceId?: unknown;
    deviceName?: unknown;
    platform?: unknown;
    capabilities?: unknown;
    correlationId?: string;
  }) {
    const correlationId = input.correlationId || `cor_br_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    if (typeof input.deviceId !== 'string' || !/^[a-zA-Z0-9._-]{3,80}$/.test(input.deviceId.trim())) {
      return {
        ok: false as const,
        statusCode: 400,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "deviceId" must be a non-empty alphanumeric/._- identifier (3-80 chars).',
        correlationId,
      };
    }

    const deviceId = input.deviceId.trim();
    if (this.allowedDevices && !this.allowedDevices.has(deviceId)) {
      return {
        ok: false as const,
        statusCode: 403,
        errorCode: 'DEVICE_NOT_ALLOWLISTED',
        error: `Device "${deviceId}" is not authorized in CRYPTIC_BRIDGE_ALLOWED_DEVICES.`,
        correlationId,
      };
    }

    const deviceName =
      typeof input.deviceName === 'string' && input.deviceName.trim()
        ? input.deviceName.trim().slice(0, 80)
        : `local-bridge-${deviceId}`;
    const platform =
      typeof input.platform === 'string' && input.platform.trim()
        ? input.platform.trim().slice(0, 40)
        : 'chromebook-linux';

    let capabilities: string[] = ['telemetry.snapshot', 'git.status', 'health.ping'];
    if (input.capabilities !== undefined) {
      if (!Array.isArray(input.capabilities) || input.capabilities.some((c) => typeof c !== 'string' || !c.trim())) {
        return {
          ok: false as const,
          statusCode: 400,
          errorCode: 'INVALID_ARGUMENT',
          error: 'Invalid argument: "capabilities" must be an array of non-empty strings.',
          correlationId,
        };
      }
      capabilities = input.capabilities.map((c) => c.trim()).slice(0, 16);
    }

    const now = this.nowMs();
    const challengeId = `chg_${now}_${crypto.randomBytes(8).toString('hex')}`;
    const nonce = crypto.randomBytes(24).toString('hex');
    const expiresAt = now + this.challengeTtlMs;

    const record: BridgeChallengeRecord = {
      challengeId,
      deviceId,
      deviceName,
      platform,
      nonce,
      issuedAt: now,
      expiresAt,
      used: false,
      correlationId,
      requestedCapabilities: capabilities,
    };

    this.challenges.set(challengeId, record);

    const existing = this.devices.get(deviceId);
    if (existing && existing.state === 'disconnected') {
      existing.state = 'connecting';
      existing.degradedReason = undefined;
    }

    return {
      ok: true as const,
      statusCode: 200,
      data: {
        status: 'connecting' as const,
        challengeId,
        deviceId,
        nonce,
        algorithm: 'HMAC-SHA-256' as const,
        ttlMs: this.challengeTtlMs,
        expiresAt: new Date(expiresAt).toISOString(),
        correlationId,
      },
    };
  }

  public verifyChallenge(input: {
    challengeId?: unknown;
    deviceId?: unknown;
    hmacSignature?: unknown;
    correlationId?: string;
  }) {
    const correlationId = input.correlationId || `cor_bv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    if (typeof input.challengeId !== 'string' || !input.challengeId.trim()) {
      return {
        ok: false as const,
        statusCode: 400,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "challengeId" string is required.',
        correlationId,
      };
    }
    if (typeof input.deviceId !== 'string' || !input.deviceId.trim()) {
      return {
        ok: false as const,
        statusCode: 400,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "deviceId" string is required.',
        correlationId,
      };
    }
    if (typeof input.hmacSignature !== 'string' || !/^[a-fA-F0-9]{64}$/.test(input.hmacSignature.trim())) {
      return {
        ok: false as const,
        statusCode: 400,
        errorCode: 'INVALID_ARGUMENT',
        error: 'Invalid argument: "hmacSignature" must be a 64-character hex HMAC-SHA-256 digest.',
        correlationId,
      };
    }

    const challengeId = input.challengeId.trim();
    const deviceId = input.deviceId.trim();
    const providedHex = input.hmacSignature.trim().toLowerCase();

    if (this.usedChallengeIds.has(challengeId)) {
      return {
        ok: false as const,
        statusCode: 409,
        errorCode: 'CHALLENGE_REPLAY_DETECTED',
        error: `Challenge "${challengeId}" has already been consumed. Replay rejected.`,
        correlationId,
      };
    }

    const challenge = this.challenges.get(challengeId);
    if (!challenge) {
      return {
        ok: false as const,
        statusCode: 404,
        errorCode: 'CHALLENGE_NOT_FOUND',
        error: `Challenge "${challengeId}" does not exist.`,
        correlationId,
      };
    }

    if (challenge.deviceId !== deviceId) {
      return {
        ok: false as const,
        statusCode: 403,
        errorCode: 'DEVICE_MISMATCH',
        error: 'Device identity does not match challenge binding.',
        correlationId,
      };
    }

    const now = this.nowMs();
    if (now > challenge.expiresAt) {
      this.challenges.delete(challengeId);
      return {
        ok: false as const,
        statusCode: 410,
        errorCode: 'CHALLENGE_EXPIRED',
        error: `Challenge "${challengeId}" expired at ${new Date(challenge.expiresAt).toISOString()}.`,
        correlationId,
      };
    }

    const expectedHex = computeChallengeHmac(this.secret, {
      challengeId: challenge.challengeId,
      nonce: challenge.nonce,
      deviceId: challenge.deviceId,
    });

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const providedBuf = Buffer.from(providedHex, 'hex');
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return {
        ok: false as const,
        statusCode: 401,
        errorCode: 'HMAC_VERIFICATION_FAILED',
        error: 'HMAC-SHA-256 signature verification failed.',
        correlationId,
      };
    }

    // Consume challenge single-use
    challenge.used = true;
    this.usedChallengeIds.add(challengeId);
    this.challenges.delete(challengeId);

    const verifiedAt = new Date(now).toISOString();
    const tokenTtlMs = 3_600_000;
    const expiresAt = new Date(now + tokenTtlMs).toISOString();
    const receiptId = `rcpt_${now}_${crypto.randomBytes(6).toString('hex')}`;
    const receiptSignature = signReceiptPayload(this.secret, {
      receiptId,
      challengeId,
      deviceId,
      verifiedAt,
      correlationId,
    });

    const receipt: BridgeVerificationReceipt = {
      receiptId,
      challengeId,
      deviceId,
      deviceName: challenge.deviceName,
      verifiedAt,
      expiresAt,
      correlationId,
      algorithm: 'HMAC-SHA-256',
      status: 'verified',
      receiptSignature,
    };

    const bridgeToken = `cbt_${crypto.randomBytes(24).toString('hex')}`;
    const bridgeTokenHash = crypto.createHash('sha256').update(bridgeToken).digest('hex');
    this.bridgeTokens.set(bridgeTokenHash, { deviceId, expiresAt: now + tokenTtlMs });

    const registry = resolveNetworkRegistry();
    const existing = this.devices.get(deviceId);
    const deviceRecord: BridgeDeviceRecord = {
      deviceId,
      deviceName: challenge.deviceName,
      platform: challenge.platform,
      transport: registry.services.cryptic_bridge.transport,
      state: 'connected',
      capabilities: challenge.requestedCapabilities,
      registeredAt: existing?.registeredAt ?? verifiedAt,
      lastHeartbeatAt: verifiedAt,
      heartbeatCount: (existing?.heartbeatCount ?? 0) + 1,
      degradedReason: undefined,
      lastReceipt: receipt,
      bridgeTokenHash,
    };
    this.devices.set(deviceId, deviceRecord);

    return {
      ok: true as const,
      statusCode: 200,
      data: {
        status: 'connected' as const,
        deviceId,
        deviceName: deviceRecord.deviceName,
        bridgeToken,
        verificationReceipt: receipt,
        heartbeatIntervalMs: Math.floor(this.heartbeatTtlMs / 2),
        correlationId,
      },
    };
  }

  public recordHeartbeat(input: {
    bridgeToken?: string;
    deviceId?: unknown;
    degraded?: unknown;
    degradedReason?: unknown;
    correlationId?: string;
  }) {
    const correlationId = input.correlationId || `cor_bh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    if (!input.bridgeToken || typeof input.bridgeToken !== 'string') {
      return {
        ok: false as const,
        statusCode: 401,
        errorCode: 'BRIDGE_AUTH_REQUIRED',
        error: 'Authenticated Bearer bridgeToken is required for heartbeat updates.',
        correlationId,
      };
    }

    const tokenHash = crypto.createHash('sha256').update(input.bridgeToken.trim()).digest('hex');
    const tokenEntry = this.bridgeTokens.get(tokenHash);
    if (!tokenEntry || Date.now() > tokenEntry.expiresAt) {
      return {
        ok: false as const,
        statusCode: 401,
        errorCode: 'BRIDGE_TOKEN_INVALID',
        error: 'Bridge session token is missing, invalid, or expired. Re-run challenge verification.',
        correlationId,
      };
    }

    if (typeof input.deviceId === 'string' && input.deviceId.trim() !== tokenEntry.deviceId) {
      return {
        ok: false as const,
        statusCode: 403,
        errorCode: 'DEVICE_MISMATCH',
        error: 'Bridge token does not match supplied deviceId.',
        correlationId,
      };
    }

    const device = this.devices.get(tokenEntry.deviceId);
    if (!device) {
      return {
        ok: false as const,
        statusCode: 404,
        errorCode: 'DEVICE_NOT_REGISTERED',
        error: 'Bridge device record not found.',
        correlationId,
      };
    }

    const isDegraded = input.degraded === true;
    device.lastHeartbeatAt = new Date().toISOString();
    device.heartbeatCount += 1;
    device.state = isDegraded ? 'degraded' : 'connected';
    device.degradedReason =
      isDegraded && typeof input.degradedReason === 'string'
        ? input.degradedReason.slice(0, 140)
        : isDegraded
        ? 'Reported degraded by local bridge agent'
        : undefined;

    return {
      ok: true as const,
      statusCode: 200,
      data: {
        status: device.state,
        deviceId: device.deviceId,
        lastHeartbeatAt: device.lastHeartbeatAt,
        heartbeatCount: device.heartbeatCount,
        correlationId,
      },
    };
  }

  public getHealthSummary(correlationId?: string) {
    const registry = resolveNetworkRegistry();
    const state = this.getAggregateState();
    const devices = Array.from(this.devices.values());
    const connectedCount = devices.filter((d) => d.state === 'connected').length;
    const degradedCount = devices.filter((d) => d.state === 'degraded').length;

    return {
      status: state,
      ok: state === 'connected' || state === 'degraded',
      federationReady: true,
      state,
      bridgePort: registry.services.cryptic_bridge.port,
      transport: registry.services.cryptic_bridge.transport,
      outboundRequired: true,
      architectureNote:
        'Cloud Run hosted gateway cannot reach client 127.0.0.1 directly; local bridge agents initiate outbound authenticated connections.',
      activeChallenges: Array.from(this.challenges.values()).filter((c) => !c.used && c.expiresAt > Date.now()).length,
      registeredDevices: devices.length,
      connectedDevices: connectedCount,
      degradedDevices: degradedCount,
      heartbeatTtlMs: this.heartbeatTtlMs,
      secretMode: this.secretSource,
      correlationId: correlationId || `cor_bhealth_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
  }

  public getDetailedStatus(correlationId?: string) {
    const health = this.getHealthSummary(correlationId);
    const sanitizedDevices = Array.from(this.devices.values()).map(({ bridgeTokenHash: _hidden, ...pub }) => pub);
    return {
      ...health,
      devices: sanitizedDevices,
    };
  }

  /**
   * Test/verification helper to compute HMAC cleanly without exposing secret in HTTP responses.
   * Should NEVER be mounted on public HTTP endpoints.
   */
  public signForTrustedLocalAgent(challengeId: string, nonce: string, deviceId: string): string {
    return computeChallengeHmac(this.secret, { challengeId, nonce, deviceId });
  }
}

export const localBridgeService = new LocalBridgeFederationService();
