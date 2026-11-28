import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Globe,
  ShieldCheck,
  Radio,
  Bot,
  MousePointerClick,
  Terminal,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { CrypticBus } from '../integrations/cryptic/cryptic-bus';
import { CrypticConsole } from '../integrations/cryptic/cryptic-console';

interface FederationDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  zeroMotion: boolean;
  onVocalize: (text: string) => void;
}

type FederationTab = 'status' | 'bridge' | 'mcp' | 'browser' | 'console';

const TABS: Array<{ id: FederationTab; label: string; icon: React.ReactNode }> = [
  { id: 'status', label: 'Status & Registry', icon: <Globe className="w-3.5 h-3.5" /> },
  { id: 'bridge', label: 'Local Bridge (7331)', icon: <Radio className="w-3.5 h-3.5" /> },
  { id: 'mcp', label: 'ChatGPT MCP', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'browser', label: 'Browser Control', icon: <MousePointerClick className="w-3.5 h-3.5" /> },
  { id: 'console', label: 'CrypticBus / Console', icon: <Terminal className="w-3.5 h-3.5" /> },
];

export const FederationDrawerModal: React.FC<FederationDrawerModalProps> = ({
  isOpen,
  onClose,
  zeroMotion,
  onVocalize,
}) => {
  const [activeTab, setActiveTab] = useState<FederationTab>('status');
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('CRYPTIC v0.9.3 Federation Panel Ready.');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [statusEnvelope, setStatusEnvelope] = useState<any>(null);
  const [registryData, setRegistryData] = useState<any>(null);
  const [firebaseData, setFirebaseData] = useState<any>(null);
  const [bridgeData, setBridgeData] = useState<any>(null);
  const [mcpToken, setMcpToken] = useState<string>('');
  const [mcpTools, setMcpTools] = useState<any[]>([]);
  const [mcpAudit, setMcpAudit] = useState<any[]>([]);
  const [mcpToolOutput, setMcpToolOutput] = useState<string>('');
  const [browserCaps, setBrowserCaps] = useState<any>(null);
  const [browserReceipts, setBrowserReceipts] = useState<any[]>([]);
  const [consoleOutput, setConsoleOutput] = useState<string>('');

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const announce = useCallback(
    (msg: string) => {
      setLiveAnnouncement(msg);
      onVocalize(msg);
    },
    [onVocalize]
  );

  const loadStatusAndRegistry = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [statusRes, regRes, fbRes] = await Promise.all([
        CrypticConsole.exec('status'),
        CrypticBus.command('registry'),
        CrypticBus.command('firebase.config'),
      ]);
      setStatusEnvelope(statusRes);
      setRegistryData(regRes.data);
      setFirebaseData({ status: fbRes.status, ok: fbRes.ok, payload: fbRes.data, error: fbRes.error });
      announce(
        `Status loaded. Upstream status: ${statusRes.ok ? 'healthy' : 'degraded or unreachable'}. Firebase config: ${
          fbRes.ok ? 'configured' : '503 unconfigured'
        }.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to refresh CRYPTIC status';
      setErrorBanner(msg);
      announce(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  }, [announce]);

  const loadBridge = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await CrypticBus.bridge('status');
      setBridgeData(res.data);
      announce(`Local bridge state: ${(res.data as any)?.state || 'disconnected'}.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Bridge status query failed');
    } finally {
      setLoading(false);
    }
  }, [announce]);

  const ensureOperatorMcpToken = useCallback(async (): Promise<string> => {
    if (mcpToken) return mcpToken;
    const res = await fetch('/api/mcp/operator-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Cryptic-Operator': 'workstation-ui',
      },
    });
    const json = await res.json();
    if (!res.ok || !json.token) {
      throw new Error(json.error || 'Failed to acquire read-only MCP operator token');
    }
    setMcpToken(json.token);
    return json.token;
  }, [mcpToken]);

  const loadMcpData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const token = await ensureOperatorMcpToken();
      const [listRes, auditRes] = await Promise.all([
        fetch('/api/mcp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
        }),
        fetch('/api/mcp/audit', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const listJson = await listRes.json();
      const auditJson = await auditRes.json();
      setMcpTools(listJson?.result?.tools || []);
      setMcpAudit(auditJson?.records || []);
      announce(`Loaded ${listJson?.result?.tools?.length || 0} allowlisted read-only ChatGPT MCP tools.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'MCP load failed');
    } finally {
      setLoading(false);
    }
  }, [ensureOperatorMcpToken, announce]);

  const runMcpTool = async (toolName: string) => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const token = await ensureOperatorMcpToken();
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: { name: toolName, arguments: {} },
        }),
      });
      const json = await res.json();
      setMcpToolOutput(JSON.stringify(json, null, 2));
      await loadMcpData();
      announce(`Executed MCP tool ${toolName}.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'MCP execution failed');
    } finally {
      setLoading(false);
    }
  };

  const loadBrowserData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [capRes, rcptRes] = await Promise.all([
        fetch('/api/browser/capabilities'),
        fetch('/api/browser/receipts'),
      ]);
      const capJson = await capRes.json();
      const rcptJson = await rcptRes.json();
      setBrowserCaps(capJson);
      setBrowserReceipts(rcptJson.receipts || []);
      announce(`Browser control capabilities loaded. ${capJson?.pendingApprovals?.length || 0} pending approvals.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Browser capabilities load failed');
    } finally {
      setLoading(false);
    }
  }, [announce]);

  const triggerBrowserCapability = async (capability: 'discover' | 'metadata' | 'inspect' | 'interact') => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/browser/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          capability,
          identity: 'workstation-operator',
          origin: window.location.origin,
          context: 'remote_browser',
          ...(capability === 'interact' ? { action: 'read_aria', selector: '#tripaneGrid' } : {}),
        }),
      });
      const json = await res.json();
      await loadBrowserData();
      announce(
        json.receipt?.decision === 'pending_approval'
          ? `Browser capability ${capability} requires explicit user approval.`
          : `Browser capability ${capability} decision: ${json.receipt?.decision}.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Browser capability call failed');
    } finally {
      setLoading(false);
    }
  };

  const resolveBrowserApproval = async (requestId: string, approve: boolean) => {
    setLoading(true);
    try {
      await fetch('/api/browser/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, approve, operatorIdentity: 'workstation-operator' }),
      });
      await loadBrowserData();
      announce(approve ? `Approved browser request ${requestId}.` : `Rejected browser request ${requestId}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    if (activeTab === 'status') loadStatusAndRegistry();
    if (activeTab === 'bridge') loadBridge();
    if (activeTab === 'mcp') loadMcpData();
    if (activeTab === 'browser') loadBrowserData();
  }, [isOpen, activeTab, loadStatusAndRegistry, loadBridge, loadMcpData, loadBrowserData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  const runConsoleSnippet = async (label: string, fn: () => Promise<unknown>) => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const result = await fn();
      setConsoleOutput(`// ${label}\n${JSON.stringify(result, null, 2)}`);
      announce(`Executed ${label}.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Console execution failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cryptic-federation-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 font-mono"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-slate-950 border-2 border-emerald-500/70 rounded-lg shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-emerald-900">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 id="cryptic-federation-title" className="text-sm font-bold tracking-wider uppercase text-emerald-300">
                CRYPTIC v0.9.3 // ChatGPT MCP &amp; Bridge Federation Console
              </h2>
              <p className="text-[11px] text-slate-400">
                Hamiltonian Test / GAIA / NEXUS &bull; Canonical Registry &bull; WCAG AAA Accessible Controls
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Federation Console"
            className="p-1.5 rounded bg-slate-800 hover:bg-rose-900 text-slate-200 border border-slate-700 hover:border-rose-400 cursor-pointer focus:outline-2 focus:outline-emerald-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Accessible ARIA Live Status Region */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="px-4 py-1.5 bg-slate-900/70 border-b border-slate-800 text-[11px] text-sky-300 flex items-center justify-between gap-2"
        >
          <span>[ARIA LIVE] {liveAnnouncement}</span>
          {loading && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
              <RefreshCw className={`w-3 h-3 ${zeroMotion ? '' : 'animate-spin'}`} />
              <span>SYNCING</span>
            </span>
          )}
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="px-4 py-2 bg-rose-950 border-b border-rose-500 text-rose-100 text-xs flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Keyboard-Navigable Tabs */}
        <div role="tablist" aria-label="Federation Subsystems" className="flex flex-wrap gap-1 px-4 pt-2.5 bg-slate-950 border-b border-slate-800">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t border-t border-l border-r cursor-pointer focus:outline-2 focus:outline-sky-400 ${
                  selected
                    ? 'bg-slate-900 text-emerald-300 border-emerald-500'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div role="tabpanel" className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {activeTab === 'status' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-100">Canonical Network Registry &amp; CORS Proxy Diagnostics</h3>
                <button
                  type="button"
                  onClick={loadStatusAndRegistry}
                  className="px-3 py-1 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-500 font-bold cursor-pointer"
                >
                  Refresh Status &amp; Registry
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-sky-300 flex items-center justify-between">
                    <span>Same-Origin Proxy (GET /api/cryptic/status)</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${statusEnvelope?.ok ? 'bg-emerald-950 text-emerald-300 border border-emerald-500' : 'bg-rose-950 text-rose-200 border border-rose-500'}`}>
                      {statusEnvelope?.ok ? 'UPSTREAM HEALTHY' : 'UPSTREAM ERROR / DEGRADED'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Errors from <code>api.crypticnews.org</code> propagate explicitly (never reported as false OK).
                  </p>
                  <pre className="p-2 rounded bg-black/70 border border-slate-800 text-[10px] text-slate-200 overflow-x-auto max-h-40">
                    {JSON.stringify(statusEnvelope, null, 2)}
                  </pre>
                </div>

                <div className="p-3 rounded bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="font-bold text-amber-300 flex items-center justify-between">
                    <span>Public Firebase Config (GET /api/firebase/config)</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${firebaseData?.ok ? 'bg-emerald-950 text-emerald-300 border border-emerald-500' : 'bg-amber-950 text-amber-200 border border-amber-500'}`}>
                      {firebaseData?.ok ? '200 CONFIGURED' : '503 UNCONFIGURED'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Strict public client fields only. Returns HTTP 503 listing missing env vars if absent.
                  </p>
                  <pre className="p-2 rounded bg-black/70 border border-slate-800 text-[10px] text-slate-200 overflow-x-auto max-h-40">
                    {JSON.stringify(firebaseData, null, 2)}
                  </pre>
                </div>
              </div>

              {registryData?.services && (
                <div className="p-3 rounded bg-slate-900 border border-slate-800">
                  <div className="font-bold text-emerald-300 mb-2">
                    Registered Services (v{registryData.registryVersion}) &mdash; Unexplained Port 8768 Assumption Removed
                  </div>
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-400">
                        <th className="py-1.5 pr-2">Service</th>
                        <th className="py-1.5 pr-2">Port</th>
                        <th className="py-1.5 pr-2">Transport</th>
                        <th className="py-1.5 pr-2">Exposure</th>
                        <th className="py-1.5">Origin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.values(registryData.services).map((svc: any) => (
                        <tr key={svc.id} className="border-b border-slate-800/80">
                          <td className="py-1.5 pr-2 font-bold text-slate-100">{svc.name}</td>
                          <td className="py-1.5 pr-2 text-emerald-300">{svc.port ?? 'HTTPS'}</td>
                          <td className="py-1.5 pr-2 text-sky-300">{svc.transport}</td>
                          <td className="py-1.5 pr-2 text-amber-300">{svc.publicExposure}</td>
                          <td className="py-1.5 text-slate-300">{svc.origin}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'bridge' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Local Bridge Outbound Federation (Port {bridgeData?.bridgePort || 7331})</h3>
                  <p className="text-[11px] text-slate-400">
                    Cloud Run cannot dial your local 127.0.0.1. Run <code>node runtime/bridge.mjs</code> locally to connect outbound with HMAC-SHA-256 verification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadBridge}
                  className="px-3 py-1 rounded bg-sky-950 hover:bg-sky-900 text-sky-200 border border-sky-500 font-bold cursor-pointer"
                >
                  Refresh Bridge State
                </button>
              </div>

              <div className="p-3 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-4">
                <div>
                  State:{' '}
                  <span className="px-2 py-0.5 rounded font-bold uppercase bg-slate-950 border border-emerald-500 text-emerald-300">
                    {bridgeData?.state || 'disconnected'}
                  </span>
                </div>
                <div>Registered Devices: <strong>{bridgeData?.registeredDevices ?? 0}</strong></div>
                <div>Connected: <strong className="text-emerald-300">{bridgeData?.connectedDevices ?? 0}</strong></div>
                <div>Degraded: <strong className="text-amber-300">{bridgeData?.degradedDevices ?? 0}</strong></div>
              </div>

              <pre className="p-3 rounded bg-black/70 border border-slate-800 text-[11px] text-slate-200 overflow-x-auto max-h-64">
                {JSON.stringify(bridgeData, null, 2)}
              </pre>
            </div>
          )}

          {activeTab === 'mcp' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">ChatGPT Remote MCP Gateway (Streamable HTTP / OAuth Bearer)</h3>
                  <p className="text-[11px] text-slate-400">
                    Read-only initial tools only. Unrestricted shell, filesystem writes, and arbitrary JS eval are strictly blocked.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadMcpData}
                  className="px-3 py-1 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-500 font-bold cursor-pointer"
                >
                  Refresh MCP Catalog
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {mcpTools.map((tool) => (
                  <div key={tool.name} className="p-2.5 rounded bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2">
                    <div>
                      <div className="font-bold text-emerald-300 flex items-center justify-between">
                        <span>{tool.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-sky-300">
                          {tool.annotations?.requiredScope}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1">{tool.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => runMcpTool(tool.name)}
                      className="px-2.5 py-1 rounded bg-sky-950 hover:bg-sky-900 text-sky-200 border border-sky-600 font-bold text-[11px] cursor-pointer"
                    >
                      Invoke Read-Only Tool
                    </button>
                  </div>
                ))}
              </div>

              {mcpToolOutput && (
                <pre className="p-3 rounded bg-black/75 border border-emerald-800 text-[11px] text-emerald-200 overflow-x-auto max-h-48">
                  {mcpToolOutput}
                </pre>
              )}

              <div className="p-3 rounded bg-slate-900 border border-slate-800">
                <div className="font-bold text-slate-200 mb-1.5">Recent MCP Audit Records ({mcpAudit.length})</div>
                <div className="space-y-1 max-h-36 overflow-y-auto text-[11px]">
                  {mcpAudit.map((rec) => (
                    <div key={rec.auditId} className="flex items-center justify-between border-b border-slate-800 py-1">
                      <span className={rec.decision === 'allowed' ? 'text-emerald-300' : 'text-rose-300'}>
                        [{rec.decision.toUpperCase()}] {rec.method} {rec.toolName || ''}
                      </span>
                      <span className="text-slate-400">{rec.actorId} &bull; {rec.durationMs}ms</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'browser' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Capability-Based Browser Control Adapter</h3>
                  <p className="text-[11px] text-slate-400">
                    Separates discovery, metadata, inspection, navigation, tab selection, user-approved interaction, and signed receipts.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['discover', 'metadata', 'inspect', 'interact'] as const).map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => triggerBrowserCapability(cap)}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-sky-300 border border-sky-700 font-bold cursor-pointer"
                    >
                      Run {cap}
                    </button>
                  ))}
                </div>
              </div>

              {browserCaps?.pendingApprovals?.length > 0 && (
                <div className="p-3 rounded bg-amber-950/60 border border-amber-500 space-y-2">
                  <div className="font-bold text-amber-200 flex items-center gap-1.5">
                    <Lock className="w-4 h-4" />
                    <span>Pending Interactive Browser Approval Queue</span>
                  </div>
                  {browserCaps.pendingApprovals.map((p: any) => (
                    <div key={p.requestId} className="flex flex-wrap items-center justify-between gap-2 bg-black/50 p-2 rounded border border-amber-700">
                      <div>
                        <span className="font-bold text-amber-300">{p.request.capability}</span> ({p.request.action}) from{' '}
                        <code>{p.request.origin}</code> [{p.requestId}]
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => resolveBrowserApproval(p.requestId, true)}
                          className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Approve Execution
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveBrowserApproval(p.requestId, false)}
                          className="px-2.5 py-1 rounded bg-rose-800 hover:bg-rose-700 text-white font-bold cursor-pointer"
                        >
                          Deny
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3 rounded bg-slate-900 border border-slate-800">
                <div className="font-bold text-emerald-300 mb-1.5">Signed Browser Execution Receipts ({browserReceipts.length})</div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto text-[11px]">
                  {browserReceipts.map((r) => (
                    <div key={r.requestId} className="p-2 rounded bg-black/60 border border-slate-800 flex flex-wrap justify-between gap-2">
                      <div>
                        <span className={r.decision === 'allowed' ? 'text-emerald-300 font-bold' : r.decision === 'pending_approval' ? 'text-amber-300 font-bold' : 'text-rose-300 font-bold'}>
                          [{r.decision.toUpperCase()}]
                        </span>{' '}
                        {r.capability} @ {r.context} ({r.origin})
                      </div>
                      <div className="text-slate-400">
                        <CheckCircle2 className="w-3 h-3 inline mr-1 text-emerald-400" />
                        sig:{r.receiptSignature?.slice(0, 12)}...
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'console' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticBus.command("status")', () => CrypticBus.command('status'))}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-600 text-emerald-300 font-bold cursor-pointer"
                >
                  CrypticBus.command("status")
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runConsoleSnippet('CrypticBus.aggregate("telemetry.snapshot", {label:"console"})', () =>
                      CrypticBus.aggregate('telemetry.snapshot', { label: 'console' })
                    )
                  }
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-sky-600 text-sky-300 font-bold cursor-pointer"
                >
                  CrypticBus.aggregate("telemetry.snapshot")
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticBus.bridge("git.status")', () => CrypticBus.bridge('git.status'))}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-purple-600 text-purple-300 font-bold cursor-pointer"
                >
                  CrypticBus.bridge("git.status")
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticBus.routes()', async () => CrypticBus.routes())}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 font-bold cursor-pointer"
                >
                  CrypticBus.routes()
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticConsole.exec("status")', () => CrypticConsole.exec('status'))}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-600 text-emerald-300 font-bold cursor-pointer"
                >
                  CrypticConsole.exec("status")
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticConsole.telemetry.snapshot()', () => CrypticConsole.telemetry.snapshot())}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-sky-600 text-sky-300 font-bold cursor-pointer"
                >
                  CrypticConsole.telemetry.snapshot()
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('CrypticConsole.telemetry.send("manual")', () => CrypticConsole.telemetry.send('manual'))}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-amber-600 text-amber-300 font-bold cursor-pointer"
                >
                  CrypticConsole.telemetry.send("manual")
                </button>
                <button
                  type="button"
                  onClick={() => runConsoleSnippet('Invalid Argument Check', () => CrypticBus.command(''))}
                  className="px-2.5 py-1.5 rounded bg-rose-950 hover:bg-rose-900 border border-rose-600 text-rose-200 font-bold cursor-pointer"
                >
                  Test Invalid Argument
                </button>
              </div>

              <pre className="p-3 rounded bg-black/80 border border-slate-800 text-[11px] text-emerald-200 overflow-x-auto max-h-72 min-h-[160px]">
                {consoleOutput || '// Click any CrypticBus or CrypticConsole action above to inspect live structured envelopes.'}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
