import React, { useCallback, useEffect, useState } from "react";
import { fetchNexusMeshStatus, MeshStatusResult, NexusMeshStatus } from "../integrations/cryptic/mesh-client";
import { globalAccessibilityKernel } from "../engine/accessibilityKernel";

const initial: MeshStatusResult = { state: "NOT_CONFIGURED", status: null, message: "Checking the configured Nexus mesh endpoint." };

function Metric({ label, value, detail }: { label: string; value: React.ReactNode; detail?: string }) {
  return <div className="rounded-xl border border-slate-700 bg-slate-900 p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-300">{label}</dt><dd className="mt-2 text-2xl font-bold tabular-nums text-white">{value}</dd>{detail && <p className="mt-1 text-xs text-slate-300">{detail}</p>}</div>;
}
function StatusText({ label, value }: { label: string; value: string }) {
  return <span className="inline-flex items-center rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-semibold text-slate-100">{label}: {value}</span>;
}
function MeshOverview({ data }: { data: NexusMeshStatus }) {
  return <div className="space-y-6">
    <section aria-labelledby="mesh-overview-heading" className="space-y-3">
      <h3 id="mesh-overview-heading" className="text-base font-semibold text-white">Mesh and workload overview</h3>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Mesh state" value={data.mesh.status} detail={`Node ${data.mesh.nodeId} · ${data.mesh.environment}`} />
        <Metric label="Active mining jobs" value={data.mining.activeJobs.toLocaleString()} />
        <Metric label="Verified receipts" value={data.mining.verifiedReceipts.toLocaleString()} detail={`${data.mining.unverifiedReceipts.toLocaleString()} awaiting independent verification`} />
        <Metric label="Nonce coverage" value={data.mining.coverage} detail="Reported by the connected service." />
      </dl>
    </section>
    {data.nodes && <section aria-labelledby="device-nodes-heading" className="space-y-3">
      <h3 id="device-nodes-heading" className="text-base font-semibold text-white">Enrolled device nodes</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Metric label="Registered" value={data.nodes.registered.toLocaleString()} />
        <Metric label="Online" value={data.nodes.online.toLocaleString()} detail="Authenticated heartbeat within 180 seconds" />
        <Metric label="Stale" value={data.nodes.stale.toLocaleString()} detail="Heartbeat timeout exceeded" />
        <Metric label="Pending" value={data.nodes.pending.toLocaleString()} detail="Enrolled, awaiting first heartbeat" />
        <Metric label="Revoked" value={data.nodes.revoked.toLocaleString()} />
      </dl>
      <p className="text-xs leading-5 text-slate-300">Device discovery never enrolls a node automatically. Each device must be explicitly paired, receive its own credential, and send a signed heartbeat. Location and Bluetooth observations are not collected by this status service.</p>
    </section>}
    {data.alerts && <section aria-labelledby="mesh-alerts-heading" className="space-y-3">
      <h3 id="mesh-alerts-heading" className="text-base font-semibold text-white">Mesh alerts · last 24 hours</h3>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metric label="Node state changes" value={data.alerts.stateChanges24h.toLocaleString()} />
        <Metric label="Repository revision changes" value={data.alerts.revisionChanges24h.toLocaleString()} detail="A new commit was observed by a signed heartbeat." />
        <Metric label="Node revocations" value={data.alerts.revocations24h.toLocaleString()} />
      </dl>
      <p className="text-xs leading-5 text-slate-300">Last alert: {data.alerts.lastAlertAt ? new Date(data.alerts.lastAlertAt).toLocaleString() : "No alerts reported."} Detailed node alerts remain restricted to the authenticated local operator API.</p>
    </section>}
    <section aria-labelledby="mining-profiles-heading" className="space-y-3">
      <h3 id="mining-profiles-heading" className="text-base font-semibold text-white">Mining profiles and workers</h3>
      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full min-w-[620px] text-left text-sm">
          <caption className="sr-only">Live mining profile status reported by the Nexus mesh service</caption>
          <thead className="bg-slate-800 text-slate-100"><tr><th scope="col" className="p-3">Profile</th><th scope="col" className="p-3">Algorithm</th><th scope="col" className="p-3">State</th><th scope="col" className="p-3">Jobs</th><th scope="col" className="p-3">Workers</th><th scope="col" className="p-3">Pending receipts</th></tr></thead>
          <tbody className="divide-y divide-slate-700 bg-slate-950 text-slate-100">
            {data.mining.profiles.length === 0 ? <tr><td colSpan={6} className="p-4 text-slate-300">No mining profiles are registered by this service.</td></tr> : data.mining.profiles.map(profile => <tr key={profile.id}><th scope="row" className="p-3 font-mono text-sky-200">{profile.id}</th><td className="p-3">{profile.algorithm}</td><td className="p-3">{profile.status}</td><td className="p-3 tabular-nums">{profile.activeJobs.toLocaleString()}</td><td className="p-3 tabular-nums">{profile.workers.toLocaleString()}</td><td className="p-3 tabular-nums">{profile.pendingReceipts.toLocaleString()}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-5 text-slate-300">Bitcoin SHA-256d/NCSV and CRYPTIC's four-lane reference profile remain distinct algorithms. The service must identify the exact profile and consensus preimage for every job.</p>
    </section>
    <section aria-labelledby="mint-heading" className="space-y-3">
      <h3 id="mint-heading" className="text-base font-semibold text-white">CRYPTIC Mint</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Metric label="Mint service" value={data.mint.status} /><Metric label="Pending mints" value={data.mint.pendingMints.toLocaleString()} /><Metric label="Finalized mints" value={data.mint.finalizedMints.toLocaleString()} /></div>
      <p className="text-xs leading-5 text-slate-300">Minting is a separate workflow. Mining receipts may support provenance, but do not authorize asset creation, wallet access, signing, or transfers.</p>
    </section>
    <section aria-labelledby="proof-heading" className="space-y-3">
      <h3 id="proof-heading" className="text-base font-semibold text-white">Provenance and ADAM proof gate</h3>
      <div className="flex flex-wrap gap-2"><StatusText label="Append-only ledger" value={data.provenance.appendOnlyLedger} /><StatusText label="Replay verifier" value={data.provenance.replayVerifier} /><StatusText label="ADAM gate" value={data.governance.gate} /><StatusText label="Stage" value={data.governance.stage} /></div>
      <p className="break-all text-xs text-slate-300">Last receipt hash: {data.provenance.lastReceiptHash ?? "Not reported"}</p>
    </section>
  </div>;
}

export function MiningWorkspace() {
  const [result, setResult] = useState<MeshStatusResult>(initial);
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    setLoading(true);
    const next = await fetchNexusMeshStatus();
    setResult(next);
    setLoading(false);
    globalAccessibilityKernel.announce(next.message, "polite");
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  return <section className="mx-auto w-full max-w-7xl space-y-6 p-4 text-slate-100 sm:p-6" aria-labelledby="mining-workspace-title">
    <header className="flex flex-col gap-3 border-b border-slate-700 pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">NEXUS · CRYPTIC · NCSV</p><h2 id="mining-workspace-title" className="mt-1 text-2xl font-bold text-white">Unified Mining & Mint Mesh</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Accessible, read-only operations view for mining jobs, stride coverage, receipt verification, asset mint workflow, and ADAM governance.</p></div>
      <button type="button" onClick={() => void refresh()} disabled={loading} className="min-h-11 rounded-lg border border-sky-400 bg-sky-950 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-900 focus:outline-none focus:ring-2 focus:ring-sky-300 disabled:cursor-wait disabled:opacity-60">{loading ? "Refreshing…" : "Refresh live status"}</button>
    </header>
    <section role="status" aria-label="Connection status" aria-live="polite" aria-atomic="true" aria-busy={loading} className="rounded-xl border border-slate-600 bg-slate-900 p-4"><div className="flex flex-wrap items-center gap-2"><StatusText label="Connection" value={result.state} /><span className="text-sm text-slate-100">{result.message}</span></div>{result.status && <p className="mt-2 text-xs text-slate-300">Observed at {new Date(result.status.observedAt).toLocaleString()}</p>}</section>
    {result.status ? <MeshOverview data={result.status} /> : <section className="rounded-xl border border-amber-500/70 bg-amber-950/40 p-5" aria-labelledby="not-connected-heading"><h3 id="not-connected-heading" className="font-semibold text-amber-100">Live mesh telemetry is not available</h3><p className="mt-2 text-sm leading-6 text-amber-50">Configure <code className="rounded bg-black/40 px-1 py-0.5">VITE_NEXUS_MESH_API_URL</code> and expose the read-only <code className="rounded bg-black/40 px-1 py-0.5">GET /v1/mesh/status</code> endpoint described in the mesh API contract. This screen intentionally does not fabricate hashrates, workers, jobs, wallet balances, or verified receipts.</p></section>}
    <footer className="border-t border-slate-700 pt-4 text-xs leading-5 text-slate-300">Status-only interface. It does not unlock wallets, derive keys, sign transactions, transfer assets, or submit mining shares. Candidate receipts remain unverified until independent replay and upstream acceptance are separately established.</footer>
  </section>;
}
