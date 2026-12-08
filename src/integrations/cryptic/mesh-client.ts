export type MeshConnectionState = "CONNECTED" | "NOT_CONFIGURED" | "UNAVAILABLE";

export interface MeshMiningProfile {
  id: string;
  algorithm: string;
  status: "READY" | "DISABLED" | "UNAVAILABLE";
  activeJobs: number;
  workers: number;
  pendingReceipts: number;
}

export interface NexusMeshStatus {
  schemaVersion: "1.0" | "1.1";
  nodes?: { registered: number; online: number; stale: number; revoked: number; pending: number };
  alerts?: { stateChanges24h: number; revisionChanges24h: number; revocations24h: number; lastAlertAt: string | null };
  observedAt: string;
  mesh: { status: "READY" | "DEGRADED" | "OFFLINE"; nodeId: string; environment: string };
  mining: {
    profiles: MeshMiningProfile[];
    activeJobs: number;
    verifiedReceipts: number;
    unverifiedReceipts: number;
    coverage: "VERIFIED" | "INCOMPLETE" | "UNKNOWN";
  };
  mint: { status: "READY" | "DISABLED" | "UNAVAILABLE"; pendingMints: number; finalizedMints: number };
  provenance: {
    appendOnlyLedger: "AVAILABLE" | "UNAVAILABLE";
    replayVerifier: "AVAILABLE" | "UNAVAILABLE";
    lastReceiptHash: string | null;
  };
  governance: { gate: "GREEN" | "YELLOW" | "RED"; stage: "OBSERVE" | "PROPOSE" | "VALIDATE" | "PROMOTE" };
}

export interface MeshStatusResult {
  state: MeshConnectionState;
  status: NexusMeshStatus | null;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf(value: unknown, allowed: readonly string[]): boolean {
  return typeof value === "string" && allowed.includes(value);
}
function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
function validateStatus(value: unknown): NexusMeshStatus {
  if (!isRecord(value) || (value.schemaVersion !== "1.0" && value.schemaVersion !== "1.1") ||
      typeof value.observedAt !== "string" || Number.isNaN(Date.parse(value.observedAt)) ||
      !isRecord(value.mesh) || !isRecord(value.mining) ||
      !isRecord(value.mint) || !isRecord(value.provenance) ||
      !isRecord(value.governance) || !Array.isArray(value.mining.profiles)) {
    throw new TypeError("Mesh status response does not match schema 1.0");
  }
  const mesh = value.mesh, mining = value.mining, mint = value.mint;
  const provenance = value.provenance, governance = value.governance;
  if (value.schemaVersion === "1.1") {
    if (!isRecord(value.nodes) || !isCount(value.nodes.registered) || !isCount(value.nodes.online) ||
        !isCount(value.nodes.stale) || !isCount(value.nodes.revoked) || !isCount(value.nodes.pending)) {
      throw new TypeError("Mesh status response contains invalid device-node counts");
    }
    if (!isRecord(value.alerts) || !isCount(value.alerts.stateChanges24h) ||
        !isCount(value.alerts.revisionChanges24h) || !isCount(value.alerts.revocations24h) ||
        !(value.alerts.lastAlertAt === null || (typeof value.alerts.lastAlertAt === "string" && !Number.isNaN(Date.parse(value.alerts.lastAlertAt))))) {
      throw new TypeError("Mesh status response contains invalid alert summary");
    }
  }
  if (!isOneOf(mesh.status, ["READY", "DEGRADED", "OFFLINE"]) ||
      typeof mesh.nodeId !== "string" || typeof mesh.environment !== "string" ||
      !isCount(mining.activeJobs) || !isCount(mining.verifiedReceipts) ||
      !isCount(mining.unverifiedReceipts) ||
      !isOneOf(mining.coverage, ["VERIFIED", "INCOMPLETE", "UNKNOWN"]) ||
      !isOneOf(mint.status, ["READY", "DISABLED", "UNAVAILABLE"]) ||
      !isCount(mint.pendingMints) || !isCount(mint.finalizedMints) ||
      !isOneOf(provenance.appendOnlyLedger, ["AVAILABLE", "UNAVAILABLE"]) ||
      !isOneOf(provenance.replayVerifier, ["AVAILABLE", "UNAVAILABLE"]) ||
      !(provenance.lastReceiptHash === null || typeof provenance.lastReceiptHash === "string") ||
      !isOneOf(governance.gate, ["GREEN", "YELLOW", "RED"]) ||
      !isOneOf(governance.stage, ["OBSERVE", "PROPOSE", "VALIDATE", "PROMOTE"])) {
    throw new TypeError("Mesh status response contains invalid field values");
  }
  for (const profile of mining.profiles) {
    if (!isRecord(profile) || typeof profile.id !== "string" || typeof profile.algorithm !== "string" ||
        !isOneOf(profile.status, ["READY", "DISABLED", "UNAVAILABLE"]) ||
        !isCount(profile.activeJobs) || !isCount(profile.workers) || !isCount(profile.pendingReceipts)) {
      throw new TypeError("Mesh status contains an invalid mining profile");
    }
  }
  return value as unknown as NexusMeshStatus;
}

/** Read-only status client. No generated telemetry or synthetic receipts are substituted. */
export async function fetchNexusMeshStatus(): Promise<MeshStatusResult> {
  const configured = import.meta.env.VITE_NEXUS_MESH_API_URL?.trim();
  if (!configured) {
    return {
      state: "NOT_CONFIGURED",
      status: null,
      message: "VITE_NEXUS_MESH_API_URL is not configured. No live mining or mint telemetry is available."
    };
  }

  let base: URL;
  try {
    base = new URL(configured);
    if (base.protocol !== "https:" && base.hostname !== "localhost" && base.hostname !== "127.0.0.1") {
      throw new TypeError("The mesh status endpoint must use HTTPS outside localhost.");
    }
  } catch (error) {
    return { state: "UNAVAILABLE", status: null, message: error instanceof Error ? error.message : "Invalid mesh endpoint." };
  }

  const endpoint = new URL("/v1/mesh/status", base);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Mesh status request failed (HTTP ${response.status}).`);
    const status = validateStatus(await response.json());
    return { state: "CONNECTED", status, message: "Live status received from the configured Nexus mesh endpoint." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Mesh status request failed.";
    return { state: "UNAVAILABLE", status: null, message };
  } finally {
    clearTimeout(timeout);
  }
}
