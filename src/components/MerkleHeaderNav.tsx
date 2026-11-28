import React from 'react';
import { Menu, Settings } from 'lucide-react';
import { WorkstationState } from '../types/terminal';

interface MerkleHeaderNavProps {
  state: WorkstationState;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onSelectViewMode: (mode: 'tripane' | 'merkle_linker') => void;
  onOpenJoinerBus: () => void;
  onOpenInverseEngine: () => void;
  onOpenFederation: () => void;
  onOpenSettings: () => void;
  onVocalize: (text: string) => void;
}

export const MerkleHeaderNav: React.FC<MerkleHeaderNavProps> = ({
  state,
  sidebarOpen,
  onToggleSidebar,
  onSelectViewMode,
  onOpenJoinerBus,
  onOpenInverseEngine,
  onOpenFederation,
  onOpenSettings,
  onVocalize,
}) => {
  const navLinkClass = (active: boolean) =>
    `text-xs font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 rounded-sm ${
      active
        ? 'text-sky-300 border-b-2 border-sky-400'
        : 'text-slate-300 hover:text-white border-b-2 border-transparent hover:border-slate-600'
    }`;

  return (
    <header
      role="banner"
      aria-label="Primary Application Header"
      className="w-full bg-slate-950/95 backdrop-blur-md px-5 py-3 rounded-lg border border-slate-800 flex items-center justify-between gap-8 select-none"
    >
      {/* Zone 1: Sidebar Toggle + Single-Line Brand Title */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onToggleSidebar();
            onVocalize(sidebarOpen ? 'Primary navigation sidebar collapsed.' : 'Primary navigation sidebar expanded.');
          }}
          aria-expanded={sidebarOpen}
          aria-controls="primary-sidebar-nav"
          aria-label={sidebarOpen ? 'Collapse primary navigation menu' : 'Expand primary navigation menu'}
          className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-900 border border-slate-800 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h1 className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          Multiplexed Terminal
        </h1>
      </div>

      {/* Zone 2: Concise Single-Line Primary Navigation Links */}
      <nav
        aria-label="Primary Navigation"
        className="hidden md:flex items-center gap-6 overflow-x-auto"
      >
        <button
          type="button"
          aria-current={state.viewMode === 'tripane' ? 'page' : undefined}
          onClick={() => {
            onSelectViewMode('tripane');
            onVocalize('Switched to Tripane Terminal view.');
          }}
          className={navLinkClass(state.viewMode === 'tripane')}
        >
          Tripane
        </button>

        <button
          type="button"
          aria-current={(state.viewMode as any) === 'arbitrage' ? 'page' : undefined}
          onClick={() => {
            onSelectViewMode('arbitrage' as any);
            onVocalize('Switched to Arbitrage Analysis workspace.');
          }}
          className={navLinkClass((state.viewMode as any) === 'arbitrage')}
        >
          Arbitrage
        </button>

        <button
          type="button"
          aria-current={(state.viewMode as any) === 'mining' ? 'page' : undefined}
          onClick={() => {
            onSelectViewMode('mining' as any);
            onVocalize('Switched to CRYPTIC Mining Orchestration workspace.');
          }}
          className={navLinkClass((state.viewMode as any) === 'mining')}
        >
          Mining
        </button>

        <button
          type="button"
          aria-current={(state.viewMode as any) === 'modules' ? 'page' : undefined}
          onClick={() => {
            onSelectViewMode('modules' as any);
            onVocalize('Switched to Unified Computational Module Registry.');
          }}
          className={navLinkClass((state.viewMode as any) === 'modules')}
        >
          Modules
        </button>

        <button
          type="button"
          aria-current={state.viewMode === 'merkle_linker' ? 'page' : undefined}
          onClick={() => {
            onSelectViewMode('merkle_linker');
            onVocalize('Switched to 4D Merkle Linker view.');
          }}
          className={navLinkClass(state.viewMode === 'merkle_linker')}
        >
          Merkle Linker
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenJoinerBus();
            onVocalize('Opened Universal Joiner Command Bus.');
          }}
          className={navLinkClass(false)}
        >
          Joiner Bus
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenInverseEngine();
            onVocalize('Opened Inverse Operand and HTML Equivalent Engine.');
          }}
          className={navLinkClass(false)}
        >
          Inverse Engine
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenFederation();
            onVocalize('Opened ChatGPT MCP and Bridge Federation Console.');
          }}
          className={navLinkClass(false)}
        >
          Federation
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
};
