import React, { useState } from 'react';
import { Calculator, X, Sparkles, Binary, Check, RefreshCw, Layers } from 'lucide-react';
import { InverseResult } from '../types/terminal';

interface OperandInverseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCalculate: (expr: string, param: number) => Promise<InverseResult | null>;
  onAnnounce: (msg: string) => void;
}

export const OperandInverseModal: React.FC<OperandInverseModalProps> = ({
  isOpen,
  onClose,
  onCalculate,
  onAnnounce,
}) => {
  const [expression, setExpression] = useState('2x + 3');
  const [testParam, setTestParam] = useState(7);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InverseResult | null>(null);

  if (!isOpen) return null;

  const presets = [
    { label: 'Affine Linear: 2x + 3', expr: '2x + 3', param: 7 },
    { label: 'Quadratic Parabola: x²', expr: 'x^2', param: 16 },
    { label: 'Trigonometric: sin(x)', expr: 'sin(x)', param: 5 },
    { label: 'Matrix 4x4 Inversion', expr: 'matrix_projection', param: 1 },
    { label: 'Von Neumann Automaton', expr: 'cellular_automata_rule30', param: 4 },
  ];

  const handleCompute = async (exprToRun = expression, paramToRun = testParam) => {
    setLoading(true);
    try {
      const res = await onCalculate(exprToRun, paramToRun);
      if (res) {
        setResult(res);
        onAnnounce(`Computed inverse function: ${res.inverseFormula}. ${res.evaluationResult}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="operand-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl bg-slate-950 border-2 border-emerald-500 rounded-lg shadow-2xl p-6 font-mono text-slate-200">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-400" />
            <h2 id="operand-modal-title" className="text-sm font-bold tracking-wider text-emerald-400 uppercase">
              Operand Inverse Function &amp; Geometric Mathematica Engine
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer"
            aria-label="Close operand calculator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-4 leading-relaxed">
          Screen reader accessibility operates as an HTML equivalent raster space. Find inverse computational functions,
          dual-space reflections, and Von Neumann self-replicating geometric parameters to join microservice computation loops.
        </p>

        {/* Preset Selector */}
        <div className="mb-4">
          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Quick Mathematical Function Presets:
          </label>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  setExpression(preset.expr);
                  setTestParam(preset.param);
                  handleCompute(preset.expr, preset.param);
                }}
                className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-700 hover:border-emerald-400 rounded text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <div className="md:col-span-2">
            <label htmlFor="fn-input" className="block text-[11px] text-slate-400 mb-1">
              Forward Function f(x):
            </label>
            <input
              id="fn-input"
              type="text"
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-emerald-300 font-mono text-sm focus:border-emerald-400 focus:outline-none"
              placeholder="e.g. 2x + 3"
            />
          </div>
          <div>
            <label htmlFor="eval-input" className="block text-[11px] text-slate-400 mb-1">
              Evaluation Input (y):
            </label>
            <input
              id="eval-input"
              type="number"
              value={testParam}
              onChange={(e) => setTestParam(Number(e.target.value))}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-emerald-300 font-mono text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end mb-4">
          <button
            onClick={() => handleCompute()}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Calculate Inverse &amp; HTML Equivalent</span>
          </button>
        </div>

        {/* Result Display */}
        {result && (
          <div className="p-3.5 bg-slate-900/90 rounded border border-emerald-500/60 space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-400" /> Inverse Result Computed
              </span>
              <span className="text-[10px] text-slate-500">{new Date(result.timestamp).toLocaleTimeString()}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400">Calculated Inverse Formula:</span>
                <p className="font-bold text-emerald-300 mt-0.5 text-sm">{result.inverseFormula}</p>
              </div>
              <div>
                <span className="text-slate-400">Evaluation Result:</span>
                <p className="font-bold text-sky-300 mt-0.5 text-sm">{result.evaluationResult}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <span className="text-slate-400 text-[10px] uppercase tracking-wider flex items-center gap-1">
                <Layers className="w-3 h-3 text-emerald-400" /> HTML Equivalent Canvas &amp; Von Neumann Geometry:
              </span>
              <p className="text-slate-300 text-xs bg-black/50 p-2 rounded border border-slate-800">
                {result.geometricEquivalent}
              </p>
              {result.htmlEquivalent && (
                <div className="space-y-2">
                  <iframe
                    title="Computed Inverse HTML Equivalent Preview"
                    sandbox=""
                    srcDoc={`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{margin:0;padding:10px;background:#020617;color:#e2e8f0;font-family:ui-monospace,monospace;font-size:11px;}figure{margin:0;display:flex;flex-wrap:wrap;gap:12px;align-items:center;}dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:3px 10px;}dt{color:#94a3b8;}dd{margin:0;color:#38bdf8;}code{color:#34d399;}</style></head><body>${result.htmlEquivalent}</body></html>`}
                    className="w-full h-40 rounded border border-slate-800 bg-slate-950"
                  />
                  <pre className="p-2 rounded bg-black/60 border border-slate-800 text-[10px] text-emerald-200 overflow-x-auto max-h-32">
                    {result.htmlEquivalent}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
