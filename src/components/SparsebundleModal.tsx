import React, { useState } from 'react';
import {
  X,
  Database,
  GitBranch,
  GitCommit,
  FileCode,
  Lock,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Layers,
  ArrowRight,
  Code2,
} from 'lucide-react';
import { SparsebandNode } from '../types/sparsebundle';
import { HashInversionSolver, InversionSolveResult } from '../engine/hashInversionSolver';

interface SparsebundleModalProps {
  band: SparsebandNode | null;
  onClose: () => void;
  onVocalize: (text: string) => void;
}

export const SparsebundleModal: React.FC<SparsebundleModalProps> = ({
  band,
  onClose,
  onVocalize,
}) => {
  const [activeTab, setActiveTab] = useState<'partition' | 'github' | 'schema' | 'solver'>('partition');
  const [selectedFileIndex, setSelectedFileIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [solveResult, setSolveResult] = useState<InversionSolveResult | null>(null);

  if (!band) return null;

  const handleCopyHash = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    onVocalize(`COPIED HASH TO CLIPBOARD`);
  };

  const handleExecuteBandInversion = () => {
    const commitHash = band.githubRepo.commits[0]?.sha || band.triggerSchema.nacSignature;
    const res = HashInversionSolver.solveHashInversion(commitHash, BigInt(band.reservedSizeBytes));
    setSolveResult(res);
    onVocalize(`SOLVED INVERSE PRIME FOR BAND ${band.bandIndex}: ${res.solvedPrime}`);
  };

  const reservedPct = ((band.reservedSizeBytes / band.totalSizeBytes) * 100).toFixed(2);
  const payloadPct = ((band.payloadSizeBytes / band.totalSizeBytes) * 100).toFixed(2);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sparsebundle 8MB Band ${band.bandIndex} Code Repository`}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md font-mono select-none"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-950 border border-rose-500/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-300">
        {/* Header Bar */}
        <div className="flex items-center justify-between p-3.5 border-b border-rose-900/60 bg-slate-900/90">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-rose-500 animate-pulse" />
            <Database className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Sparsebundle 8MB Band #{band.bandIndex} // {band.bandId}
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-700 font-mono">
              Face: {band.rubiksFace} [{band.vectorCoords.x}, {band.vectorCoords.y}, {band.vectorCoords.z}]
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded bg-slate-900 hover:bg-rose-900 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            title="Close Band Inspector (Escape)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 pt-2 border-b border-slate-800 bg-slate-950 text-xs">
          <button
            onClick={() => setActiveTab('partition')}
            className={`px-3 py-1.5 rounded-t font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'partition'
                ? 'bg-rose-950 text-rose-300 border-t border-x border-rose-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>8MB PARTITION ALLOCATION</span>
          </button>

          <button
            onClick={() => setActiveTab('github')}
            className={`px-3 py-1.5 rounded-t font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'github'
                ? 'bg-sky-950 text-sky-300 border-t border-x border-sky-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>GITHUB REPOSITORY DATASET</span>
          </button>

          <button
            onClick={() => setActiveTab('schema')}
            className={`px-3 py-1.5 rounded-t font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'schema'
                ? 'bg-emerald-950 text-emerald-300 border-t border-x border-emerald-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>TRIGGER SCHEMA (388,608 BYTES)</span>
          </button>

          <button
            onClick={() => setActiveTab('solver')}
            className={`px-3 py-1.5 rounded-t font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'solver'
                ? 'bg-purple-950 text-purple-300 border-t border-x border-purple-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>INVERSE HASH SOLVER</span>
          </button>
        </div>

        {/* Tab 1: Partition Breakdown */}
        {activeTab === 'partition' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="p-3 bg-slate-900/80 rounded-lg border border-slate-800">
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-slate-200">Total Sparseband Capacity</span>
                <span className="text-rose-400 font-bold">8,388,608 bytes (8.00 MiB)</span>
              </div>

              {/* Visual Partition Bar */}
              <div className="w-full h-7 rounded overflow-hidden flex border border-slate-700 text-[10px] font-bold">
                <div
                  style={{ width: `${reservedPct}%` }}
                  className="bg-rose-600 text-white flex items-center justify-center p-1 truncate"
                  title="388,608 bytes Reserved Partition"
                >
                  388KB RESERVED ({reservedPct}%)
                </div>
                <div
                  style={{ width: `${payloadPct}%` }}
                  className="bg-sky-600/80 text-white flex items-center justify-center p-1 truncate"
                  title="8,000,000 bytes Streamed Payload Data"
                >
                  8,000,000 BYTES PAYLOAD ({payloadPct}%)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-slate-900/60 rounded border border-rose-900/50 space-y-2">
                <div className="text-rose-400 font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Reserved Partition: 388,608 Bytes</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Permanently reserved for trigger schemas, NAC/MAC hardware keys, FNV-1a beat offsets, and sequential chaining linkage to correlating bands. Prevents collision with streamed dataset payloads.
                </p>
                <div className="text-[10px] text-slate-500 font-mono">
                  Offset Range: <code>0x00000000 - 0x0005edc0</code>
                </div>
              </div>

              <div className="p-3 bg-slate-900/60 rounded border border-sky-900/50 space-y-2">
                <div className="text-sky-400 font-bold flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>Streamed Data Payload: 8,000,000 Bytes</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Houses chunked GitHub repository code blobs, tree commits, and Merkle leaves for nanosecond query traversal across humanity's public data repositories.
                </p>
                <div className="text-[10px] text-slate-500 font-mono">
                  Offset Range: <code>0x0005edc0 - 0x00800000</code>
                </div>
              </div>
            </div>

            {/* Chained Band Linkage Strip */}
            <div className="p-3 bg-slate-900/60 rounded border border-slate-800 flex items-center justify-between text-[11px]">
              <div>
                <span className="text-slate-500 mr-2">PREV LINK:</span>
                <span className="text-amber-400 font-bold">{band.triggerSchema.chainingLinkagePrevBandId}</span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600" />
              <div>
                <span className="text-slate-500 mr-2">CURRENT:</span>
                <span className="text-rose-400 font-bold">{band.bandId}</span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600" />
              <div>
                <span className="text-slate-500 mr-2">NEXT LINK:</span>
                <span className="text-emerald-400 font-bold">{band.triggerSchema.chainingLinkageNextBandId}</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: GitHub Repository Dataset Browser */}
        {activeTab === 'github' && (
          <div className="flex-1 overflow-hidden flex flex-col p-4 gap-3">
            <div className="p-3 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-sky-400" />
                  <span className="font-bold text-sky-300 text-sm">{band.githubRepo.fullName}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    branch: {band.githubRepo.branch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{band.githubRepo.description}</p>
              </div>
              <div className="text-right">
                <span className="text-amber-400 font-bold">{band.githubRepo.stars.toLocaleString()} ★</span>
              </div>
            </div>

            {/* File List & Code Preview Split */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3 overflow-hidden">
              {/* File list */}
              <div className="sm:col-span-4 bg-slate-900/60 rounded border border-slate-800 p-2 overflow-y-auto space-y-1">
                <div className="text-[10px] text-slate-500 uppercase font-bold px-2 py-1">Repository Files</div>
                {band.githubRepo.files.map((file, i) => (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFileIndex(i)}
                    className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between text-[11px] cursor-pointer transition-colors ${
                      selectedFileIndex === i
                        ? 'bg-sky-950 text-sky-300 font-bold border border-sky-600'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{file.path}</span>
                    <span className="text-[9px] text-slate-500 font-mono">{(file.sizeBytes / 1024).toFixed(1)}k</span>
                  </button>
                ))}
              </div>

              {/* Code Preview */}
              <div className="sm:col-span-8 bg-slate-900/90 rounded border border-slate-800 p-3 overflow-y-auto font-mono text-[11px] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-2">
                    <span className="text-sky-400 font-bold flex items-center gap-1.5">
                      <FileCode className="w-3.5 h-3.5" />
                      {band.githubRepo.files[selectedFileIndex]?.path}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      SHA: {band.githubRepo.files[selectedFileIndex]?.sha}
                    </span>
                  </div>
                  <pre className="p-2 bg-slate-950 rounded text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {band.githubRepo.files[selectedFileIndex]?.contentPreview}
                  </pre>
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-[10px] text-slate-500">
                  <span>Streamed directly from Sparsebundle 8MB Payload</span>
                  <button
                    onClick={() => handleCopyHash(band.githubRepo.files[selectedFileIndex]?.sha || '')}
                    className="flex items-center gap-1 text-sky-400 hover:underline cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'COPIED SHA' : 'COPY FILE SHA'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Trigger Schema */}
        {activeTab === 'schema' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="p-3 bg-slate-900/80 rounded border border-emerald-900/60">
              <div className="text-emerald-400 font-bold mb-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Trigger Schema Specification: {band.triggerSchema.schemaId}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Injected at JSON level to enforce cryptographic closure between the EFI/BIOS keyboard process and virtual disk self-mount.
              </p>
            </div>

            <div className="space-y-2 font-mono text-[11px]">
              <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800 flex justify-between items-center">
                <span className="text-slate-400">NAC Signature:</span>
                <span className="text-rose-400 font-bold">{band.triggerSchema.nacSignature}</span>
              </div>
              <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800 flex justify-between items-center">
                <span className="text-slate-400">MAC Offset Solver:</span>
                <span className="text-sky-400 font-bold">{band.triggerSchema.macOffset}</span>
              </div>
              <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800 flex justify-between items-center">
                <span className="text-slate-400">FNV-1a Beat Offset Key:</span>
                <span className="text-emerald-400 font-bold">{band.triggerSchema.fnvBeatOffsetKey}</span>
              </div>
              <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800 flex justify-between items-center">
                <span className="text-slate-400">Target Hue Percentile:</span>
                <span className="text-purple-400 font-bold">{band.triggerSchema.huePercentileTarget}°</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Inverse Hash Solver */}
        {activeTab === 'solver' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono">
            <div className="p-3 bg-slate-900/80 rounded border border-purple-900/60 flex items-center justify-between">
              <div>
                <span className="font-bold text-purple-300 text-xs">Run Inverse Prime &amp; Hash Inversion Solver</span>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Executes the exact algorithm: number / (number - 3), back 3 traversal, and 1-tick bit flip.
                </p>
              </div>
              <button
                onClick={handleExecuteBandInversion}
                className="px-3 py-1.5 rounded bg-purple-950 hover:bg-purple-900 text-purple-200 border border-purple-600 font-bold text-xs cursor-pointer shadow-sm shadow-purple-950/60 flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-purple-400" />
                EXECUTE INVERSION
              </button>
            </div>

            {solveResult && (
              <div className="space-y-2">
                <div className="p-2.5 bg-slate-900/90 rounded border border-slate-800 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Solved Prime:</span>
                  <span className="text-emerald-400 font-bold text-sm">{solveResult.solvedPrime.toString()}</span>
                </div>
                <div className="p-2.5 bg-slate-900/90 rounded border border-slate-800 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Coefficient Equation:</span>
                  <span className="text-sky-300 font-bold">{solveResult.coefficientEquation}</span>
                </div>
                <div className="p-2.5 bg-slate-900/90 rounded border border-slate-800 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">Chained Hue Gradient:</span>
                  <span className="text-rose-400 font-bold">
                    {solveResult.finalHueGradient.startHue}° &rarr; {solveResult.finalHueGradient.peakHue}° &rarr; {solveResult.finalHueGradient.endHue}°
                  </span>
                </div>

                <div className="space-y-1 mt-2">
                  <div className="text-[10px] text-slate-500 font-bold uppercase">Solver Tracing Stages</div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1 text-[10px]">
                    {solveResult.steps.map((st) => (
                      <div
                        key={st.stepIndex}
                        className="p-1.5 bg-slate-950 rounded border border-slate-800 flex items-center justify-between"
                      >
                        <span className="text-slate-400">Step {st.stepIndex}: {st.stageName}</span>
                        <span className="text-emerald-400 font-bold">{st.direction}</span>
                        <span className="text-slate-500">{st.receiptSignature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-900/80 flex items-center justify-between text-[10px] text-slate-500">
          <div>8MB Sparsebundle Virtual Disk Protocol // AE.SPARSEBUNDLE.8MB.V1</div>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
          >
            DISMISS
          </button>
        </div>
      </div>
    </div>
  );
};
