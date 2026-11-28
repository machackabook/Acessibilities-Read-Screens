/**
 * =============================================================================
 * MODULE: Tripane Macro System & Virtual Directory File Access Linker
 * SPECIFICATION: AE.TRIPANE.MACRO_VFS.V1
 *
 * Features:
 * 1. Saved Command Sequence Macros (e.g., 'sync' -> 'solve') with custom aliases
 * 2. Hierarchical Terminal Path Directory (/workspace/vault, /repos, /cache, etc.)
 * 3. Bidirectional File/Folder <-> Command Linking for quick CLI execution
 * 4. Local Host Directory Ingestion support via File System Access / webkitdirectory
 * =============================================================================
 */

export type MacroTargetPane = 'active' | 'codex' | 'gemini' | 'amazonq';

export interface TerminalMacro {
  id: string;
  alias: string;
  commands: string[];
  targetPane: MacroTargetPane;
  description: string;
  createdAt: string;
}

export interface VfsNode {
  id: string;
  name: string;
  path: string;
  type: 'dir' | 'file';
  sizeBytes: number;
  updatedAt: string;
  content?: string;
  linkedCommand?: string;
  source?: 'builtin' | 'drive' | 'sparsebundle' | 'local_fs' | 'vision_cache' | 'macro';
}

const MACRO_STORAGE_KEY = 'ae_tripane_macros_v1';
const VFS_STORAGE_KEY = 'ae_tripane_vfs_v1';

export const DEFAULT_MACROS: TerminalMacro[] = [
  {
    id: 'mac-syncsolve',
    alias: 'syncsolve',
    commands: ['sync', 'solve 0x742c54f0a91e3886'],
    targetPane: 'active',
    description: 'Synchronizes repository datasets then executes hash inversion solver',
    createdAt: '2026-11-13T06:00:00Z',
  },
  {
    id: 'mac-repoverify',
    alias: 'repoverify',
    commands: ['cd /workspace/repos', 'github torvalds/linux', 'solve 388608'],
    targetPane: 'active',
    description: 'Navigates to repos folder, links Linux kernel dataset, and solves reserved partition prime',
    createdAt: '2026-11-13T06:05:00Z',
  },
  {
    id: 'mac-scanpath',
    alias: 'scanpath',
    commands: ['pwd', 'ls', 'vision_scan'],
    targetPane: 'active',
    description: 'Prints active path directory, lists accessible files, and runs vision capture scan',
    createdAt: '2026-11-13T06:10:00Z',
  },
];

export const DEFAULT_VFS_NODES: VfsNode[] = [
  {
    id: 'dir-root',
    name: '/',
    path: '/',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    source: 'builtin',
  },
  {
    id: 'dir-workspace',
    name: 'workspace',
    path: '/workspace',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    source: 'builtin',
  },
  {
    id: 'dir-vault',
    name: 'vault',
    path: '/workspace/vault',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'sync',
    source: 'drive',
  },
  {
    id: 'file-vault-manifest',
    name: 'dataset_manifest.json',
    path: '/workspace/vault/dataset_manifest.json',
    type: 'file',
    sizeBytes: 2480,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'sync',
    source: 'drive',
    content: JSON.stringify(
      {
        schema: 'AE.SL6.DUALTRACE.4P',
        datasets: [
          'yearbooks_matriculations_1940_1990.parquet',
          'health_records_sanitized_lineage.sqlite',
          'google_person_finder_disaster_profiles.json',
          'google_plus_social_graph_vectors.bin',
          'irs_dependent_disclosures_filings.csv',
          '501c3_family_association_memberships.xml',
        ],
        overlapRateTarget: '98.12%',
      },
      null,
      2
    ),
  },
  {
    id: 'file-vault-readme',
    name: 'solve_targets.txt',
    path: '/workspace/vault/solve_targets.txt',
    type: 'file',
    sizeBytes: 512,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'solve 0x742c54f0a91e3886',
    source: 'drive',
    content: '0x742c54f0a91e3886\n0x0005edc0\n388608\n',
  },
  {
    id: 'dir-sparsebundle',
    name: 'sparsebundle',
    path: '/workspace/sparsebundle',
    type: 'dir',
    sizeBytes: 8388608,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'sparsebundle',
    source: 'sparsebundle',
  },
  {
    id: 'file-sb-schema',
    name: '388608_reserved_triggers.schema',
    path: '/workspace/sparsebundle/388608_reserved_triggers.schema',
    type: 'file',
    sizeBytes: 388608,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'solve 388608',
    source: 'sparsebundle',
    content:
      'BAND_CAPACITY=8388608\nRESERVED_PARTITION=388608\nPAYLOAD_ALLOC=8000000\nSOLVER_DIVISOR_OFFSET=num/(num-3)\nBIT_FLIP_ERROR_TICK=1\n',
  },
  {
    id: 'file-sb-band01',
    name: 'band_01.8mb.json',
    path: '/workspace/sparsebundle/band_01.8mb.json',
    type: 'file',
    sizeBytes: 8388608,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'rubik',
    source: 'sparsebundle',
    content: '{"bandId":"band-8mb-01","face":"FRONT","coords":[-1,-1,-1],"nacSignature":"NAC_KEY_0x000000"}',
  },
  {
    id: 'dir-repos',
    name: 'repos',
    path: '/workspace/repos',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'github torvalds/linux',
    source: 'builtin',
  },
  {
    id: 'file-repo-linux',
    name: 'torvalds_linux.repo',
    path: '/workspace/repos/torvalds_linux.repo',
    type: 'file',
    sizeBytes: 1024,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'github torvalds/linux',
    source: 'builtin',
    content: 'repo=torvalds/linux\nbranch=master\ntarget_band=band-8mb-02\n',
  },
  {
    id: 'file-repo-react',
    name: 'facebook_react.repo',
    path: '/workspace/repos/facebook_react.repo',
    type: 'file',
    sizeBytes: 1024,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'github facebook/react',
    source: 'builtin',
    content: 'repo=facebook/react\nbranch=main\ntarget_band=band-8mb-03\n',
  },
  {
    id: 'dir-cache',
    name: 'cache',
    path: '/workspace/cache',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'vision_scan',
    source: 'vision_cache',
  },
  {
    id: 'file-vision-script',
    name: 'vision_scan.sh',
    path: '/workspace/cache/vision_scan.sh',
    type: 'file',
    sizeBytes: 420,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'vision_scan',
    source: 'vision_cache',
    content:
      '#!/usr/bin/env bash\nIMG="$HOME/Æ/cache/vision_$(date +%s).png"\ntermux-screenshot -o "$IMG"\ncurl -X POST http://localhost:3000/api/vision -F "image=@$IMG"\necho "[✓] Vision scan sent"\n',
  },
  {
    id: 'dir-macros',
    name: 'macros',
    path: '/workspace/macros',
    type: 'dir',
    sizeBytes: 0,
    updatedAt: '2026-11-13T06:00:00Z',
    linkedCommand: 'macro list',
    source: 'macro',
  },
];

export function loadMacros(): TerminalMacro[] {
  if (typeof window === 'undefined') return DEFAULT_MACROS;
  try {
    const raw = window.localStorage.getItem(MACRO_STORAGE_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MACROS;
  } catch {
    return DEFAULT_MACROS;
  }
}

export function saveMacros(macros: TerminalMacro[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MACRO_STORAGE_KEY, JSON.stringify(macros));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadVfsNodes(): VfsNode[] {
  if (typeof window === 'undefined') return DEFAULT_VFS_NODES;
  try {
    const raw = window.localStorage.getItem(VFS_STORAGE_KEY);
    if (!raw) return DEFAULT_VFS_NODES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_VFS_NODES;
  } catch {
    return DEFAULT_VFS_NODES;
  }
}

export function saveVfsNodes(nodes: VfsNode[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(nodes));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Normalizes and resolves relative or absolute POSIX paths.
 */
export function resolveVfsPath(cwd: string, target: string): string {
  const cleanTarget = target.trim().replace(/^~\/Æ\/cache/i, '/workspace/cache').replace(/^~$/i, '/workspace');
  if (!cleanTarget || cleanTarget === '.') return cwd;

  const isAbs = cleanTarget.startsWith('/');
  const parts = (isAbs ? cleanTarget : `${cwd}/${cleanTarget}`).split('/').filter(Boolean);
  const stack: string[] = [];

  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }

  return '/' + stack.join('/');
}

export function getParentPath(path: string): string {
  if (path === '/') return '/';
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return '/' + parts.join('/');
}

export function getChildrenOfPath(nodes: VfsNode[], dirPath: string): VfsNode[] {
  const normalized = dirPath === '/' ? '/' : dirPath.replace(/\/+$/, '');
  return nodes
    .filter((n) => n.path !== normalized && getParentPath(n.path) === normalized)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

/**
 * Virtual File System Navigation History Stack (Back / Forward Traversal)
 */
export interface VfsNavigationHistory {
  entries: string[];
  index: number;
}

function normalizeHistoryPath(path: string): string {
  const trimmed = (path || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  return '/' + trimmed.split('/').filter(Boolean).join('/');
}

export function createVfsHistory(initialPath = '/workspace/vault'): VfsNavigationHistory {
  return {
    entries: [normalizeHistoryPath(initialPath)],
    index: 0,
  };
}

export function getCurrentVfsPath(history: VfsNavigationHistory): string {
  return history.entries[history.index] ?? '/workspace/vault';
}

export function canGoVfsBack(history: VfsNavigationHistory): boolean {
  return history.index > 0;
}

export function canGoVfsForward(history: VfsNavigationHistory): boolean {
  return history.index < history.entries.length - 1;
}

export function pushVfsHistory(
  history: VfsNavigationHistory,
  nextPath: string,
  maxEntries = 50
): VfsNavigationHistory {
  const normalized = normalizeHistoryPath(nextPath);
  const current = getCurrentVfsPath(history);
  if (normalized === current) {
    return history;
  }

  // Drop forward branch when navigating to a new directory
  const nextEntries = [...history.entries.slice(0, history.index + 1), normalized];
  const bounded =
    nextEntries.length > maxEntries
      ? nextEntries.slice(nextEntries.length - maxEntries)
      : nextEntries;

  return {
    entries: bounded,
    index: bounded.length - 1,
  };
}

export function stepVfsBack(
  history: VfsNavigationHistory,
  steps = 1
): { history: VfsNavigationHistory; moved: boolean; path: string } {
  const count = Number.isInteger(steps) && steps > 0 ? steps : 1;
  if (history.index <= 0) {
    return { history, moved: false, path: getCurrentVfsPath(history) };
  }
  const nextIndex = Math.max(0, history.index - count);
  const nextHistory: VfsNavigationHistory = {
    entries: history.entries,
    index: nextIndex,
  };
  return {
    history: nextHistory,
    moved: true,
    path: getCurrentVfsPath(nextHistory),
  };
}

export function stepVfsForward(
  history: VfsNavigationHistory,
  steps = 1
): { history: VfsNavigationHistory; moved: boolean; path: string } {
  const count = Number.isInteger(steps) && steps > 0 ? steps : 1;
  if (history.index >= history.entries.length - 1) {
    return { history, moved: false, path: getCurrentVfsPath(history) };
  }
  const nextIndex = Math.min(history.entries.length - 1, history.index + count);
  const nextHistory: VfsNavigationHistory = {
    entries: history.entries,
    index: nextIndex,
  };
  return {
    history: nextHistory,
    moved: true,
    path: getCurrentVfsPath(nextHistory),
  };
}

