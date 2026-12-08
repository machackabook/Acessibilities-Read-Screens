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
  schemaVersion: "1.0";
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

function validateStatus(value: unknown): NexusMeshStatus {
  if (!isRecord(value) || value.schemaVersion !== "1.0" ||
      !isRecord(value.mesh) || !isRecord(value.mining) ||
      !isRecord(value.mint) || !isRecord(value.provenance) ||
      !isRecord(value.governance) || !Array.isArray(value.mining.profiles)) {
    throw new TypeError("Mesh status response does not match schema 1.0");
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
