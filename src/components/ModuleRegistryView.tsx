import React, { useState, useEffect } from 'react';
import { globalModuleRegistry, ComputationalModuleDescriptor } from '../engine/moduleRegistry';
import { globalAccessibilityKernel } from '../engine/accessibilityKernel';

export function ModuleRegistryView() {
  const [modules, setModules] = useState<ComputationalModuleDescriptor[]>([]);

  useEffect(() => {
    setModules(globalModuleRegistry.listModules());
    globalAccessibilityKernel.announce('Module registry view loaded. Displaying active computational modules.', 'polite');
  }, []);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-slate-100">
      <div className="border-b border-slate-800 pb-4">
        <h2 className="text-xl font-bold tracking-tight text-white">Unified Computational Module Registry</h2>
        <p className="text-xs text-slate-400">Discoverable registry of runtime engines, verification proofs, market feeds, and accessibility services.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {modules.map((mod) => (
          <div key={mod.identity} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 hover:border-slate-700 transition-colors">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider">{mod.category}</span>
                <h3 className="text-sm font-semibold text-white mt-0.5">{mod.name}</h3>
                <span className="text-xs text-slate-400 font-mono">v{mod.version}</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase ${
                mod.healthState === 'nominal' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              }`}>
                {mod.healthState}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-slate-300 font-mono text-[11px] bg-slate-950/60 p-2 rounded border border-slate-800/80">
                {mod.identity}
              </div>

              <div>
                <span className="text-slate-400 text-[11px] block mb-1">Capabilities:</span>
                <div className="flex flex-wrap gap-1">
                  {mod.capabilities.map((cap) => (
                    <span key={cap} className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px] font-mono">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/60 text-slate-400">
                <div>CPU Weight: <span className="text-white font-mono">{mod.resourceRequirements.cpuWeight}%</span></div>
                <div>Memory: <span className="text-white font-mono">{mod.resourceRequirements.memoryMb}MB</span></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
