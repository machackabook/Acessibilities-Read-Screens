import React from 'react';
import { BaseValueRecord } from '../types/terminal';
import { Network, TrendingUp, Layers, CheckCircle } from 'lucide-react';

interface BaseValueTrackersProps {
  baseValues: BaseValueRecord[];
  overlapRate: number;
  isHalvedSplitState: boolean;
  telemetryHue: number;
}

export const BaseValueTrackers: React.FC<BaseValueTrackersProps> = ({
  baseValues,
  overlapRate,
  isHalvedSplitState,
  telemetryHue,
}) => {
  return (
    <section
      role="region"
      aria-label="Individual Base Value Trackers and Universal Automated Learning Metrics"
      className="bg-slate-900/40 backdrop-blur-sm p-3.5 rounded-lg border border-rose-500/20 shadow-lg shadow-rose-950/20 flex flex-col space-y-3 font-mono text-xs"
    >
      <div className="border-b border-slate-800 pb-2 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Network className="w-3.5 h-3.5 text-rose-400" />
          <h2 className="text-xs font-bold text-slate-200 uppercase tracking-widest text-rose-400">
            Individual Base Value Trackers
          </h2>
        </div>
        <span className="text-[10px] text-emerald-400 font-mono font-semibold">
          Format: ()/1 Vector
        </span>
      </div>

      {/* Base Value Cards */}
      <div className="bg-slate-950 p-2.5 rounded border border-slate-800 space-y-2">
        <span className="text-[10px] uppercase text-slate-400 tracking-wider font-bold block">
          Compounded Family Organization Group Metrics
        </span>

        <div className="space-y-2 font-mono text-[11px]">
          {baseValues.map((val) => (
            <div
              key={val.id}
              className="p-2 bg-slate-900/80 rounded border border-slate-800/80 flex justify-between items-center hover:border-slate-700 transition-colors"
            >
              <div>
                <span className="text-slate-200 font-bold block">{val.name}</span>
                <span className="text-[10px] text-slate-500">{val.note}</span>
              </div>
              <span className="text-rose-400 font-bold text-xs bg-slate-950 px-2 py-1 rounded border border-slate-800 font-mono">
                ({val.base.toLocaleString()})/1{' '}
                <span className="text-[10px] font-normal text-rose-500">±{val.dev}</span>
              </span>
            </div>
          ))}
        </div>

        {/* Learning Analytics Readout Panel */}
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <span className="text-[10px] uppercase font-bold tracking-wider text-sky-400 block flex items-center justify-between">
            <span>Universal Automated Learning Metrics</span>
            <span style={{ color: `hsl(${telemetryHue}, 90%, 60%)` }} className="text-[10px]">
              RGB LED HSL
            </span>
          </span>

          <div className="bg-slate-900/90 p-2 rounded border border-slate-800 text-[11px] font-mono space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Cross-Dataset Overlap Rate:</span>
              <span className="text-emerald-400 font-bold font-mono">
                {overlapRate.toFixed(2)}%
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">Sequence Ratio State:</span>
              <span
                className={`font-bold font-mono ${
                  isHalvedSplitState ? 'text-amber-400 animate-pulse' : 'text-purple-400'
                }`}
              >
                {isHalvedSplitState ? '32bi:64bi Ratio Matrix' : '32-bit Array Cascade'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
