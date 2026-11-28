import React, { useState, useEffect, useRef } from 'react';
import { X, Play, Copy, Check, GitBranch, Code2, ArrowRight, RefreshCw } from 'lucide-react';
import {
  JoinerCommandBus,
  type JoinerCommandRecord,
  type JoinerServiceTarget,
} from '../engine/joinerCommandBus';

interface JoinerCommandBusModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVocalize: (text: string) => void;
  onLogToTripane?: (pane: 'codex' | 'gemini' | 'amazonq', message: string, level?: 'log' | 'info' | 'warn' | 'error' | 'success') => void;
}

const EXAMPLE_PIPELINES = [
  {
    label: 'Affine Inverse -> Codex',
    pipeline: 'inverse 2x + 3 @ 7 | codex inspect',
  },
  {
    label: 'Trig Inverse -> Gemini',
    pipeline: 'inverse sin(x) @ 0.5 | gemini summarize',
  },
  {
    label: '4x4 Matrix Inversion',
    pipeline: 'inverse matrix_projection @ 1 | amazonq dispatch',
  },
  {
    label: 'Drive Solver -> Merkle Mine',
    pipeline: 'drive query Mendoza | merkle mine',
  },
  {
    label: 'Registry -> Bus Check',
    pipeline: 'cryptic registry | bus inspect',
  },
];

export const JoinerCommandBusModal: React.FC<JoinerCommandBusModalProps> = ({
  isOpen,
  onClose,
  onVocalize,
  onLogToTripane,
}) => {
  const [pipelineInput, setPipelineInput] = useState('inverse 2x + 3 @ 7 | codex inspect');
  const [originService, setOriginService] = useState<JoinerServiceTarget>('codex');
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<JoinerCommandRecord[]>(() => JoinerCommandBus.getHistory());
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Joiner Command Bus ready. Chain microservice commands using "|" or "->".');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = JoinerCommandBus.subscribe((nextHistory) => {
      setHistory(nextHistory);
      if (nextHistory.length > 0) {
        setSelectedRecordId((prev) => prev ?? nextHistory[0].id);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeRecord =
    history.find((r) => r.id === selectedRecordId) || history[0] || null;

  const handleDispatch = async (overridePipeline?: string) => {
    const raw = (overridePipeline ?? pipelineInput).trim();
    if (!raw || running) return;
    setRunning(true);
    setLiveStatus(`Dispatching asynchronous pipeline: ${raw}`);
    try {
      const record = await JoinerCommandBus.dispatch(raw, originService);
      setSelectedRecordId(record.id);
      const summary =
        record.status === 'completed'
          ? `Pipeline completed in ${record.durationMs ?? 0}ms across ${record.steps.length} step(s). ${record.finalOutput}`
          : record.finalOutput;
      setLiveStatus(summary);
      onVocalize(record.inverseResult?.ariaSummary || summary);

      if (onLogToTripane) {
        const targetPane =
          originService === 'gemini' || originService === 'amazonq' ? originService : 'codex';
        onLogToTripane(
          targetPane,
          `[JOINER BUS] ${raw} => ${record.finalOutput}`,
          record.status === 'completed' ? 'success' : 'error'
        );
      }
    } finally {
      setRunning(false);
    }
  };

  const handleCopyHtml = async (markup: string) => {
    try {
      await navigator.clipboard.writeText(markup);
      setCopiedHtml(true);
      onVocalize('Copied semantic HTML equivalent markup to clipboard.');
      setTimeout(() => setCopiedHtml(false), 1800);
    } catch {
      setLiveStatus('Clipboard unavailable; select and copy the HTML markup manually.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="joiner-bus-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-slate-950 border border-slate-700 rounded-lg shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <GitBranch className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <h2 id="joiner-bus-dialog-title" className="text-sm font-semibold text-slate-100">
                Universal Joiner Command Bus
              </h2>
              <p className="text-xs text-slate-400">
                Asynchronous Microservice Pipeline · Operand Chaining · Inverse Function HTML Equivalents
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Joiner Command Bus"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Screen Reader Region */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="px-5 py-2 bg-slate-900/60 border-b border-slate-800 text-xs text-sky-300 flex items-center justify-between gap-2"
        >
          <span className="truncate">{liveStatus}</span>
          <span className="text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
            Services: {JoinerCommandBus.getRegisteredServices().length} · Traces: {history.length}
          </span>
        </div>

        {/* Pipeline Composer */}
        <div className="p-5 border-b border-slate-800 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDispatch();
            }}
            className="flex flex-wrap gap-2.5 items-end"
          >
            <div className="w-40">
              <label htmlFor="joiner-origin-select" className="block text-xs text-slate-400 mb-1">
                Default Target
              </label>
              <select
                id="joiner-origin-select"
                value={originService}
                onChange={(e) => setOriginService(e.target.value as JoinerServiceTarget)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-md text-xs text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                <option value="codex">Codex (8080)</option>
                <option value="gemini">Gemini w/ Jules (8081)</option>
                <option value="amazonq">Amazon Q (8082)</option>
                <option value="operand">Operand Inverse</option>
                <option value="merkle">Merkle Engine</option>
                <option value="drive">Drive Solver</option>
                <option value="cryptic">CRYPTIC Federation</option>
              </select>
            </div>

            <div className="flex-1 min-w-[260px]">
              <label htmlFor="joiner-pipeline-input" className="block text-xs text-slate-400 mb-1">
                Command Pipeline (chain steps with | or -&gt;)
              </label>
              <input
                ref={inputRef}
                id="joiner-pipeline-input"
                type="text"
                value={pipelineInput}
                onChange={(e) => setPipelineInput(e.target.value)}
                placeholder="inverse 2x + 3 @ 7 | codex inspect"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-md font-mono text-xs text-emerald-300 focus-visible:outline-2 focus-visible:outline-sky-400"
              />
            </div>

            <button
              type="submit"
              disabled={running}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Run Pipeline</span>
            </button>
          </form>

          {/* Preset Pipeline Triggers */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">Presets:</span>
            {EXAMPLE_PIPELINES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setPipelineInput(ex.pipeline);
                  handleDispatch(ex.pipeline);
                }}
                className="px-2.5 py-1 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body Split: Execution Trace & Inverse HTML Equivalent Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          {/* Left: Trace List & Selected Steps */}
          <div className="lg:col-span-6 p-5 space-y-4 overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-200">Asynchronous Execution Trace</h3>

            {!activeRecord ? (
              <div className="p-4 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-400">
                No pipelines dispatched yet. Run a preset or type a command pipeline above to trace asynchronous operand resolution.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-slate-400 font-mono flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <span className="text-slate-100 font-semibold truncate">{activeRecord.rawInput}</span>
                  <span className="tabular-nums">
                    {activeRecord.status.toUpperCase()} · {activeRecord.durationMs ?? 0}ms
                  </span>
                </div>

                <ol className="space-y-2.5">
                  {activeRecord.steps.map((step) => (
                    <li
                      key={`${activeRecord.id}-${step.stepIndex}`}
                      className="p-3 rounded-md bg-slate-900 border border-slate-800 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono">
                        <span className="text-sky-300 font-semibold">
                          Step {step.stepIndex + 1}: {step.service} <ArrowRight className="w-3 h-3 inline mx-1 text-slate-500" /> {step.command}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {step.status} · {step.durationMs ?? 0}ms
                        </span>
                      </div>
                      {step.operands.length > 0 && (
                        <div className="text-[11px] text-slate-400 font-mono">
                          Operands: {step.operands.join(' ')}
                        </div>
                      )}
                      {step.output && (
                        <div className="text-[11px] text-emerald-300 font-mono break-words bg-black/40 p-2 rounded border border-slate-800">
                          {step.output}
                        </div>
                      )}
                      {step.error && (
                        <div role="alert" className="text-[11px] text-rose-300 font-mono bg-rose-950/60 p-2 rounded border border-rose-700">
                          {step.error}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {history.length > 1 && (
              <div className="pt-3 border-t border-slate-800 space-y-1.5">
                <div className="text-xs font-medium text-slate-400">Recent Bus Dispatches</div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {history.slice(0, 10).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedRecordId(rec.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-xs font-mono cursor-pointer ${
                        activeRecord?.id === rec.id
                          ? 'bg-slate-800 text-sky-300'
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{rec.rawInput}</span>
                      <span className="tabular-nums shrink-0">{rec.durationMs ?? 0}ms</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Inverse Function & Live Semantic HTML Equivalent */}
          <div className="lg:col-span-6 p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-emerald-400" />
                <span>Inverse Function &amp; HTML Equivalent</span>
              </h3>
              {activeRecord?.inverseResult?.htmlEquivalent && (
                <button
                  type="button"
                  onClick={() => handleCopyHtml(activeRecord.inverseResult!.htmlEquivalent)}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {copiedHtml ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedHtml ? 'Copied HTML' : 'Copy HTML'}</span>
                </button>
              )}
            </div>

            {activeRecord?.inverseResult ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-slate-900 border border-slate-800 font-mono">
                  <div>
                    <div className="text-slate-400 text-[11px]">Inverse Formula</div>
                    <div className="text-emerald-300 font-semibold mt-0.5">{activeRecord.inverseResult.inverseFormula}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">Evaluation</div>
                    <div className="text-sky-300 font-semibold mt-0.5 tabular-nums">{activeRecord.inverseResult.evaluationResult}</div>
                  </div>
                </div>

                {/* Live Sandboxed HTML Equivalent Render */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400">Live Rendered Accessible HTML Equivalent</div>
                  <iframe
                    title="Inverse Function HTML Equivalent Preview"
                    sandbox=""
                    srcDoc={`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#020617;color:#e2e8f0;font-family:ui-monospace,monospace;font-size:12px;}figure{margin:0;display:flex;flex-wrap:wrap;gap:14px;align-items:center;}dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 10px;}dt{color:#94a3b8;}dd{margin:0;color:#38bdf8;}code{color:#34d399;}</style></head><body>${activeRecord.inverseResult.htmlEquivalent}</body></html>`}
                    className="w-full h-44 rounded-md border border-slate-800 bg-slate-950"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400">Generated Semantic HTML Source</div>
                  <pre className="p-3 rounded-md bg-black/70 border border-slate-800 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-44">
                    {activeRecord.inverseResult.htmlEquivalent}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-400 space-y-2">
                <p>
                  Include an <code className="text-emerald-300">inverse &lt;expr&gt; @ &lt;y&gt;</code> stage in any pipeline to generate the mathematical inverse alongside its screen-reader accessible HTML &amp; SVG equivalent.
                </p>
                <p className="font-mono text-slate-300">
                  Example: inverse 2x + 3 @ 7 | codex inspect
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
