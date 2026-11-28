import React, { useRef, useEffect, useState } from 'react';
import { TerminalLog, DriveFile } from '../types/terminal';
import {
  Terminal as TerminalIcon,
  HardDrive,
  Cpu,
  Send,
  CornerDownLeft,
  Columns,
  FolderOpen,
  Settings,
  HelpCircle,
  Sparkles,
} from 'lucide-react';

interface DualTerminalsPanelProps {
  logs: {
    drive: TerminalLog[];
    merkle: TerminalLog[];
  };
  onSendCommand: (terminal: 'drive' | 'merkle', cmd: string) => void;
  activeTerminalTab: 'drive_db' | 'merkle_mining' | 'split';
  onChangeTerminalTab: (tab: 'drive_db' | 'merkle_mining' | 'split') => void;
  onOpenSettings: () => void;
  telemetryHue: number;
  driveFiles: DriveFile[];
  onTriggerTelemetry: () => void;
}

export const DualTerminalsPanel: React.FC<DualTerminalsPanelProps> = ({
  logs,
  onSendCommand,
  activeTerminalTab,
  onChangeTerminalTab,
  onOpenSettings,
  telemetryHue,
  driveFiles,
  onTriggerTelemetry,
}) => {
  const [driveInput, setDriveInput] = useState('');
  const [merkleInput, setMerkleInput] = useState('');
  const [showDriveExplorer, setShowDriveExplorer] = useState(false);

  const driveScrollRef = useRef<HTMLDivElement | null>(null);
  const merkleScrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll on logs update
  useEffect(() => {
    if (driveScrollRef.current) {
      driveScrollRef.current.scrollTop = driveScrollRef.current.scrollHeight;
    }
  }, [logs.drive]);

  useEffect(() => {
    if (merkleScrollRef.current) {
      merkleScrollRef.current.scrollTop = merkleScrollRef.current.scrollHeight;
    }
  }, [logs.merkle]);

  const handleDriveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveInput.trim()) return;
    const cmd = driveInput.trim();
    setDriveInput('');
    onTriggerTelemetry();

    if (cmd.toLowerCase() === '/settings' || cmd.toLowerCase() === 'settings') {
      onOpenSettings();
      return;
    }
    if (cmd.toLowerCase() === 'ls' || cmd.toLowerCase() === 'drive') {
      setShowDriveExplorer(true);
    }
    onSendCommand('drive', cmd);
  };

  const handleMerkleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!merkleInput.trim()) return;
    const cmd = merkleInput.trim();
    setMerkleInput('');
    onTriggerTelemetry();

    if (cmd.toLowerCase() === '/settings' || cmd.toLowerCase() === 'settings') {
      onOpenSettings();
      return;
    }
    onSendCommand('merkle', cmd);
  };

  return (
    <section
      role="region"
      aria-label="Dual Animus Terminals: Google Drive Database Solver and Merkle Mining Console"
      className="bg-slate-900/50 backdrop-blur-md rounded-lg border border-slate-800 flex flex-col font-mono text-xs overflow-hidden shadow-2xl"
    >
      {/* Top Header Navigation Tabs for Terminals */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-950 border-b border-slate-800 text-xs">
        {/* Terminal Switcher Tabs */}
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded border border-slate-800 text-[11px]">
          <button
            onClick={() => onChangeTerminalTab('drive_db')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              activeTerminalTab === 'drive_db'
                ? 'bg-sky-950 text-sky-300 font-bold border border-sky-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <HardDrive className="w-3 h-3 text-sky-400" />
            <span>DRIVE SOLVER [T1]</span>
          </button>

          <button
            onClick={() => onChangeTerminalTab('merkle_mining')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors cursor-pointer ${
              activeTerminalTab === 'merkle_mining'
                ? 'bg-rose-950 text-rose-300 font-bold border border-rose-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3 h-3 text-rose-400" />
            <span>MERKLE MINING [T2]</span>
          </button>

          <button
            onClick={() => onChangeTerminalTab('split')}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
              activeTerminalTab === 'split'
                ? 'bg-purple-950 text-purple-300 font-bold border border-purple-600'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Split view: View both terminals simultaneously"
          >
            <Columns className="w-3 h-3" />
            <span>SPLIT</span>
          </button>
        </div>

        {/* Quick Tools & Settings Drawer */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDriveExplorer(!showDriveExplorer)}
            className="flex items-center gap-1 px-2 py-1 bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 rounded text-[10px] cursor-pointer"
            title="Toggle Google Drive File Vault explorer"
          >
            <FolderOpen className="w-3 h-3 text-sky-400" />
            <span>Drive Files ({driveFiles.length})</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 rounded text-[10px] cursor-pointer"
            title="Open /settings optimization control panel"
          >
            <Settings className="w-3 h-3 text-slate-400" />
            <span>/settings</span>
          </button>
        </div>
      </div>

      {/* Optional Google Drive File Vault Overlay Drawer */}
      {showDriveExplorer && (
        <div className="p-3 bg-slate-950 border-b border-slate-800 text-[11px] space-y-2">
          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
            <span className="font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-sky-400" /> Google Drive Synced Repository Vault
            </span>
            <button
              onClick={() => setShowDriveExplorer(false)}
              className="text-slate-500 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
            {driveFiles.map((file) => (
              <div
                key={file.id}
                className="p-1.5 bg-slate-900/80 rounded border border-slate-800 flex justify-between items-center text-[10px]"
              >
                <div>
                  <span className="text-slate-200 font-bold block truncate max-w-[180px]">{file.name}</span>
                  <span className="text-slate-500">{file.type} · {file.size}</span>
                </div>
                <span className="text-emerald-400 font-mono text-[9px] bg-emerald-950/60 px-1 py-0.5 rounded border border-emerald-800">
                  {file.records.toLocaleString()} rows
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Terminals Display (Split or Tabbed) */}
      <div className="flex-1 flex flex-col md:flex-row min-h-[260px] divide-y md:divide-y-0 md:divide-x divide-slate-800">
        {/* Terminal 1: Google Drive Database Solver */}
        {(activeTerminalTab === 'drive_db' || activeTerminalTab === 'split') && (
          <div className="flex-1 flex flex-col p-3 bg-slate-950/90 overflow-hidden">
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800 text-[11px]">
              <span className="text-sky-400 font-bold flex items-center gap-1">
                <TerminalIcon className="w-3.5 h-3.5 text-sky-400" />
                Drive Database Solver Instance
              </span>
              <span className="text-slate-500 text-[10px]">127.0.0.1:8080 // drive:$</span>
            </div>

            {/* Scrollback */}
            <div
              ref={driveScrollRef}
              role="log"
              aria-live="polite"
              aria-label="Google Drive Database Solver logs"
              className="flex-1 overflow-y-auto space-y-1 font-mono text-xs pr-1 max-h-[220px]"
            >
              {logs.drive.map((log) => (
                <div key={log.id} className="break-all text-sky-200">
                  <span className="text-slate-600 mr-1.5">[{log.timestamp}]</span>
                  <span className={log.level === 'error' ? 'text-rose-400' : 'text-sky-300'}>{log.message}</span>
                </div>
              ))}
            </div>

            {/* Input */}
            <form onSubmit={handleDriveSubmit} className="flex items-center pt-2 mt-1 border-t border-slate-800 text-xs">
              <span className="text-sky-400 font-bold mr-2 select-none">drive:$</span>
              <input
                type="text"
                value={driveInput}
                onChange={(e) => {
                  setDriveInput(e.target.value);
                  onTriggerTelemetry();
                }}
                placeholder="Type query <name>, ls, export, /settings..."
                className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-slate-600"
              />
              <button type="submit" className="text-slate-500 hover:text-sky-400 cursor-pointer p-1">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Terminal 2: Merkle-Yggdrasil Mining Console */}
        {(activeTerminalTab === 'merkle_mining' || activeTerminalTab === 'split') && (
          <div className="flex-1 flex flex-col p-3 bg-slate-950/90 overflow-hidden">
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800 text-[11px]">
              <span className="text-rose-400 font-bold flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-rose-400" />
                Merkle Mining &amp; Circular Solver Console
              </span>
              <span className="text-slate-500 text-[10px]">127.0.0.1:8081 // merkle:#</span>
            </div>

            {/* Scrollback */}
            <div
              ref={merkleScrollRef}
              role="log"
              aria-live="polite"
              aria-label="Merkle Mining and Animus Console logs"
              className="flex-1 overflow-y-auto space-y-1 font-mono text-xs pr-1 max-h-[220px]"
            >
              {logs.merkle.map((log) => (
                <div key={log.id} className="break-all text-rose-200">
                  <span className="text-slate-600 mr-1.5">[{log.timestamp}]</span>
                  <span className={log.level === 'error' ? 'text-amber-400' : 'text-rose-300'}>{log.message}</span>
                </div>
              ))}
            </div>

            {/* Input */}
            <form onSubmit={handleMerkleSubmit} className="flex items-center pt-2 mt-1 border-t border-slate-800 text-xs">
              <span className="text-rose-400 font-bold mr-2 select-none">merkle:#</span>
              <input
                type="text"
                value={merkleInput}
                onChange={(e) => {
                  setMerkleInput(e.target.value);
                  onTriggerTelemetry();
                }}
                placeholder="Type mine, void, solve, /settings..."
                className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-slate-600"
              />
              <button type="submit" className="text-slate-500 hover:text-rose-400 cursor-pointer p-1">
                <CornerDownLeft className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};
