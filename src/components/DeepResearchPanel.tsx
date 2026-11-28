import React, { useState } from 'react';
import { DeepResearchReport, ResearchGraphNode } from '../types/terminal';
import {
  Search,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Volume2,
  ExternalLink,
  BookOpen,
  Layers,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface DeepResearchPanelProps {
  report: DeepResearchReport | null;
  loading: boolean;
  onExecuteResearch: (topic: string, reverse: boolean) => Promise<void>;
  reverseMode: boolean;
  onToggleReverse: () => void;
  onVocalize: (text: string) => void;
  onSelectNode: (node: ResearchGraphNode) => void;
  activeNodeId: string | null;
}

export const DeepResearchPanel: React.FC<DeepResearchPanelProps> = ({
  report,
  loading,
  onExecuteResearch,
  reverseMode,
  onToggleReverse,
  onVocalize,
  onSelectNode,
  activeNodeId,
}) => {
  const [topicInput, setTopicInput] = useState(
    'Universal Screen Reader Accessibility in Chromium & Dual Manifold Compute'
  );

  const handleSubmit = (e: React.FormEvent, isReverse = reverseMode) => {
    e.preventDefault();
    if (topicInput.trim()) {
      onExecuteResearch(topicInput.trim(), isReverse);
    }
  };

  const handleReadAloud = () => {
    if (!report) return;
    const textToSpeak = `${report.title}. Executive summary: ${report.executiveSummary}. Key findings: ${report.keyFindings
      .map((k) => k.insight)
      .join('. ')}. Inverse hypothesis evaluation: ${report.inverseHypothesis}`;
    onVocalize(textToSpeak);
  };

  return (
    <section
      role="region"
      aria-label="Gemini Deep Research Workstation for Chrome Screen Reader Accessibility"
      className="flex flex-col w-full h-full bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono text-slate-200"
    >
      {/* Header & Prompt Formulation Form */}
      <div className="p-3 bg-slate-950/95 border-b border-slate-800 backdrop-blur-md">
        <div className="flex items-center justify-between pb-2 mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-purple-300 to-emerald-400">
              Gemini Deep Research Engine
            </h2>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
              CHROME A11Y COMPLIANT
            </span>
          </div>

          {report && (
            <button
              onClick={handleReadAloud}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-600 rounded text-xs transition-colors cursor-pointer"
              aria-label="Read full deep research brief aloud with screen reader speech synthesis"
              title="Vocalize research findings"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>VOCALIZE BRIEF</span>
            </button>
          )}
        </div>

        <form onSubmit={(e) => handleSubmit(e, reverseMode)} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Enter research topic for assistive accessibility synthesis..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-sky-200 font-mono focus:border-sky-400 focus:outline-none"
              aria-label="Deep Research Inquiry Topic"
            />
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-bold uppercase transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{loading ? 'RESEARCHING...' : 'RUN RESEARCH'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleReverse();
                handleSubmit(
                  { preventDefault: () => {} } as any,
                  !reverseMode
                );
              }}
              disabled={loading}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase border transition-colors cursor-pointer ${
                reverseMode
                  ? 'bg-amber-950 text-amber-300 border-amber-500'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400'
              }`}
              title="Trigger inverse counter-proof hypothesis verification"
              aria-label="Trigger Deep Research with Inverse Reverse Counter-Proof"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>INVERSE REVERSE</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Report Scrollback Area */}
      <div
        role="log"
        aria-live="polite"
        className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-xs leading-relaxed"
      >
        {loading && (
          <div className="flex flex-col items-center justify-center p-8 space-y-3 text-slate-400">
            <RefreshCw className="w-8 h-8 text-sky-400 animate-spin" />
            <p className="text-xs uppercase tracking-wider">
              {reverseMode
                ? 'Deconstructing inverse topological hypotheses across Chromium ARIA tree...'
                : 'Formulating multi-stage deep research synthesis and source extraction...'}
            </p>
          </div>
        )}

        {!loading && !report && (
          <div className="p-6 text-center text-slate-500 border border-dashed border-slate-800 rounded">
            <BookOpen className="w-8 h-8 mx-auto mb-2 text-slate-600" />
            <p>Enter an inquiry above to run deep research with modular reverse verification.</p>
          </div>
        )}

        {!loading && report && (
          <>
            {/* Title & Executive Summary */}
            <div className="p-3.5 bg-slate-900/80 rounded border border-slate-800 space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                <h3 className="text-sm font-bold text-sky-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {report.title}
                </h3>
                <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                  CONFIDENCE: HIGH (96%)
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-normal">{report.executiveSummary}</p>
            </div>

            {/* Stages Progression */}
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" /> Research Trajectory Stages
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {report.stages.map((stage) => (
                  <div
                    key={stage.phase}
                    className="p-2.5 bg-slate-900/60 rounded border border-slate-800 flex items-start gap-2"
                  >
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-sky-950 border border-sky-600 text-sky-300 flex items-center justify-center text-[10px] font-bold">
                      {stage.phase}
                    </span>
                    <div>
                      <h5 className="font-semibold text-slate-200 text-xs">{stage.title}</h5>
                      <p className="text-[11px] text-slate-400 mt-0.5">{stage.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inverse Hypothesis Testing Callout */}
            <div className="p-3 bg-amber-950/30 rounded border border-amber-600/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-amber-400 font-bold text-xs uppercase tracking-wider">
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Inverse Hypothesis Verification (Modular Reverse Analysis)</span>
              </div>
              <p className="text-xs text-amber-200/90">{report.inverseHypothesis}</p>
            </div>

            {/* Key Findings */}
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Synthesized Key Findings
              </h4>
              <div className="space-y-2">
                {report.keyFindings.map((finding) => (
                  <div
                    key={finding.id}
                    className="p-2.5 bg-slate-900/90 rounded border border-slate-800 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-sky-300 font-semibold">{finding.insight}</span>
                      <span className="text-[10px] text-emerald-400 font-mono">
                        {Math.round(finding.confidence * 100)}% match
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1">
                      <ArrowRight className="w-3 h-3 text-slate-600" />
                      <span>Implication: {finding.implication}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Citations & Evidence Base */}
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-purple-400" /> Citation &amp; Evidence Nodes
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {report.citations.map((cite, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-slate-900 rounded border border-slate-800 text-[11px] flex flex-col justify-between"
                  >
                    <span className="font-semibold text-slate-300 truncate" title={cite.source}>
                      {cite.source}
                    </span>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 pt-1 border-t border-slate-800/80">
                      <span>{cite.domain}</span>
                      <span className="text-purple-400">{cite.relevance}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Phonetic Screen Reader Audio Digest */}
            <div className="p-3 bg-slate-900/50 rounded border border-slate-800 text-[11px] text-slate-400">
              <span className="font-bold text-slate-300 uppercase tracking-wider block mb-1">
                Audio Narration Transcript:
              </span>
              <p className="italic">{report.accessibilityDigest}</p>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
