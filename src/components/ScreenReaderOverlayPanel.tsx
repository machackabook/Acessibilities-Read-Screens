import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  FileText,
  Sliders,
  X,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  RotateCcw,
  Play,
  Pause,
  Layers,
  TreeDeciduous,
  Database,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Compass,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export interface ScreenReaderAnnouncement {
  id: string;
  timestamp: string;
  type: 'speech' | 'telemetry' | 'recommendation' | 'command' | 'kernel';
  text: string;
}

interface ScreenReaderOverlayPanelProps {
  isOpen: boolean;
  onClose: () => void;
  speechEnabled: boolean;
  onToggleSpeech: () => void;
  speechRate: number;
  onChangeSpeechRate: (rate: number) => void;
  onVocalize: (text: string) => void;
  telemetryHue: number;
  recentAnnouncements?: ScreenReaderAnnouncement[];
}

export const ScreenReaderOverlayPanel: React.FC<ScreenReaderOverlayPanelProps> = ({
  isOpen,
  onClose,
  speechEnabled,
  onToggleSpeech,
  speechRate,
  onChangeSpeechRate,
  onVocalize,
  telemetryHue,
  recentAnnouncements = [],
}) => {
  const [activeTab, setActiveTab] = useState<'recommendations' | 'transcription' | 'settings'>('recommendations');
  const [activeDocSection, setActiveDocSection] = useState<'pillars' | 'aetriad' | 'dualtrace' | 'registry' | 'geodesic'>('pillars');
  const [textScale, setTextScale] = useState<number>(100);
  const [copied, setCopied] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [dyslexicSpacing, setDyslexicSpacing] = useState<boolean>(false);

  // Polynomial multi-resolution index preview calculator: I(n) = alpha*n + beta*n^2 + gamma*n^3
  const [sampleN, setSampleN] = useState<number>(14);
  const alpha = 1.2;
  const beta = 0.45;
  const gamma = 0.08;
  const linearVal = Math.round(alpha * sampleN);
  const quadVal = Math.round(beta * sampleN * sampleN);
  const cubicVal = Math.round(gamma * sampleN * sampleN * sampleN);
  const totalIndexI = linearVal + quadVal + cubicVal;

  const liveAnnounceRef = useRef<HTMLDivElement | null>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const copyTranscript = () => {
    const text = recentAnnouncements.map((a) => `[${a.timestamp}] [${a.type.toUpperCase()}] ${a.text}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onVocalize('FULL ACCESSIBILITY TRANSCRIPT COPIED TO CLIPBOARD');
  };

  const handleSpeakRecommendation = (title: string, body: string) => {
    onVocalize(`RECOMMENDATION: ${title}. ${body}`);
  };

  return (
    <aside
      role="complementary"
      aria-label="Environment Screen Reader and Document Recommendations Overlay Panel"
      className={`fixed z-50 transition-all duration-300 font-mono shadow-2xl border ${
        isMinimized
          ? 'bottom-4 right-4 w-80 h-14 bg-slate-950/95 border-rose-500/50 rounded-lg p-2 flex items-center justify-between'
          : 'bottom-4 right-4 sm:bottom-6 sm:right-6 w-[94vw] sm:w-[620px] max-h-[85vh] h-[720px] bg-slate-950/95 border-rose-500/40 rounded-xl flex flex-col backdrop-blur-xl'
      }`}
      style={{
        boxShadow: `0 0 35px hsla(${telemetryHue}, 80%, 50%, 0.25)`,
        fontSize: `${textScale}%`,
        letterSpacing: dyslexicSpacing ? '0.08em' : 'normal',
      }}
    >
      {/* Live Region for Screen Readers (Invisible visually, read automatically by assistive tools) */}
      <div
        ref={liveAnnounceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {recentAnnouncements[recentAnnouncements.length - 1]?.text || 'Screen Reader Overlay Active.'}
      </div>

      {/* Header Bar */}
      <div className="flex items-center justify-between p-3 border-b border-rose-900/40 bg-slate-900/90 rounded-t-xl select-none">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
          <Volume2 className="w-4 h-4 text-rose-400" />
          <h2 className="text-xs font-bold text-slate-100 uppercase tracking-wider">
            Screen Reader Overlay // Document Recommendations
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Audio toggle button */}
          <button
            onClick={() => {
              onToggleSpeech();
              onVocalize(speechEnabled ? 'SPEECH SYNTHESIS DISABLED' : 'SPEECH SYNTHESIS ACTIVATED');
            }}
            className={`p-1.5 rounded text-xs border transition-colors cursor-pointer ${
              speechEnabled
                ? 'bg-rose-950 text-rose-300 border-rose-600'
                : 'bg-slate-900 text-slate-500 border-slate-700 hover:text-white'
            }`}
            title={speechEnabled ? 'Mute Speech Vocalization' : 'Unmute Speech Vocalization'}
            aria-label={speechEnabled ? 'Mute Voice' : 'Unmute Voice'}
          >
            {speechEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Minimize / Expand */}
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            title={isMinimized ? 'Expand Overlay Panel' : 'Minimize to Corner Pill'}
            aria-label={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Close button */}
          <button
            onClick={onClose}
            className="p-1.5 rounded bg-slate-900 hover:bg-rose-900 text-slate-400 hover:text-rose-200 border border-slate-700 cursor-pointer"
            title="Close Overlay (Escape)"
            aria-label="Close Screen Reader Overlay"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body Area (Hidden when minimized) */}
      {!isMinimized && (
        <>
          {/* Main Navigation Tabs */}
          <div className="flex items-center gap-1 px-3 pt-2 pb-1 border-b border-slate-800 text-xs bg-slate-950 select-none">
            <button
              onClick={() => {
                setActiveTab('recommendations');
                onVocalize('DOCUMENT SOURCE RECOMMENDATIONS TAB');
              }}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-t text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'recommendations'
                  ? 'bg-rose-950/80 text-rose-300 border-t border-x border-rose-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>RECOMMENDATIONS</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('transcription');
                onVocalize('LIVE ACCESSIBILITY TRANSCRIPTION FEED');
              }}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-t text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'transcription'
                  ? 'bg-sky-950/80 text-sky-300 border-t border-x border-sky-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>LIVE ARIA FEED</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('settings');
                onVocalize('VOICE AND FONT ACCESSIBILITY SETTINGS');
              }}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-t text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-emerald-950/80 text-emerald-300 border-t border-x border-emerald-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>VOICE & VISUALS</span>
            </button>
          </div>

          {/* TAB 1: Document Source Recommendations */}
          {activeTab === 'recommendations' && (
            <div className="flex-1 flex flex-col overflow-hidden p-3 gap-3">
              {/* Document Section Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] select-none">
                <button
                  onClick={() => setActiveDocSection('pillars')}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    activeDocSection === 'pillars'
                      ? 'bg-rose-950 text-rose-300 border-rose-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  1. SIX CORE PILLARS
                </button>
                <button
                  onClick={() => setActiveDocSection('aetriad')}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    activeDocSection === 'aetriad'
                      ? 'bg-sky-950 text-sky-300 border-sky-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  2. Æ-TRIAD & I(n)
                </button>
                <button
                  onClick={() => setActiveDocSection('dualtrace')}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    activeDocSection === 'dualtrace'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  3. 4-LANE DUALTRACE
                </button>
                <button
                  onClick={() => setActiveDocSection('registry')}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    activeDocSection === 'registry'
                      ? 'bg-amber-950 text-amber-300 border-amber-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  4. PUBLIC REGISTRY
                </button>
                <button
                  onClick={() => setActiveDocSection('geodesic')}
                  className={`px-2.5 py-1 rounded border whitespace-nowrap cursor-pointer transition-colors ${
                    activeDocSection === 'geodesic'
                      ? 'bg-purple-950 text-purple-300 border-purple-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  5. 360° GEODESIC
                </button>
              </div>

              {/* Document Section Content Container */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-3 text-xs text-slate-300 font-mono">
                {/* SECTION 1: The Six Core Pillars */}
                {activeDocSection === 'pillars' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-rose-500/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-rose-400 text-xs uppercase flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                          Category Distinction: Global Ancestry Intelligence Platform
                        </span>
                        <button
                          onClick={() =>
                            handleSpeakRecommendation(
                              'Global Ancestry Intelligence Platform',
                              'A true ancestry platform differs from an ordinary genealogy app: it autonomously reconstructs historical identity and verifies connections across public archives.'
                            )
                          }
                          className="px-2 py-0.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 text-[10px] border border-rose-700 cursor-pointer flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read Aloud
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Evaluated as a <strong className="text-slate-200">Global Ancestry Intelligence Knowledge Graph</strong> (potential valuation $500M–$1B+). No system guarantees unprovable records, but a credible engine separates verified relationships from probable and unresolved ones.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      {[
                        {
                          num: '1',
                          title: 'Recursive Ancestry Reconstruction',
                          desc: 'Auto-reconstructs generations backward from an individual and connects verified family branches.',
                        },
                        {
                          num: '2',
                          title: 'Historical Record Correlation',
                          desc: 'Cross-correlates censuses, civil registers, immigration records, church manifests, and newspapers.',
                        },
                        {
                          num: '3',
                          title: 'Genetic Relationship Correlation',
                          desc: 'Corroborates biological lineage with voluntary DNA evidence and strict privacy protections.',
                        },
                        {
                          num: '4',
                          title: 'Global Historical Migration Mapping',
                          desc: 'Connects documented ancestral movements across continents, time epochs, and geo coordinates.',
                        },
                        {
                          num: '5',
                          title: 'Contradiction Detection & Verification',
                          desc: 'Flags identical names, impossible dates, conflicting census lines, and unproven claims.',
                        },
                        {
                          num: '6',
                          title: 'Instant Interactive Ancestry Atlas',
                          desc: 'Presents the verified family network as a navigable 4D timeline and geodesic graph.',
                        },
                      ].map((p) => (
                        <div
                          key={p.num}
                          className="p-2.5 rounded bg-slate-900/60 border border-slate-800 hover:border-rose-500/40 transition-colors"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-rose-300 text-[11px]">
                              {p.num}. {p.title}
                            </span>
                            <button
                              onClick={() => handleSpeakRecommendation(p.title, p.desc)}
                              className="text-slate-500 hover:text-rose-300 p-0.5 cursor-pointer"
                              title="Vocalize this pillar"
                            >
                              <Volume2 className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-400">{p.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SECTION 2: Æ-TRIAD & Multi-Resolution Index */}
                {activeDocSection === 'aetriad' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-sky-500/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-sky-400 text-xs uppercase flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-sky-400" />
                          Æ-TRIAD: Temporal Recursive Identity Alignment & Discovery
                        </span>
                        <button
                          onClick={() =>
                            handleSpeakRecommendation(
                              'Æ-TRIAD Algorithm Pipeline',
                              'The seven stages are: Canonicalization, Entity resolution, Temporal alignment, Spatial correlation, Relationship inference, Merkle verification, and Graph optimization.'
                            )
                          }
                          className="px-2 py-0.5 rounded bg-sky-950 hover:bg-sky-900 text-sky-300 text-[10px] border border-sky-700 cursor-pointer flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read Aloud
                        </button>
                      </div>

                      <div className="p-2 bg-slate-950 rounded border border-slate-800 font-mono text-[11px] text-sky-300 my-2">
                        S(a, b) = w_n·N + w_d·D + w_g·G + w_r·R + w_s·S_p + w_t·T
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Matches entities across 6 weighted dimensions: Name similarity, Date compatibility, Geographic compatibility, Relationship consistency, Source provenance, and Temporal bounds. Matching names alone never establishes identity.
                      </p>
                    </div>

                    {/* Interactive Polynomial Index Calculator */}
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-200 text-xs">
                          Multi-Resolution Index: I(n) = α·n + β·n² + γ·n³
                        </span>
                        <span className="text-[10px] text-sky-400 font-bold">Total I: {totalIndexI.toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mb-2">
                        Hierarchical multi-index scheduling: Linear (direct retrieval), Quadratic (pairwise comparison), Cubic (multi-entity intersection).
                      </p>

                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-slate-400">Active Nodes (n):</span>
                        <input
                          type="range"
                          min="4"
                          max="50"
                          value={sampleN}
                          onChange={(e) => setSampleN(Number(e.target.value))}
                          className="flex-1 accent-sky-400 cursor-pointer"
                        />
                        <span className="text-[11px] text-sky-300 font-bold w-6">{sampleN}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-2 text-[10px] text-center font-mono">
                        <div className="p-1.5 bg-slate-950 rounded border border-slate-800">
                          <div className="text-slate-500">Linear (α·n)</div>
                          <div className="text-sky-300 font-bold">{linearVal}</div>
                        </div>
                        <div className="p-1.5 bg-slate-950 rounded border border-slate-800">
                          <div className="text-slate-500">Quadratic (β·n²)</div>
                          <div className="text-emerald-300 font-bold">{quadVal}</div>
                        </div>
                        <div className="p-1.5 bg-slate-950 rounded border border-slate-800">
                          <div className="text-slate-500">Cubic (γ·n³)</div>
                          <div className="text-purple-300 font-bold">{cubicVal}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 3: 4-Lane Paired Interleaved Inverse Kernel */}
                {activeDocSection === 'dualtrace' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-emerald-500/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-emerald-400 text-xs uppercase flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-emerald-400" />
                          AE.SL6.DUALTRACE.4P: Four-Lane Interleaved Kernel
                        </span>
                        <button
                          onClick={() =>
                            handleSpeakRecommendation(
                              'Four-Lane Paired Interleaved Inverse Kernel',
                              'The governing rule is: Every automation lane has an opposing shadow, every shadow retains its source ticket, and every inverse is continuously verified at the 0.5 coaxial midpoint.'
                            )
                          }
                          className="px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-[10px] border border-emerald-700 cursor-pointer flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read Aloud
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[10px] font-mono my-2">
                        <div className="p-2 bg-slate-950 rounded border border-emerald-800/60">
                          <div className="text-emerald-400 font-bold">PAIR A (1234 ↔ 4321)</div>
                          <div className="text-slate-400">Lane 1: Automation Forward [1234]</div>
                          <div className="text-slate-400">Lane 2: Shadow Inverse [4321]</div>
                        </div>
                        <div className="p-2 bg-slate-950 rounded border border-sky-800/60">
                          <div className="text-sky-400 font-bold">PAIR B (4321 ↔ 1234)</div>
                          <div className="text-slate-400">Lane 3: Automation Reverse [4321]</div>
                          <div className="text-slate-400">Lane 4: Shadow Forward [1234]</div>
                        </div>
                      </div>

                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-[10px] text-center text-slate-300">
                        <strong>Shared Coaxial Midpoint:</strong> 0.5 | <strong>Fractional:</strong> &#123;0.1 ... 0.9&#125; | <strong>Whole Cycle:</strong> (1234 / 4321)
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2">
                        Inversion is pair-local, continuously interleaved, and independently verified. The shadow adjusts against its own paired source with residual bounds ||e_i|| &le; &tau;_i without overwriting original automation inputs.
                      </p>
                    </div>
                  </div>
                )}

                {/* SECTION 4: Verified Public Dataset Registry */}
                {activeDocSection === 'registry' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-amber-500/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-amber-400 text-xs uppercase flex items-center gap-1.5">
                          <Database className="w-3.5 h-3.5 text-amber-400" />
                          Canonical Public Dataset Registry
                        </span>
                        <button
                          onClick={() =>
                            handleSpeakRecommendation(
                              'Public Dataset Source Registry',
                              'The five verified connectors are: Library of Congress digital collections, Wikidata knowledge graph, Internet Archive Wayback Machine CDX, United States Census Bureau, and the National Archives Catalog.'
                            )
                          }
                          className="px-2 py-0.5 rounded bg-amber-950 hover:bg-amber-900 text-amber-300 text-[10px] border border-amber-700 cursor-pointer flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read Aloud
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Preserves original source provenance, archival metadata, rate limit policies, and SHA-256 canonical digests.
                      </p>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      {[
                        {
                          id: 'loc-digital',
                          name: 'Library of Congress',
                          type: 'Digital Collections & loc.gov API',
                          note: 'Historical manuscripts, maps, newspapers (Chronicling America), photos.',
                        },
                        {
                          id: 'wikidata',
                          name: 'Wikidata Knowledge Graph',
                          type: 'Linked Historical Entities & SPARQL',
                          note: 'Global historical entities, places, and relationship claims.',
                        },
                        {
                          id: 'internet-archive-wayback',
                          name: 'Internet Archive Wayback Machine',
                          type: 'CDX Temporal Capture Index',
                          note: 'Archived records, source versions, and timestamped web captures.',
                        },
                        {
                          id: 'us-census',
                          name: 'U.S. Census Bureau',
                          type: 'Historical Demographic APIs',
                          note: 'Population trends and demographic context (does not prove individual lineage).',
                        },
                        {
                          id: 'nara-catalog',
                          name: 'National Archives Catalog',
                          type: 'NARA Archival Records API',
                          note: 'Official military, immigration, and historical record descriptions.',
                        },
                      ].map((s) => (
                        <div
                          key={s.id}
                          className="p-2 rounded bg-slate-900/70 border border-slate-800 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-bold text-amber-300 text-[11px]">{s.name}</div>
                            <div className="text-[10px] text-slate-400">{s.type}</div>
                            <div className="text-[9px] text-slate-500">{s.note}</div>
                          </div>
                          <button
                            onClick={() => handleSpeakRecommendation(s.name, `${s.type}. ${s.note}`)}
                            className="p-1 rounded text-slate-400 hover:text-amber-300 cursor-pointer"
                            title="Read source description"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SECTION 5: 360° Geodesic & Terrain Computation */}
                {activeDocSection === 'geodesic' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900/80 border border-purple-500/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-purple-400 text-xs uppercase flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-purple-400" />
                          360° Spherical Historical Geographic Computation
                        </span>
                        <button
                          onClick={() =>
                            handleSpeakRecommendation(
                              '360 Degree Spherical Geography',
                              'Each observation combines latitude, longitude, historical time, and elevation, enabling geodesic displacement calculations and migration path tracing.'
                            )
                          }
                          className="px-2 py-0.5 rounded bg-purple-950 hover:bg-purple-900 text-purple-300 text-[10px] border border-purple-700 cursor-pointer flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read Aloud
                        </button>
                      </div>

                      <div className="p-2 bg-slate-950 rounded border border-slate-800 font-mono text-[11px] text-purple-300 my-2">
                        P_i = (&phi;_i, &lambda;_i, t_i, z_i) &nbsp;|&nbsp; &nabla;z(x,y) = (&part;z/&part;x, &part;z/&part;y)
                      </div>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        Computes elevation extrema z_min, z_max, &Delta;z, and geodesic distances along documented migration paths. Separates population migration statistics from verified individual travel routes.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Live ARIA Feed & Transcript */}
          {activeTab === 'transcription' && (
            <div className="flex-1 flex flex-col overflow-hidden p-3 gap-2">
              <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-800">
                <span className="text-slate-400 font-bold">Live Screen Reader Announcement Stream</span>
                <button
                  onClick={copyTranscript}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'COPIED' : 'COPY ALL'}</span>
                </button>
              </div>

              <div
                role="log"
                aria-label="Real-time Accessibility Announcements"
                className="flex-1 overflow-y-auto space-y-1.5 pr-1 font-mono text-xs"
              >
                {recentAnnouncements.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 italic">
                    No announcements recorded yet. Telemetry and voice events will populate here in real-time.
                  </div>
                ) : (
                  recentAnnouncements.map((a) => (
                    <div
                      key={a.id}
                      className="p-2 rounded bg-slate-900/60 border border-slate-800 hover:border-slate-700 text-[11px] flex items-start gap-2"
                    >
                      <span className="text-[10px] text-slate-500 whitespace-nowrap mt-0.5">{a.timestamp}</span>
                      <span
                        className={`text-[9px] px-1 py-0.5 rounded font-bold uppercase whitespace-nowrap ${
                          a.type === 'speech'
                            ? 'bg-rose-950 text-rose-300 border border-rose-800'
                            : a.type === 'recommendation'
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : a.type === 'kernel'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-sky-950 text-sky-300 border border-sky-800'
                        }`}
                      >
                        {a.type}
                      </span>
                      <span className="text-slate-200 flex-1 leading-snug">{a.text}</span>
                      <button
                        onClick={() => onVocalize(a.text)}
                        className="text-slate-500 hover:text-white p-0.5 cursor-pointer"
                        title="Replay this speech announcement"
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Voice & Visual Accessibility Controls */}
          {activeTab === 'settings' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs font-mono">
              {/* Speech Rate Control */}
              <div className="p-3 bg-slate-900/80 rounded border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">Speech Rate Velocity</span>
                  <span className="text-rose-400 font-bold">{speechRate.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="2.0"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>0.8x (Deliberate)</span>
                  <span>1.2x (Standard)</span>
                  <span>2.0x (Rapid Scan)</span>
                </div>
              </div>

              {/* Text Scale Zoom */}
              <div className="p-3 bg-slate-900/80 rounded border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">Accessibility Font Magnification</span>
                  <span className="text-sky-400 font-bold">{textScale}%</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[100, 115, 130, 150].map((scale) => (
                    <button
                      key={scale}
                      onClick={() => setTextScale(scale)}
                      className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                        textScale === scale
                          ? 'bg-sky-950 text-sky-300 border-sky-500 font-bold'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Dyslexic Friendly Spacing Toggle */}
              <div className="p-3 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-200">Expanded Letter Spacing</div>
                  <div className="text-[10px] text-slate-400">Enhances readability for dyslexia and visual crowding</div>
                </div>
                <button
                  onClick={() => setDyslexicSpacing(!dyslexicSpacing)}
                  className={`px-3 py-1 rounded text-xs font-bold border transition-colors cursor-pointer ${
                    dyslexicSpacing
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {dyslexicSpacing ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Test Audio Announcement */}
              <div className="p-3 bg-slate-900/80 rounded border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-200">Test Speech Engine</div>
                  <div className="text-[10px] text-slate-400">Verifies audio channel synthesis calibration</div>
                </div>
                <button
                  onClick={() => onVocalize('SCREEN READER ACCESSIBILITY CHANNEL VERIFIED OPERATIONAL')}
                  className="px-3 py-1.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-600 font-bold text-xs cursor-pointer"
                >
                  TEST CHIME
                </button>
              </div>
            </div>
          )}

          {/* Footer Status Bar */}
          <div className="p-2.5 border-t border-slate-800 bg-slate-900/90 text-[10px] text-slate-400 flex items-center justify-between select-none">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>WCAG 2.1 AAA High-Contrast Matrix</span>
            </div>
            <div className="text-rose-400">GAIA Ancestry Atlas v0.1.0</div>
          </div>
        </>
      )}
    </aside>
  );
};
