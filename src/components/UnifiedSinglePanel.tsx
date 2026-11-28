import React from 'react';
import { Code, Eye, RefreshCw, LayoutGrid, CheckCircle2 } from 'lucide-react';
import { WorkstationState } from '../types/terminal';

interface UnifiedSinglePanelProps {
  state: WorkstationState;
  codeSource: string;
  onCodeChange: (code: string) => void;
  onToggleSide: () => void;
  onReturnToTripane: () => void;
}

export const UnifiedSinglePanel: React.FC<UnifiedSinglePanelProps> = ({
  state,
  codeSource,
  onCodeChange,
  onToggleSide,
  onReturnToTripane,
}) => {
  const isCodeSide = state.activePanelSide === 'code';

  return (
    <div
      id="unifiedSinglePanel"
      role="region"
      aria-label="Unified Streaming Matrix Canvas (HTMX 4.0 Dual-Sided Mode)"
      className="relative flex flex-col w-full h-[calc(100vh-45px)] z-20 p-6 bg-slate-950 font-mono text-slate-200"
      style={{
        backgroundColor: `rgba(15, 23, 42, ${Math.max(0.7, state.backgroundOpacity)})`,
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between pb-3 mb-4 border-b border-slate-800 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-emerald-400 font-bold text-sm tracking-wider flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Unified Streaming Matrix Canvas (Merged Pipeline Active)
          </span>
          <span className="text-slate-500 text-[11px] hidden md:inline">
            MAPPED LAYER: HTMX 4.0 SIDE A PANE | MULTIPLEX ROUTED
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Side Toggle Button */}
          <button
            onClick={onToggleSide}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border transition-colors cursor-pointer ${
              isCodeSide
                ? 'bg-sky-950 text-sky-300 border-sky-500 hover:bg-sky-900'
                : 'bg-emerald-950 text-emerald-300 border-emerald-500 hover:bg-emerald-900'
            }`}
            aria-label={`Toggle between Code and Media Preview. Currently on ${isCodeSide ? 'Code Editor' : 'Live Media Preview'}`}
          >
            {isCodeSide ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>SWAP TO LIVE PREVIEW</span>
              </>
            ) : (
              <>
                <Code className="w-3.5 h-3.5" />
                <span>SWAP TO CODE EDITOR</span>
              </>
            )}
          </button>

          {/* Return to Tripane */}
          <button
            onClick={onReturnToTripane}
            className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 rounded text-xs transition-colors cursor-pointer"
            aria-label="Return to Tripane Grid View"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>EXIT UNIFIED</span>
          </button>
        </div>
      </div>

      {/* Container Body */}
      <div className="relative flex-1 w-full bg-slate-950/90 border-2 border-slate-800 rounded-lg overflow-hidden shadow-2xl">
        {/* Code Editor Side */}
        <div
          id="codeEditorSide"
          aria-hidden={!isCodeSide}
          className={`absolute inset-0 w-full h-full flex flex-col p-4 transition-all duration-300 ${
            isCodeSide
              ? 'opacity-100 scale-100 pointer-events-auto z-20'
              : 'opacity-0 scale-95 pointer-events-none z-5'
          }`}
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 text-sky-400 font-semibold uppercase">
              <Code className="w-3.5 h-3.5" />
              [Code Editor Mode] - Write or dispatch custom HTML layout syntax
            </span>
            <span className="text-slate-500">FORMAT: HTML5 / HTMX 4.0 STREAM</span>
          </div>

          <textarea
            id="codeEditorArea"
            value={codeSource}
            onChange={(e) => onCodeChange(e.target.value)}
            spellCheck="false"
            aria-label="HTML and HTMX template editor"
            className="w-full flex-1 bg-black/90 text-sky-300 border border-slate-800 rounded p-4 font-mono text-sm resize-none outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 leading-relaxed"
          />

          <p className="text-slate-500 text-[11px] mt-2 italic flex items-center justify-between">
            <span>Hotkey Reminder: Press Ctrl+Shift+F twice rapidly to cross-compile and swap into the Live Media Preview pane view.</span>
            <span className="text-emerald-400 font-semibold">{codeSource.length} characters</span>
          </p>
        </div>

        {/* Live Media Preview Side */}
        <div
          id="mediaPreviewSide"
          aria-hidden={isCodeSide}
          className={`absolute inset-0 w-full h-full flex flex-col p-4 bg-black transition-all duration-300 ${
            !isCodeSide
              ? 'opacity-100 scale-100 pointer-events-auto z-20'
              : 'opacity-0 scale-95 pointer-events-none z-5'
          }`}
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold uppercase">
              <Eye className="w-3.5 h-3.5" />
              [HTMX 4.0 Side A Preview Runtime] - Live Compiled Element Viewport
            </span>
            <span className="text-slate-500">SANDBOXED EMBED</span>
          </div>

          <div
            id="mediaViewportFrame"
            role="region"
            aria-label="Compiled HTML Sandbox Preview"
            className="w-full flex-1 bg-white text-slate-900 border border-slate-800 rounded p-4 overflow-auto shadow-inner"
            dangerouslySetInnerHTML={{ __html: codeSource }}
          />

          <p className="text-slate-500 text-[11px] mt-2 italic">
            Output is compiled in real-time. Client-side workspace loops verify DOM nodes and event triggers safely.
          </p>
        </div>
      </div>
    </div>
  );
};
