import React, { useState, useEffect } from 'react';
import { globalMiningOrchestrator, MiningTelemetry, MiningReceipt, MiningProfile } from '../engine/miningOrchestrator';
import { globalAccessibilityKernel } from '../engine/accessibilityKernel';

export function MiningWorkspace() {
  const [telemetry, setTelemetry] = useState<MiningTelemetry>(globalMiningOrchestrator.getTelemetry());
  const [receipts, setReceipts] = useState<MiningReceipt[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<MiningProfile>('sha256d-80-v1');

  useEffect(() => {
    setReceipts(globalMiningOrchestrator.getReceipts());
    const interval = setInterval(() => {
      setTelemetry(globalMiningOrchestrator.getTelemetry());
    }, 1000);
    globalAccessibilityKernel.announce('Mining orchestration workspace loaded.', 'polite');
    return () => clearInterval(interval);
  }, []);

  const handleStart = () => {
    const env = globalMiningOrchestrator.start();
    setTelemetry(env.payload);
    globalAccessibilityKernel.announce(`Mining started with profile ${selectedProfile}.`, 'assertive');
  };

  const handlePause = () => {
    const env = globalMiningOrchestrator.pause();
    setTelemetry(env.payload);
    globalAccessibilityKernel.announce('Mining paused.', 'polite');
  };

  const handleResume = () => {
    const env = globalMiningOrchestrator.resume();
    setTelemetry(env.payload);
    globalAccessibilityKernel.announce('Mining resumed.', 'polite');
  };

  const handleStop = () => {
    const env = globalMiningOrchestrator.stop();
    setTelemetry(env.payload);
    globalAccessibilityKernel.announce('Mining stopped.', 'polite');
  };

  const handleMineCandidate = () => {
    const { receipt } = globalMiningOrchestrator.mineCandidate();
    setReceipts([...globalMiningOrchestrator.getReceipts()]);
    globalAccessibilityKernel.announce(`Candidate mined and verified. Nonce: ${receipt.nonce}`, 'assertive');
  };

  const handleProfileChange = (profile: MiningProfile) => {
    setSelectedProfile(profile);
    globalMiningOrchestrator.setProfile(profile);
    globalAccessibilityKernel.announce(`Mining profile switched to ${profile}`, 'polite');
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">CRYPTIC Mining Orchestration & Telemetry</h2>
          <p className="text-xs text-slate-400">Verifiable proof-of-work profiles, worker thread pooling, and cryptographic receipts.</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedProfile}
            onChange={(e) => handleProfileChange(e.target.value as MiningProfile)}
            className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-2 font-mono"
          >
            <option value="sha256d-80-v1">sha256d-80-v1</option>
            <option value="four-lane-sha256-v1">four-lane-sha256-v1</option>
            <option value="hccgn-work-v1">hccgn-work-v1</option>
          </select>

          {!telemetry.running ? (
            <button onClick={handleStart} className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors">
              Start Mining
            </button>
          ) : telemetry.paused ? (
            <button onClick={handleResume} className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors">
              Resume
            </button>
          ) : (
            <button onClick={handlePause} className="px-4 py-2 text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors">
              Pause
            </button>
          )}

          <button onClick={handleStop} className="px-4 py-2 text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors">
            Stop
          </button>

          <button onClick={handleMineCandidate} className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors shadow-sm">
            Mine Candidate Block
          </button>
        </div>
      </div>

      {/* Telemetry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400 font-medium">Status</span>
          <div className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${telemetry.running && !telemetry.paused ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'}`} />
            {telemetry.running ? (telemetry.paused ? 'Paused' : 'Active') : 'Idle'}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400 font-medium">Hashrate</span>
          <div className="text-lg font-bold font-mono text-indigo-400 tabular-nums">{telemetry.hashRateMh} MH/s</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400 font-medium">Worker Utilization</span>
          <div className="text-lg font-bold font-mono text-white tabular-nums">{telemetry.workerUtilization}%</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400 font-medium">Verified Receipts</span>
          <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">{telemetry.verifiedReceiptsCount}</div>
        </div>
      </div>

      {/* Receipts Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-200">Verifiable Mining Receipts Ledger</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-medium">
                <th className="pb-3 px-2">Receipt ID</th>
                <th className="pb-3 px-2">Profile</th>
                <th className="pb-3 px-2">Nonce</th>
                <th className="pb-3 px-2">Hash Result</th>
                <th className="pb-3 px-2">Attempts</th>
                <th className="pb-3 px-2">Duration</th>
                <th className="pb-3 px-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {receipts.map((rcpt) => (
                <tr key={rcpt.receiptId} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-2 text-indigo-300">{rcpt.receiptId}</td>
                  <td className="py-3 px-2 text-slate-300">{rcpt.profile}</td>
                  <td className="py-3 px-2 text-slate-400">{rcpt.nonce}</td>
                  <td className="py-3 px-2 text-slate-200">{rcpt.hashResult.substring(0, 18)}...</td>
                  <td className="py-3 px-2 text-slate-300 tabular-nums">{rcpt.attempts.toLocaleString()}</td>
                  <td className="py-3 px-2 text-slate-400 tabular-nums">{rcpt.resourceConsumption.durationMs}ms</td>
                  <td className="py-3 px-2">
                    <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-[10px]">
                      Verified
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
