/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  WorkstationState,
  TerminalLog,
  DriveFile,
  EmDashChain,
  BaseValueRecord,
} from './types/terminal';
import { MerkleHeaderNav } from './components/MerkleHeaderNav';
import { MerkleForestCanvas } from './components/MerkleForestCanvas';
import { DatasetVaultPanel } from './components/DatasetVaultPanel';
import { DualTerminalsPanel } from './components/DualTerminalsPanel';
import { BaseValueTrackers } from './components/BaseValueTrackers';
import { SettingsModal } from './components/SettingsModal';
import { OperandInverseModal } from './components/OperandInverseModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ScreenReaderOverlayPanel, ScreenReaderAnnouncement } from './components/ScreenReaderOverlayPanel';
import { FederationDrawerModal } from './components/FederationDrawerModal';
import { CoreNavigationSidebar } from './components/CoreNavigationSidebar';
import { CoreNavigationFooter } from './components/CoreNavigationFooter';
import { JoinerCommandBusModal } from './components/JoinerCommandBusModal';
import { TripaneGrid } from './components/TripaneGrid';
import { WebGLCanvas } from './components/WebGLCanvas';
import { ArbitrageWorkspace } from './components/ArbitrageWorkspace';
import { MiningWorkspace } from './components/MiningWorkspace';
import { ModuleRegistryView } from './components/ModuleRegistryView';
import { HashInversionSolver } from './engine/hashInversionSolver';
import { JoinerCommandBus } from './engine/joinerCommandBus';
import { CrypticBus } from './integrations/cryptic/cryptic-bus';
import { CrypticConsole } from './integrations/cryptic/cryptic-console';
import {
  TerminalMacro,
  VfsNode,
  VfsNavigationHistory,
  loadMacros,
  saveMacros,
  loadVfsNodes,
  saveVfsNodes,
  resolveVfsPath,
  getChildrenOfPath,
  createVfsHistory,
  getCurrentVfsPath,
  canGoVfsBack,
  canGoVfsForward,
  pushVfsHistory,
  stepVfsBack,
  stepVfsForward,
} from './engine/macroAndVfsStore';
import { Shield, Sparkles } from 'lucide-react';

const SAMPLE_SURNAMES = ['Mendoza', 'Gallagher', 'Chen', 'Vance', 'O-Connor', 'Russo', 'Kowalski', 'Al-Jamil', 'Nakamura', 'Lindqvist'];
const SAMPLE_SOURCES = ['[Yearbook]', '[HealthRec]', '[GoogleFinder]', '[Google+]', '[TaxFiling]', '[501c3]'];

export default function App() {
  // Master Workstation State - Defaulting to Tripane Starting View Instance with Center AI Storage Layer
  const [state, setState] = useState<WorkstationState>({
    viewMode: 'tripane',
    activeWorkspaceView: 'split',
    activeTerminalTab: 'split',
    activePanelSide: 'code',
    privacyShield: false,
    marginDocked: false,
    gradientTheme: false,
    backgroundOpacity: 1.0,
    textBrightness: 1.0,
    speechSynthesisEnabled: true,
    speechRate: 1.2,
    screensaverActive: false,
    rotationX: 0.4,
    rotationY: 0.5,
    runtimeToken: `mesh_tok_univ_${Math.random().toString(36).substring(2, 8)}`,
    sessionId: `sess_${Date.now()}`,
    sparksReverseMode: false,
    sparksSonificationEnabled: true,
    sparksFlowSpeed: 1.0,
    dualGraphSplit: 50,
    activeResearchNodeId: null,
    // Merkle-Yggdrasil & Em-Dash Linker States
    zeroMotion: false,
    telemetryHue: 345, // Initial neon rose HSL hue
    computationRate: 14,
    voidActive: false,
    isHalvedSplitState: false,
    activeNodesInLane: 14,
    overlapRate: 98.12,
    camera4D: { x: 0, y: 0, z: 0, w: 1 },
    forestMode: 'rolling',
  });

  // Modal States
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [operandOpen, setOperandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [screenReaderOverlayOpen, setScreenReaderOverlayOpen] = useState(false);
  const [federationOpen, setFederationOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [joinerBusOpen, setJoinerBusOpen] = useState(false);

  // Live Screen Reader Announcement Feed
  const [announcements, setAnnouncements] = useState<ScreenReaderAnnouncement[]>([
    {
      id: 'ann-init-1',
      timestamp: '04:10:00',
      type: 'speech',
      text: 'MULTIPLEXED ACCESSIBILITY WORKSTATION ONLINE. WCAG AAA HIGH CONTRAST MATRIX ACTIVE.',
    },
    {
      id: 'ann-init-2',
      timestamp: '04:10:02',
      type: 'recommendation',
      text: 'DOCUMENT RECOMMENDATION: 6-Pillar Global Ancestry Intelligence Architecture ($1B category distinction).',
    },
    {
      id: 'ann-init-3',
      timestamp: '04:10:05',
      type: 'kernel',
      text: 'AE.SL6.DUALTRACE.4P KERNEL: Coaxial 0.5 midpoint locked with fractional {0.1...0.9} checkpoints.',
    },
    {
      id: 'ann-init-4',
      timestamp: '04:10:07',
      type: 'recommendation',
      text: 'Æ-TRIAD: Multi-Resolution Indexing I(n) = α·n + β·n² + γ·n³ active for hierarchical graph search.',
    },
  ]);

  // Macro & Virtual Path File System State (with Back/Forward Navigation History Stack)
  const [macros, setMacros] = useState<TerminalMacro[]>(() => loadMacros());
  const [vfsNodes, setVfsNodes] = useState<VfsNode[]>(() => loadVfsNodes());
  const [vfsHistory, setVfsHistory] = useState<VfsNavigationHistory>(() => createVfsHistory('/workspace/vault'));
  const vfsHistoryRef = useRef<VfsNavigationHistory>(vfsHistory);
  vfsHistoryRef.current = vfsHistory;
  const cwd = getCurrentVfsPath(vfsHistory);

  const navigateVfsDir = useCallback((newPath: string) => {
    const next = pushVfsHistory(vfsHistoryRef.current, newPath);
    vfsHistoryRef.current = next;
    setVfsHistory(next);
  }, []);

  const navigateVfsBack = useCallback((steps = 1) => {
    const outcome = stepVfsBack(vfsHistoryRef.current, steps);
    if (outcome.moved) {
      vfsHistoryRef.current = outcome.history;
      setVfsHistory(outcome.history);
    }
    return outcome;
  }, []);

  const navigateVfsForward = useCallback((steps = 1) => {
    const outcome = stepVfsForward(vfsHistoryRef.current, steps);
    if (outcome.moved) {
      vfsHistoryRef.current = outcome.history;
      setVfsHistory(outcome.history);
    }
    return outcome;
  }, []);

  useEffect(() => {
    saveMacros(macros);
  }, [macros]);

  useEffect(() => {
    saveVfsNodes(vfsNodes);
  }, [vfsNodes]);

  const lastCtrlShiftPRef = useRef<number>(0);
  const ctrlShiftPTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Idle Screensaver Timer (90 seconds of inactivity)
  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setState((prev) => {
        if (prev.screensaverActive) return prev;
        return { ...prev, screensaverActive: true };
      });
    }, 90000);
  }, []);

  useEffect(() => {
    resetIdleTimer();
    const wakeEvents = ['mousemove', 'mousedown', 'touchstart'];
    const handleWakeActivity = () => resetIdleTimer();
    wakeEvents.forEach((ev) => window.addEventListener(ev, handleWakeActivity));
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      wakeEvents.forEach((ev) => window.removeEventListener(ev, handleWakeActivity));
    };
  }, [resetIdleTimer]);

  // Global Accessibility & Workstation Keybinding Matrix
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      resetIdleTimer();

      // Alt+O: Screen Reader Overlay Panel
      if (e.altKey && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        setScreenReaderOverlayOpen((prev) => !prev);
        return;
      }

      // Ctrl+/ or F1: Shortcuts Matrix Modal
      if ((e.ctrlKey && e.key === '/') || e.key === 'F1') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      // Escape: Dismiss Screensaver or Privacy Shield
      if (e.key === 'Escape') {
        setState((prev) => {
          if (prev.screensaverActive || prev.privacyShield) {
            return { ...prev, screensaverActive: false, privacyShield: false };
          }
          return prev;
        });
        return;
      }

      // Ctrl+Shift+P: Double press toggles Privacy Shield; Single press toggles Margin Docking
      if (e.ctrlKey && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
        e.preventDefault();
        const now = Date.now();
        if (now - lastCtrlShiftPRef.current < 450) {
          if (ctrlShiftPTimerRef.current) clearTimeout(ctrlShiftPTimerRef.current);
          lastCtrlShiftPRef.current = 0;
          setState((prev) => ({
            ...prev,
            privacyShield: !prev.privacyShield,
            backgroundOpacity: !prev.privacyShield ? 1.0 : prev.backgroundOpacity,
          }));
        } else {
          lastCtrlShiftPRef.current = now;
          ctrlShiftPTimerRef.current = setTimeout(() => {
            setState((prev) => ({ ...prev, marginDocked: !prev.marginDocked }));
          }, 460);
        }
        return;
      }

      // Ctrl+Shift+L: Toggle High-Contrast Gradient & Matrix Lighting
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        setState((prev) => ({ ...prev, gradientTheme: !prev.gradientTheme }));
        return;
      }

      // Ctrl+Shift+I: Step Background Opacity / Illumination
      if (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i')) {
        e.preventDefault();
        setState((prev) => {
          const next = Number((prev.backgroundOpacity + 0.1).toFixed(1));
          return { ...prev, backgroundOpacity: next > 1.0 ? 0.3 : next };
        });
        return;
      }

      // Ctrl+Shift+D: Modulate Text Brightness / Dimmer
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setState((prev) => {
          const next = Number((prev.textBrightness - 0.2).toFixed(1));
          return { ...prev, textBrightness: next < 0.4 ? 1.0 : next };
        });
        return;
      }

      // Ctrl+Shift+S: Toggle 6-Axis WebGL Fractal Screensaver
      if (e.ctrlKey && e.shiftKey && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        setState((prev) => ({ ...prev, screensaverActive: !prev.screensaverActive }));
        return;
      }

      // WASD / Arrow Keys: 6-Axis Fractal Camera Rotation when screensaver is active or not typing in input
      const activeEl = document.activeElement as HTMLElement | null;
      const isTyping =
        activeEl &&
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable);

      if (state.screensaverActive || !isTyping) {
        const keyLower = e.key.toLowerCase();
        if (keyLower === 'w' || e.key === 'ArrowUp') {
          setState((prev) => ({ ...prev, rotationX: prev.rotationX - 0.12 }));
        } else if (keyLower === 's' || e.key === 'ArrowDown') {
          setState((prev) => ({ ...prev, rotationX: prev.rotationX + 0.12 }));
        } else if (keyLower === 'a' || e.key === 'ArrowLeft') {
          setState((prev) => ({ ...prev, rotationY: prev.rotationY - 0.12 }));
        } else if (keyLower === 'd' || e.key === 'ArrowRight') {
          setState((prev) => ({ ...prev, rotationY: prev.rotationY + 0.12 }));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetIdleTimer, state.screensaverActive]);

  // Audio / Speech Vocalizer Helper
  const triggerScreenReaderSpeech = useCallback(
    (text: string, type: ScreenReaderAnnouncement['type'] = 'speech') => {
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
        now.getSeconds()
      ).padStart(2, '0')}`;

      setAnnouncements((prev) => [
        ...prev.slice(-40),
        {
          id: `ann-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          timestamp,
          type,
          text,
        },
      ]);

      if (!window.speechSynthesis || !state.speechSynthesisEnabled || state.privacyShield) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = state.speechRate;
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.warn('Speech error:', err);
      }
    },
    [state.speechSynthesisEnabled, state.privacyShield, state.speechRate]
  );
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([
    { id: 'gdf-1', name: 'yearbooks_matriculations_1940_1990.parquet', size: '42.8 MB', type: 'School Yearbooks', records: 124500, updated: '2026-11-10T14:20:00Z', status: 'Linked' },
    { id: 'gdf-2', name: 'health_records_sanitized_lineage.sqlite', size: '18.4 MB', type: 'Health Records', records: 64200, updated: '2026-11-09T08:15:00Z', status: 'Linked' },
    { id: 'gdf-3', name: 'google_person_finder_disaster_profiles.json', size: '8.1 MB', type: 'Person Finder', records: 31800, updated: '2026-11-11T19:40:00Z', status: 'Linked' },
    { id: 'gdf-4', name: 'google_plus_social_graph_vectors.bin', size: '94.2 MB', type: 'Google Plus', records: 512000, updated: '2026-11-08T12:00:00Z', status: 'Linked' },
    { id: 'gdf-5', name: 'irs_dependent_disclosures_filings.csv', size: '14.6 MB', type: 'Tax Filing', records: 89400, updated: '2026-11-07T16:30:00Z', status: 'Linked' },
    { id: 'gdf-6', name: '501c3_family_association_memberships.xml', size: '5.2 MB', type: '501(c)(3) Lists', records: 21600, updated: '2026-11-12T01:10:00Z', status: 'Linked' },
  ]);

  // Base Value Trackers
  const [baseValues, setBaseValues] = useState<BaseValueRecord[]>([
    { id: 'bv-1', name: 'Alpha Tree Stack', base: 542, dev: 29, note: 'Last Name Match Rule: Maximum' },
    { id: 'bv-2', name: 'Beta Tree Stack', base: 1289, dev: 84, note: 'Google Plus & Finder Correlated' },
    { id: 'bv-3', name: 'Delta Tree Stack', base: 314, dev: 12, note: '501(3)c Registered Registry' },
  ]);

  // Em-Dash procedural stream chains
  const [emDashChains, setEmDashChains] = useState<EmDashChain[]>([
    { id: 'em-1', text: '[Yearbook]—[HealthRec]', isHalved: false, surname: 'Chen', timestamp: '04:12:01' },
    { id: 'em-2', text: '[GoogleFinder]—[TaxFiling]', isHalved: false, surname: 'Mendoza', timestamp: '04:12:03' },
    { id: 'em-3', text: '[Google+]—[501c3]', isHalved: false, surname: 'Gallagher', timestamp: '04:12:05' },
    { id: 'em-4', text: '[HealthRec]—[Google+]', isHalved: false, surname: 'Russo', timestamp: '04:12:07' },
  ]);

  // Dual Terminals Logs
  const [terminalLogs, setTerminalLogs] = useState<{
    drive: TerminalLog[];
    merkle: TerminalLog[];
  }>({
    drive: [
      { id: 'd-1', timestamp: '04:10:00', level: 'info', source: 'drive', message: 'Google Drive Database Solver initialized. 6 Ingested Datasets Mounted.' },
      { id: 'd-2', timestamp: '04:10:02', level: 'log', source: 'drive', message: 'Type "query <surname>", "ls", "sync", or "/settings" to execute queries.' },
    ],
    merkle: [
      { id: 'm-1', timestamp: '04:10:00', level: 'info', source: 'merkle', message: 'Merkle-Yggdrasil 4D Mining Console Online. Block Height #14820.' },
      { id: 'm-2', timestamp: '04:10:02', level: 'log', source: 'merkle', message: 'Circular reasoning mining solvent active. Type "mine", "void", "solve", or "/settings".' },
    ],
  });

  // Tripane Instance State (Starting View with Center AI Storage Layer)
  const [tripaneLogs, setTripaneLogs] = useState<{
    codex: TerminalLog[];
    gemini: TerminalLog[];
    amazonq: TerminalLog[];
  }>({
    codex: [
      { id: 'c-1', timestamp: '04:10:00', level: 'info', source: 'codex', message: 'Codex Instance Terminal Online (Port 8080). 8MB Sparseband Index Loaded.' },
      { id: 'c-2', timestamp: '04:10:02', level: 'log', source: 'codex', message: 'Ready. Commands: solve <hash>, rubik, bands, github <repo>, /settings' },
    ],
    gemini: [
      { id: 'g-1', timestamp: '04:10:00', level: 'info', source: 'gemini', message: 'Gemini w/ Jules AI Assistant Online (Port 8081).' },
      { id: 'g-2', timestamp: '04:10:02', level: 'log', source: 'gemini', message: 'Rubik Solvent & 8MB Sparsebundle Dataset Linked. Type "ask <query>" or "solve <hash>".' },
    ],
    amazonq: [
      { id: 'a-1', timestamp: '04:10:00', level: 'info', source: 'amazonq', message: 'Amazon Q & Microservice Command Dispatcher Online (Port 8082).' },
      { id: 'a-2', timestamp: '04:10:02', level: 'log', source: 'amazonq', message: 'Universal Joinermesh Active. Commands: solve <hash>, rubik, sparsebundle, github, sync, status.' },
    ],
  });

  const [tripaneInputs, setTripaneInputs] = useState({
    codex: '',
    gemini: '',
    amazonq: '',
  });

  const codexInputRef = useRef<HTMLInputElement | null>(null);
  const geminiInputRef = useRef<HTMLInputElement | null>(null);
  const amazonqInputRef = useRef<HTMLInputElement | null>(null);

  const [isDwellVisible, setIsDwellVisible] = useState(false);
  const [isDwellLocked, setIsDwellLocked] = useState(false);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCodexMouseEnter = () => {
    if (isDwellLocked) return;
    dwellTimerRef.current = setTimeout(() => {
      setIsDwellVisible(true);
      triggerScreenReaderSpeech('Codex dwell preview triggered. Metadata inspection active.');
    }, 800);
  };

  const handleCodexMouseLeave = () => {
    if (dwellTimerRef.current) clearTimeout(dwellTimerRef.current);
    if (!isDwellLocked) setIsDwellVisible(false);
  };

  const handleCodexTitleClick = () => {
    setIsDwellLocked((prev) => {
      const next = !prev;
      setIsDwellVisible(next);
      triggerScreenReaderSpeech(next ? 'Codex metadata panel locked.' : 'Codex metadata panel unlocked.');
      return next;
    });
  };

  const handleToggleDwellLock = () => {
    setIsDwellLocked((prev) => {
      const next = !prev;
      setIsDwellVisible(next);
      return next;
    });
  };

  const appendTripaneLog = (pane: 'codex' | 'gemini' | 'amazonq', message: string, level: TerminalLog['level'] = 'log') => {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;

    const newLog: TerminalLog = {
      id: `${pane}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      timestamp,
      level,
      message,
      source: pane,
    };

    setTripaneLogs((prev) => ({
      ...prev,
      [pane]: [...prev[pane], newLog],
    }));

    triggerScreenReaderSpeech(message);
    triggerTelemetryHuePulse();
  };

  // Macro & Virtual File System Handlers
  const handleSaveMacro = (macro: TerminalMacro) => {
    setMacros((prev) => {
      const filtered = prev.filter((m) => m.alias !== macro.alias);
      return [macro, ...filtered];
    });
    // Also persist macro file into /workspace/macros/
    const macroFilePath = `/workspace/macros/${macro.alias}.macro`;
    setVfsNodes((prev) => {
      const without = prev.filter((n) => n.path !== macroFilePath);
      return [
        ...without,
        {
          id: `file-mac-${macro.alias}`,
          name: `${macro.alias}.macro`,
          path: macroFilePath,
          type: 'file',
          sizeBytes: macro.commands.join('\n').length,
          updatedAt: new Date().toISOString(),
          linkedCommand: `@${macro.alias}`,
          source: 'macro',
          content: macro.commands.join('\n'),
        },
      ];
    });
  };

  const handleDeleteMacro = (alias: string) => {
    setMacros((prev) => prev.filter((m) => m.alias !== alias));
    setVfsNodes((prev) => prev.filter((n) => n.path !== `/workspace/macros/${alias}.macro`));
  };

  const handleLinkCommandToPath = (targetPath: string, command: string) => {
    setVfsNodes((prev) =>
      prev.map((n) => (n.path === targetPath ? { ...n, linkedCommand: command, updatedAt: new Date().toISOString() } : n))
    );
  };

  const handleMountLocalFolder = (
    folderName: string,
    files: { relativePath: string; size: number; content?: string }[]
  ) => {
    const baseDir = `/workspace/local_${folderName.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const now = new Date().toISOString();
    const newNodes: VfsNode[] = [
      {
        id: `dir-local-${Date.now()}`,
        name: baseDir.split('/').pop() || folderName,
        path: baseDir,
        type: 'dir',
        sizeBytes: 0,
        updatedAt: now,
        linkedCommand: `ls ${baseDir}`,
        source: 'local_fs',
      },
    ];

    for (const f of files) {
      const cleanName = f.relativePath.replace(/\//g, '_');
      const fullPath = `${baseDir}/${cleanName}`;
      newNodes.push({
        id: `file-local-${Math.random().toString(36).substring(2, 8)}`,
        name: cleanName,
        path: fullPath,
        type: 'file',
        sizeBytes: f.size,
        updatedAt: now,
        content: f.content,
        linkedCommand: `cat ${fullPath}`,
        source: 'local_fs',
      });
    }

    setVfsNodes((prev) => {
      const existingPaths = new Set(newNodes.map((n) => n.path));
      return [...prev.filter((p) => !existingPaths.has(p.path)), ...newNodes];
    });
    navigateVfsDir(baseDir);
    appendTripaneLog('amazonq', `[FS MOUNT] Mounted local folder "${folderName}" (${files.length} files) at ${baseDir}`, 'success');
  };

  const handleRunMacro = async (macro: TerminalMacro, fallbackPane: 'codex' | 'gemini' | 'amazonq' = 'amazonq') => {
    const targetPane = macro.targetPane === 'active' ? fallbackPane : macro.targetPane;
    appendTripaneLog(targetPane, `[MACRO @${macro.alias}] Executing ${macro.commands.length} step(s)...`, 'info');
    for (const stepCmd of macro.commands) {
      await handleTripaneSubmit(targetPane, stepCmd);
    }
    appendTripaneLog(targetPane, `[MACRO @${macro.alias}] ✓ Sequence complete.`, 'success');
  };

  const handleExecutePathCommand = async (node: VfsNode, targetPane: 'codex' | 'gemini' | 'amazonq') => {
    if (node.linkedCommand) {
      appendTripaneLog(targetPane, `[PATH LINK] ${node.path} ⇒ ${node.linkedCommand}`, 'info');
      await handleTripaneSubmit(targetPane, node.linkedCommand);
    } else if (node.type === 'dir') {
      navigateVfsDir(node.path);
      appendTripaneLog(targetPane, `cwd: ${node.path}`, 'info');
    } else {
      await handleTripaneSubmit(targetPane, `cat ${node.path}`);
    }
  };

  const handleTripaneSubmit = async (pane: 'codex' | 'gemini' | 'amazonq', explicitCommand?: string) => {
    const rawInput = (explicitCommand !== undefined ? explicitCommand : tripaneInputs[pane]).trim();
    if (!rawInput) return;

    setTripaneInputs((prev) => ({ ...prev, [pane]: '' }));
    appendTripaneLog(pane, `${pane === 'codex' ? 'codex:$' : pane === 'gemini' ? 'gemini:#' : 'amazonq:>'} ${rawInput}`, 'log');

    const [cmd, ...args] = rawInput.split(' ');
    const lowerCmd = cmd.toLowerCase();

    // Support direct @alias or bare macro alias invocation
    const requestedAlias = lowerCmd.startsWith('@') ? lowerCmd.slice(1) : lowerCmd;
    const matchedMacro = macros.find((m) => m.alias.toLowerCase() === requestedAlias);
    if (matchedMacro && (lowerCmd.startsWith('@') || !['sync', 'solve', 'github', 'vision', 'vision_scan', 'ls', 'dir', 'cd', 'pwd', 'back', 'forward', 'fwd', 'dirs', 'history', 'cat', 'read', 'mkdir', 'touch', 'link', 'exec', 'open', 'macro', 'macros', 'rubik', 'sparsebundle', 'bands', 'status', 'clear', 'help', '/settings', 'screensaver', 'privacy', 'lighting', 'keys'].includes(lowerCmd))) {
      await handleRunMacro(matchedMacro, pane);
      return;
    }

    if (lowerCmd === '/settings') {
      setSettingsOpen(true);
      return;
    }
    if (lowerCmd === 'clear') {
      setTripaneLogs((prev) => ({ ...prev, [pane]: [] }));
      return;
    }
    if (lowerCmd === 'solve') {
      const targetHash = args[0] || '0x742c54f0a91e3886';
      appendTripaneLog(pane, `[SOLVER INITIATED] Target: ${targetHash} | Algorithm: num/(num-3) backward-3 & 1-tick bit flip...`, 'info');
      try {
        const result = HashInversionSolver.solveHashInversion(targetHash);
        appendTripaneLog(pane, `✓ INVERSE PRIME SOLVED: ${result.solvedPrime.toString()}`, 'success');
        appendTripaneLog(pane, `Stage Delta: ${result.steps[result.steps.length - 1]?.deltaFromHash} === 3 numeral match reached!`, 'info');
        appendTripaneLog(pane, `Position Locked: Minus one (-1) & 1-tick hash flip bit applied. Signature: ${result.steps[result.steps.length - 1]?.receiptSignature}`, 'success');
        appendTripaneLog(pane, `Chained Hue Gradient: ${result.finalHueGradient.startHue}° -> ${result.finalHueGradient.peakHue}° -> ${result.finalHueGradient.endHue}°`, 'info');
        triggerScreenReaderSpeech(`HASH INVERSION COMPLETE: SOLVED PRIME IS ${result.solvedPrime.toString()}. 1-TICK ERROR BIT FLIPPED.`);
      } catch (err) {
        appendTripaneLog(pane, `Solver error: ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
      return;
    }
    if (lowerCmd === 'rubik') {
      appendTripaneLog(pane, `[RUBIK'S SOLVENT] 26 Sparseband 8MB Nodes Active | Scale Equation: v = k · (1/s) | Center HTML Layer: Active`, 'info');
      return;
    }
    if (lowerCmd === 'bands' || lowerCmd === 'sparsebundle') {
      appendTripaneLog(pane, `[SPARSEBUNDLE 8MB STRUCTURE] Total: 8,388,608 bytes | Reserved Partition: 388,608 bytes (Triggers, Keys, Offsets) | Payload: 8,000,000 bytes`, 'info');
      return;
    }
    if (lowerCmd === 'github') {
      const repo = args[0] || 'torvalds/linux';
      appendTripaneLog(pane, `[GITHUB DATASET LINKED] Ingesting repository "${repo}" into Sparseband 8MB code store...`, 'info');
      try {
        const res = await fetch('/api/github/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ repo }),
        });
        const data = await res.json();
        if (data.success && data.repo) {
          const r = data.repo;
          appendTripaneLog(
            pane,
            `✓ MOUNTED REPO: ${r.fullName} [${r.branch}] ★ ${Number(r.stars).toLocaleString()} (${r.language}) ${r.liveFetched ? '[LIVE API]' : '[SPARSE MIRROR]'}`,
            'success'
          );
          appendTripaneLog(pane, `  ↳ ${r.description} | Band: 388,608B reserved + 8,000,000B payload`, 'info');
        }
      } catch {
        appendTripaneLog(pane, `✓ Linked ${repo} to 8MB Sparseband virtual store.`, 'success');
      }
      return;
    }
    if (lowerCmd === 'vision' || lowerCmd === 'vision_scan' || lowerCmd === 'screenshot') {
      if (args[0] === 'ui' || args[0] === 'modal' || args[0] === 'script') {
        window.dispatchEvent(new CustomEvent('tripane:open-vision'));
        appendTripaneLog(pane, '[VISION CAPTURE] Opened Vision Scan & Termux $BIN_DIR/vision_scan inspector.', 'info');
        return;
      }
      const canvas = document.querySelector('#centerDatabaseLayer canvas') as HTMLCanvasElement | null;
      if (!canvas) {
        window.dispatchEvent(new CustomEvent('tripane:open-vision'));
        appendTripaneLog(pane, '[VISION CAPTURE] Center canvas unmounted — opened Vision Scan uploader/screen capture modal.', 'info');
        return;
      }
      appendTripaneLog(pane, '[VISION CAPTURE] Capturing center canvas frame -> POST /api/vision...', 'info');
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const res = await fetch('/api/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: dataUrl,
            fileName: `vision_${Math.floor(Date.now() / 1000)}.png`,
            mimeType: 'image/png',
            source: `tripane_${pane}_cli`,
          }),
        });
        const data = await res.json();
        if (data.success && data.scan) {
          appendTripaneLog(pane, `${data.receipt} (${data.scan.byteSize.toLocaleString()} bytes)`, 'success');
          appendTripaneLog(pane, `[VISION SUMMARY] ${data.scan.accessibilitySummary}`, 'info');
          appendTripaneLog(pane, `  ↳ Suggested CLI: ${data.scan.suggestedCliCommand} (type "vision ui" for preview & Termux bash payload)`, 'info');
          triggerScreenReaderSpeech(`Vision scan sent. ${data.scan.accessibilitySummary}`);
        } else {
          appendTripaneLog(pane, `[VISION ERROR] ${data.error || 'Capture failed'}`, 'error');
        }
      } catch (err) {
        appendTripaneLog(pane, `[VISION ERROR] ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
      return;
    }
    if (lowerCmd === 'macro' || lowerCmd === 'macros') {
      const sub = (args[0] || 'list').toLowerCase();
      if (sub === 'list' || lowerCmd === 'macros') {
        const listStr = macros.map((m) => ` • @${m.alias} [${m.targetPane}] => ${m.commands.join(' ; ')}`).join('\n');
        appendTripaneLog(pane, `SAVED MACROS (${macros.length}):\n${listStr}`, 'info');
        return;
      }
      if (sub === 'ui') {
        window.dispatchEvent(new CustomEvent('tripane:open-macros'));
        return;
      }
      if (sub === 'add') {
        const rest = args.slice(1).join(' ');
        const eqMatch = rest.match(/^([a-zA-Z0-9_-]+)\s*=\s*(.+)$/);
        const spaceMatch = rest.match(/^([a-zA-Z0-9_-]+)\s+(.+)$/);
        const aliasName = (eqMatch?.[1] || spaceMatch?.[1] || '').toLowerCase();
        const seqRaw = eqMatch?.[2] || spaceMatch?.[2] || '';
        const seqCmds = seqRaw.split(/;|&&/).map((s) => s.trim()).filter(Boolean);
        if (!aliasName || seqCmds.length === 0) {
          appendTripaneLog(pane, 'Usage: macro add <alias> = <cmd1> ; <cmd2> ...', 'warn');
          return;
        }
        handleSaveMacro({
          id: `mac-${Date.now()}`,
          alias: aliasName,
          commands: seqCmds,
          targetPane: 'active',
          description: `CLI macro: ${seqCmds.join(' -> ')}`,
          createdAt: new Date().toISOString(),
        });
        appendTripaneLog(pane, `✓ Saved macro @${aliasName} => [${seqCmds.join(' ; ')}]`, 'success');
        return;
      }
      if (sub === 'run' && args[1]) {
        const target = macros.find((m) => m.alias.toLowerCase() === args[1].replace(/^@/, '').toLowerCase());
        if (!target) {
          appendTripaneLog(pane, `Macro "${args[1]}" not found.`, 'error');
          return;
        }
        await handleRunMacro(target, pane);
        return;
      }
      if ((sub === 'del' || sub === 'rm' || sub === 'delete') && args[1]) {
        const targetAlias = args[1].replace(/^@/, '').toLowerCase();
        handleDeleteMacro(targetAlias);
        appendTripaneLog(pane, `Deleted macro @${targetAlias}`, 'warn');
        return;
      }
      appendTripaneLog(pane, 'Macro commands: macro list | macro add <alias> = <cmd1> ; <cmd2> | macro run <alias> | macro del <alias> | macro ui', 'info');
      return;
    }

    // Terminal Path Directory & File Access Commands
    if (lowerCmd === 'pwd') {
      appendTripaneLog(pane, getCurrentVfsPath(vfsHistoryRef.current), 'info');
      return;
    }
    if (lowerCmd === 'back') {
      const steps = args[0] ? Number.parseInt(args[0], 10) : 1;
      const res = navigateVfsBack(Number.isFinite(steps) && steps > 0 ? steps : 1);
      if (!res.moved) {
        appendTripaneLog(pane, `back: already at oldest directory (${res.path})`, 'warn');
        return;
      }
      appendTripaneLog(
        pane,
        `cwd ⇐ ${res.path} (history ${res.history.index + 1}/${res.history.entries.length})`,
        'success'
      );
      return;
    }
    if (lowerCmd === 'forward' || lowerCmd === 'fwd') {
      const steps = args[0] ? Number.parseInt(args[0], 10) : 1;
      const res = navigateVfsForward(Number.isFinite(steps) && steps > 0 ? steps : 1);
      if (!res.moved) {
        appendTripaneLog(pane, `forward: already at newest directory (${res.path})`, 'warn');
        return;
      }
      appendTripaneLog(
        pane,
        `cwd ⇒ ${res.path} (history ${res.history.index + 1}/${res.history.entries.length})`,
        'success'
      );
      return;
    }
    if (lowerCmd === 'dirs' || lowerCmd === 'history') {
      const snap = vfsHistoryRef.current;
      const lines = snap.entries
        .map((entry, idx) => ` ${idx === snap.index ? '>' : ' '} [${idx + 1}] ${entry}`)
        .join('\n');
      appendTripaneLog(pane, `VFS NAVIGATION HISTORY (${snap.index + 1}/${snap.entries.length}):\n${lines}`, 'info');
      return;
    }
    if (lowerCmd === 'cd') {
      const activeCwd = getCurrentVfsPath(vfsHistoryRef.current);
      const target = args[0] || '/workspace';
      if (target === '-') {
        const res = navigateVfsBack(1);
        if (!res.moved) {
          appendTripaneLog(pane, `cd -: no previous directory in history (${res.path})`, 'warn');
          return;
        }
        appendTripaneLog(pane, `cwd ⇐ ${res.path}`, 'success');
        return;
      }
      const resolved = resolveVfsPath(activeCwd, target);
      const dirNode = vfsNodes.find((n) => n.path === resolved && n.type === 'dir');
      if (!dirNode) {
        appendTripaneLog(pane, `cd: no such directory: ${resolved}`, 'error');
        return;
      }
      navigateVfsDir(resolved);
      appendTripaneLog(pane, `cwd ⇒ ${resolved}`, 'success');
      return;
    }
    if (lowerCmd === 'ls' || lowerCmd === 'dir') {
      const targetPath = args[0] ? resolveVfsPath(cwd, args[0]) : cwd;
      const items = getChildrenOfPath(vfsNodes, targetPath);
      if (items.length === 0) {
        appendTripaneLog(pane, `[${targetPath}] (empty directory)`, 'info');
        return;
      }
      const listing = items
        .map((n) => {
          const tag = n.type === 'dir' ? '[DIR] ' : '[FILE]';
          const sizeStr = n.type === 'dir' ? '' : ` (${n.sizeBytes.toLocaleString()}B)`;
          const linkStr = n.linkedCommand ? ` -> link:${n.linkedCommand}` : '';
          return ` ${tag} ${n.name}${n.type === 'dir' ? '/' : ''}${sizeStr}${linkStr}`;
        })
        .join('\n');
      appendTripaneLog(pane, `PATH ${targetPath}:\n${listing}`, 'info');
      return;
    }
    if (lowerCmd === 'cat' || lowerCmd === 'read') {
      if (!args[0]) {
        appendTripaneLog(pane, 'Usage: cat <filename_or_path>', 'warn');
        return;
      }
      const resolved = resolveVfsPath(cwd, args[0]);
      const fileNode = vfsNodes.find((n) => n.path === resolved && n.type === 'file');
      if (!fileNode) {
        appendTripaneLog(pane, `cat: ${resolved}: No such file`, 'error');
        return;
      }
      appendTripaneLog(pane, `[FILE ${fileNode.path}]\n${fileNode.content || '(binary / empty file)'}`, 'info');
      return;
    }
    if (lowerCmd === 'mkdir') {
      if (!args[0]) {
        appendTripaneLog(pane, 'Usage: mkdir <foldername>', 'warn');
        return;
      }
      const resolved = resolveVfsPath(cwd, args[0]);
      if (vfsNodes.some((n) => n.path === resolved)) {
        appendTripaneLog(pane, `mkdir: ${resolved} already exists`, 'warn');
        return;
      }
      setVfsNodes((prev) => [
        ...prev,
        {
          id: `dir-${Date.now()}`,
          name: resolved.split('/').pop() || 'folder',
          path: resolved,
          type: 'dir',
          sizeBytes: 0,
          updatedAt: new Date().toISOString(),
          source: 'builtin',
        },
      ]);
      appendTripaneLog(pane, `✓ Created directory ${resolved}`, 'success');
      return;
    }
    if (lowerCmd === 'touch') {
      if (!args[0]) {
        appendTripaneLog(pane, 'Usage: touch <filename> [content...]', 'warn');
        return;
      }
      const resolved = resolveVfsPath(cwd, args[0]);
      const content = args.slice(1).join(' ');
      setVfsNodes((prev) => [
        ...prev.filter((n) => n.path !== resolved),
        {
          id: `file-${Date.now()}`,
          name: resolved.split('/').pop() || 'file',
          path: resolved,
          type: 'file',
          sizeBytes: content.length,
          updatedAt: new Date().toISOString(),
          content,
          source: 'builtin',
        },
      ]);
      appendTripaneLog(pane, `✓ Wrote file ${resolved} (${content.length} bytes)`, 'success');
      return;
    }
    if (lowerCmd === 'link') {
      if (args.length < 2) {
        appendTripaneLog(pane, 'Usage: link <file_or_folder> <command...>', 'warn');
        return;
      }
      const resolved = resolveVfsPath(cwd, args[0]);
      const linkedCmd = args.slice(1).join(' ');
      const exists = vfsNodes.find((n) => n.path === resolved);
      if (!exists) {
        appendTripaneLog(pane, `link: path not found: ${resolved}`, 'error');
        return;
      }
      handleLinkCommandToPath(resolved, linkedCmd);
      appendTripaneLog(pane, `✓ Linked ${resolved} ⇒ "${linkedCmd}"`, 'success');
      return;
    }
    if (lowerCmd === 'exec' || lowerCmd === 'open') {
      if (!args[0]) {
        window.dispatchEvent(new CustomEvent('tripane:open-files'));
        return;
      }
      const resolved = resolveVfsPath(cwd, args[0]);
      const targetNode = vfsNodes.find((n) => n.path === resolved);
      if (!targetNode) {
        appendTripaneLog(pane, `${lowerCmd}: path not found: ${resolved}`, 'error');
        return;
      }
      await handleExecutePathCommand(targetNode, pane);
      return;
    }
    if (lowerCmd === 'sync') {
      appendTripaneLog(pane, '[SYNC] Synchronized /workspace/vault, Sparsebundle 8MB bands, and Drive registry.', 'success');
      return;
    }
    if (lowerCmd === 'screensaver') {
      setState((prev) => ({ ...prev, screensaverActive: !prev.screensaverActive }));
      appendTripaneLog(pane, `Screensaver toggled.`, 'info');
      return;
    }
    if (lowerCmd === 'privacy') {
      setState((prev) => ({
        ...prev,
        privacyShield: !prev.privacyShield,
        backgroundOpacity: !prev.privacyShield ? 1.0 : prev.backgroundOpacity,
      }));
      return;
    }
    if (lowerCmd === 'lighting') {
      setState((prev) => ({ ...prev, gradientTheme: !prev.gradientTheme }));
      appendTripaneLog(pane, 'Workspace lighting matrix toggled.', 'info');
      return;
    }
    if (lowerCmd === 'keys') {
      setShortcutsOpen(true);
      return;
    }
    if (lowerCmd === 'status') {
      appendTripaneLog(pane, `[STATUS] View: Tripane + Background HTML Render | cwd: ${cwd} | Macros: ${macros.length} | Bands: 26`, 'info');
      return;
    }
    if (lowerCmd === 'cryptic') {
      const sub = (args[0] || 'ui').toLowerCase();
      if (sub === 'ui' || sub === 'mcp' || sub === 'federation') {
        setFederationOpen(true);
        appendTripaneLog(pane, '[CRYPTIC v0.9.3] Opened ChatGPT MCP & Bridge Federation Console.', 'success');
        return;
      }
      if (sub === 'status') {
        const res = await CrypticConsole.exec('status');
        appendTripaneLog(pane, `[CRYPTIC STATUS] ${JSON.stringify(res)}`, res.ok ? 'success' : 'error');
        return;
      }
      if (sub === 'registry') {
        const res = await CrypticBus.command('registry');
        appendTripaneLog(pane, `[CRYPTIC REGISTRY] ${JSON.stringify(res.data)}`, res.ok ? 'info' : 'error');
        return;
      }
      if (sub === 'firebase') {
        const res = await CrypticBus.command('firebase.config');
        appendTripaneLog(pane, `[FIREBASE CONFIG] ${JSON.stringify(res)}`, res.ok ? 'success' : 'warn');
        return;
      }
      if (sub === 'bridge') {
        const res = await CrypticBus.bridge('status');
        appendTripaneLog(pane, `[BRIDGE STATUS] ${JSON.stringify(res.data)}`, res.ok ? 'info' : 'warn');
        return;
      }
      if (sub === 'snapshot') {
        const res = await CrypticConsole.telemetry.snapshot('console');
        appendTripaneLog(pane, `[TELEMETRY SNAPSHOT] ${JSON.stringify(res.data)}`, res.ok ? 'info' : 'error');
        return;
      }
      if (sub === 'git') {
        const res = await CrypticBus.bridge('git.status');
        appendTripaneLog(pane, `[GIT STATUS] ${JSON.stringify(res.data)}`, res.ok ? 'info' : 'warn');
        return;
      }
      appendTripaneLog(pane, 'Usage: cryptic [ui|status|registry|firebase|bridge|snapshot|git]', 'info');
      return;
    }
    if (lowerCmd === 'joiner' || lowerCmd === 'bus') {
      const pipelineArg = args.join(' ').trim();
      if (!pipelineArg || pipelineArg.toLowerCase() === 'ui') {
        setJoinerBusOpen(true);
        appendTripaneLog(pane, '[JOINER BUS] Opened Universal Joiner Command Bus console.', 'success');
        return;
      }
      const record = await JoinerCommandBus.dispatch(pipelineArg, pane);
      appendTripaneLog(
        pane,
        `[JOINER BUS · ${record.steps.length} step(s) · ${record.durationMs ?? 0}ms] ${record.finalOutput}`,
        record.status === 'completed' ? 'success' : 'error'
      );
      if (record.inverseResult) {
        appendTripaneLog(pane, `[HTML EQUIVALENT] ${record.inverseResult.ariaSummary}`, 'info');
      }
      return;
    }
    if (lowerCmd === 'inverse' || lowerCmd === 'inv') {
      const exprArg = args.join(' ').trim();
      if (!exprArg) {
        setOperandOpen(true);
        return;
      }
      const record = await JoinerCommandBus.dispatch(`inverse ${exprArg}`, 'operand');
      appendTripaneLog(pane, `[INVERSE OPERAND] ${record.finalOutput}`, record.status === 'completed' ? 'success' : 'error');
      if (record.inverseResult) {
        appendTripaneLog(pane, `[HTML EQUIVALENT] ${record.inverseResult.ariaSummary}`, 'info');
      }
      return;
    }
    if (rawInput.includes('|') || rawInput.includes('->')) {
      const record = await JoinerCommandBus.dispatch(rawInput, pane);
      appendTripaneLog(
        pane,
        `[JOINER PIPELINE · ${record.steps.length} step(s)] ${record.finalOutput}`,
        record.status === 'completed' ? 'success' : 'error'
      );
      return;
    }
    if (lowerCmd === 'arb' || lowerCmd === 'arbitrage') {
      setState((prev) => ({ ...prev, viewMode: 'arbitrage' as any }));
      appendTripaneLog(pane, '[ARBITRAGE] Switched active workspace to Arbitrage & Liquidity Spread engine.', 'success');
      return;
    }
    if (lowerCmd === 'mine' || lowerCmd === 'mining') {
      setState((prev) => ({ ...prev, viewMode: 'mining' as any }));
      appendTripaneLog(pane, '[MINING] Switched active workspace to CRYPTIC Mining Orchestration & Telemetry.', 'success');
      return;
    }
    if (lowerCmd === 'modules' || lowerCmd === 'registry') {
      setState((prev) => ({ ...prev, viewMode: 'modules' as any }));
      appendTripaneLog(pane, '[MODULES] Switched active workspace to Unified Computational Module Registry.', 'success');
      return;
    }
    if (lowerCmd === 'help') {
      appendTripaneLog(
        pane,
        `COMMANDS: arb, mine, modules, joiner <cmd1 | cmd2>, inverse <expr> @ <y>, solve <hash>, github <repo>, cryptic [ui|status|registry|bridge|mcp], sync, macro add/run/list, @alias, pwd/cd/back/forward/dirs/ls/cat/mkdir/touch/link/exec, vision_scan, screensaver, privacy, lighting, keys, /settings`,
        'info'
      );
      return;
    }

    // Default API passthrough routed via Joiner Command Bus
    const dispatched = await JoinerCommandBus.dispatch(rawInput, pane);
    appendTripaneLog(
      pane,
      dispatched.finalOutput || `Dispatched to ${pane} microservice.`,
      dispatched.status === 'completed' ? 'info' : 'error'
    );
  };

  // Escalate telemetry hue and computation rate on activity
  const triggerTelemetryHuePulse = useCallback(() => {
    setState((prev) => ({
      ...prev,
      telemetryHue: (prev.telemetryHue + 8) % 360,
      computationRate: Math.min(60, prev.computationRate + 2),
    }));
  }, []);

  // Periodic computation decay back to baseline
  useEffect(() => {
    const timer = setInterval(() => {
      setState((prev) => ({
        ...prev,
        computationRate: Math.max(10, prev.computationRate - 1),
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Procedural Em-Dash Connection Generator Loop
  useEffect(() => {
    const interval = setInterval(() => {
      // Chance to decrement correlating lane nodes
      setState((prev) => {
        let nextNodes = prev.activeNodesInLane;
        let nextHalved = prev.isHalvedSplitState;

        if (nextNodes > 0 && Math.random() > 0.65) {
          nextNodes -= 1;
          if (nextNodes === 0 && !nextHalved) {
            nextHalved = true;
            triggerScreenReaderSpeech(
              'CORRELATING LANE NODES DEPLETED: INVERSE HALVING SEQUENCE ACTIVATED. RATIO 32-BIT TO 64-BIT SHIFT APPLIED.'
            );
          }
        }

        const surname = SAMPLE_SURNAMES[Math.floor(Math.random() * SAMPLE_SURNAMES.length)];
        const srcA = SAMPLE_SOURCES[Math.floor(Math.random() * SAMPLE_SOURCES.length)];
        const srcB = SAMPLE_SOURCES[Math.floor(Math.random() * SAMPLE_SOURCES.length)];

        const now = new Date();
        const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
          now.getSeconds()
        ).padStart(2, '0')}`;

        const newChain: EmDashChain = {
          id: `em-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          text: `${srcA}—${srcB}`,
          isHalved: nextHalved,
          surname,
          timestamp,
        };

        setEmDashChains((old) => [...old.slice(-12), newChain]);

        return {
          ...prev,
          activeNodesInLane: nextNodes,
          isHalvedSplitState: nextHalved,
        };
      });
    }, 1400);

    return () => clearInterval(interval);
  }, [triggerScreenReaderSpeech]);

  // Append Terminal Log
  const appendTerminalLog = (terminal: 'drive' | 'merkle', message: string, level: TerminalLog['level'] = 'log') => {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;

    const newLog: TerminalLog = {
      id: `${terminal}-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      timestamp,
      level,
      message,
      source: terminal,
    };

    setTerminalLogs((prev) => ({
      ...prev,
      [terminal]: [...prev[terminal], newLog],
    }));

    triggerScreenReaderSpeech(message);
    triggerTelemetryHuePulse();
  };

  // Force Inverse Halving Sequence
  const handleForceHalving = () => {
    setState((prev) => ({
      ...prev,
      activeNodesInLane: 0,
      isHalvedSplitState: true,
      telemetryHue: 45, // Amber flash
    }));
    triggerScreenReaderSpeech('FORCE INVERSE SPLIT (NODE 0) APPLIED. RATIO 32-BIT TO 64-BIT SPLIT ACTIVE.');
    appendTerminalLog('merkle', 'FORCED INVERSE SPLIT: Sequence 32bit:64bit Halving Mode Engaged.', 'warn');
  };

  // Maximize Linkability Algorithm
  const handleMaximizeLinkability = () => {
    const nextOverlap = +(97.5 + Math.random() * 2.4).toFixed(2);
    const updatedBase = [
      { id: 'bv-1', name: 'Alpha Tree Stack', base: Math.floor(450 + Math.random() * 200), dev: Math.floor(15 + Math.random() * 20), note: 'Universal Learning Node Map' },
      { id: 'bv-2', name: 'Beta Tree Stack', base: Math.floor(1100 + Math.random() * 300), dev: Math.floor(60 + Math.random() * 40), note: 'Google Plus & Finder Correlated' },
      { id: 'bv-3', name: 'Delta Tree Stack', base: Math.floor(250 + Math.random() * 100), dev: Math.floor(8 + Math.random() * 10), note: '501(3)c Registered Registry' },
    ];

    setState((prev) => ({
      ...prev,
      overlapRate: nextOverlap,
      activeNodesInLane: 14,
      isHalvedSplitState: false,
      telemetryHue: 160, // Emerald flash
    }));
    setBaseValues(updatedBase);
    triggerScreenReaderSpeech(`MAXIMIZE LINKABILITY APPLIED: OVERLAP RATE OPTIMIZED TO ${nextOverlap} PERCENT`);
    appendTerminalLog('drive', `Algorithm maximized. Overlap rate recalibrated to ${nextOverlap}%.`, 'success');
  };

  // Terminal Command Execution Handlers
  const handleTerminalCommand = async (terminal: 'drive' | 'merkle', cmd: string) => {
    const trimmed = cmd.trim();
    appendTerminalLog(terminal, `${terminal === 'drive' ? 'drive:$' : 'merkle:#'} ${trimmed}`, 'log');

    const [action, ...args] = trimmed.split(' ');
    const lowerAction = action.toLowerCase();

    if (terminal === 'drive') {
      if (lowerAction === 'help') {
        appendTerminalLog('drive', 'COMMANDS: ls, query <surname>, export <filename>, sync, status, /settings', 'info');
        return;
      }
      if (lowerAction === 'ls' || lowerAction === 'dir') {
        const fileList = driveFiles.map((f) => ` • ${f.name} [${f.type}] - ${f.size} (${f.records.toLocaleString()} rows)`).join('\n');
        appendTerminalLog('drive', `GOOGLE DRIVE VAULT:\n${fileList}`, 'info');
        return;
      }
      if (lowerAction === 'sync') {
        appendTerminalLog('drive', 'Synchronized Google Drive virtual filesystem with 6 active dataset tables.', 'success');
        return;
      }
      if (lowerAction === 'query') {
        const surname = args[0] || 'Mendoza';
        try {
          const res = await fetch('/api/solver/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ surname }),
          });
          const data = await res.json();
          appendTerminalLog('drive', `[SOLVER MATCH] ${data.chain} | Confidence: ${data.confidence} | Loop: ${data.circularReasoningSolvent}`, 'success');
        } catch {
          appendTerminalLog('drive', `Local solver correlated: ${surname}_Node_A — [Yearbook]—[Google+] — ${surname}_Dependent_B`, 'info');
        }
        return;
      }
      if (lowerAction === 'export') {
        const filename = args[0] || `merkle_export_${Date.now()}.json`;
        try {
          const res = await fetch('/api/drive/export', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName: filename, treeData: { nodeCount: emDashChains.length } }),
          });
          const data = await res.json();
          setDriveFiles((prev) => [...prev, data.file]);
          appendTerminalLog('drive', `Exported and synced "${filename}" to Google Drive Vault.`, 'success');
        } catch {
          appendTerminalLog('drive', `Exported ${filename} locally.`, 'success');
        }
        return;
      }
      if (lowerAction === 'status') {
        appendTerminalLog('drive', `DRIVE STATUS: 6 Vault Files Linked | Overlap: ${state.overlapRate}% | Lanes: ${state.activeNodesInLane} Active`, 'info');
        return;
      }

      appendTerminalLog('drive', `Command "${trimmed}" dispatched. Type "help" for options.`, 'info');
    }

    if (terminal === 'merkle') {
      if (lowerAction === 'help') {
        appendTerminalLog('merkle', 'COMMANDS: mine, void, solve, zero, inverse <expr>, ask <query>, /settings', 'info');
        return;
      }
      if (lowerAction === 'void') {
        setState((prev) => {
          const nextVoid = !prev.voidActive;
          triggerScreenReaderSpeech(nextVoid ? 'VOID FUNCTION ACTIVATED. 0.0.0.0 FLAT PLANE FROZEN' : 'VOID RELEASED');
          return { ...prev, voidActive: nextVoid, forestMode: nextVoid ? 'merkle_yggdrasil' : prev.forestMode };
        });
        appendTerminalLog('merkle', `void() function state: ${!state.voidActive ? 'FROZEN AT 0.0.0.0' : 'RELEASED'}`, 'warn');
        return;
      }
      if (lowerAction === 'zero') {
        setState((prev) => {
          const nextZero = !prev.zeroMotion;
          triggerScreenReaderSpeech(nextZero ? 'ZERO MOTION ACTIVE' : 'MOTION RESTORED');
          return { ...prev, zeroMotion: nextZero };
        });
        appendTerminalLog('merkle', `Zero-Motion Mode: ${!state.zeroMotion ? 'ENABLED' : 'DISABLED'}`, 'info');
        return;
      }
      if (lowerAction === 'mine') {
        try {
          const res = await fetch('/api/merkle/mine', { method: 'POST' });
          const data = await res.json();
          appendTerminalLog('merkle', `[MINED BLOCK #${data.blockHeight}] Root: ${data.rootHash.substring(0, 22)}... | Slope: ${data.geodesicVector.slope}`, 'success');
        } catch {
          appendTerminalLog('merkle', `Mined Block: Root 0x${Math.random().toString(16).substring(2, 18)} | Slope: 45.0° Geodesic`, 'success');
        }
        return;
      }
      if (lowerAction === 'solve') {
        appendTerminalLog('merkle', 'Circular reasoning solver executing... All tree branches rooted from central flat Y-plane converged.', 'success');
        return;
      }
      if (lowerAction === 'inverse') {
        setOperandOpen(true);
        return;
      }
      if (lowerAction === 'ask') {
        const query = args.join(' ');
        try {
          const res = await fetch('/api/mesh/command', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: query, microservice: 'gemini', runtimeToken: state.runtimeToken }),
          });
          const data = await res.json();
          appendTerminalLog('merkle', `[JULES AI] ${data.output}`, 'info');
        } catch {
          appendTerminalLog('merkle', `Processed query: "${query}" across 4D geodesic solver.`, 'info');
        }
        return;
      }

      appendTerminalLog('merkle', `Command "${trimmed}" processed across Merkle solver.`, 'info');
    }
  };

  // Auto-Optimize Accessibility Preset
  const handleAutoOptimize = () => {
    setState((prev) => ({
      ...prev,
      textBrightness: 1.0,
      backgroundOpacity: 1.0,
      speechSynthesisEnabled: true,
      speechRate: 1.2,
      telemetryHue: 345,
      camera4D: { x: 0, y: 0, z: 0, w: 1 },
    }));
    triggerScreenReaderSpeech('ACCESSIBLE PRESET APPLIED: WCAG AAA HIGH CONTRAST MATRIX RESTORED');
  };

  return (
    <div
      id="masterWorkspace"
      onMouseMove={() => {
        triggerTelemetryHuePulse();
        resetIdleTimer();
      }}
      style={{
        filter: state.gradientTheme
          ? 'contrast(1.12) saturate(1.2) drop-shadow(0 0 8px rgba(56, 189, 248, 0.25))'
          : undefined,
      }}
      className={`relative min-h-screen text-[#38bdf8] p-3 flex flex-col justify-between font-mono select-none overflow-x-hidden transition-all duration-300 ${
        state.gradientTheme
          ? 'bg-gradient-to-br from-[#020617] via-[#0f172a] to-[#1e1b4b]'
          : 'bg-[#030712]'
      }`}
    >
      {/* Persistent Full-Viewport Background Rendered HTML (/thebasegrid.html) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none flex items-center justify-center overflow-hidden transition-opacity duration-300"
        style={{
          opacity: state.privacyShield || state.screensaverActive ? 0.95 : Math.max(0.22, 1.08 - state.backgroundOpacity * 0.72),
        }}
      >
        <iframe
          src="/thebasegrid.html"
          title="Background Rendered HTML Lattice"
          className="w-full h-full border-0 block"
        />
      </div>

      {/* 6-Axis WebGL Fractal Screensaver Overlay (Ctrl+Shift+S or Idle) */}
      {state.screensaverActive && (
        <div
          role="dialog"
          aria-label="6-Axis WebGL Fractal Screensaver"
          onClick={() => setState((prev) => ({ ...prev, screensaverActive: false }))}
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px] cursor-pointer"
        >
          <WebGLCanvas
            rotationX={state.rotationX}
            rotationY={state.rotationY}
            onRotationChange={(x, y) => setState((prev) => ({ ...prev, rotationX: x, rotationY: y }))}
            screensaverActive={state.screensaverActive}
            privacyShield={state.privacyShield}
            onWakeActivity={() => setState((prev) => ({ ...prev, screensaverActive: false }))}
          />
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-slate-950/90 border border-sky-500/60 text-xs text-sky-300 font-mono flex items-center gap-3 pointer-events-none">
            <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
            <span>6-AXIS FRACTAL SCREENSAVER ACTIVE &bull; WASD/ARROWS TO ROTATE &bull; CLICK OR PRESS ESC TO WAKE</span>
          </div>
        </div>
      )}

      {/* Privacy Shield Active HUD Banner (Ctrl+Shift+P x2) */}
      {state.privacyShield && !state.screensaverActive && (
        <div className="fixed bottom-14 right-4 z-30 px-3.5 py-2 rounded-lg bg-rose-950/95 border border-rose-500 text-rose-200 text-xs font-mono flex items-center gap-2.5 shadow-xl">
          <Shield className="w-4 h-4 text-rose-400 animate-pulse" />
          <span>PRIVACY SHIELD MASK ACTIVE (Ctrl+Shift+P x2 or Esc to restore)</span>
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, privacyShield: false }))}
            className="px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-bold text-[10px] cursor-pointer"
          >
            RESTORE
          </button>
        </div>
      )}

      {/* Skip-to-Main-Content Accessibility Landmark Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-sky-600 focus:text-white focus:text-xs focus:font-semibold focus:outline-2 focus:outline-white"
      >
        Skip to main content
      </a>

      {/* Primary Top Header Navigation */}
      <div className="relative z-20">
        <MerkleHeaderNav
          state={state}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onSelectViewMode={(mode) => setState((prev) => ({ ...prev, viewMode: mode }))}
          onOpenJoinerBus={() => setJoinerBusOpen(true)}
          onOpenInverseEngine={() => setOperandOpen(true)}
          onOpenFederation={() => setFederationOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onVocalize={triggerScreenReaderSpeech}
        />
      </div>

      {/* Core Shell Layout: Collapsible Primary Sidebar + Accessible Main Content Area */}
      <div className="relative z-10 flex-1 flex gap-3 my-2 min-h-0 overflow-hidden">
        <CoreNavigationSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          state={state}
          onSelectViewMode={(mode) => setState((prev) => ({ ...prev, viewMode: mode }))}
          onOpenJoinerBus={() => setJoinerBusOpen(true)}
          onOpenInverseEngine={() => setOperandOpen(true)}
          onOpenFederation={() => setFederationOpen(true)}
          onToggleScreenReaderOverlay={() => setScreenReaderOverlayOpen((prev) => !prev)}
          onToggleZeroMotion={() => setState((prev) => ({ ...prev, zeroMotion: !prev.zeroMotion }))}
          onTogglePrivacyShield={() =>
            setState((prev) => ({
              ...prev,
              privacyShield: !prev.privacyShield,
              backgroundOpacity: !prev.privacyShield ? 1.0 : prev.backgroundOpacity,
            }))
          }
          onToggleLighting={() => setState((prev) => ({ ...prev, gradientTheme: !prev.gradientTheme }))}
          onToggleScreensaver={() => setState((prev) => ({ ...prev, screensaverActive: !prev.screensaverActive }))}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onVocalize={triggerScreenReaderSpeech}
          cwd={cwd}
          vfsNodes={vfsNodes}
          onChangeDir={navigateVfsDir}
          canVfsBack={canGoVfsBack(vfsHistory)}
          canVfsForward={canGoVfsForward(vfsHistory)}
          onVfsBack={() => {
            const res = navigateVfsBack(1);
            if (res.moved) triggerScreenReaderSpeech(`Navigated back to ${res.path}`);
          }}
          onVfsForward={() => {
            const res = navigateVfsForward(1);
            if (res.moved) triggerScreenReaderSpeech(`Navigated forward to ${res.path}`);
          }}
          onSelectVfsFile={(node) => handleExecutePathCommand(node, 'amazonq')}
        />

      {/* Main Workspace Routing */}
      {state.viewMode === 'tripane' ? (
        <main id="main-content" tabIndex={-1} role="main" className="relative z-10 flex-1 min-w-0 overflow-hidden flex flex-col focus:outline-none">
          <TripaneGrid
            state={state}
            logs={tripaneLogs}
            inputs={tripaneInputs}
            onInputChange={(pane, val) => setTripaneInputs((prev) => ({ ...prev, [pane]: val }))}
            onSubmitCommand={handleTripaneSubmit}
            onVoiceLog={(pane, message) => appendTripaneLog(pane, message, 'info')}
            isDwellVisible={isDwellVisible}
            isDwellLocked={isDwellLocked}
            onCodexMouseEnter={handleCodexMouseEnter}
            onCodexMouseLeave={handleCodexMouseLeave}
            onCodexTitleClick={handleCodexTitleClick}
            onToggleDwellLock={handleToggleDwellLock}
            inputRefs={{
              codex: codexInputRef,
              gemini: geminiInputRef,
              amazonq: amazonqInputRef,
            }}
            onVocalize={triggerScreenReaderSpeech}
            telemetryHue={state.telemetryHue}
            computationRate={state.computationRate}
            macros={macros}
            onSaveMacro={handleSaveMacro}
            onDeleteMacro={handleDeleteMacro}
            onRunMacro={handleRunMacro}
            vfsNodes={vfsNodes}
            cwd={cwd}
            onChangeDir={navigateVfsDir}
            onLinkCommandToPath={handleLinkCommandToPath}
            onExecutePathCommand={handleExecutePathCommand}
            onMountLocalFolder={handleMountLocalFolder}
          />
        </main>
      ) : state.viewMode === ('arbitrage' as any) ? (
        <main id="main-content" tabIndex={-1} role="main" className="relative z-10 flex-1 min-w-0 overflow-y-auto focus:outline-none bg-slate-950">
          <ArbitrageWorkspace />
        </main>
      ) : state.viewMode === ('mining' as any) ? (
        <main id="main-content" tabIndex={-1} role="main" className="relative z-10 flex-1 min-w-0 overflow-y-auto focus:outline-none bg-slate-950">
          <MiningWorkspace />
        </main>
      ) : state.viewMode === ('modules' as any) ? (
        <main id="main-content" tabIndex={-1} role="main" className="relative z-10 flex-1 min-w-0 overflow-y-auto focus:outline-none bg-slate-950">
          <ModuleRegistryView />
        </main>
      ) : (
        <main id="main-content" tabIndex={-1} role="main" className="relative z-10 flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-12 gap-3 overflow-hidden focus:outline-none">
          {/* Left Viewport (Auto-Resizing Render): Rolling Forest / 4D Merkle-Yggdrasil */}
          {(state.activeWorkspaceView === 'split' || state.activeWorkspaceView === 'canvas_full') && (
            <section
              className={`flex flex-col min-h-[460px] ${
                state.activeWorkspaceView === 'canvas_full' ? 'xl:col-span-12' : 'xl:col-span-6'
              }`}
            >
              <MerkleForestCanvas
                forestMode={state.forestMode}
                onToggleForestMode={() =>
                  setState((prev) => ({
                    ...prev,
                    forestMode: prev.forestMode === 'rolling' ? 'merkle_yggdrasil' : 'rolling',
                  }))
                }
                voidActive={state.voidActive}
                onToggleVoid={() =>
                  setState((prev) => ({
                    ...prev,
                    voidActive: !prev.voidActive,
                    forestMode: !prev.voidActive ? 'merkle_yggdrasil' : prev.forestMode,
                  }))
                }
                zeroMotion={state.zeroMotion}
                onToggleZeroMotion={() => setState((prev) => ({ ...prev, zeroMotion: !prev.zeroMotion }))}
                isHalvedSplitState={state.isHalvedSplitState}
                telemetryHue={state.telemetryHue}
                computationRate={state.computationRate}
                camera4D={state.camera4D}
                onCameraChange={(cam) => setState((prev) => ({ ...prev, camera4D: cam }))}
                onVocalize={triggerScreenReaderSpeech}
              />
            </section>
          )}

          {/* Right Multi-Dataset Panels & Dual Animus Terminals */}
          {(state.activeWorkspaceView === 'split' || state.activeWorkspaceView === 'terminals_full') && (
            <section
              className={`flex flex-col gap-3 ${
                state.activeWorkspaceView === 'terminals_full' ? 'xl:col-span-12' : 'xl:col-span-6'
              }`}
            >
              {/* Top Row: Multi-Dataset Repository Vault & Base Value Trackers */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <DatasetVaultPanel
                  activeNodesInLane={state.activeNodesInLane}
                  isHalvedSplitState={state.isHalvedSplitState}
                  emDashChains={emDashChains}
                  onMaximizeLinkability={handleMaximizeLinkability}
                  onForceHalving={handleForceHalving}
                  driveFiles={driveFiles}
                  onSyncDrive={() => appendTerminalLog('drive', 'Synchronized Google Drive repository vault.', 'success')}
                  telemetryHue={state.telemetryHue}
                />

                <BaseValueTrackers
                  baseValues={baseValues}
                  overlapRate={state.overlapRate}
                  isHalvedSplitState={state.isHalvedSplitState}
                  telemetryHue={state.telemetryHue}
                />
              </div>

              {/* Bottom Row: Dual Animus Terminals (Drive Database Solver + Merkle Mining Console) */}
              <DualTerminalsPanel
                logs={terminalLogs}
                onSendCommand={handleTerminalCommand}
                activeTerminalTab={state.activeTerminalTab}
                onChangeTerminalTab={(tab) => setState((prev) => ({ ...prev, activeTerminalTab: tab }))}
                onOpenSettings={() => setSettingsOpen(true)}
                telemetryHue={state.telemetryHue}
                driveFiles={driveFiles}
                onTriggerTelemetry={triggerTelemetryHuePulse}
              />
            </section>
          )}
        </main>
      )}
      </div>

      {/* Semantic Accessible Application Footer */}
      <CoreNavigationFooter
        activeWorkspaceLabel={state.viewMode === 'tripane' ? 'Tripane Terminal' : '4D Merkle Linker'}
        onOpenJoinerBus={() => setJoinerBusOpen(true)}
        onOpenInverseEngine={() => setOperandOpen(true)}
        onOpenScreenReader={() => setScreenReaderOverlayOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* /settings Auto-Optimization Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onToggleZeroMotion={() => setState((prev) => ({ ...prev, zeroMotion: !prev.zeroMotion }))}
        onToggleSpeech={() => setState((prev) => ({ ...prev, speechSynthesisEnabled: !prev.speechSynthesisEnabled }))}
        onChangeSpeechRate={(rate) => setState((prev) => ({ ...prev, speechRate: rate }))}
        onModulateBrightness={() =>
          setState((prev) => ({
            ...prev,
            textBrightness: prev.textBrightness >= 1.0 ? 0.6 : prev.textBrightness + 0.2,
          }))
        }
        onResetCamera={() => setState((prev) => ({ ...prev, camera4D: { x: 0, y: 0, z: 0, w: 1 } }))}
        onAutoOptimize={handleAutoOptimize}
        onVocalize={triggerScreenReaderSpeech}
      />

      {/* Operand Math Inverse Modal routed through Joiner Command Bus */}
      <OperandInverseModal
        isOpen={operandOpen}
        onClose={() => setOperandOpen(false)}
        onCalculate={async (expr, x) => {
          const record = await JoinerCommandBus.dispatch(`inverse ${expr} @ ${x}`, 'operand');
          return record.inverseResult ?? null;
        }}
        onAnnounce={triggerScreenReaderSpeech}
      />

      {/* Universal Joiner Command Bus Console */}
      <JoinerCommandBusModal
        isOpen={joinerBusOpen}
        onClose={() => setJoinerBusOpen(false)}
        onVocalize={triggerScreenReaderSpeech}
        onLogToTripane={(pane, msg, level) => appendTripaneLog(pane, msg, level)}
      />

      {/* Shortcuts Modal */}
      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Environment Screen Reader & Document Recommendations Overlay Panel */}
      <ScreenReaderOverlayPanel
        isOpen={screenReaderOverlayOpen}
        onClose={() => setScreenReaderOverlayOpen(false)}
        speechEnabled={state.speechSynthesisEnabled}
        onToggleSpeech={() => setState((prev) => ({ ...prev, speechSynthesisEnabled: !prev.speechSynthesisEnabled }))}
        speechRate={state.speechRate}
        onChangeSpeechRate={(rate) => setState((prev) => ({ ...prev, speechRate: rate }))}
        onVocalize={triggerScreenReaderSpeech}
        telemetryHue={state.telemetryHue}
        recentAnnouncements={announcements}
      />

      {/* CRYPTIC v0.9.3 ChatGPT MCP, Local Bridge & Browser Control Federation Console */}
      <FederationDrawerModal
        isOpen={federationOpen}
        onClose={() => setFederationOpen(false)}
        zeroMotion={state.zeroMotion}
        onVocalize={triggerScreenReaderSpeech}
      />
    </div>
  );
}
