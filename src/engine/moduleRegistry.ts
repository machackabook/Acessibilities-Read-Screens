export type ModuleHealthState = 'nominal' | 'degraded' | 'fault' | 'offline' | 'calibrating';
export type ModuleLifecycleState = 'initialized' | 'running' | 'paused' | 'stopped' | 'recovering';

export interface ComputationalModuleDescriptor {
  identity: string;
  name: string;
  version: string;
  category: 
    | 'arbitrage'
    | 'mining'
    | 'verification'
    | 'consensus'
    | 'market-data'
    | 'telemetry'
    | 'accessibility'
    | 'federation'
    | 'runtime';
  capabilities: string[];
  healthState: ModuleHealthState;
  lifecycleState: ModuleLifecycleState;
  contracts: {
    inputs: string[];
    outputs: string[];
  };
  resourceRequirements: {
    cpuWeight: number; // 0 - 100%
    memoryMb: number;
    networkRequired: boolean;
  };
  verificationStatus: {
    verified: boolean;
    lastVerifiedTimestamp: number;
    signature: string;
  };
}

class ModuleRegistry {
  private modules: Map<string, ComputationalModuleDescriptor> = new Map();

  constructor() {
    this.registerDefaultModules();
  }

  private registerDefaultModules() {
    const now = Date.now();
    const defaults: ComputationalModuleDescriptor[] = [
      {
        identity: 'mod.arbitrage.core',
        name: 'Arbitrage Analysis Engine',
        version: '1.2.0',
        category: 'arbitrage',
        capabilities: ['spread-detection', 'order-book-depth', 'fee-slippage-calc', 'paper-eval'],
        healthState: 'nominal',
        lifecycleState: 'running',
        contracts: { inputs: ['market.tick', 'orderbook.snapshot'], outputs: ['arbitrage.opportunity', 'arbitrage.observation'] },
        resourceRequirements: { cpuWeight: 15, memoryMb: 128, networkRequired: true },
        verificationStatus: { verified: true, lastVerifiedTimestamp: now, signature: 'sig_arb_verified_09a' },
      },
      {
        identity: 'mod.mining.cryptic',
        name: 'CRYPTIC Mining Orchestrator',
        version: '2.0.4',
        category: 'mining',
        capabilities: ['sha256d-80-v1', 'four-lane-sha256-v1', 'hccgn-work-v1', 'receipt-telemetry'],
        healthState: 'nominal',
        lifecycleState: 'running',
        contracts: { inputs: ['mining.task', 'worker.config'], outputs: ['mining.receipt', 'mining.telemetry'] },
        resourceRequirements: { cpuWeight: 45, memoryMb: 256, networkRequired: false },
        verificationStatus: { verified: true, lastVerifiedTimestamp: now, signature: 'sig_mining_verified_88f' },
      },
      {
        identity: 'mod.verification.hccgn',
        name: 'HCCGN Proof Verification Engine',
        version: '1.1.0',
        category: 'verification',
        capabilities: ['hash-chain-verify', 'merkle-forest-check', 'consensus-finality'],
        healthState: 'nominal',
        lifecycleState: 'running',
        contracts: { inputs: ['mining.receipt', 'merkle.node'], outputs: ['verification.result'] },
        resourceRequirements: { cpuWeight: 20, memoryMb: 192, networkRequired: false },
        verificationStatus: { verified: true, lastVerifiedTimestamp: now, signature: 'sig_hccgn_verified_44b' },
      },
      {
        identity: 'mod.accessibility.kernel',
        name: 'Multiplexed Accessibility Kernel',
        version: '1.5.1',
        category: 'accessibility',
        capabilities: ['screen-reader-announce', 'voice-translator', 'focus-trap', 'aria-live'],
        healthState: 'nominal',
        lifecycleState: 'running',
        contracts: { inputs: ['accessibility.command', 'system.event'], outputs: ['accessibility.announcement'] },
        resourceRequirements: { cpuWeight: 5, memoryMb: 64, networkRequired: false },
        verificationStatus: { verified: true, lastVerifiedTimestamp: now, signature: 'sig_a11y_kernel_77c' },
      },
      {
        identity: 'mod.federation.mesh',
        name: 'Device & Node Federation Mesh',
        version: '1.0.2',
        category: 'federation',
        capabilities: ['peer-discovery', 'webrtc-signaling', 'rtp-media', 'joiner-bus-route'],
        healthState: 'nominal',
        lifecycleState: 'running',
        contracts: { inputs: ['device.heartbeat', 'mesh.packet'], outputs: ['device.heartbeat', 'provider.health'] },
        resourceRequirements: { cpuWeight: 10, memoryMb: 96, networkRequired: true },
        verificationStatus: { verified: true, lastVerifiedTimestamp: now, signature: 'sig_mesh_federation_33d' },
      },
    ];

    defaults.forEach((mod) => this.modules.set(mod.identity, mod));
  }

  public registerModule(descriptor: ComputationalModuleDescriptor): void {
    this.modules.set(descriptor.identity, descriptor);
  }

  public getModule(identity: string): ComputationalModuleDescriptor | undefined {
    return this.modules.get(identity);
  }

  public listModules(): ComputationalModuleDescriptor[] {
    return Array.from(this.modules.values());
  }

  public updateHealth(identity: string, healthState: ModuleHealthState): boolean {
    const mod = this.modules.get(identity);
    if (!mod) return false;
    mod.healthState = healthState;
    return true;
  }

  public updateLifecycle(identity: string, lifecycleState: ModuleLifecycleState): boolean {
    const mod = this.modules.get(identity);
    if (!mod) return false;
    mod.lifecycleState = lifecycleState;
    return true;
  }
}

export const globalModuleRegistry = new ModuleRegistry();
