import React from 'react';
import { Keyboard, X, Shield, Eye, Compass, LayoutGrid, Volume2 } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const keyCombos = [
    {
      combo: 'WASD / Arrow Keys',
      icon: <Compass className="w-4 h-4 text-sky-400" />,
      desc: 'Real-time 6-axis recursive fractal camera rotation trajectory in 3D space',
    },
    {
      combo: 'Ctrl + Shift + P (Double Press)',
      icon: <Shield className="w-4 h-4 text-rose-400" />,
      desc: 'Toggle Privacy Shield Mask (buffers clear forward UI, raises WebGL density to 100%)',
    },
    {
      combo: 'Ctrl + Shift + P (Single Press)',
      icon: <LayoutGrid className="w-4 h-4 text-amber-400" />,
      desc: 'Toggle Terminal Margin Docking snap animation to side channel borders',
    },
    {
      combo: 'Ctrl + Shift + L',
      icon: <Eye className="w-4 h-4 text-indigo-400" />,
      desc: 'Toggle High-Contrast Gradient Theme alteration across master workspace',
    },
    {
      combo: 'Ctrl + Shift + I',
      icon: <Eye className="w-4 h-4 text-emerald-400" />,
      desc: 'Step Background Opacity Level (+0.1 per trigger, cycles to full clarity)',
    },
    {
      combo: 'Ctrl + Shift + D',
      icon: <Eye className="w-4 h-4 text-purple-400" />,
      desc: 'Modulate Text Brightness (-0.2 step, cycles 1.0 down to 0.4)',
    },
    {
      combo: 'Ctrl + Shift + S',
      icon: <Eye className="w-4 h-4 text-cyan-400" />,
      desc: 'Toggle 6-Axis WebGL Fractal Screensaver over background rendered HTML (Esc or Click to wake)',
    },
    {
      combo: 'Alt + O / Ctrl + /',
      icon: <Volume2 className="w-4 h-4 text-rose-400" />,
      desc: 'Toggle Screen Reader Overlay Panel (Alt+O) or open this Keybinding Matrix (Ctrl+/)',
    },
    {
      combo: 'Quadrant Click Intercept',
      icon: <Compass className="w-4 h-4 text-sky-400" />,
      desc: 'Click Quadrant 1 (Codex), Quadrant 2 (Gemini), or Bottom (Amazon Q) to route focus',
    },
    {
      combo: 'Hover Codex (800ms) / Click',
      icon: <Shield className="w-4 h-4 text-sky-400" />,
      desc: 'Dwell opens document metadata; clicking the title latches persistent lock',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl bg-slate-950 border-2 border-sky-400 rounded-lg shadow-2xl p-6 font-mono text-slate-200">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-sky-400" />
            <h2 id="shortcuts-modal-title" className="text-sm font-bold tracking-wider text-sky-400 uppercase">
              Multiplexed Workstation Accessible Keybinding Matrix
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400 cursor-pointer"
            aria-label="Close keybinding matrix modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[60vh] space-y-2 pr-1">
          {keyCombos.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3 p-2.5 rounded bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition-colors"
            >
              <div className="p-1.5 bg-slate-800/80 rounded mt-0.5">{item.icon}</div>
              <div className="flex-1">
                <span className="inline-block px-2 py-0.5 text-xs font-bold text-sky-300 bg-slate-950 border border-sky-900 rounded mb-1">
                  {item.combo}
                </span>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-emerald-400" />
            Screen reader synthesis vocalizes all transitions automatically.
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded text-xs font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
