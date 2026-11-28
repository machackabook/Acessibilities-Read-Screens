import React, { useState } from 'react';
import {
  Layers,
  LayoutGrid,
  Volume2,
  VolumeX,
  Shield,
  Eye,
  Sliders,
  Compass,
  Key,
  Calculator,
  HelpCircle,
  Activity,
  Maximize2,
  RotateCcw,
  Sparkles,
  ArrowLeftRight,
} from 'lucide-react';
import { WorkstationState } from '../types/terminal';

interface CoreNavigationProps {
  state: WorkstationState;
  onSetViewMode: (mode: 'tripane' | 'opposing_dual' | 'unified') => void;
  onToggleSpeech: () => void;
  onChangeSpeechRate: (rate: number) => void;
  onTogglePrivacy: () => void;
  onToggleDock: () => void;
  onToggleGradient: () => void;
  onModulateOpacity: () => void;
  onModulateBrightness: () => void;
  onResetCamera: () => void;
  onUpdateRuntimeToken: (token: string) => void;
  onOpenOperandModal: () => void;
  onOpenShortcutsModal: () => void;
  onTriggerScreensaver: () => void;
  onToggleReverse: () => void;
  onToggleSonification: () => void;
}

export const CoreNavigation: React.FC<CoreNavigationProps> = ({
  state,
  onSetViewMode,
  onToggleSpeech,
  onChangeSpeechRate,
  onTogglePrivacy,
  onToggleDock,
  onToggleGradient,
  onModulateOpacity,
  onModulateBrightness,
  onResetCamera,
  onUpdateRuntimeToken,
  onOpenOperandModal,
  onOpenShortcutsModal,
  onTriggerScreensaver,
  onToggleReverse,
  onToggleSonification,
}) => {
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [tokenDraft, setTokenDraft] = useState(state.runtimeToken);

  const handleTokenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenDraft.trim()) {
      onUpdateRuntimeToken(tokenDraft.trim());
      setShowTokenInput(false);
    }
  };

  return (
    <header
      role="navigation"
      aria-label="Core Accessible Navigation and Microservice Joiner Mesh Controls"
      className="relative z-30 w-full bg-slate-950/90 border-b border-slate-800 text-slate-200 backdrop-blur-md px-3 py-2 text-xs font-mono select-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left Section: Workstation Identity & Mesh State */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h1 className="font-bold tracking-wider text-sm text-sky-400 uppercase">
              Multiplexed Terminal <span className="text-slate-400 text-xs font-normal">| Joiner Mesh</span>
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
            <Activity className="w-3 h-3 text-emerald-400" />
            <span>NODES: 4 ONLINE</span>
            <span className="text-slate-600">|</span>
            <span className="text-sky-300">HTTP/2 + gRPC</span>
          </div>

          {/* Runtime Token Badge & Universal Ingestion */}
          <div className="relative">
            {!showTokenInput ? (
              <button
                onClick={() => setShowTokenInput(true)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950/60 border border-sky-800/80 text-[10px] text-sky-300 hover:bg-sky-900/60 transition-colors cursor-pointer"
                title="Click to configure universal runtime token for microservice API calls"
                aria-label={`Universal runtime token: ${state.runtimeToken}. Click to edit.`}
              >
                <Key className="w-3 h-3 text-sky-400" />
                <span className="truncate max-w-[110px]">{state.runtimeToken}</span>
              </button>
            ) : (
              <form onSubmit={handleTokenSubmit} className="flex items-center gap-1">
                <input
                  type="text"
                  value={tokenDraft}
                  onChange={(e) => setTokenDraft(e.target.value)}
                  placeholder="Enter runtime token..."
                  className="px-2 py-0.5 bg-slate-900 border border-sky-400 rounded text-sky-300 text-[10px] font-mono focus:outline-none w-36"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  SET
                </button>
                <button
                  type="button"
                  onClick={() => setShowTokenInput(false)}
                  className="px-1.5 py-0.5 text-slate-400 hover:text-white text-[10px] cursor-pointer"
                >
                  ✕
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Center Section: Core View Modes (Tripane vs Opposing Dual vs Unified) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-slate-900 p-0.5 rounded border border-slate-800 text-xs">
            <button
              onClick={() => onSetViewMode('tripane')}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                state.viewMode === 'tripane'
                  ? 'bg-sky-950 text-sky-300 font-bold border border-sky-600'
                  : 'text-slate-400 hover:text-white'
              }`}
              aria-pressed={state.viewMode === 'tripane'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>TRIPANE</span>
            </button>

            <button
              onClick={() => onSetViewMode('opposing_dual')}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                state.viewMode === 'opposing_dual'
                  ? 'bg-purple-950 text-purple-300 font-bold border border-purple-600 shadow-md shadow-purple-950/50'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Dual Opposing Graphs: 6-Axis Sierpinski Left + Gemini Sparks 2.0 Right"
              aria-pressed={state.viewMode === 'opposing_dual'}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-purple-300">OPPOSING SPARKS</span>
            </button>

            <button
              onClick={() => onSetViewMode('unified')}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                state.viewMode === 'unified'
                  ? 'bg-emerald-950 text-emerald-300 font-bold border border-emerald-600'
                  : 'text-slate-400 hover:text-white'
              }`}
              aria-pressed={state.viewMode === 'unified'}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>HTMX 4.0</span>
            </button>
          </div>

          {/* Modular Reverse Control Button */}
          <button
            onClick={onToggleReverse}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] transition-colors cursor-pointer ${
              state.sparksReverseMode
                ? 'bg-amber-950 text-amber-300 border-amber-500 shadow-lg shadow-amber-950/50'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400'
            }`}
            aria-pressed={state.sparksReverseMode}
            title="Modular Reverse Control: Reverses particle flow trajectory and inverts time vector (t → -t)"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${state.sparksReverseMode ? 'text-amber-400 rotate-180 transition-transform' : ''}`} />
            <span>{state.sparksReverseMode ? 'REVERSE [ON]' : 'REVERSE'}</span>
          </button>

          {/* Privacy Shield Mask Toggle */}
          <button
            onClick={onTogglePrivacy}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] transition-colors cursor-pointer ${
              state.privacyShield
                ? 'bg-rose-950 text-rose-300 border-rose-500 shadow-lg shadow-rose-950/50'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
            aria-pressed={state.privacyShield}
            title="Privacy Shield Mask: Clears UI buffers & maximizes WebGL fractal density (Ctrl+Shift+P x2)"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PRIVACY</span>
          </button>

          {/* Margin Docking Snap Toggle */}
          <button
            onClick={onToggleDock}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] transition-colors cursor-pointer ${
              state.marginDocked
                ? 'bg-amber-950 text-amber-300 border-amber-500'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
            aria-pressed={state.marginDocked}
            title="Margin Docking Snap: Slides terminal panes to perimeter channels (Ctrl+Shift+P)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">DOCK SNAP</span>
          </button>

          {/* Gradient Theme Modulation */}
          <button
            onClick={onToggleGradient}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] transition-colors cursor-pointer ${
              state.gradientTheme
                ? 'bg-indigo-950 text-indigo-300 border-indigo-500'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
            aria-pressed={state.gradientTheme}
            title="High-Contrast Gradient Theme Alteration (Ctrl+Shift+L)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">GRADIENT</span>
          </button>

          {/* Opacity & Brightness Modulators */}
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded border border-slate-800">
            <button
              onClick={onModulateOpacity}
              className="px-2 py-0.5 text-[10px] text-slate-300 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              title="Modulate Background Opacity (Ctrl+Shift+I)"
            >
              OPAC: {state.backgroundOpacity.toFixed(1)}
            </button>
            <button
              onClick={onModulateBrightness}
              className="px-2 py-0.5 text-[10px] text-slate-300 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              title="Modulate Text Brightness (Ctrl+Shift+D)"
            >
              BRIGHT: {state.textBrightness.toFixed(1)}
            </button>
          </div>

          {/* 3D Camera Trajectory Telemetry & Reset */}
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
            <Compass className="w-3 h-3 text-sky-400" />
            <span>X: {state.rotationX.toFixed(2)}</span>
            <span>Y: {state.rotationY.toFixed(2)}</span>
            <button
              onClick={onResetCamera}
              className="p-0.5 hover:text-sky-300 cursor-pointer"
              title="Reset 3D Camera Trajectory (WASD control active)"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right Section: Speech Synthesis, Sonification, Operand Engine, Keybindings */}
        <div className="flex items-center gap-2">
          {/* Sonification Toggle */}
          <button
            onClick={onToggleSonification}
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              state.sparksSonificationEnabled
                ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                : 'bg-slate-900 text-slate-500 border-slate-700'
            }`}
            title={state.sparksSonificationEnabled ? 'Harmonic Sonification: ON' : 'Harmonic Sonification: OFF'}
            aria-label="Toggle Harmonic Audio Sonification"
          >
            {state.sparksSonificationEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Speech Synthesis Voice Toggle */}
          <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
            <button
              onClick={onToggleSpeech}
              className={`p-1 rounded transition-colors cursor-pointer ${
                state.speechSynthesisEnabled ? 'text-emerald-400 hover:text-emerald-300' : 'text-slate-500 hover:text-slate-400'
              }`}
              aria-label={state.speechSynthesisEnabled ? 'Disable Screen Reader Speech Synthesis' : 'Enable Screen Reader Speech Synthesis'}
              title={state.speechSynthesisEnabled ? 'Speech Synthesis: Active' : 'Speech Synthesis: Muted'}
            >
              {state.speechSynthesisEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {state.speechSynthesisEnabled && (
              <label className="flex items-center gap-1 text-[10px] text-slate-400">
                <span>RATE:</span>
                <input
                  type="range"
                  min="0.8"
                  max="1.8"
                  step="0.1"
                  value={state.speechRate}
                  onChange={(e) => onChangeSpeechRate(parseFloat(e.target.value))}
                  className="w-12 h-1 accent-emerald-400 cursor-pointer"
                  aria-label="Speech Synthesis Vocal Rate"
                />
              </label>
            )}
          </div>

          {/* Operand Inverse Computation Engine Button */}
          <button
            onClick={onOpenOperandModal}
            className="flex items-center gap-1 px-2.5 py-1 bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-700/80 rounded text-xs transition-colors cursor-pointer"
            aria-label="Open Operand Inverse Math Engine"
            title="Inverse mathematical functions and HTML equivalent computations"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">OPERAND MATH</span>
          </button>

          {/* Accessible Keybindings Cheatsheet Modal */}
          <button
            onClick={onOpenShortcutsModal}
            className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Keyboard Shortcuts & Accessibility Cheatsheet"
            title="Keyboard shortcuts & accessibility reference"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
