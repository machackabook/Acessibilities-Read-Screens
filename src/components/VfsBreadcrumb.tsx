import React from 'react';
import { ChevronRight, Folder, FileCode, CornerLeftUp, HardDrive, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  type VfsNode,
  getChildrenOfPath,
  getParentPath,
} from '../engine/macroAndVfsStore';

export interface BreadcrumbSegment {
  label: string;
  path: string;
  isCurrent: boolean;
}

export function buildVfsBreadcrumbSegments(cwd: string): BreadcrumbSegment[] {
  const normalized = !cwd || cwd === '/' ? '/' : '/' + cwd.split('/').filter(Boolean).join('/');
  if (normalized === '/') {
    return [{ label: 'root', path: '/', isCurrent: true }];
  }

  const parts = normalized.split('/').filter(Boolean);
  const segments: BreadcrumbSegment[] = [
    { label: 'root', path: '/', isCurrent: false },
  ];

  let acc = '';
  parts.forEach((part, idx) => {
    acc += `/${part}`;
    segments.push({
      label: part,
      path: acc,
      isCurrent: idx === parts.length - 1,
    });
  });

  return segments;
}

interface VfsBreadcrumbProps {
  cwd: string;
  vfsNodes: VfsNode[];
  onChangeDir: (newPath: string) => void;
  canBack?: boolean;
  canForward?: boolean;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onSelectFile?: (node: VfsNode) => void;
  onVocalize?: (text: string) => void;
}

export const VfsBreadcrumb: React.FC<VfsBreadcrumbProps> = ({
  cwd,
  vfsNodes,
  onChangeDir,
  canBack = false,
  canForward = false,
  onGoBack,
  onGoForward,
  onSelectFile,
  onVocalize,
}) => {
  const segments = buildVfsBreadcrumbSegments(cwd);
  const children = getChildrenOfPath(vfsNodes, cwd);
  const subdirs = children.filter((n) => n.type === 'dir');
  const files = children.filter((n) => n.type === 'file');

  const navigateTo = (targetPath: string) => {
    if (targetPath === cwd) return;
    onChangeDir(targetPath);
    onVocalize?.(`Navigated virtual file system to ${targetPath}`);
  };

  return (
    <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
      <div className="px-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
          <HardDrive className="w-3 h-3 text-slate-400 shrink-0" />
          <span>File System Path</span>
        </span>
        <div className="flex items-center gap-1">
          {onGoBack && (
            <button
              type="button"
              data-nav-item="true"
              disabled={!canBack}
              onClick={onGoBack}
              aria-label="Go back to previous directory"
              title="Back (CLI: back)"
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <ArrowLeft className="w-3 h-3" />
            </button>
          )}
          {onGoForward && (
            <button
              type="button"
              data-nav-item="true"
              disabled={!canForward}
              onClick={onGoForward}
              aria-label="Go forward to next directory"
              title="Forward (CLI: forward)"
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
          <span className="text-[10px] text-slate-500 font-mono tabular-nums ml-1">
            {subdirs.length}d · {files.length}f
          </span>
        </div>
      </div>

      {/* Dynamic Semantic Breadcrumb Trail */}
      <nav
        aria-label="Virtual File System Breadcrumb"
        className="mx-2 px-2.5 py-2 rounded-md bg-slate-900/90 border border-slate-800"
      >
        <ol className="flex flex-wrap items-center gap-1 font-mono text-[11px] leading-relaxed">
          {segments.map((seg, index) => (
            <li key={seg.path} className="inline-flex items-center gap-1 min-w-0">
              {index > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="w-3 h-3 text-slate-600 shrink-0"
                />
              )}
              {seg.isCurrent ? (
                <span
                  aria-current="location"
                  className="text-sky-300 font-semibold truncate max-w-[140px]"
                  title={seg.path}
                >
                  {seg.label}
                </span>
              ) : (
                <button
                  type="button"
                  data-nav-item="true"
                  onClick={() => navigateTo(seg.path)}
                  title={`Navigate to ${seg.path}`}
                  className="text-slate-300 hover:text-white hover:underline underline-offset-2 transition-colors cursor-pointer truncate max-w-[110px] rounded-sm focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  {seg.label}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {/* Current Directory Children for Direct Sidebar Traversal */}
      <div className="px-2 space-y-0.5 max-h-40 overflow-y-auto" aria-label="Current directory entries">
        {cwd !== '/' && (
          <button
            type="button"
            data-nav-item="true"
            onClick={() => navigateTo(getParentPath(cwd))}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-[11px] font-mono text-slate-400 hover:bg-slate-900 hover:text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <CornerLeftUp className="w-3 h-3 shrink-0 text-slate-500" />
            <span>..</span>
          </button>
        )}

        {subdirs.map((dir) => (
          <button
            key={dir.id}
            type="button"
            data-nav-item="true"
            onClick={() => navigateTo(dir.path)}
            title={`Open directory ${dir.path}`}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-[11px] font-mono text-slate-200 hover:bg-slate-900 hover:text-sky-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Folder className="w-3 h-3 shrink-0 text-sky-400" />
              <span className="truncate">{dir.name}/</span>
            </span>
          </button>
        ))}

        {files.map((file) => (
          <button
            key={file.id}
            type="button"
            data-nav-item="true"
            onClick={() => {
              onSelectFile?.(file);
              onVocalize?.(`Selected file ${file.name} in ${cwd}`);
            }}
            title={file.linkedCommand ? `${file.path} · Linked: ${file.linkedCommand}` : file.path}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-[11px] font-mono text-slate-400 hover:bg-slate-900 hover:text-emerald-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileCode className="w-3 h-3 shrink-0 text-slate-500" />
              <span className="truncate">{file.name}</span>
            </span>
          </button>
        ))}

        {children.length === 0 && (
          <div className="px-2.5 py-1.5 text-[11px] text-slate-500 font-mono">
            Empty directory
          </div>
        )}
      </div>
    </div>
  );
};
