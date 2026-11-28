import React from 'react';
import { EmDashChain, DriveFile } from '../types/terminal';
import {
  Database,
  GitBranch,
  Split,
  FolderSync,
  Layers,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

interface DatasetVaultPanelProps {
  activeNodesInLane: number;
  isHalvedSplitState: boolean;
  emDashChains: EmDashChain[];
  onMaximizeLinkability: () => void;
  onForceHalving: () => void;
  driveFiles: DriveFile[];
  onSyncDrive: () => void;
  telemetryHue: number;
}

export const DatasetVaultPanel: React.FC<DatasetVaultPanelProps> = ({
  activeNodesInLane,
  isHalvedSplitState,
  emDashChains,
  onMaximizeLinkability,
  onForceHalving,
  driveFiles,
  onSyncDrive,
  telemetryHue,
}) => {
  const datasets = [
    { name: 'School Yearbooks', subtitle: 'Historical Matriculations', color: 'text-slate-400', count: '124.5k' },
    { name: 'Health Records', subtitle: 'Sanitized Lineage Inputs', color: 'text-slate-400', count: '64.2k' },
    { name: 'Google Person Finder', subtitle: 'Disaster Registry Profiles', color: 'text-sky-400', count: '31.8k' },
    { name: 'Google Plus Vector', subtitle: 'Social Graph Footprints', color: 'text-purple-400', count: '512k' },
    { name: 'Tax Filing Records', subtitle: 'Dependent Disclosures', color: 'text-emerald-400', count: '89.4k' },
    { name: '501(c)(3) Organizations', subtitle: 'Family Association Lists', color: 'text-amber-400', count: '21.6k' },
  ];

  return (
    <section
      role="region"
      aria-label="Multi-Dataset Repository Vault and Em-Dash Relationship Vector Stream"
      className="bg-slate-900/40 backdrop-blur-sm p-3.5 rounded-lg border border-rose-500/20 shadow-lg shadow-rose-950/20 flex flex-col space-y-3 font-mono text-xs"
    >
      {/* Header */}
      <div className="border-b border-slate-800 pb-2 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-rose-400" />
          <h2 className="text-xs font-bold text-slate-200 uppercase tracking-widest text-rose-400">
            Multi-Dataset Repository Vault
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onSyncDrive}
            className="flex items-center gap-1 text-[10px] bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 px-2 py-0.5 rounded cursor-pointer transition-colors"
            title="Synchronize and verify with Google Drive filesystem"
          >
            <FolderSync className="w-3 h-3 text-sky-400" />
            <span>Drive Sync</span>
          </button>
          <span className="text-[10px] bg-rose-950/40 text-rose-300 border border-rose-900/50 px-2 py-0.5 rounded font-semibold">
            All Ingested
          </span>
        </div>
      </div>

      {/* Grid of 6 Active Ingestion Datasets */}
      <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
        {datasets.map((ds) => (
          <div
            key={ds.name}
            className="bg-slate-950 p-2 rounded border border-slate-800/80 hover:border-slate-700 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-bold text-[11px] truncate">{ds.name}</span>
              <span className="text-[10px] text-slate-500 font-mono">{ds.count}</span>
            </div>
            <div className={`text-[10px] ${ds.color}`}>{ds.subtitle}</div>
          </div>
        ))}
      </div>

      {/* Correlating Lane State Monitor */}
      <div className="bg-slate-950 p-2.5 rounded border border-slate-800/80 space-y-1.5 text-[11px]">
        <div className="text-slate-400 uppercase text-[10px] tracking-wider font-bold flex items-center justify-between">
          <span>Correlating Lane Allocation State:</span>
          <span style={{ color: `hsl(${telemetryHue}, 90%, 60%)` }} className="text-[10px]">
            TELEMETRY LINK
          </span>
        </div>

        <div className="flex justify-between items-center bg-slate-900/50 p-1.5 rounded border border-slate-800">
          <span className="text-slate-300">Active Lane Nodes:</span>
          <span
            className={`font-bold font-mono ${
              activeNodesInLane === 0 ? 'text-red-400 animate-pulse' : 'text-rose-400'
            }`}
          >
            {activeNodesInLane} Nodes {activeNodesInLane === 0 ? '[Depleted]' : ''}
          </span>
        </div>

        <div className="flex justify-between items-center bg-slate-900/50 p-1.5 rounded border border-slate-800">
          <span className="text-slate-300">Inverse Sequence Ratio:</span>
          <span
            className={`font-bold font-mono text-[11px] ${
              isHalvedSplitState ? 'text-amber-400 animate-bounce' : 'text-emerald-400'
            }`}
          >
            {isHalvedSplitState ? '32bit:64bit Split Ratio [ACTIVE]' : '32bit:64bit Halved [Ready]'}
          </span>
        </div>
      </div>

      {/* Action Buttons: Maximize Linkability & Force Halving */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          onClick={onMaximizeLinkability}
          className="bg-rose-950/40 hover:bg-rose-900/60 border border-rose-700/50 text-rose-300 font-bold py-1.5 px-2 rounded transition text-center font-mono cursor-pointer select-none text-[11px]"
        >
          Maximize Linkability
        </button>
        <button
          onClick={onForceHalving}
          className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold py-1.5 px-2 rounded transition text-center font-mono cursor-pointer select-none text-[11px]"
        >
          Force Inverse Split
        </button>
      </div>

      {/* Live Em-Dash Chain Constructor Stream */}
      <div className="flex-1 flex flex-col min-h-[140px]">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] uppercase text-slate-400 tracking-wider font-bold block">
            Procedural Em-Dash [—] Connection Stream
          </span>
          <span className="text-[9px] text-slate-500 font-mono">Auto-Constructing</span>
        </div>

        <div
          role="log"
          aria-live="polite"
          className="bg-slate-950 p-2.5 rounded border border-slate-800 flex-1 text-[11px] font-mono overflow-y-auto space-y-1.5 max-h-[180px]"
        >
          {emDashChains.map((chain) => (
            <div
              key={chain.id}
              className="p-1 bg-slate-900/60 rounded border border-slate-950 text-[10px] tracking-tight border-b border-slate-800/40 flex flex-wrap justify-between items-center"
            >
              {chain.isHalved ? (
                <div className="flex items-center gap-1">
                  <span className="text-amber-400 font-bold font-mono">SEQ_32bit_Inverted</span>
                  <span className="text-slate-500">:</span>
                  <span className="text-emerald-400 font-bold font-mono">64bit_Ratio</span>
                  <span className="text-purple-400 font-bold px-0.5">—[HALVING]—</span>
                  <span className="text-sky-400 font-mono">{chain.surname}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-rose-400 font-bold font-mono">{chain.surname}_Node_A</span>
                  <span className="text-slate-500 font-bold">—</span>
                  <span className="text-slate-300 font-mono">{chain.text}</span>
                  <span className="text-slate-500 font-bold">—</span>
                  <span className="text-sky-400 font-mono">{chain.surname}_Dependent_B</span>
                </div>
              )}
              <span className="text-slate-600 text-[9px] ml-auto">{chain.timestamp}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
