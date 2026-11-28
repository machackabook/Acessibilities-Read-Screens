import React from 'react';
import { Lock, Unlock, FileText, CheckCircle2, ShieldAlert } from 'lucide-react';

interface DocumentDwellViewerProps {
  isVisible: boolean;
  isLocked: boolean;
  onToggleLock: () => void;
  runtimeToken: string;
}

export const DocumentDwellViewer: React.FC<DocumentDwellViewerProps> = ({
  isVisible,
  isLocked,
  onToggleLock,
  runtimeToken,
}) => {
  if (!isVisible && !isLocked) return null;

  return (
    <aside
      id="docDwellViewer"
      role="complementary"
      aria-label="Loaded Document Specification and Mesh Metadata"
      className={`absolute top-12 left-4 w-84 max-h-72 p-3.5 rounded text-xs leading-relaxed z-50 backdrop-blur-md transition-all shadow-2xl border-2 ${
        isLocked
          ? 'border-rose-500 bg-slate-950/95 text-rose-100 shadow-rose-950/50'
          : 'border-sky-400 bg-slate-950/90 text-slate-300 shadow-sky-950/50'
      }`}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
        <div className="flex items-center gap-1.5 font-bold tracking-wider text-sky-400 uppercase text-[11px]">
          <FileText className="w-3.5 h-3.5 text-sky-400" />
          <span>[Loaded Document Metadata]</span>
        </div>
        <button
          onClick={onToggleLock}
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
            isLocked
              ? 'bg-rose-950/80 text-rose-300 border-rose-600 hover:bg-rose-900'
              : 'bg-slate-900 text-sky-300 border-sky-600 hover:bg-slate-800'
          }`}
          aria-pressed={isLocked}
          aria-label={isLocked ? 'Unlock Document Preview' : 'Lock Document Preview Open'}
        >
          {isLocked ? <Lock className="w-3 h-3 text-rose-400" /> : <Unlock className="w-3 h-3 text-sky-400" />}
          <span>{isLocked ? 'LOCKED' : 'LOCK'}</span>
        </button>
      </div>

      <div className="space-y-2 text-[11px] font-mono">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">File Reference:</span>
          <span className="font-semibold text-white">system_specification.md</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400">Topology:</span>
          <span className="text-emerald-400 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> 6-Axis Sierpinski Mesh
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400">Runtime Token:</span>
          <span className="text-sky-300 truncate max-w-[140px] font-mono">
            {runtimeToken ? `${runtimeToken.substring(0, 10)}...` : 'token_auto'}
          </span>
        </div>

        <div className="p-2 mt-2 bg-slate-900/80 rounded border border-slate-800/80 text-slate-300 text-[10px] leading-normal">
          <p className="mb-1">
            <strong className="text-sky-300">Operational Matrix:</strong> Operates WebGL six-axis recursive algorithm. Use WASD / Arrow keys to alter spatial trajectories.
          </p>
          <p>
            Quadrant selection clicks route execution cursors into separate input nodes instantly.
          </p>
        </div>

        {isLocked && (
          <div className="flex items-center gap-1 text-[10px] text-rose-400 pt-1">
            <ShieldAlert className="w-3 h-3" />
            <span>Viewer locked. Click Codex title or toggle button to dismiss.</span>
          </div>
        )}
      </div>
    </aside>
  );
};
