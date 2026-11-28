import React, { useState, useEffect } from 'react';
import { globalArbitrageEngine, ArbitrageOpportunity, MarketPair } from '../engine/arbitrageEngine';
import { globalAccessibilityKernel } from '../engine/accessibilityKernel';

export function ArbitrageWorkspace() {
  const [opportunities, setOpportunities] = useState<ArbitrageOpportunity[]>([]);
  const [pairs] = useState<MarketPair[]>(globalArbitrageEngine.getPairs());
  const [selectedPair, setSelectedPair] = useState<string>('BTC-USDT');
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<any>(null);

  useEffect(() => {
    setOpportunities(globalArbitrageEngine.getOpportunities());
    globalAccessibilityKernel.announce('Arbitrage workspace loaded. Monitoring 4 liquidity pairs.', 'polite');
  }, []);

  const handleScan = () => {
    const env = globalArbitrageEngine.runScan();
    setOpportunities([...env.payload]);
    globalAccessibilityKernel.announce('Arbitrage scan refreshed. Spreads updated.', 'polite');
  };

  const handleEvaluate = (oppId: string) => {
    setEvaluatingId(oppId);
    try {
      const { result } = globalArbitrageEngine.evaluatePaperTrade(oppId);
      setEvaluationResult(result);
      globalAccessibilityKernel.announce(`Paper trade evaluated for opportunity ${oppId}. Realized profit: $${result.realizedProfitUsd.toFixed(2)}`, 'assertive');
    } catch (err) {
      console.error(err);
    } finally {
      setEvaluatingId(null);
    }
  };

  const activeBook = globalArbitrageEngine.getOrderBook(selectedPair);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Arbitrage Analysis & Liquidity Spread</h2>
          <p className="text-xs text-slate-400">Real-time cross-exchange spread observation, fee/slippage breakdown, and paper execution.</p>
        </div>
        <button
          onClick={handleScan}
          className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors shadow-sm"
        >
          Scan Spreads Now
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Opportunities Table */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">Active Spread Opportunities</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="pb-3 px-2">Pair</th>
                  <th className="pb-3 px-2">Exchanges</th>
                  <th className="pb-3 px-2">Gross Spread</th>
                  <th className="pb-3 px-2">Net Spread</th>
                  <th className="pb-3 px-2">Net Profit</th>
                  <th className="pb-3 px-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {opportunities.map((opp) => (
                  <tr key={opp.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-2 font-mono font-medium text-white">{opp.pairId}</td>
                    <td className="py-3 px-2 text-slate-300">{opp.buyExchange} → {opp.sellExchange}</td>
                    <td className="py-3 px-2 font-mono text-emerald-400 tabular-nums">+{opp.grossSpreadPercent}%</td>
                    <td className="py-3 px-2 font-mono text-emerald-300 tabular-nums">+{opp.netSpreadPercent}%</td>
                    <td className="py-3 px-2 font-mono text-white tabular-nums">${opp.netProfitUsd}</td>
                    <td className="py-3 px-2">
                      <button
                        onClick={() => handleEvaluate(opp.id)}
                        disabled={evaluatingId === opp.id}
                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 transition-colors disabled:opacity-50"
                      >
                        {evaluatingId === opp.id ? 'Evaluating...' : 'Paper Trade'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Col: Order Book & Evaluation Result */}
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Order Book Depth</h3>
              <select
                value={selectedPair}
                onChange={(e) => setSelectedPair(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded px-2 py-1"
              >
                {pairs.map((p) => (
                  <option key={p.id} value={p.id}>{p.id}</option>
                ))}
              </select>
            </div>

            {activeBook && (
              <div className="space-y-3 font-mono text-xs">
                <div>
                  <span className="text-slate-400 text-[11px]">Exchange A Asks:</span>
                  {activeBook.bookA.asks.map((ask, idx) => (
                    <div key={idx} className="flex justify-between text-rose-400">
                      <span>${ask.price.toLocaleString()}</span>
                      <span>{ask.size} BTC</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-800 pt-2">
                  <span className="text-slate-400 text-[11px]">Exchange B Bids:</span>
                  {activeBook.bookB.bids.map((bid, idx) => (
                    <div key={idx} className="flex justify-between text-emerald-400">
                      <span>${bid.price.toLocaleString()}</span>
                      <span>{bid.size} BTC</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {evaluationResult && (
            <div className="bg-slate-900 border border-indigo-500/40 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-indigo-400">Paper Execution Result</h3>
              <div className="text-xs space-y-1 font-mono text-slate-300">
                <div>Opp ID: {evaluationResult.opportunityId}</div>
                <div>Exec Price: ${evaluationResult.simulatedExecutionPrice.toFixed(2)}</div>
                <div className="text-emerald-400 font-bold">Realized Profit: +${evaluationResult.realizedProfitUsd.toFixed(2)}</div>
                <div>Latency: {evaluationResult.executionLatencyMs}ms</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
