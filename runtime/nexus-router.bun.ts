/**
 * CRYPTIC v0.9.3 — Canonical NEXUS Service Router
 *
 * Resolves all service targets exclusively through the canonical Network Registry:
 * - CRYPTIC Express: 3000
 * - CRYPTIC local bridge: 7331
 * - AXS Rust engine: 8767
 * Note: Port 8768 unverified health-probe assumption is removed.
 */

import { resolveNetworkRegistry } from '../src/integrations/registry/network-registry.ts';

export function getNexusRoutingTable() {
  const registry = resolveNetworkRegistry();
  return {
    version: registry.registryVersion,
    routes: {
      expressGateway: registry.services.cryptic_express.origin,
      localBridge: registry.services.cryptic_bridge.origin,
      axsRustEngine: registry.services.axs_rust_engine.origin,
      upstreamApi: registry.services.cryptic_api_upstream.origin,
    },
    removedAssumptions: registry.removedAssumptions,
  };
}
