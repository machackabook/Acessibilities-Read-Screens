import React, { useState } from 'react';
import { WorkstationState, DeepResearchReport, ResearchGraphNode } from '../types/terminal';
import { WebGLCanvas } from './WebGLCanvas';
import { GeminiSparksCanvas } from './GeminiSparksCanvas';
import { DeepResearchPanel } from './DeepResearchPanel';
import {
  Compass,
  Sparkles,
  RotateCcw,
  Volume2,
  VolumeX,
  Split,
  Layers,
  Activity,
  ArrowLeftRight,
  ShieldAlert,
} from 'lucide-react';

interface OpposingCanvasWorkspaceProps {
  state: WorkstationState;
  onRotationChange: (x: number, y: number) => void;
  onToggleReverse: () => void;
  onToggleSonification: () => void;
  onChangeSpeed: (speed: number) => void;
  onVocalize: (text: string) => void;
  researchReport: DeepResearchReport | null;
  researchLoading: boolean;
  onExecuteResearch: (topic: string, reverse: boolean) => Promise<void>;
  onSelectResearchNode: (node: ResearchGraphNode) => void;
  onWakeActivity: () => void;
}

export const OpposingCanvasWorkspace: React.FC<OpposingCanvasWorkspaceProps> = ({
  state,
  onRotationChange,
  onToggleReverse,
  onToggleSonification,
  onChangeSpeed,
  onVocalize,
  researchReport,
  researchLoading,
  onExecuteResearch,
  onSelectResearchNode,
  onWakeActivity,
}) => {
  const [activeTab, setActiveTab] = useState<'sparks' | 'research'>('sparks');
  const [splitRatio, setSplitRatio] = useState<number>(50); // 50% left, 50% right

  return (
    <div
      role="region"
      aria-label="Opposing Graph Workspace: 6-Axis Sierpinski Left Manifold vs Gemini Sparks 2.0 Right Canvas"
      className="relative flex flex-col w-full h-[calc(100vh-45px)] overflow-hidden bg-black font-mono select-none"
    >
      {/* Sub-header Navigation for Dual Opposing View */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-950 border-b border-slate-800 text-xs">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
          <span className="font-bold text-slate-200 uppercase tracking-wider text-xs">
            Dual Opposing Graphs: <span className="text-sky-400">Von Neumann 3D [Left]</span> ⇄{' '}
            <span className="text-purple-400">Gemini Sparks 2.0 [Right]</span>
          </span>
          <span className="hidden md:inline text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
            CHROME A11Y MANIFOLD
          </span>
        </div>

        {/* Tab & Split Toggle */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-900 p-0.5 rounded border border-slate-800 text-[11px]">
            <button
              onClick={() => {
                setActiveTab('sparks');
                onVocalize('DISPLAYING GEMINI SPARKS 2.0 CANAL ON OPPOSING SIDE');
              }}
              className={`px-2.5 py-0.5 rounded transition-colors cursor-pointer ${
                activeTab === 'sparks'
                  ? 'bg-purple-950 text-purple-300 font-bold border border-purple-600'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              SPARKS 2.0 CANVAS
            </button>
            <button
              onClick={() => {
                setActiveTab('research');
                onVocalize('DISPLAYING DEEP RESEARCH STATION ON OPPOSING SIDE');
              }}
              className={`px-2.5 py-0.5 rounded transition-colors cursor-pointer ${
                activeTab === 'research'
                  ? 'bg-sky-950 text-sky-300 font-bold border border-sky-600'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              DEEP RESEARCH
            </button>
          </div>

          {/* Split Ratio Adjuster */}
          <div className="hidden lg:flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
            <Split className="w-3 h-3 text-emerald-400" />
            <span>SPLIT: {splitRatio}% / {100 - splitRatio}%</span>
            <button
              onClick={() => setSplitRatio(splitRatio === 50 ? 40 : splitRatio === 40 ? 60 : 50)}
              className="ml-1 text-emerald-400 hover:underline cursor-pointer"
            >
              CYCLE
            </button>
          </div>
        </div>
      </div>

      {/* Main Dual Opposing Body */}
      <div className="relative flex-1 flex flex-col md:flex-row w-full h-full overflow-hidden">
        {/* Left Side: 6-Axis Recursive Sierpinski / Von Neumann WebGL Manifold */}
        <div
          role="region"
          aria-label="Left Manifold: 3D Recursive 6-Axis Sierpinski Fractal Geometry Canvas"
          style={{ width: `${splitRatio}%` }}
          className="relative h-1/2 md:h-full border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950 overflow-hidden"
        >
          {/* Manifold Badge & Camera Telemetry */}
          <div className="absolute top-3 left-3 z-10 p-2 bg-slate-950/80 border border-slate-800 rounded text-[11px] backdrop-blur-md text-slate-300 pointer-events-none">
            <div className="flex items-center gap-1.5 text-sky-400 font-bold">
              <Compass className="w-3.5 h-3.5" />
              <span>Von Neumann 6-Axis Manifold</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Trajectory: RotX {state.rotationX.toFixed(2)} | RotY {state.rotationY.toFixed(2)}
            </div>
            <div className="text-[9px] text-emerald-400 mt-0.5">
              WASD or Arrow Keys to rotate in 3D
            </div>
          </div>

          <WebGLCanvas
            rotationX={state.rotationX}
            rotationY={state.rotationY}
            onRotationChange={onRotationChange}
            screensaverActive={state.screensaverActive}
            privacyShield={state.privacyShield}
            onWakeActivity={onWakeActivity}
          />
        </div>

        {/* Right Side: Opposing Gemini Sparks 2.0 Canvas or Deep Research Panel */}
        <div
          role="region"
          aria-label="Opposing Right Side: Gemini Sparks 2.0 with Modular Reverse and Deep Research"
          style={{ width: `${100 - splitRatio}%` }}
          className="relative h-1/2 md:h-full bg-slate-950 overflow-hidden p-2 flex flex-col"
        >
          {activeTab === 'sparks' ? (
            <GeminiSparksCanvas
              reverseMode={state.sparksReverseMode}
              onToggleReverse={onToggleReverse}
              sonificationEnabled={state.sparksSonificationEnabled}
              onToggleSonification={onToggleSonification}
              flowSpeed={state.sparksFlowSpeed}
              onChangeSpeed={onChangeSpeed}
              graphNodes={researchReport?.graphNodes || []}
              activeNodeId={state.activeResearchNodeId}
              onSelectNode={onSelectResearchNode}
              onVocalize={onVocalize}
            />
          ) : (
            <DeepResearchPanel
              report={researchReport}
              loading={researchLoading}
              onExecuteResearch={onExecuteResearch}
              reverseMode={state.sparksReverseMode}
              onToggleReverse={onToggleReverse}
              onVocalize={onVocalize}
              onSelectNode={onSelectResearchNode}
              activeNodeId={state.activeResearchNodeId}
            />
          )}
        </div>
      </div>
    </div>
  );
};
