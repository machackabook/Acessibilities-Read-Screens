import React from 'react';
import {
  Settings,
  X,
  Sparkles,
  Zap,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  CheckCircle,
  Eye,
  Sliders,
} from 'lucide-react';
import { WorkstationState } from '../types/terminal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: WorkstationState;
  onToggleZeroMotion: () => void;
  onToggleSpeech: () => void;
  onChangeSpeechRate: (rate: number) => void;
  onModulateBrightness: () => void;
  onResetCamera: () => void;
  onAutoOptimize: () => void;
  onVocalize: (text: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  state,
  onToggleZeroMotion,
  onToggleSpeech,
  onChangeSpeechRate,
  onModulateBrightness,
  onResetCamera,
  onAutoOptimize,
  onVocalize,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-mono select-none"
    >
      <div className="w-full max-w-xl bg-slate-950 border-2 border-rose-500 rounded-lg shadow-2xl p-6 text-slate-200">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-rose-400" />
            <h2 id="settings-dialog-title" className="text-sm font-bold tracking-wider text-rose-400 uppercase">
              /settings — Workstation Auto-Optimization Matrix
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-900 cursor-pointer"
            aria-label="Close settings dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-4 leading-relaxed">
          Configure screen reader accessibility, zero-motion viewport freezes, dynamic RGB/HSL telemetry hue reactivity,
          and circular reasoning mining solvers across the dual terminal ecosystem.
        </p>

        {/* Preset Auto-Optimize Button */}
        <div className="p-3 mb-4 bg-rose-950/30 rounded border border-rose-800/60 flex items-center justify-between">
          <div>
            <span className="text-rose-300 font-bold text-xs block">Optimal Accessibility Profile</span>
            <span className="text-[11px] text-slate-400">High contrast, WCAG AAA text clarity, 1.2x speech synthesis</span>
          </div>
          <button
            onClick={() => {
              onAutoOptimize();
              onVocalize('AUTO-OPTIMIZATION COMPLETE: ACCESSIBLE HIGH CONTRAST PROFILE APPLIED');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold uppercase transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AUTO-OPTIMIZE</span>
          </button>
        </div>

        {/* Configuration Options */}
        <div className="space-y-3 text-xs">
          {/* Zero-Motion Control */}
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-slate-200 font-semibold block">Zero-Motion Mode (Screen Reader &amp; Vestibular)</span>
              <span className="text-[11px] text-slate-400">Halts background canvas animation into a stable 45° Merkle portrait</span>
            </div>
            <button
              onClick={onToggleZeroMotion}
              className={`flex items-center gap-1 px-3 py-1 rounded text-xs font-bold border transition-colors cursor-pointer ${
                state.zeroMotion
                  ? 'bg-amber-950 text-amber-300 border-amber-500'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
            >
              {state.zeroMotion ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3" />}
              <span>{state.zeroMotion ? 'PAUSED' : 'ACTIVE'}</span>
            </button>
          </div>

          {/* Speech Synthesis Voice */}
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-slate-200 font-semibold block">Screen Reader Speech Vocalizer</span>
              <span className="text-[11px] text-slate-400">Vocalizes terminal outputs, em-dash linkages, and mining states</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleSpeech}
                className={`p-1.5 rounded border transition-colors cursor-pointer ${
                  state.speechSynthesisEnabled
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                    : 'bg-slate-800 text-slate-500 border-slate-700'
                }`}
              >
                {state.speechSynthesisEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
              </button>
              {state.speechSynthesisEnabled && (
                <input
                  type="range"
                  min="0.8"
                  max="1.8"
                  step="0.1"
                  value={state.speechRate}
                  onChange={(e) => onChangeSpeechRate(parseFloat(e.target.value))}
                  className="w-16 accent-emerald-400 cursor-pointer"
                  title="Speech rate"
                />
              )}
            </div>
          </div>

          {/* Text Contrast & Brightness Modulation */}
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-slate-200 font-semibold block">Text Brightness &amp; Matrix Glow</span>
              <span className="text-[11px] text-slate-400">Current level: {state.textBrightness.toFixed(1)}</span>
            </div>
            <button
              onClick={onModulateBrightness}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded text-xs cursor-pointer"
            >
              CYCLE BRIGHTNESS
            </button>
          </div>

          {/* 4D Camera Reset to 0.0.0.0 */}
          <div className="p-2.5 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-slate-200 font-semibold block">4D Geodesic Camera Coordinate</span>
              <span className="text-[11px] text-slate-400">Reset 4D spatial origin to [0.0, 0.0, 0.0, 1.0]</span>
            </div>
            <button
              onClick={() => {
                onResetCamera();
                onVocalize('4D GEODESIC CAMERA RESET TO ORIGIN 0.0.0.0');
              }}
              className="flex items-center gap-1 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 rounded text-xs cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-sky-400" />
              <span>RESET ORIGIN</span>
            </button>
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
          <span>Command shortcut: Type <code className="text-rose-400">/settings</code> in any terminal.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
