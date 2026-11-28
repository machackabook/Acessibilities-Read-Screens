import React, { useEffect, useRef } from 'react';
import {
  Terminal,
  GitBranch,
  Calculator,
  ShieldCheck,
  Volume2,
  Pause,
  Play,
  Shield,
  Sun,
  Sparkles,
  Keyboard,
  Settings,
  X,
  PanelLeftClose,
} from 'lucide-react';
import type { WorkstationState } from '../types/terminal';
import type { VfsNode } from '../engine/macroAndVfsStore';
import { VfsBreadcrumb } from './VfsBreadcrumb';

interface CoreNavigationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  state: WorkstationState;
  onSelectViewMode: (mode: 'tripane' | 'merkle_linker') => void;
  onOpenJoinerBus: () => void;
  onOpenInverseEngine: () => void;
  onOpenFederation: () => void;
  onToggleScreenReaderOverlay: () => void;
  onToggleZeroMotion: () => void;
  onTogglePrivacyShield: () => void;
  onToggleLighting: () => void;
  onToggleScreensaver: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onVocalize: (msg: string) => void;
  cwd: string;
  vfsNodes: VfsNode[];
  onChangeDir: (newPath: string) => void;
  canVfsBack?: boolean;
  canVfsForward?: boolean;
  onVfsBack?: () => void;
  onVfsForward?: () => void;
  onSelectVfsFile?: (node: VfsNode) => void;
}

export const CoreNavigationSidebar: React.FC<CoreNavigationSidebarProps> = ({
  isOpen,
  onClose,
  state,
  onSelectViewMode,
  onOpenJoinerBus,
  onOpenInverseEngine,
  onOpenFederation,
  onToggleScreenReaderOverlay,
  onToggleZeroMotion,
  onTogglePrivacyShield,
  onToggleLighting,
  onToggleScreensaver,
  onOpenShortcuts,
  onOpenSettings,
  onVocalize,
  cwd,
  vfsNodes,
  onChangeDir,
  canVfsBack = false,
  canVfsForward = false,
  onVfsBack,
  onVfsForward,
  onSelectVfsFile,
}) => {
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        onVocalize('Primary navigation sidebar collapsed.');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onVocalize]);

  const handleRovingKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = navRef.current?.querySelectorAll<HTMLButtonElement>('button[data-nav-item="true"]');
    if (!buttons || buttons.length === 0) return;
    const list = Array.from(buttons);
    const activeIdx = list.indexOf(document.activeElement as HTMLButtonElement);
    if (activeIdx === -1) return;
    e.preventDefault();
    const nextIdx = e.key === 'ArrowDown' ? (activeIdx + 1) % list.length : (activeIdx - 1 + list.length) % list.length;
    list[nextIdx]?.focus();
  };

  if (!isOpen) return null;

  const itemBaseClass =
    'w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap';

  return (
    <aside
      id="primary-sidebar-nav"
      aria-label="Primary Application Navigation"
      className="w-64 shrink-0 bg-slate-950/95 border border-slate-800 rounded-lg flex flex-col justify-between overflow-y-auto text-slate-200 select-none z-20"
    >
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-xs font-semibold text-slate-100 tracking-tight">Navigation Menu</h2>
            <p className="text-[11px] text-slate-400">Arrow keys to move · Esc to close</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse primary navigation sidebar"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-sky-400 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4 hidden lg:block" />
            <X className="w-4 h-4 lg:hidden" />
          </button>
        </div>

        <nav ref={navRef} aria-label="Workspace Sections" onKeyDown={handleRovingKeyDown} className="space-y-5">
          {/* Group 1: Workspaces */}
          <div className="space-y-1">
            <div className="px-3 text-[11px] font-medium text-slate-400">Workspaces</div>
            <button
              type="button"
              data-nav-item="true"
              aria-current={state.viewMode === 'tripane' ? 'page' : undefined}
              onClick={() => {
                onSelectViewMode('tripane');
                onVocalize('Selected Tripane Terminal Workspace.');
              }}
              className={`${itemBaseClass} ${
                state.viewMode === 'tripane'
                  ? 'bg-slate-800 text-sky-300 font-semibold'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Terminal className="w-3.5 h-3.5 shrink-0" />
                <span>Tripane Terminal</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-current={(state.viewMode as any) === 'arbitrage' ? 'page' : undefined}
              onClick={() => {
                onSelectViewMode('arbitrage' as any);
                onVocalize('Selected Arbitrage Analysis workspace.');
              }}
              className={`${itemBaseClass} ${
                (state.viewMode as any) === 'arbitrage'
                  ? 'bg-slate-800 text-sky-300 font-semibold'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Calculator className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>Arbitrage Analysis</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-current={(state.viewMode as any) === 'mining' ? 'page' : undefined}
              onClick={() => {
                onSelectViewMode('mining' as any);
                onVocalize('Selected CRYPTIC Mining Orchestration workspace.');
              }}
              className={`${itemBaseClass} ${
                (state.viewMode as any) === 'mining'
                  ? 'bg-slate-800 text-sky-300 font-semibold'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
                <span>Mining Orchestration</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-current={(state.viewMode as any) === 'modules' ? 'page' : undefined}
              onClick={() => {
                onSelectViewMode('modules' as any);
                onVocalize('Selected Unified Computational Module Registry.');
              }}
              className={`${itemBaseClass} ${
                (state.viewMode as any) === 'modules'
                  ? 'bg-slate-800 text-sky-300 font-semibold'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <GitBranch className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span>Module Registry</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-current={state.viewMode === 'merkle_linker' ? 'page' : undefined}
              onClick={() => {
                onSelectViewMode('merkle_linker');
                onVocalize('Selected 4D Merkle Linker Workspace.');
              }}
              className={`${itemBaseClass} ${
                state.viewMode === 'merkle_linker'
                  ? 'bg-slate-800 text-sky-300 font-semibold'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <GitBranch className="w-3.5 h-3.5 shrink-0" />
                <span>4D Merkle Linker</span>
              </span>
            </button>
          </div>

          {/* Group 2: Virtual File System Breadcrumb & Traversal */}
          <VfsBreadcrumb
            cwd={cwd}
            vfsNodes={vfsNodes}
            onChangeDir={onChangeDir}
            canBack={canVfsBack}
            canForward={canVfsForward}
            onGoBack={onVfsBack}
            onGoForward={onVfsForward}
            onSelectFile={onSelectVfsFile}
            onVocalize={onVocalize}
          />

          {/* Group 3: Command Bus & Federation */}
          <div className="space-y-1 pt-3 border-t border-slate-800/80">
            <div className="px-3 text-[11px] font-medium text-slate-400">Command Pipeline</div>
            <button
              type="button"
              data-nav-item="true"
              onClick={() => {
                onOpenJoinerBus();
                onVocalize('Opened Universal Joiner Command Bus.');
              }}
              className={`${itemBaseClass} text-slate-200 hover:bg-slate-900 hover:text-emerald-300`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <GitBranch className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>Joiner Command Bus</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              onClick={() => {
                onOpenInverseEngine();
                onVocalize('Opened Inverse Operand and HTML Equivalent Engine.');
              }}
              className={`${itemBaseClass} text-slate-200 hover:bg-slate-900 hover:text-sky-300`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Calculator className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                <span>Inverse &amp; HTML Engine</span>
              </span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              onClick={() => {
                onOpenFederation();
                onVocalize('Opened ChatGPT MCP and Bridge Federation Console.');
              }}
              className={`${itemBaseClass} text-slate-200 hover:bg-slate-900 hover:text-emerald-300`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>Federation &amp; MCP</span>
              </span>
            </button>
          </div>

          {/* Group 3: Accessibility & Display Controls */}
          <div className="space-y-1 pt-3 border-t border-slate-800/80">
            <div className="px-3 text-[11px] font-medium text-slate-400">Accessibility &amp; View</div>
            <button
              type="button"
              data-nav-item="true"
              onClick={onToggleScreenReaderOverlay}
              className={`${itemBaseClass} text-slate-300 hover:bg-slate-900 hover:text-white`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>Screen Reader Panel</span>
              </span>
              <span className="text-[10px] text-slate-500">Alt+O</span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-pressed={state.zeroMotion}
              onClick={onToggleZeroMotion}
              className={`${itemBaseClass} ${
                state.zeroMotion ? 'bg-slate-800 text-amber-300 font-semibold' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {state.zeroMotion ? <Play className="w-3.5 h-3.5 shrink-0" /> : <Pause className="w-3.5 h-3.5 shrink-0" />}
                <span>Zero-Motion Mode</span>
              </span>
              <span className="text-[10px] text-slate-400">{state.zeroMotion ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-pressed={state.privacyShield}
              onClick={onTogglePrivacyShield}
              className={`${itemBaseClass} ${
                state.privacyShield ? 'bg-slate-800 text-rose-300 font-semibold' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Privacy Shield</span>
              </span>
              <span className="text-[10px] text-slate-400">{state.privacyShield ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-pressed={state.gradientTheme}
              onClick={onToggleLighting}
              className={`${itemBaseClass} text-slate-300 hover:bg-slate-900 hover:text-white`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>Lighting Matrix</span>
              </span>
              <span className="text-[10px] text-slate-400">{state.gradientTheme ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              aria-pressed={state.screensaverActive}
              onClick={onToggleScreensaver}
              className={`${itemBaseClass} text-slate-300 hover:bg-slate-900 hover:text-white`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>6-Axis Screensaver</span>
              </span>
              <span className="text-[10px] text-slate-500">Ctrl+Shift+S</span>
            </button>

            <button
              type="button"
              data-nav-item="true"
              onClick={onOpenShortcuts}
              className={`${itemBaseClass} text-slate-300 hover:bg-slate-900 hover:text-white`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                <span>Keyboard Shortcuts</span>
              </span>
              <span className="text-[10px] text-slate-500">Ctrl+/</span>
            </button>
          </div>
        </nav>
      </div>

      <div className="p-4 border-t border-slate-800">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Workspace Settings</span>
        </button>
      </div>
    </aside>
  );
};
