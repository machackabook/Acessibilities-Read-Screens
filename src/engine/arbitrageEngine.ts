import { createEventEnvelope, EventEnvelope } from './eventContracts';

export interface MarketPair {
  id: string;
  baseAsset: string;
  quoteAsset: string;
  exchangeA: string;
  exchangeB: string;
}

export interface OrderBookLevel {
  price: number;
  size: number;
}

export interface OrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
}

export interface ArbitrageOpportunity {
  id: string;
  pairId: string;
  timestamp: number;
  buyExchange: string;
  sellExchange: string;
  buyPrice: number;
  sellPrice: number;
  grossSpreadPercent: number;
  netSpreadPercent: number;
  estimatedFeePercent: number;
  estimatedSlippagePercent: number;
  transferCostUsd: number;
  netProfitUsd: number;
  confidenceScore: number; // 0 - 100
  stale: boolean;
}

export interface PaperEvaluationResult {
  opportunityId: string;
  simulatedAt: number;
  executed: boolean;
  simulatedExecutionPrice: number;
  realizedProfitUsd: number;
  executionLatencyMs: number;
}

class ArbitrageEngine {
  private pairs: MarketPair[] = [
    { id: 'BTC-USDT', baseAsset: 'BTC', quoteAsset: 'USDT', exchangeA: 'Binance', exchangeB: 'Kraken' },
    { id: 'ETH-USDT', baseAsset: 'ETH', quoteAsset: 'USDT', exchangeA: 'Coinbase', exchangeB: 'Binance' },
    { id: 'SOL-USDT', baseAsset: 'SOL', quoteAsset: 'USDT', exchangeA: 'OKX', exchangeB: 'Bybit' },
    { id: 'AVAX-USDT', baseAsset: 'AVAX', quoteAsset: 'USDT', exchangeA: 'Kraken', exchangeB: 'Coinbase' },
  ];

  private orderBooks: Map<string, { bookA: OrderBook; bookB: OrderBook }> = new Map();
  private opportunities: ArbitrageOpportunity[] = [];
  private evaluations: PaperEvaluationResult[] = [];

  constructor() {
    this.seedMarketData();
  }

  private seedMarketData() {
    const now = Date.now();
    this.pairs.forEach((pair, idx) => {
      const basePrice = pair.id.startsWith('BTC') ? 92000 : pair.id.startsWith('ETH') ? 3400 : pair.id.startsWith('SOL') ? 210 : 35;
      const spreadDelta = basePrice * (0.0015 + idx * 0.0008);
      
      const bookA: OrderBook = {
        bids: [{ price: basePrice, size: 4.5 }, { price: basePrice - 5, size: 12.0 }],
        asks: [{ price: basePrice + spreadDelta, size: 3.2 }, { price: basePrice + spreadDelta + 5, size: 15.4 }],
      };
      const bookB: OrderBook = {
        bids: [{ price: basePrice + spreadDelta * 0.8, size: 5.0 }, { price: basePrice + spreadDelta * 0.8 - 5, size: 8.2 }],
        asks: [{ price: basePrice + spreadDelta * 1.2, size: 2.1 }, { price: basePrice + spreadDelta * 1.2 + 5, size: 10.0 }],
      };

      this.orderBooks.set(pair.id, { bookA, bookB });

      const opp: ArbitrageOpportunity = {
        id: `opp_${pair.id}_${idx}`,
        pairId: pair.id,
        timestamp: now - idx * 45000,
        buyExchange: pair.exchangeA,
        sellExchange: pair.exchangeB,
        buyPrice: bookA.asks[0].price,
        sellPrice: bookB.bids[0].price,
        grossSpreadPercent: Number(((spreadDelta / basePrice) * 100).toFixed(3)),
        netSpreadPercent: Number((((spreadDelta / basePrice) * 100) - 0.35).toFixed(3)),
        estimatedFeePercent: 0.2,
        estimatedSlippagePercent: 0.15,
        transferCostUsd: 1.25,
        netProfitUsd: Number((spreadDelta * 0.5 - 1.25).toFixed(2)),
        confidenceScore: 88 - idx * 4,
        stale: false,
      };

      this.opportunities.push(opp);
    });
  }

  public getPairs(): MarketPair[] {
    return this.pairs;
  }

  public getOrderBook(pairId: string) {
    return this.orderBooks.get(pairId);
  }

  public getOpportunities(): ArbitrageOpportunity[] {
    return this.opportunities;
  }

  public evaluatePaperTrade(opportunityId: string): { event: EventEnvelope<PaperEvaluationResult>; result: PaperEvaluationResult } {
    const opp = this.opportunities.find((o) => o.id === opportunityId);
    if (!opp) {
      throw new Error(`Opportunity ${opportunityId} not found`);
    }

    const result: PaperEvaluationResult = {
      opportunityId: opp.id,
      simulatedAt: Date.now(),
      executed: true,
      simulatedExecutionPrice: opp.buyPrice * 1.0005,
      realizedProfitUsd: opp.netProfitUsd * 0.95,
      executionLatencyMs: 42 + Math.floor(Math.random() * 25),
    };

    this.evaluations.push(result);
    const event = createEventEnvelope('arbitrage.evaluation', 'mod.arbitrage.core', result);
    return { event, result };
  }

  public runScan(): EventEnvelope<ArbitrageOpportunity[]> {
    const now = Date.now();
    // Simulate slight real-time price tick
    this.opportunities = this.opportunities.map((opp, i) => {
      const jitter = (Math.random() - 0.48) * 0.05;
      const newNet = Number((opp.netSpreadPercent + jitter).toFixed(3));
      return {
        ...opp,
        timestamp: now,
        netSpreadPercent: newNet,
        netProfitUsd: Number((opp.netProfitUsd * (1 + jitter / 10)).toFixed(2)),
        stale: false,
      };
    });

    return createEventEnvelope('arbitrage.opportunity', 'mod.arbitrage.core', this.opportunities);
  }
}

export const globalArbitrageEngine = new ArbitrageEngine();
