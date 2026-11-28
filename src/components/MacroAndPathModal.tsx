import React, { useState, useRef } from 'react';
import {
  X,
  Plus,
  Play,
  Trash2,
  FolderOpen,
  FileCode,
  Link2,
  Terminal,
  Save,
  HardDrive,
  ChevronRight,
  ArrowUp,
} from 'lucide-react';
import {
  TerminalMacro,
  MacroTargetPane,
  VfsNode,
  getChildrenOfPath,
  getParentPath,
} from '../engine/macroAndVfsStore';

interface MacroAndPathModalProps {
  isOpen: boolean;
  initialTab?: 'macros' | 'files';
  onClose: () => void;
  macros: TerminalMacro[];
  onSaveMacro: (macro: TerminalMacro) => void;
  onDeleteMacro: (alias: string) => void;
  onRunMacro: (macro: TerminalMacro) => void;
  vfsNodes: VfsNode[];
  cwd: string;
  onChangeDir: (newPath: string) => void;
  onLinkCommandToPath: (targetPath: string, command: string) => void;
  onExecutePathCommand: (node: VfsNode) => void;
  onMountLocalFolder: (folderName: string, files: { relativePath: string; size: number; content?: string }[]) => void;
  onVocalize: (text: string) => void;
}

export const MacroAndPathModal: React.FC<MacroAndPathModalProps> = ({
  isOpen,
  initialTab = 'macros',
  onClose,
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
  onVocalize,
}) => {
  const [activeTab, setActiveTab] = useState<'macros' | 'files'>(initialTab);
  const [aliasInput, setAliasInput] = useState('');
  const [commandsText, setCommandsText] = useState('sync\nsolve 0x742c54f0a91e3886');
  const [targetPane, setTargetPane] = useState<MacroTargetPane>('active');
  const [descInput, setDescInput] = useState('');

  const [selectedNode, setSelectedNode] = useState<VfsNode | null>(null);
  const [linkCmdInput, setLinkCmdInput] = useState('');
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const children = getChildrenOfPath(vfsNodes, cwd);

  const handleCreateMacro = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAlias = aliasInput.trim().replace(/^@+/, '').replace(/\s+/g, '_').toLowerCase();
    const cmds = commandsText
      .split(/\n|;/)
      .map((c) => c.trim())
      .filter(Boolean);

    if (!cleanAlias || cmds.length === 0) return;

    const newMacro: TerminalMacro = {
      id: `mac-${Date.now()}`,
      alias: cleanAlias,
      commands: cmds,
      targetPane,
      description: descInput.trim() || `Sequence: ${cmds.join(' -> ')}`,
      createdAt: new Date().toISOString(),
    };

    onSaveMacro(newMacro);
    setAliasInput('');
    setDescInput('');
    onVocalize(`Saved macro alias ${cleanAlias} with ${cmds.length} sequential commands.`);
  };

  const handleOpenDirectoryPicker = async () => {
    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        values: () => AsyncIterable<{
          kind: 'file' | 'directory';
          name: string;
          getFile?: () => Promise<File>;
        }>;
      }>;
    };

    if (typeof win.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await win.showDirectoryPicker();
        const collected: { relativePath: string; size: number; content?: string }[] = [];
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file' && entry.getFile) {
            const file = await entry.getFile();
            let content: string | undefined;
            if (file.size <= 32768 && !file.type.startsWith('image/')) {
              try {
                content = await file.text();
              } catch {
                // ignore unreadable binary
              }
            }
            collected.push({ relativePath: entry.name, size: file.size, content });
          }
          if (collected.length >= 60) break;
        }
        onMountLocalFolder(dirHandle.name, collected);
        onVocalize(`Mounted local folder ${dirHandle.name} with ${collected.length} files.`);
        return;
      } catch {
        // User cancelled or iframe blocked File System Access API -> fall back to webkitdirectory input
      }
    }

    folderInputRef.current?.click();
  };

  const handleFolderInputFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const firstRel = (fileList[0] as File & { webkitRelativePath?: string }).webkitRelativePath || fileList[0].name;
    const rootFolder = firstRel.includes('/') ? firstRel.split('/')[0] : 'local_mount';
    const collected: { relativePath: string; size: number; content?: string }[] = [];

    const maxFiles = Math.min(fileList.length, 60);
    for (let i = 0; i < maxFiles; i++) {
      const f = fileList[i];
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const trimmedRel = rel.startsWith(`${rootFolder}/`) ? rel.slice(rootFolder.length + 1) : rel;
      let content: string | undefined;
      if (f.size <= 32768 && !f.type.startsWith('image/')) {
        try {
          content = await f.text();
        } catch {
          // ignore binary
        }
      }
      collected.push({ relativePath: trimmedRel || f.name, size: f.size, content });
    }

    onMountLocalFolder(rootFolder, collected);
    onVocalize(`Mounted folder ${rootFolder} with ${collected.length} files into terminal path.`);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tripane Macro Builder & Terminal Path Directory"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md font-mono select-none"
    >
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-slate-950 border border-amber-500/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-300">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-amber-900/60 bg-slate-900/90">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Tripane Macros &amp; Path Directory File Linker
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded bg-slate-900 hover:bg-rose-900 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            aria-label="Close Macro and Path Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 pt-2 border-b border-slate-800 bg-slate-950">
          <button
            type="button"
            onClick={() => setActiveTab('macros')}
            className={`px-3 py-1.5 rounded-t font-bold cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'macros'
                ? 'bg-amber-950 text-amber-300 border-t border-x border-amber-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>COMMAND MACROS ({macros.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`px-3 py-1.5 rounded-t font-bold cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'files'
                ? 'bg-sky-950 text-sky-300 border-t border-x border-sky-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>FILE ACCESS &amp; PATH LINKER ({cwd})</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'macros' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Saved Macros List */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="text-[11px] text-slate-400 uppercase font-bold">
                  Saved Command Sequences (Run via @alias or Click)
                </div>
                {macros.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg border border-slate-800 bg-slate-900/60 hover:border-amber-700/70 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <code className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700 font-bold">
                          @{m.alias}
                        </code>
                        <span className="text-[10px] text-slate-500 uppercase">
                          Pane: {m.targetPane}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onRunMacro(m);
                            onClose();
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-[10px] cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>EXECUTE</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMacro(m.alias)}
                          className="p-1 rounded bg-slate-950 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-slate-800 cursor-pointer"
                          title={`Delete macro @${m.alias}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mb-2">{m.description}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {m.commands.map((cmd, idx) => (
                        <React.Fragment key={idx}>
                          <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-sky-300 text-[10px]">
                            {cmd}
                          </code>
                          {idx < m.commands.length - 1 && <ChevronRight className="w-3 h-3 text-slate-600" />}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right: Create New Macro Form */}
              <form
                onSubmit={handleCreateMacro}
                className="lg:col-span-5 p-3.5 rounded-lg border border-amber-800/50 bg-slate-900/70 space-y-3 h-fit"
              >
                <div className="flex items-center gap-1.5 text-amber-300 font-bold uppercase text-xs border-b border-slate-800 pb-2">
                  <Plus className="w-4 h-4" />
                  <span>Save New Command Macro</span>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">
                    Alias Name (e.g. syncsolve)
                  </label>
                  <input
                    type="text"
                    required
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="syncsolve"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded px-2.5 py-1.5 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">
                    Command Sequence (One per line or separated by ;)
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={commandsText}
                    onChange={(e) => setCommandsText(e.target.value)}
                    placeholder={'sync\nsolve 0x742c54f0a91e3886'}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded px-2.5 py-1.5 text-sky-300 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">
                    Target Terminal Pane
                  </label>
                  <select
                    value={targetPane}
                    onChange={(e) => setTargetPane(e.target.value as MacroTargetPane)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 outline-none"
                  >
                    <option value="active">Active Invocation Pane</option>
                    <option value="codex">Codex Instance (8080)</option>
                    <option value="gemini">Gemini w/ Jules (8081)</option>
                    <option value="amazonq">Amazon Q Dispatcher (8082)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={descInput}
                    onChange={(e) => setDescInput(e.target.value)}
                    placeholder="Sync vault datasets and run prime solver"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold uppercase cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>SAVE MACRO ALIAS</span>
                </button>

                <div className="text-[10px] text-slate-500 border-t border-slate-800 pt-2">
                  CLI Syntax: <code>macro add myalias = sync ; solve</code> | <code>@myalias</code>
                </div>
              </form>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Directory Browser */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeDir(getParentPath(cwd))}
                      disabled={cwd === '/'}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                      <span>UP</span>
                    </button>
                    <code className="text-sky-300 font-bold">{cwd}</code>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenDirectoryPicker}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-950 hover:bg-sky-900 text-sky-200 border border-sky-600 text-[10px] font-bold cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>MOUNT LOCAL FOLDER</span>
                  </button>
                  <input
                    ref={folderInputRef}
                    type="file"
                    // @ts-expect-error webkitdirectory is supported in Chromium/Firefox/Safari for directory selection
                    webkitdirectory=""
                    multiple
                    onChange={handleFolderInputFiles}
                    className="hidden"
                  />
                </div>

                <div className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">
                  {children.map((node) => (
                    <div
                      key={node.id}
                      onClick={() => {
                        if (node.type === 'dir') {
                          onChangeDir(node.path);
                          setSelectedNode(node);
                          setLinkCmdInput(node.linkedCommand || '');
                        } else {
                          setSelectedNode(node);
                          setLinkCmdInput(node.linkedCommand || '');
                        }
                      }}
                      className={`flex items-center justify-between p-2.5 rounded border cursor-pointer transition-colors ${
                        selectedNode?.id === node.id
                          ? 'bg-sky-950/60 border-sky-500 text-white'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {node.type === 'dir' ? (
                          <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                          <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
                        )}
                        <span className="font-bold truncate">{node.name}{node.type === 'dir' ? '/' : ''}</span>
                        {node.linkedCommand && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 truncate">
                            ⇒ {node.linkedCommand}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-slate-500">
                          {node.type === 'dir' ? 'DIR' : `${node.sizeBytes.toLocaleString()} B`}
                        </span>
                        {node.linkedCommand && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onExecutePathCommand(node);
                              onClose();
                            }}
                            className="px-2 py-0.5 rounded bg-emerald-900 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                          >
                            RUN
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {children.length === 0 && (
                    <div className="p-6 text-center text-slate-500 border border-dashed border-slate-800 rounded">
                      Empty directory. Use <code>touch</code>, <code>mkdir</code>, or Mount Local Folder.
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Inspector & Command Linker */}
              <div className="lg:col-span-5 p-3.5 rounded-lg border border-slate-800 bg-slate-900/70 space-y-3 h-fit">
                <div className="flex items-center gap-1.5 text-sky-300 font-bold uppercase text-xs border-b border-slate-800 pb-2">
                  <Link2 className="w-4 h-4" />
                  <span>File / Folder Command Linker</span>
                </div>

                {selectedNode ? (
                  <>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Selected Path</div>
                      <code className="text-sky-300 font-bold break-all">{selectedNode.path}</code>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] text-slate-400 uppercase">
                        Link CLI Command or @Macro to this {selectedNode.type === 'dir' ? 'Folder' : 'File'}
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={linkCmdInput}
                          onChange={(e) => setLinkCmdInput(e.target.value)}
                          placeholder="e.g. solve 0x742c or @syncsolve"
                          className="flex-1 bg-slate-950 border border-slate-700 focus:border-sky-500 rounded px-2 py-1 text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (linkCmdInput.trim()) {
                              onLinkCommandToPath(selectedNode.path, linkCmdInput.trim());
                              setSelectedNode({ ...selectedNode, linkedCommand: linkCmdInput.trim() });
                              onVocalize(`Linked command ${linkCmdInput.trim()} to ${selectedNode.name}`);
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-bold text-[10px] cursor-pointer"
                        >
                          LINK
                        </button>
                      </div>
                    </div>

                    {selectedNode.content && (
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase mb-1">File Preview</div>
                        <pre className="p-2.5 rounded bg-black border border-slate-800 text-[10px] text-emerald-300 max-h-48 overflow-auto select-text">
                          {selectedNode.content}
                        </pre>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-8 text-center text-slate-500 text-[11px]">
                    Select any folder or file on the left to inspect contents or link a Tripane command/macro.
                  </div>
                )}

                <div className="text-[10px] text-slate-500 border-t border-slate-800 pt-2">
                  CLI Commands: <code>pwd</code>, <code>cd &lt;dir&gt;</code>, <code>ls</code>, <code>cat &lt;file&gt;</code>,{' '}
                  <code>link &lt;path&gt; &lt;cmd&gt;</code>, <code>exec &lt;path&gt;</code>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
