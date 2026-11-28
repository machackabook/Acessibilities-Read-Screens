import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Upload,
  Monitor,
  Terminal,
  X,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  Play,
  Loader2,
  Eye,
} from 'lucide-react';

export interface VisionScanRecord {
  scanId: string;
  source: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  accessibilitySummary: string;
  detectedTokens: string[];
  suggestedCliCommand: string;
  geminiAnalyzed: boolean;
  previewDataUrl?: string;
  timestamp: string;
}

interface VisionCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteSuggestedCli: (command: string) => void;
  onVocalize: (text: string) => void;
  onScanCompleteLog?: (message: string) => void;
}

export const VisionCaptureModal: React.FC<VisionCaptureModalProps> = ({
  isOpen,
  onClose,
  onExecuteSuggestedCli,
  onVocalize,
  onScanCompleteLog,
}) => {
  const [scans, setScans] = useState<VisionScanRecord[]>([]);
  const [activeScan, setActiveScan] = useState<VisionScanRecord | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [customPrompt, setCustomPrompt] = useState(
    'Inspect this visual capture, extract any visible hashes or GitHub repos, and summarize for screen reader accessibility.'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const bashPayload = `# ----------------------------------------------------------
# VISION CAPTURE
# ----------------------------------------------------------

inject_payload "$BIN_DIR/vision_scan" "BASH" <<'EOF'
#!/usr/bin/env bash

IMG="$HOME/Æ/cache/vision_$(date +%s).png"

termux-screenshot -o "$IMG"

curl -X POST ${originUrl}/api/vision \\
  -F "image=@$IMG"

echo "[✓] Vision scan sent"
EOF`;

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/vision/history');
      const data = await res.json();
      if (data.success && Array.isArray(data.scans)) {
        setScans(data.scans);
        if (!activeScan && data.scans.length > 0) {
          setActiveScan(data.scans[0]);
        }
      }
    } catch {
      // Ignore transient polling errors
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void fetchHistory();
  }, [isOpen]);

  if (!isOpen) return null;

  const submitBase64ToVision = async (imageBase64: string, fileName: string, mimeType: string, source: string) => {
    setIsScanning(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          fileName,
          mimeType,
          source,
          prompt: customPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.scan) {
        throw new Error(data.error || 'Vision scan failed');
      }
      const record: VisionScanRecord = data.scan;
      setScans((prev) => [record, ...prev.slice(0, 14)]);
      setActiveScan(record);
      onScanCompleteLog?.(`[✓] Vision scan sent (${record.fileName}) ⇒ ${record.accessibilitySummary}`);
      onVocalize(`Vision scan complete. ${record.accessibilitySummary}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Vision scan error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptureCanvasFrame = () => {
    // Capture the Rubik's Solvent / Center AI Storage canvas directly
    const canvas = document.querySelector('#centerDatabaseLayer canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      setErrorMsg('Center AI Storage canvas not currently mounted. Switch to Tripane + Center DB or upload/screen-capture.');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `vision_canvas_${Math.floor(Date.now() / 1000)}.png`;
      void submitBase64ToVision(dataUrl, fileName, 'image/png', 'center_canvas_capture');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to read canvas frame');
    }
  };

  const handleScreenCapture = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg('Screen capture (getDisplayMedia) is not supported in this browser.');
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
      stream.getTracks().forEach((t) => t.stop());

      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `vision_${Math.floor(Date.now() / 1000)}.png`;
      void submitBase64ToVision(dataUrl, fileName, 'image/png', 'screen_capture');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Screen capture cancelled or denied');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsScanning(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('source', 'file_upload');
      formData.append('prompt', customPrompt);

      const res = await fetch('/api/vision', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.scan) {
        throw new Error(data.error || 'Vision upload failed');
      }
      const record: VisionScanRecord = data.scan;
      setScans((prev) => [record, ...prev.slice(0, 14)]);
      setActiveScan(record);
      onScanCompleteLog?.(`[✓] Vision scan sent (${record.fileName}) ⇒ ${record.accessibilitySummary}`);
      onVocalize(`Vision scan uploaded. ${record.accessibilitySummary}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload error');
    } finally {
      setIsScanning(false);
      e.target.value = '';
    }
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(bashPayload);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
    onVocalize('Copied Termux vision scan bash payload to clipboard');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vision Capture & Screen Scan Inspector"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md font-mono select-none"
    >
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-slate-950 border border-cyan-500/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs text-slate-300">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-cyan-900/60 bg-slate-900/90">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-cyan-400 animate-pulse" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              Vision Capture Engine // /api/vision &amp; Termux Payload
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-700">
              {scans.length} Scans Recorded
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded bg-slate-900 hover:bg-rose-900 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            aria-label="Close Vision Capture Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Capture Action Bar */}
        <div className="p-3 bg-slate-900/60 border-b border-slate-800 flex flex-wrap items-center gap-2 justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCaptureCanvasFrame}
              disabled={isScanning}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-200 border border-cyan-500/70 font-bold cursor-pointer disabled:opacity-50"
            >
              {isScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              <span>CAPTURE CENTER CANVAS</span>
            </button>

            <button
              type="button"
              onClick={handleScreenCapture}
              disabled={isScanning}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-purple-950 hover:bg-purple-900 text-purple-200 border border-purple-500/70 font-bold cursor-pointer disabled:opacity-50"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>SCREENSHOT DISPLAY</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-600/70 font-bold cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>UPLOAD IMAGE (-F image=@...)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          <button
            type="button"
            onClick={fetchHistory}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
            title="Sync external curl / Termux vision_scan uploads"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>SYNC EXTERNAL SCANS</span>
          </button>
        </div>

        {/* Optional Vision Prompt */}
        <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center gap-2">
          <span className="text-[10px] text-slate-500 uppercase whitespace-nowrap">ANALYSIS PROMPT:</span>
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            className="flex-1 bg-slate-900/80 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-cyan-600"
          />
        </div>

        {errorMsg && (
          <div className="px-3 py-1.5 bg-rose-950/70 border-b border-rose-700 text-rose-300 text-[11px] flex items-center justify-between">
            <span>[VISION ERROR] {errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-200 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body Split: Left Scan Result & Preview, Right Termux Bash Payload & History */}
        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left: Active Scan Analysis */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Latest Vision Scan Analysis
                </span>
                {activeScan && (
                  <span className="text-[10px] text-emerald-400 font-bold">
                    [✓] Vision scan sent &bull; {activeScan.byteSize.toLocaleString()} bytes
                  </span>
                )}
              </div>

              {activeScan ? (
                <div className="space-y-2.5">
                  {activeScan.previewDataUrl && (
                    <div className="rounded border border-slate-800 bg-black overflow-hidden max-h-56 flex items-center justify-center">
                      <img
                        src={activeScan.previewDataUrl}
                        alt={`Captured vision frame ${activeScan.fileName}`}
                        className="max-h-56 object-contain"
                      />
                    </div>
                  )}

                  <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase mb-1">
                      Screen-Reader Accessibility Summary ({activeScan.geminiAnalyzed ? 'Gemini 4 Hydrogen' : 'Metadata Fallback'}):
                    </div>
                    <p className="text-slate-100 leading-relaxed">{activeScan.accessibilitySummary}</p>
                  </div>

                  {activeScan.detectedTokens.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 uppercase">DETECTED TOKENS:</span>
                      {activeScan.detectedTokens.map((tok, idx) => (
                        <code
                          key={idx}
                          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 text-[10px]"
                        >
                          {tok}
                        </code>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-emerald-950/30 border border-emerald-800/60">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-[10px] text-slate-400">SUGGESTED CLI:</span>
                      <code className="text-emerald-300 font-bold">{activeScan.suggestedCliCommand}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onExecuteSuggestedCli(activeScan.suggestedCliCommand);
                        onClose();
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-900 hover:bg-emerald-800 text-white font-bold text-[10px] cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>RUN IN TERMINAL</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-slate-500">
                  No vision scans captured yet. Click &quot;CAPTURE CENTER CANVAS&quot;, &quot;SCREENSHOT DISPLAY&quot;, or POST to <code>/api/vision</code>.
                </div>
              )}
            </div>
          </div>

          {/* Right: Termux Bash Payload & History */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-rose-400 font-bold uppercase text-[11px]">
                  Termux $BIN_DIR/vision_scan Payload
                </span>
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] cursor-pointer"
                >
                  {copiedScript ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedScript ? 'COPIED' : 'COPY BASH'}</span>
                </button>
              </div>
              <pre className="p-2.5 rounded bg-black border border-slate-800 text-[10px] text-sky-300 overflow-x-auto select-text leading-relaxed">
                {bashPayload}
              </pre>
            </div>

            <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/50 flex-1 flex flex-col gap-2 min-h-[140px]">
              <span className="text-slate-400 font-bold uppercase text-[10px]">
                Recent Vision Scans ({scans.length})
              </span>
              <div className="space-y-1.5 overflow-y-auto max-h-48 pr-1">
                {scans.map((s) => (
                  <button
                    key={s.scanId}
                    type="button"
                    onClick={() => setActiveScan(s)}
                    className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                      activeScan?.scanId === s.scanId
                        ? 'bg-cyan-950/60 border-cyan-600 text-cyan-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold truncate">{s.fileName}</span>
                      <span className="text-slate-500">{s.source}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{s.accessibilitySummary}</div>
                  </button>
                ))}
                {scans.length === 0 && (
                  <div className="text-[10px] text-slate-600 italic">Waiting for first vision scan...</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
