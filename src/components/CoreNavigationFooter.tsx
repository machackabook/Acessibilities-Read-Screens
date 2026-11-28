import React from 'react';

interface CoreNavigationFooterProps {
  activeWorkspaceLabel: string;
  onOpenJoinerBus: () => void;
  onOpenInverseEngine: () => void;
  onOpenScreenReader: () => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
}

export const CoreNavigationFooter: React.FC<CoreNavigationFooterProps> = ({
  activeWorkspaceLabel,
  onOpenJoinerBus,
  onOpenInverseEngine,
  onOpenScreenReader,
  onOpenShortcuts,
  onOpenSettings,
}) => {
  const linkClass =
    'text-slate-300 hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 rounded-sm px-1';

  return (
    <footer
      role="contentinfo"
      aria-label="Application Footer Navigation"
      className="relative z-10 w-full bg-slate-950/90 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="text-slate-200 font-medium">Multiplexed Accessibility Terminal</span>
        <span aria-hidden="true">·</span>
        <span>{activeWorkspaceLabel}</span>
        <span aria-hidden="true" className="hidden sm:inline">·</span>
        <span className="hidden sm:inline">WCAG 2.2 AAA Landmarks</span>
      </div>

      <nav aria-label="Footer Quick Actions" className="flex flex-wrap items-center gap-4">
        <a href="#main-content" className={linkClass}>
          Main Content
        </a>
        <button type="button" onClick={onOpenJoinerBus} className={linkClass}>
          Joiner Bus
        </button>
        <button type="button" onClick={onOpenInverseEngine} className={linkClass}>
          Inverse Operands
        </button>
        <button type="button" onClick={onOpenScreenReader} className={linkClass}>
          Screen Reader
        </button>
        <button type="button" onClick={onOpenShortcuts} className={linkClass}>
          Shortcuts
        </button>
        <button type="button" onClick={onOpenSettings} className={linkClass}>
          Settings
        </button>
      </nav>
    </footer>
  );
};
