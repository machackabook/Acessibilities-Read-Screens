import React, { useRef, useEffect, useState } from 'react';
import { TerminalLog, WorkstationState } from '../types/terminal';
import { DocumentDwellViewer } from './DocumentDwellViewer';
import {
  Send,
  CornerDownLeft,
  Sparkles,
  Terminal as TerminalIcon,
  Mic,
  MicOff,
  Loader2,
  X,
  Camera,
  FolderOpen,
  FileCode,
  Play,
  Plus,
  ArrowUp,
} from 'lucide-react';
import { RubiksSolventCanvas } from './RubiksSolventCanvas';
import { SparsebundleModal } from './SparsebundleModal';
import { VisionCaptureModal } from './VisionCaptureModal';
import { MacroAndPathModal } from './MacroAndPathModal';
import { SparsebandNode } from '../types/sparsebundle';
import { useVoiceCommandListener } from '../hooks/useVoiceCommandListener';
import { TripaneTarget } from '../engine/speechCommandTranslator';
import {
  TerminalMacro,
  VfsNode,
  getChildrenOfPath,
  getParentPath,
} from '../engine/macroAndVfsStore';

interface TripaneGridProps {
  state: WorkstationState;
  logs: {
    codex: TerminalLog[];
    gemini: TerminalLog[];
    amazonq: TerminalLog[];
  };
  inputs: {
    codex: string;
    gemini: string;
    amazonq: string;
  };
  onInputChange: (pane: 'codex' | 'gemini' | 'amazonq', val: string) => void;
  onSubmitCommand: (pane: 'codex' | 'gemini' | 'amazonq', explicitCommand?: string) => void;
  onVoiceLog?: (pane: 'codex' | 'gemini' | 'amazonq', message: string) => void;
  // Dwell state
  isDwellVisible: boolean;
  isDwellLocked: boolean;
  onCodexMouseEnter: () => void;
  onCodexMouseLeave: () => void;
  onCodexTitleClick: () => void;
  onToggleDwellLock: () => void;
  // Focus refs
  inputRefs: {
    codex: React.RefObject<HTMLInputElement | null>;
    gemini: React.RefObject<HTMLInputElement | null>;
    amazonq: React.RefObject<HTMLInputElement | null>;
  };
  onVocalize?: (text: string) => void;
  telemetryHue?: number;
  computationRate?: number;
  // Macro & Virtual Path File System
  macros: TerminalMacro[];
  onSaveMacro: (macro: TerminalMacro) => void;
  onDeleteMacro: (alias: string) => void;
  onRunMacro: (macro: TerminalMacro, fallbackPane?: 'codex' | 'gemini' | 'amazonq') => void;
  vfsNodes: VfsNode[];
  cwd: string;
  onChangeDir: (newPath: string) => void;
  onLinkCommandToPath: (targetPath: string, command: string) => void;
  onExecutePathCommand: (node: VfsNode, targetPane: 'codex' | 'gemini' | 'amazonq') => void;
  onMountLocalFolder: (folderName: string, files: { relativePath: string; size: number; content?: string }[]) => void;
}

export const TripaneGrid: React.FC<TripaneGridProps> = ({
  state,
  logs,
  inputs,
  onInputChange,
  onSubmitCommand,
  onVoiceLog,
  isDwellVisible,
  isDwellLocked,
  onCodexMouseEnter,
  onCodexMouseLeave,
  onCodexTitleClick,
  onToggleDwellLock,
  inputRefs,
  onVocalize = () => {},
  telemetryHue = 345,
  computationRate = 14,
  macros,
  onSaveMacro,
  onDeleteMacro,
  onRunMacro,
  vfsNodes,
  cwd,
  onChangeDir,
  onLinkCommandToPath,
  onExecutePathCommand,
  onMountLocalFolder,
}) => {
  const scrollRefs = {
    codex: useRef<HTMLDivElement | null>(null),
    gemini: useRef<HTMLDivElement | null>(null),
    amazonq: useRef<HTMLDivElement | null>(null),
  };

  const [selectedBand, setSelectedBand] = useState<SparsebandNode | null>(null);
  const [centerLayoutMode, setCenterLayoutMode] = useState<'flanked' | 'focus_center' | 'focus_terminals'>('flanked');
  const [voiceTargetPane, setVoiceTargetPane] = useState<TripaneTarget>('amazonq');
  const [autoExecuteVoice, setAutoExecuteVoice] = useState<boolean>(true);
  const [visionModalOpen, setVisionModalOpen] = useState<boolean>(false);
  const [macroPathModal, setMacroPathModal] = useState<{ open: boolean; tab: 'macros' | 'files' }>({
    open: false,
    tab: 'macros',
  });

  useEffect(() => {
    const openHandler = () => setVisionModalOpen(true);
    const openMacroHandler = () => setMacroPathModal({ open: true, tab: 'macros' });
    const openFilesHandler = () => setMacroPathModal({ open: true, tab: 'files' });
    window.addEventListener('tripane:open-vision', openHandler);
    window.addEventListener('tripane:open-macros', openMacroHandler);
    window.addEventListener('tripane:open-files', openFilesHandler);
    return () => {
      window.removeEventListener('tripane:open-vision', openHandler);
      window.removeEventListener('tripane:open-macros', openMacroHandler);
      window.removeEventListener('tripane:open-files', openFilesHandler);
    };
  }, []);

  const {
    webSpeechSupported,
    engineMode,
    setEngineMode,
    isListening,
    isTranscribing,
    interimTranscript,
    lastTranslated,
    audioLevel,
    errorMessage,
    clearError,
    startListening,
    stopListening,
    toggleListening,
  } = useVoiceCommandListener({
    defaultTargetPane: voiceTargetPane,
    onInterimCommand: (translated) => {
      const target = translated.targetPane || voiceTargetPane;
      if (!autoExecuteVoice) {
        onInputChange(target, translated.cliCommand);
      }
    },
    onFinalCommand: (translated) => {
      const target = translated.targetPane || voiceTargetPane;
      onVoiceLog?.(
        target,
        `[MIC → CLI] "${translated.rawTranscript}" ⇒ ${translated.cliCommand} (${translated.operation.toUpperCase()})`
      );
      if (autoExecuteVoice) {
        onSubmitCommand(target, translated.cliCommand);
      } else {
        onInputChange(target, translated.cliCommand);
        inputRefs[target].current?.focus();
      }
    },
    onStatusLog: (msg) => {
      onVoiceLog?.(voiceTargetPane, `[MIC] ${msg}`);
    },
  });

  const handlePaneMicToggle = (pane: TripaneTarget) => {
    if (isListening && voiceTargetPane === pane) {
      stopListening();
      return;
    }
    setVoiceTargetPane(pane);
    if (!isListening) {
      startListening();
    }
  };

  // Auto-scroll logs to bottom on update
  useEffect(() => {
    Object.keys(scrollRefs).forEach((key) => {
      const el = scrollRefs[key as keyof typeof scrollRefs].current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, [logs]);

  const bgStyle = {
    backgroundColor: state.gradientTheme
      ? `rgba(30, 41, 59, ${Math.max(0.3, state.backgroundOpacity * 0.65)})`
      : `rgba(3, 7, 18, ${Math.max(0.25, state.backgroundOpacity * 0.85)})`,
  };

  const textStyle = {
    opacity: state.textBrightness,
  };

  const currentChildren = getChildrenOfPath(vfsNodes, cwd);
  const privacyMaskClass = state.privacyShield ? 'blur-md opacity-15 pointer-events-none select-none' : '';

  return (
    <div
      id="tripaneGrid"
      className={`relative flex flex-col w-full h-[calc(100vh-130px)] z-10 transition-all duration-300 font-mono select-none ${
        state.marginDocked ? 'px-8 sm:px-16' : ''
      }`}
    >
      {/* Top Layout Switcher & Microphone Listener Strip for Starting Instance */}
      <div className="flex flex-col bg-slate-950/95 border-b border-rose-950 text-[11px] select-none">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="font-bold text-slate-200 uppercase tracking-wider text-xs">
              Tripane Terminal Instance // Central AI Storage Database Layer
            </span>
            <span className="text-[10px] text-slate-500 hidden xl:inline">
              HTML Square Core &bull; 8MB Sparsebundle Grid &bull; Rubik's Solvent
            </span>
          </div>

          {/* Microphone Speech-to-CLI Listener Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={toggleListening}
              disabled={isTranscribing}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop Microphone Listener' : 'Start Microphone Listener for solve and github commands'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-[10px] font-bold transition-all cursor-pointer ${
                isListening
                  ? 'bg-rose-950 text-rose-200 border-rose-500 shadow-md shadow-rose-950/60'
                  : isTranscribing
                  ? 'bg-amber-950 text-amber-300 border-amber-600'
                  : 'bg-slate-900 text-emerald-300 border-emerald-700/70 hover:border-emerald-400 hover:bg-emerald-950/50'
              }`}
              title='Speak "solve <hash>" or "github <owner/repo>" to translate speech to CLI input'
            >
              {isTranscribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : isListening ? (
                <Mic className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
              ) : (
                <MicOff className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>
                {isTranscribing ? 'TRANSCRIBING...' : isListening ? 'MIC LISTENING' : 'MIC LISTENER'}
              </span>
              {/* Live audio amplitude meter bars */}
              {isListening && (
                <span className="inline-flex items-end gap-0.5 h-3 ml-0.5" aria-hidden="true">
                  {[0.2, 0.4, 0.6, 0.8, 1.0].map((thresh, i) => (
                    <span
                      key={i}
                      className={`w-0.5 rounded-sm transition-all duration-75 ${
                        audioLevel >= thresh * 0.7 ? 'bg-rose-400' : 'bg-slate-700'
                      }`}
                      style={{ height: `${Math.max(25, Math.min(100, (audioLevel + 0.15) * (40 + i * 16)))}%` }}
                    />
                  ))}
                </span>
              )}
            </button>

            {/* Target Terminal Pane Selector */}
            <div className="inline-flex items-center rounded border border-slate-800 bg-slate-900/90 p-0.5 text-[10px]">
              <span className="px-1.5 text-slate-500">TO:</span>
              {(['codex', 'gemini', 'amazonq'] as const).map((pane) => (
                <button
                  key={pane}
                  type="button"
                  onClick={() => setVoiceTargetPane(pane)}
                  className={`px-1.5 py-0.5 rounded uppercase cursor-pointer transition-colors ${
                    voiceTargetPane === pane
                      ? pane === 'codex'
                        ? 'bg-sky-950 text-sky-300 font-bold border border-sky-600'
                        : pane === 'gemini'
                        ? 'bg-purple-950 text-purple-300 font-bold border border-purple-600'
                        : 'bg-amber-950 text-amber-300 font-bold border border-amber-600'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pane === 'amazonq' ? 'AMZ-Q' : pane}
                </button>
              ))}
            </div>

            {/* Auto-Execute vs Stage to Input Toggle */}
            <button
              type="button"
              onClick={() => setAutoExecuteVoice((prev) => !prev)}
              className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                autoExecuteVoice
                  ? 'bg-cyan-950/80 text-cyan-300 border-cyan-700'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
              title={
                autoExecuteVoice
                  ? 'AUTO-RUN: Spoken commands immediately execute in target terminal'
                  : 'STAGE: Spoken commands populate terminal input buffer for review'
              }
            >
              {autoExecuteVoice ? 'MODE: AUTO-RUN' : 'MODE: STAGE'}
            </button>

            {/* Engine Mode Toggle */}
            <button
              type="button"
              onClick={() => setEngineMode(engineMode === 'web_speech' ? 'gemini_audio' : 'web_speech')}
              disabled={!webSpeechSupported && engineMode === 'gemini_audio'}
              className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:text-white text-[10px] cursor-pointer"
              title="Toggle between real-time Browser Web Speech API and Gemini 3.5 Transcribe audio capture"
            >
              {engineMode === 'web_speech' ? 'WEB SPEECH' : 'GEMINI AUDIO'}
            </button>

            {/* Vision Capture Trigger */}
            <button
              type="button"
              onClick={() => setVisionModalOpen(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded border border-cyan-600/80 bg-cyan-950/70 hover:bg-cyan-900 text-cyan-200 font-bold text-[10px] cursor-pointer transition-colors"
              title="Open Vision Capture (/api/vision) & Termux vision_scan script"
            >
              <Camera className="w-3 h-3 text-cyan-400" />
              <span>VISION SCAN</span>
            </button>

            {/* Layout Switcher */}
            <div className="inline-flex rounded border border-slate-800 bg-slate-900/80 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setCenterLayoutMode('flanked');
                  onVocalize('TRIPANE FLANKED VIEW ACTIVE: CENTER AI STORAGE LAYER FLANKED BY CODEX AND GEMINI');
                }}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  centerLayoutMode === 'flanked'
                    ? 'bg-rose-950 text-rose-300 font-bold border border-rose-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                TRIPANE + CENTER DB
              </button>
              <button
                type="button"
                onClick={() => {
                  setCenterLayoutMode('focus_center');
                  onVocalize('FOCUS CENTER AI STORAGE DATABASE LAYER EXPANDED');
                }}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  centerLayoutMode === 'focus_center'
                    ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                FOCUS CENTER DB
              </button>
              <button
                type="button"
                onClick={() => {
                  setCenterLayoutMode('focus_terminals');
                  onVocalize('FOCUS TERMINALS VIEW ACTIVE');
                }}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  centerLayoutMode === 'focus_terminals'
                    ? 'bg-purple-950 text-purple-300 font-bold border border-purple-700'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                DUAL TERMINALS
              </button>
            </div>
          </div>
        </div>

        {/* Live Voice-to-CLI Translation Readout & Status Strip */}
        {(isListening || isTranscribing || interimTranscript || lastTranslated || errorMessage) && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 border-t border-slate-800/80 bg-slate-900/80 text-[10px]"
          >
            {errorMessage ? (
              <div className="flex items-center gap-2 text-rose-400">
                <span className="font-bold">[MIC ERROR]</span>
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={clearError}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Dismiss microphone error"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-slate-300">
                <span className="text-emerald-400 font-bold">
                  {isListening ? 'VOICE STREAM:' : 'LAST VOICE CLI:'}
                </span>
                <span className="text-slate-400 italic">
                  "{interimTranscript || lastTranslated?.rawTranscript || 'Listening for "solve <hash>" or "github <owner/repo>"...'}"
                </span>
                {lastTranslated && (
                  <>
                    <span className="text-slate-500">⇒</span>
                    <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-800 text-cyan-300 font-bold">
                      {lastTranslated.cliCommand}
                    </code>
                    <span className="text-slate-500 uppercase">
                      [{lastTranslated.operation} → {lastTranslated.targetPane || voiceTargetPane}]
                    </span>
                  </>
                )}
              </div>
            )}
            <div className="text-slate-500 hidden md:inline">
              TRY: &quot;solve zero x 742c&quot; | &quot;github torvalds slash linux&quot; | &quot;codex solve 388608&quot;
            </div>
          </div>
        )}
        {/* Macro & Terminal Path Directory Quick Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 border-t border-slate-800/80 bg-slate-900/70 text-[10px]">
          {/* Saved Command Macros Quick-Run */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-amber-400 font-bold mr-1">MACROS:</span>
            {macros.slice(0, 6).map((macro) => (
              <button
                key={macro.id}
                type="button"
                onClick={() => onRunMacro(macro, voiceTargetPane)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/60 hover:bg-amber-900 text-amber-200 border border-amber-700/70 cursor-pointer transition-colors"
                title={`${macro.description} (${macro.commands.join(' ; ')})`}
              >
                <Play className="w-2.5 h-2.5 text-amber-400" />
                <span>@{macro.alias}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMacroPathModal({ open: true, tab: 'macros' })}
              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 text-amber-300 border border-slate-700 cursor-pointer"
              title="Create or manage Tripane command macros"
            >
              <Plus className="w-2.5 h-2.5" />
              <span>MACRO</span>
            </button>
          </div>

          {/* Terminal Path Directory & File Linker */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setMacroPathModal({ open: true, tab: 'files' })}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/70 hover:bg-sky-900 text-sky-300 border border-sky-700 font-bold cursor-pointer"
              title="Open File Access & Command Path Linker"
            >
              <FolderOpen className="w-3 h-3" />
              <span>PATH: {cwd}</span>
            </button>
            {cwd !== '/' && (
              <button
                type="button"
                onClick={() => onChangeDir(getParentPath(cwd))}
                className="px-1.5 py-0.5 rounded bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer flex items-center gap-0.5"
                title="Go up one directory (cd ..)"
              >
                <ArrowUp className="w-2.5 h-2.5" />
                <span>..</span>
              </button>
            )}
            {currentChildren.slice(0, 5).map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  if (node.type === 'dir') {
                    onChangeDir(node.path);
                  } else if (node.linkedCommand) {
                    onExecutePathCommand(node, voiceTargetPane);
                  } else {
                    onSubmitCommand(voiceTargetPane, `cat ${node.path}`);
                  }
                }}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                  node.type === 'dir'
                    ? 'bg-slate-950 hover:bg-slate-800 text-amber-200 border-slate-700'
                    : node.linkedCommand
                    ? 'bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200 border-emerald-700/70'
                    : 'bg-slate-950 hover:bg-slate-800 text-sky-200 border-slate-800'
                }`}
                title={
                  node.type === 'dir'
                    ? `cd ${node.path}`
                    : node.linkedCommand
                    ? `Execute linked command: ${node.linkedCommand}`
                    : `cat ${node.path}`
                }
              >
                {node.type === 'dir' ? (
                  <FolderOpen className="w-2.5 h-2.5 text-amber-400" />
                ) : (
                  <FileCode className="w-2.5 h-2.5 text-sky-400" />
                )}
                <span>{node.name}{node.type === 'dir' ? '/' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top Main Region: Codex (Left) + Center AI Storage Layer + Gemini w/ Jules (Right) */}
      <div className="flex flex-row w-full flex-1 border-b-2 border-slate-900/90 overflow-hidden">
        {/* Left: Codex Instance Pane (Quadrant 1) */}
        {(centerLayoutMode === 'flanked' || centerLayoutMode === 'focus_terminals') && (
          <section
            id="codexPane"
            role="region"
            aria-label="Codex Instance Terminal Pane (Port 8080)"
            style={bgStyle}
            className={`relative flex flex-col p-3 border-r border-slate-800/80 overflow-hidden transition-all duration-300 ${privacyMaskClass} ${
              centerLayoutMode === 'focus_terminals' ? 'w-1/2' : 'w-[28%]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/80 text-xs uppercase tracking-wider">
              <span
                id="codexTitleLabel"
                onMouseEnter={onCodexMouseEnter}
                onMouseLeave={onCodexMouseLeave}
                onClick={onCodexTitleClick}
                className="pane-title-interactive text-sky-400 font-bold underline decoration-dotted decoration-sky-400 cursor-pointer flex items-center gap-1.5 hover:text-sky-300"
                title="Hover 800ms for metadata preview. Click to latch persistent lock."
                role="button"
                tabIndex={0}
                aria-expanded={isDwellVisible || isDwellLocked}
              >
                <TerminalIcon className="w-3.5 h-3.5" />
                Codex Instance
                {isDwellLocked && <span className="text-[9px] px-1 bg-rose-950 text-rose-300 rounded border border-rose-600">LOCKED</span>}
              </span>
              <span className="text-slate-500 text-[10px] font-mono">127.0.0.1:8080</span>
            </div>

            {/* Dwell Viewer */}
            <DocumentDwellViewer
              isVisible={isDwellVisible}
              isLocked={isDwellLocked}
              onToggleLock={onToggleDwellLock}
              runtimeToken={state.runtimeToken}
            />

            {/* Scrollback Log Stream */}
            <div
              id="codexScroll"
              ref={scrollRefs.codex}
              role="log"
              aria-live="polite"
              className="flex-1 overflow-y-auto pr-1 space-y-1 font-mono text-xs flex flex-col justify-start"
              style={textStyle}
            >
              {logs.codex.map((log) => (
                <div
                  key={log.id}
                  className={`log-row break-all transition-opacity ${
                    state.textBrightness > 0.8 ? 'text-brightened' : ''
                  } ${log.level === 'error' ? 'text-rose-400' : 'text-sky-300'}`}
                >
                  <span className="text-slate-600 mr-1.5">[{log.timestamp}]</span>
                  <span>{log.message}</span>
                </div>
              ))}
            </div>

            {/* Command Input Buffer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitCommand('codex');
              }}
              className="flex items-center pt-2 mt-1 border-t border-slate-800/80 font-mono text-xs"
            >
              <span className="terminal-prompt text-sky-400 font-bold mr-1.5 select-none">codex:$</span>
              <input
                ref={inputRefs.codex}
                type="text"
                value={inputs.codex}
                onChange={(e) => onInputChange('codex', e.target.value)}
                placeholder="codex command (e.g. solve, status)..."
                className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-slate-600"
                autoComplete="off"
                spellCheck="false"
                aria-label="Codex Terminal Input"
              />
              <button
                type="button"
                onClick={() => handlePaneMicToggle('codex')}
                className={`p-1 mr-1 rounded focus:outline-none cursor-pointer transition-colors ${
                  isListening && voiceTargetPane === 'codex'
                    ? 'text-rose-400 bg-rose-950/60 animate-pulse'
                    : 'text-slate-500 hover:text-sky-400'
                }`}
                aria-label="Toggle Codex Voice Microphone Listener"
                title="Voice input for Codex terminal"
              >
                {isListening && voiceTargetPane === 'codex' ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="submit"
                className="p-1 text-slate-500 hover:text-sky-400 focus:outline-none cursor-pointer"
                aria-label="Send Codex Command"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </section>
        )}

        {/* Center: Centered HTML Square Background Render & AI Storage Database Layer */}
        {(centerLayoutMode === 'flanked' || centerLayoutMode === 'focus_center') && (
          <section
            id="centerDatabaseLayer"
            role="region"
            aria-label="AI Storage Database Layer and Rubik's Solvent Canvas"
            className={`relative flex flex-col border-r border-slate-800/80 overflow-hidden transition-all duration-300 ${
              centerLayoutMode === 'focus_center' ? 'w-full' : 'w-[44%]'
            }`}
          >
            <RubiksSolventCanvas
              onSelectBand={(band) => setSelectedBand(band)}
              telemetryHue={telemetryHue}
              computationRate={computationRate}
              onVocalize={onVocalize}
            />
          </section>
        )}

        {/* Right: Gemini w/ Jules Pane (Quadrant 2) */}
        {(centerLayoutMode === 'flanked' || centerLayoutMode === 'focus_terminals') && (
          <section
            id="geminiPane"
            role="region"
            aria-label="Gemini w/ Jules AI Assistant Terminal Pane"
            style={bgStyle}
            className={`relative flex flex-col p-3 overflow-hidden transition-all duration-300 ${privacyMaskClass} ${
              centerLayoutMode === 'focus_terminals' ? 'w-1/2' : 'w-[28%]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/80 text-xs uppercase tracking-wider">
              <span className="text-purple-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Gemini w/ Jules
              </span>
              <span className="text-slate-500 text-[10px] font-mono">127.0.0.1:8081</span>
            </div>

            {/* Scrollback Log Stream */}
            <div
              id="geminiScroll"
              ref={scrollRefs.gemini}
              role="log"
              aria-live="polite"
              className="flex-1 overflow-y-auto pr-1 space-y-1 font-mono text-xs flex flex-col justify-start"
              style={textStyle}
            >
              {logs.gemini.map((log) => (
                <div
                  key={log.id}
                  className={`log-row break-all transition-opacity ${
                    state.textBrightness > 0.8 ? 'text-brightened' : ''
                  } ${log.level === 'error' ? 'text-rose-400' : 'text-purple-300'}`}
                >
                  <span className="text-slate-600 mr-1.5">[{log.timestamp}]</span>
                  <span>{log.message}</span>
                </div>
              ))}
            </div>

            {/* Command Input Buffer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitCommand('gemini');
              }}
              className="flex items-center pt-2 mt-1 border-t border-slate-800/80 font-mono text-xs"
            >
              <span className="terminal-prompt text-purple-400 font-bold mr-1.5 select-none">gemini:#</span>
              <input
                ref={inputRefs.gemini}
                type="text"
                value={inputs.gemini}
                onChange={(e) => onInputChange('gemini', e.target.value)}
                placeholder="Ask Jules / query AI model..."
                className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-slate-600"
                autoComplete="off"
                spellCheck="false"
                aria-label="Gemini Terminal Input"
              />
              <button
                type="button"
                onClick={() => handlePaneMicToggle('gemini')}
                className={`p-1 mr-1 rounded focus:outline-none cursor-pointer transition-colors ${
                  isListening && voiceTargetPane === 'gemini'
                    ? 'text-rose-400 bg-rose-950/60 animate-pulse'
                    : 'text-slate-500 hover:text-purple-400'
                }`}
                aria-label="Toggle Gemini Voice Microphone Listener"
                title="Voice input for Gemini terminal"
              >
                {isListening && voiceTargetPane === 'gemini' ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="submit"
                className="p-1 text-slate-500 hover:text-purple-400 focus:outline-none cursor-pointer"
                aria-label="Send Gemini Command"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Bottom: Amazon Q & Microservice Command Dispatcher (30vh) */}
      <section
        id="amazonQPane"
        role="region"
        aria-label="Amazon Q and Microservice Command Dispatcher Pane (Port 8082)"
        style={bgStyle}
        className={`relative w-full h-[30vh] min-h-[160px] flex flex-col p-3 border-t border-slate-800 overflow-hidden transition-all duration-300 ${privacyMaskClass}`}
      >
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/80 text-xs uppercase tracking-wider">
          <span className="text-amber-400 font-bold flex items-center gap-1.5">
            <TerminalIcon className="w-3.5 h-3.5 text-amber-400" />
            Amazon Q &amp; Microservice Command Dispatcher
          </span>
          <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono">
            <span className="text-sky-400">cwd: {cwd}</span>
            <span>Sparsebundle: 8MB Bands Mounted</span>
            <span>Port: 127.0.0.1:8082</span>
          </div>
        </div>

        {/* Scrollback Log Stream */}
        <div
          id="amazonQScroll"
          ref={scrollRefs.amazonq}
          role="log"
          aria-live="polite"
          className="flex-1 overflow-y-auto pr-1 space-y-1 font-mono text-xs flex flex-col justify-start"
          style={textStyle}
        >
          {logs.amazonq.map((log) => (
            <div
              key={log.id}
              className={`log-row break-all transition-opacity ${
                state.textBrightness > 0.8 ? 'text-brightened' : ''
              } ${log.level === 'error' ? 'text-rose-400' : 'text-amber-300'}`}
            >
              <span className="text-slate-600 mr-1.5">[{log.timestamp}]</span>
              <span>{log.message}</span>
            </div>
          ))}
        </div>

        {/* Input Buffer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitCommand('amazonq');
          }}
          className="flex items-center pt-2 mt-1 border-t border-slate-800/80 font-mono text-xs"
        >
          <span className="terminal-prompt text-amber-400 font-bold mr-1.5 select-none">amazonq:&gt;</span>
          <input
            ref={inputRefs.amazonq}
            type="text"
            value={inputs.amazonq}
            onChange={(e) => onInputChange('amazonq', e.target.value)}
            placeholder="Dispatch microservice command (e.g. solve, rubik, bands, github, sync, status)..."
            className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-slate-600"
            autoComplete="off"
            spellCheck="false"
            aria-label="Amazon Q Dispatcher Terminal Input"
          />
          <button
            type="button"
            onClick={() => handlePaneMicToggle('amazonq')}
            className={`p-1 mr-1 rounded focus:outline-none cursor-pointer transition-colors ${
              isListening && voiceTargetPane === 'amazonq'
                ? 'text-rose-400 bg-rose-950/60 animate-pulse'
                : 'text-slate-500 hover:text-amber-400'
            }`}
            aria-label="Toggle Amazon Q Voice Microphone Listener"
            title="Voice input for Amazon Q terminal"
          >
            {isListening && voiceTargetPane === 'amazonq' ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="submit"
            className="p-1 text-slate-500 hover:text-amber-400 focus:outline-none cursor-pointer"
            aria-label="Send Amazon Q Command"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </section>

      {/* Clicked Sparsebundle 8MB Band Code Repository Inspector Modal */}
      <SparsebundleModal
        band={selectedBand}
        onClose={() => setSelectedBand(null)}
        onVocalize={onVocalize}
      />

      {/* Vision Capture & Termux vision_scan Modal */}
      <VisionCaptureModal
        isOpen={visionModalOpen}
        onClose={() => setVisionModalOpen(false)}
        onExecuteSuggestedCli={(cmd) => onSubmitCommand(voiceTargetPane, cmd)}
        onVocalize={onVocalize}
        onScanCompleteLog={(msg) => onVoiceLog?.(voiceTargetPane, msg)}
      />

      {/* Tripane Macro Builder & Path Directory File Linker Modal */}
      <MacroAndPathModal
        isOpen={macroPathModal.open}
        initialTab={macroPathModal.tab}
        onClose={() => setMacroPathModal((prev) => ({ ...prev, open: false }))}
        macros={macros}
        onSaveMacro={onSaveMacro}
        onDeleteMacro={onDeleteMacro}
        onRunMacro={(m) => onRunMacro(m, voiceTargetPane)}
        vfsNodes={vfsNodes}
        cwd={cwd}
        onChangeDir={onChangeDir}
        onLinkCommandToPath={onLinkCommandToPath}
        onExecutePathCommand={(node) => onExecutePathCommand(node, voiceTargetPane)}
        onMountLocalFolder={onMountLocalFolder}
        onVocalize={onVocalize}
      />
    </div>
  );
};
