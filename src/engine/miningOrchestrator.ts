import { createEventEnvelope, EventEnvelope } from "./eventContracts";

/**
 * Legacy local orchestrator retained for import compatibility.
 * It intentionally performs no mining and emits no synthetic receipts.
 * Use the authorized NEXUS mesh job/worker service for real work.
 */
export type MiningProfile = "sha256d-80-v1" | "four-lane-sha256-v1" | "hccgn-work-v1";

export interface MiningReceipt {
  receiptId: string;
  profile: MiningProfile;
  nonce: string;
  hashResult: string;
  difficultyTarget: string;
  attempts: number;
  workerId: string;
  timestamp: number;
  verified: boolean;
  resourceConsumption: { cpuPercent: number; memoryMb: number; durationMs: number };
}

export interface MiningTelemetry {
  activeProfile: MiningProfile;
  running: boolean;
  paused: boolean;
  totalAttempts: number;
  hashRateMh: number;
  workerUtilization: number;
  verifiedReceiptsCount: number;
  cpuLimitPercent: number;
  backendConfigured: false;
  status: "NOT_CONFIGURED";
}

class MiningOrchestrator {
  private activeProfile: MiningProfile = "sha256d-80-v1";
  private cpuLimitPercent = 75;

  public getTelemetry(): MiningTelemetry {
    return {
      activeProfile: this.activeProfile,
      running: false,
      paused: false,
      totalAttempts: 0,
      hashRateMh: 0,
      workerUtilization: 0,
      verifiedReceiptsCount: 0,
      cpuLimitPercent: this.cpuLimitPercent,
      backendConfigured: false,
      status: "NOT_CONFIGURED"
    };
  }

  public getReceipts(): MiningReceipt[] {
    return [];
  }

  public setProfile(profile: MiningProfile): void {
    this.activeProfile = profile;
  }

  public setCpuLimit(limit: number): void {
    this.cpuLimitPercent = Math.max(10, Math.min(100, limit));
  }

  public start(): EventEnvelope<MiningTelemetry> { return this.broadcastTelemetry(); }
  public pause(): EventEnvelope<MiningTelemetry> { return this.broadcastTelemetry(); }
  public resume(): EventEnvelope<MiningTelemetry> { return this.broadcastTelemetry(); }
  public stop(): EventEnvelope<MiningTelemetry> { return this.broadcastTelemetry(); }

  public mineCandidate(): never {
    throw new Error("Mining backend is not configured. No candidate or receipt was generated.");
  }

  private broadcastTelemetry(): EventEnvelope<MiningTelemetry> {
    return createEventEnvelope("mining.telemetry", "mod.mining.cryptic", this.getTelemetry());
  }
}

export const globalMiningOrchestrator = new MiningOrchestrator();
