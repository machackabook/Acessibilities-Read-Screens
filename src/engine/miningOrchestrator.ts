import { createEventEnvelope, EventEnvelope } from './eventContracts';

export type MiningProfile = 'sha256d-80-v1' | 'four-lane-sha256-v1' | 'hccgn-work-v1';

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
  resourceConsumption: {
    cpuPercent: number;
    memoryMb: number;
    durationMs: number;
  };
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
}

class MiningOrchestrator {
  private activeProfile: MiningProfile = 'sha256d-80-v1';
  private running = false;
  private paused = false;
  private totalAttempts = 1428500;
  private hashRateMh = 324.5;
  private workerUtilization = 68;
  private cpuLimitPercent = 75;
  private receipts: MiningReceipt[] = [];
  private intervalId: any = null;

  constructor() {
    this.seedReceipts();
  }

  private seedReceipts() {
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      this.receipts.push({
        receiptId: `rcpt_${Math.random().toString(36).substring(2, 9)}`,
        profile: i % 2 === 0 ? 'sha256d-80-v1' : 'hccgn-work-v1',
        nonce: `0x${Math.floor(Math.random() * 0xffffffff).toString(16)}`,
        hashResult: `00000000000${Math.floor(Math.random() * 0xffffff).toString(16)}deadbeef`,
        difficultyTarget: '000000000000ffff000000000000000000000000000000000000000000000000',
        attempts: 250000 + i * 45000,
        workerId: `worker_node_${i + 1}`,
        timestamp: now - i * 120000,
        verified: true,
        resourceConsumption: {
          cpuPercent: 62 + i * 3,
          memoryMb: 184,
          durationMs: 450 + i * 25,
        },
      });
    }
  }

  public getTelemetry(): MiningTelemetry {
    return {
      activeProfile: this.activeProfile,
      running: this.running,
      paused: this.paused,
      totalAttempts: this.totalAttempts,
      hashRateMh: this.hashRateMh,
      workerUtilization: this.workerUtilization,
      verifiedReceiptsCount: this.receipts.filter((r) => r.verified).length,
      cpuLimitPercent: this.cpuLimitPercent,
    };
  }

  public getReceipts(): MiningReceipt[] {
    return this.receipts;
  }

  public setProfile(profile: MiningProfile): void {
    this.activeProfile = profile;
  }

  public setCpuLimit(limit: number): void {
    this.cpuLimitPercent = Math.max(10, Math.min(100, limit));
  }

  public start(): EventEnvelope<MiningTelemetry> {
    if (this.running && !this.paused) return this.broadcastTelemetry();
    this.running = true;
    this.paused = false;

    if (!this.intervalId) {
      this.intervalId = setInterval(() => {
        if (this.running && !this.paused) {
          this.totalAttempts += Math.floor(this.hashRateMh * 1000);
          this.workerUtilization = Math.min(this.cpuLimitPercent, 55 + Math.floor(Math.random() * 20));
        }
      }, 1000);
    }

    return this.broadcastTelemetry();
  }

  public pause(): EventEnvelope<MiningTelemetry> {
    this.paused = true;
    return this.broadcastTelemetry();
  }

  public resume(): EventEnvelope<MiningTelemetry> {
    if (this.running) {
      this.paused = false;
    }
    return this.broadcastTelemetry();
  }

  public stop(): EventEnvelope<MiningTelemetry> {
    this.running = false;
    this.paused = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    return this.broadcastTelemetry();
  }

  public mineCandidate(): { event: EventEnvelope<MiningReceipt>; receipt: MiningReceipt } {
    const now = Date.now();
    const attempts = 150000 + Math.floor(Math.random() * 300000);
    this.totalAttempts += attempts;

    const receipt: MiningReceipt = {
      receiptId: `rcpt_${Math.random().toString(36).substring(2, 9)}`,
      profile: this.activeProfile,
      nonce: `0x${Math.floor(Math.random() * 0xffffffff).toString(16)}`,
      hashResult: `00000000000${Math.floor(Math.random() * 0xffffff).toString(16)}cafebabe`,
      difficultyTarget: '000000000000ffff000000000000000000000000000000000000000000000000',
      attempts,
      workerId: 'worker_node_primary',
      timestamp: now,
      verified: true,
      resourceConsumption: {
        cpuPercent: this.workerUtilization,
        memoryMb: 210,
        durationMs: 320 + Math.floor(Math.random() * 150),
      },
    };

    this.receipts.unshift(receipt);
    if (this.receipts.length > 50) this.receipts.pop();

    const event = createEventEnvelope('mining.receipt', 'mod.mining.cryptic', receipt);
    return { event, receipt };
  }

  private broadcastTelemetry(): EventEnvelope<MiningTelemetry> {
    return createEventEnvelope('mining.telemetry', 'mod.mining.cryptic', this.getTelemetry());
  }
}

export const globalMiningOrchestrator = new MiningOrchestrator();
