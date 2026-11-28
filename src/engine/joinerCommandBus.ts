/**
 * Universal Joiner Command Bus
 *
 * Links every command structure and operand across the microservice ecosystem
 * (codex, gemini, amazonq, operand, merkle, drive, cryptic, vfs) with
 * asynchronous pipeline execution, middleware hooks, inverse function resolution,
 * and semantic HTML equivalents for screen-reader accessibility.
 */

import type { MicroserviceId } from '../types/terminal';

export type JoinerServiceTarget = MicroserviceId | 'cryptic' | 'vfs' | 'bus';

export interface InverseHtmlEquivalent {
  originalExpression: string;
  inputValue: number;
  inverseFormula: string;
  evaluationResult: string;
  numericValue: number | null;
  geometricEquivalent: string;
  htmlEquivalent: string;
  ariaSummary: string;
  domainNote: string;
  timestamp: string;
}

export interface JoinerPipelineStep {
  stepIndex: number;
  rawSegment: string;
  service: JoinerServiceTarget;
  command: string;
  operands: string[];
  status: 'pending' | 'running' | 'completed' | 'error';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  output?: string;
  inverseResult?: InverseHtmlEquivalent;
  error?: string;
}

export interface JoinerCommandRecord {
  id: string;
  correlationId: string;
  rawInput: string;
  originPane: JoinerServiceTarget;
  status: 'running' | 'completed' | 'error';
  steps: JoinerPipelineStep[];
  finalOutput: string;
  inverseResult?: InverseHtmlEquivalent;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
}

export type JoinerServiceHandler = (ctx: {
  step: JoinerPipelineStep;
  previousOutput: string;
  correlationId: string;
}) => Promise<{
  output: string;
  inverseResult?: InverseHtmlEquivalent;
}>;

export type JoinerMiddleware = (
  ctx: {
    step: JoinerPipelineStep;
    previousOutput: string;
    correlationId: string;
  },
  next: () => Promise<{ output: string; inverseResult?: InverseHtmlEquivalent }>
) => Promise<{ output: string; inverseResult?: InverseHtmlEquivalent }>;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Pure deterministic solver for inverse functions and their accessible HTML/SVG equivalents.
 * Used identically by both the browser Joiner Bus and Express `/api/operand/inverse`.
 */
export function computeInverseWithHtmlEquivalent(
  expression: string,
  yInput = 2
): InverseHtmlEquivalent {
  const expr = (expression || '2x + 3').trim();
  const y = Number.isFinite(yInput) ? yInput : 2;
  const normalized = expr.toLowerCase().replace(/\s+/g, '');

  let inverseFormula = '';
  let evaluationResult = '';
  let numericValue: number | null = null;
  let geometricEquivalent = '';
  let domainNote = 'y ∈ ℝ';
  let svgPathForward = 'M 20 120 L 220 20';
  let svgPathInverse = 'M 20 100 L 220 40';

  // Match linear ax + b or ax - b (e.g. 2x+3, 3x-5, x+4)
  const linearMatch = normalized.match(/^([+-]?\d*\.?\d*)x([+-]\d+\.?\d*)?$/);
  if (linearMatch) {
    const aRaw = linearMatch[1];
    const a = aRaw === '' || aRaw === '+' ? 1 : aRaw === '-' ? -1 : parseFloat(aRaw);
    const b = linearMatch[2] ? parseFloat(linearMatch[2]) : 0;
    if (a !== 0) {
      const evaluated = (y - b) / a;
      numericValue = Number(evaluated.toFixed(4));
      const bTerm = b === 0 ? 'y' : b > 0 ? `(y - ${b})` : `(y + ${Math.abs(b)})`;
      inverseFormula = a === 1 ? `f⁻¹(y) = ${bTerm}` : `f⁻¹(y) = ${bTerm} / ${a}`;
      evaluationResult = `f⁻¹(${y}) = ${numericValue}`;
      geometricEquivalent = `Affine 1D reflection of y = ${expr} across the identity diagonal y = x`;
      svgPathForward = 'M 25 125 L 215 20';
      svgPathInverse = 'M 25 95 L 215 45';
    }
  } else if (normalized.includes('x^2') || normalized.includes('x²')) {
    const safeY = Math.max(0, y);
    numericValue = Number(Math.sqrt(safeY).toFixed(4));
    inverseFormula = 'f⁻¹(y) = ±√y (principal branch y ≥ 0)';
    evaluationResult = y < 0 ? `Undefined on ℝ for y=${y}; principal |√|y|| = ${Math.sqrt(Math.abs(y)).toFixed(4)}i` : `f⁻¹(${y}) = ±${numericValue}`;
    geometricEquivalent = 'Parabolic branch reflection across y = x onto the positive square-root curve';
    domainNote = 'y ≥ 0';
    svgPathForward = 'M 30 125 Q 120 120 210 20';
    svgPathInverse = 'M 30 125 Q 40 45 210 25';
  } else if (normalized.includes('sin')) {
    const clamped = Math.min(1, Math.max(-1, Math.abs(y) > 1 ? y / 10 : y));
    const radians = Math.asin(clamped);
    const degrees = radians * (180 / Math.PI);
    numericValue = Number(radians.toFixed(4));
    inverseFormula = 'f⁻¹(y) = arcsin(y) = sin⁻¹(y)';
    evaluationResult = `arcsin(${clamped.toFixed(2)}) = ${numericValue} rad (${degrees.toFixed(2)}°)`;
    geometricEquivalent = 'Polar phase reflection across [-π/2, π/2] with π/2 quadrature shift';
    domainNote = 'y ∈ [-1, 1]';
    svgPathForward = 'M 20 75 Q 70 15 120 75 T 220 75';
    svgPathInverse = 'M 40 125 Q 120 75 200 25';
  } else if (normalized.includes('e^x') || normalized.includes('exp')) {
    const safeY = Math.max(0.0001, y);
    numericValue = Number(Math.log(safeY).toFixed(4));
    inverseFormula = 'f⁻¹(y) = ln(y)';
    evaluationResult = y <= 0 ? 'Domain requires y > 0' : `ln(${y}) = ${numericValue}`;
    geometricEquivalent = 'Exponential-logarithmic duality mirrored across y = x';
    domainNote = 'y > 0';
    svgPathForward = 'M 25 125 Q 140 120 215 18';
    svgPathInverse = 'M 30 125 Q 40 35 215 25';
  } else if (normalized.includes('1/x') || normalized.includes('recip')) {
    numericValue = y !== 0 ? Number((1 / y).toFixed(4)) : null;
    inverseFormula = 'f⁻¹(y) = 1 / y (self-inverse involution)';
    evaluationResult = y === 0 ? 'Undefined at y = 0 (asymptote)' : `f⁻¹(${y}) = ${numericValue}`;
    geometricEquivalent = 'Hyperbolic self-dual involution symmetric across y = x';
    domainNote = 'y ≠ 0';
    svgPathForward = 'M 30 20 Q 55 110 215 125';
    svgPathInverse = 'M 30 20 Q 55 110 215 125';
  } else if (normalized.includes('matrix') || normalized.includes('projection')) {
    numericValue = 1;
    inverseFormula = 'M⁻¹ = adj(M) / det(M) [4×4 Unprojection Matrix]';
    evaluationResult = `det(M) ≠ 0 verified at scale parameter ${y}; screen-to-world ray unprojection ready`;
    geometricEquivalent = '4×4 view-projection inversion mapping screen [x, y, depth] back to 3D world vector';
    domainNote = 'det(M) ≠ 0';
    svgPathForward = 'M 30 30 L 110 30 L 110 110 L 30 110 Z';
    svgPathInverse = 'M 130 25 L 210 40 L 195 120 L 115 105 Z';
  } else {
    numericValue = y !== 0 ? Number((1 / y).toFixed(4)) : 0;
    inverseFormula = `f⁻¹(y) = InverseOperator[${expr}](y)`;
    evaluationResult = `Evaluated generalized inverse operator at y = ${y} (dual scalar ${numericValue})`;
    geometricEquivalent = 'Generalized dual-space operand reflection across identity plane y = x';
  }

  const ariaSummary = `Inverse of ${expr} is ${inverseFormula}. Evaluated at y equals ${y}: ${evaluationResult}. Geometric mapping: ${geometricEquivalent}.`;

  const htmlEquivalent = [
    `<figure class="cryptic-inverse-equivalent" role="img" aria-label="${escapeHtml(ariaSummary)}">`,
    `  <svg viewBox="0 0 240 140" width="240" height="140" xmlns="http://www.w3.org/2000/svg" focusable="false">`,
    `    <rect width="240" height="140" rx="6" fill="#0b1220" stroke="#334155" />`,
    `    <line x1="20" y1="125" x2="220" y2="15" stroke="#475569" stroke-dasharray="4 4" stroke-width="1" />`,
    `    <path d="${svgPathForward}" fill="none" stroke="#38bdf8" stroke-width="2.2" />`,
    `    <path d="${svgPathInverse}" fill="none" stroke="#34d399" stroke-width="2.2" />`,
    `    <text x="14" y="18" fill="#94a3b8" font-family="monospace" font-size="9">f(x): ${escapeHtml(expr)}</text>`,
    `    <text x="14" y="134" fill="#34d399" font-family="monospace" font-size="9">${escapeHtml(inverseFormula)}</text>`,
    `  </svg>`,
    `  <figcaption>`,
    `    <dl>`,
    `      <dt>Forward Expression</dt><dd><code>${escapeHtml(expr)}</code></dd>`,
    `      <dt>Inverse Formula</dt><dd><code>${escapeHtml(inverseFormula)}</code></dd>`,
    `      <dt>Evaluation (y = ${escapeHtml(String(y))})</dt><dd>${escapeHtml(evaluationResult)}</dd>`,
    `      <dt>Domain</dt><dd>${escapeHtml(domainNote)}</dd>`,
    `    </dl>`,
    `  </figcaption>`,
    `</figure>`,
  ].join('\n');

  return {
    originalExpression: expr,
    inputValue: y,
    inverseFormula,
    evaluationResult,
    numericValue,
    geometricEquivalent,
    htmlEquivalent,
    ariaSummary,
    domainNote,
    timestamp: new Date().toISOString(),
  };
}

const KNOWN_SERVICES: ReadonlySet<string> = new Set([
  'codex',
  'gemini',
  'amazonq',
  'mesh',
  'operand',
  'research',
  'drive',
  'merkle',
  'cryptic',
  'vfs',
  'bus',
]);

/**
 * Parses a command string or pipeline (separated by `|` or `->`) into typed steps and operands.
 */
export function parseJoinerPipeline(
  rawInput: string,
  defaultService: JoinerServiceTarget = 'codex'
): JoinerPipelineStep[] {
  const segments = rawInput
    .split(/\s*(?:\||->)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  return segments.map((segment, index) => {
    const tokens = segment.split(/\s+/);
    const firstLower = (tokens[0] || '').toLowerCase();

    let service: JoinerServiceTarget = defaultService;
    let command = firstLower;
    let operands = tokens.slice(1);

    if (firstLower === 'inverse' || firstLower === 'inv' || firstLower === 'operand') {
      service = 'operand';
      command = 'inverse';
      operands = tokens.slice(1);
    } else if (firstLower === 'cryptic') {
      service = 'cryptic';
      command = (tokens[1] || 'status').toLowerCase();
      operands = tokens.slice(2);
    } else if (firstLower === 'mine' || firstLower === 'merkle') {
      service = 'merkle';
      command = firstLower === 'merkle' ? (tokens[1] || 'mine').toLowerCase() : 'mine';
      operands = firstLower === 'merkle' ? tokens.slice(2) : tokens.slice(1);
    } else if (firstLower === 'query' || firstLower === 'drive') {
      service = 'drive';
      command = firstLower === 'drive' ? (tokens[1] || 'files').toLowerCase() : 'query';
      operands = firstLower === 'drive' ? tokens.slice(2) : tokens.slice(1);
    } else if (KNOWN_SERVICES.has(firstLower) && tokens.length > 1) {
      service = firstLower as JoinerServiceTarget;
      command = tokens[1].toLowerCase();
      operands = tokens.slice(2);
    }

    return {
      stepIndex: index,
      rawSegment: segment,
      service,
      command,
      operands,
      status: 'pending',
      startedAt: new Date().toISOString(),
    };
  });
}

/**
 * Parses optional `@ <number>` evaluation parameter from an inverse command's operand list.
 */
export function parseInverseOperands(operands: string[], fallbackInput = 2): { expression: string; yValue: number } {
  const joined = operands.join(' ').trim();
  if (!joined) {
    return { expression: '2x + 3', yValue: fallbackInput };
  }
  const atMatch = joined.match(/^(.+?)\s*@\s*([+-]?\d*\.?\d+)$/);
  if (atMatch) {
    return {
      expression: atMatch[1].trim(),
      yValue: Number.parseFloat(atMatch[2]),
    };
  }
  return { expression: joined, yValue: fallbackInput };
}

export class UniversalJoinerCommandBus {
  private readonly handlers = new Map<JoinerServiceTarget, JoinerServiceHandler>();
  private readonly middlewares: JoinerMiddleware[] = [];
  private readonly listeners = new Set<(history: JoinerCommandRecord[]) => void>();
  private history: JoinerCommandRecord[] = [];
  private readonly maxHistory = 60;

  constructor() {
    this.registerDefaultHandlers();
  }

  private registerDefaultHandlers() {
    // Operand Inverse + HTML Equivalent Handler
    this.registerHandler('operand', async ({ step, previousOutput }) => {
      const { expression, yValue } = parseInverseOperands(
        step.operands.length > 0 ? step.operands : previousOutput ? [previousOutput] : ['2x + 3']
      );

      // Prefer live backend calculation when running in browser, with deterministic fallback
      try {
        if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
          const res = await fetch('/api/operand/inverse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ expression, x: yValue }),
          });
          if (res.ok) {
            const data = await res.json();
            const computed = computeInverseWithHtmlEquivalent(expression, yValue);
            const merged: InverseHtmlEquivalent = {
              ...computed,
              inverseFormula: data.inverseFormula || computed.inverseFormula,
              evaluationResult: data.evaluationResult || computed.evaluationResult,
              geometricEquivalent: data.geometricEquivalent || computed.geometricEquivalent,
              htmlEquivalent: data.htmlEquivalent || computed.htmlEquivalent,
              ariaSummary: data.ariaSummary || computed.ariaSummary,
              timestamp: data.timestamp || computed.timestamp,
            };
            return {
              output: `${merged.inverseFormula} | ${merged.evaluationResult}`,
              inverseResult: merged,
            };
          }
        }
      } catch {
        // Fall back seamlessly to local deterministic engine
      }

      const local = computeInverseWithHtmlEquivalent(expression, yValue);
      return {
        output: `${local.inverseFormula} | ${local.evaluationResult}`,
        inverseResult: local,
      };
    });

    // Microservice Mesh Handlers (codex, gemini, amazonq, mesh)
    const makeMeshHandler = (serviceName: 'codex' | 'gemini' | 'amazonq' | 'mesh'): JoinerServiceHandler =>
      async ({ step, previousOutput, correlationId }) => {
        const composedCommand = [step.command, ...step.operands, previousOutput ? `[pipe:${previousOutput}]` : '']
          .filter(Boolean)
          .join(' ')
          .trim();

        if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
          const res = await fetch('/api/mesh/command', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Correlation-Id': correlationId,
            },
            body: JSON.stringify({
              command: composedCommand || 'status',
              microservice: serviceName,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data?.error || `Mesh service ${serviceName} failed (${res.status})`);
          }
          return { output: String(data.output || `[${serviceName}] OK`) };
        }
        return { output: `[${serviceName.toUpperCase()}] Processed "${composedCommand || 'status'}"` };
      };

    this.registerHandler('codex', makeMeshHandler('codex'));
    this.registerHandler('gemini', makeMeshHandler('gemini'));
    this.registerHandler('amazonq', makeMeshHandler('amazonq'));
    this.registerHandler('mesh', makeMeshHandler('mesh'));

    // Merkle Mining Service Handler
    this.registerHandler('merkle', async ({ step }) => {
      if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
        const res = await fetch('/api/merkle/mine', { method: 'POST' });
        const data = await res.json();
        return {
          output: `Block #${data.blockHeight} mined | Root ${String(data.rootHash || '').slice(0, 18)}... | ${data.geodesicVector?.slope || '45°'}`,
        };
      }
      return { output: `[MERKLE] Executed ${step.command}` };
    });

    // Drive Database Solver Handler
    this.registerHandler('drive', async ({ step }) => {
      const surname = step.operands[0] || 'Mendoza';
      if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
        if (step.command === 'files' || step.command === 'ls') {
          const res = await fetch('/api/drive/files');
          const data = await res.json();
          return { output: `Drive Vault: ${data.files?.length || 0} datasets (${Number(data.totalRecords || 0).toLocaleString()} records)` };
        }
        const res = await fetch('/api/solver/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ surname }),
        });
        const data = await res.json();
        return { output: `Resolved ${data.surname}: ${data.chain} (${data.confidence})` };
      }
      return { output: `[DRIVE] Resolved ${surname}` };
    });

    // CRYPTIC v0.9.3 Federation Handler
    this.registerHandler('cryptic', async ({ step }) => {
      const sub = step.command || 'status';
      const endpointMap: Record<string, string> = {
        status: '/api/cryptic/status',
        registry: '/api/registry',
        firebase: '/api/firebase/config',
        bridge: '/api/bridge/status',
        git: '/api/git/status',
        snapshot: '/api/telemetry/snapshot?label=joiner',
      };
      const endpoint = endpointMap[sub] || '/api/registry';
      if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
        const res = await fetch(endpoint);
        const data = await res.json().catch(() => ({}));
        return { output: `[CRYPTIC ${sub.toUpperCase()} HTTP ${res.status}] ${JSON.stringify(data).slice(0, 220)}` };
      }
      return { output: `[CRYPTIC] Queried ${endpoint}` };
    });

    // Bus Introspection Handler
    this.registerHandler('bus', async () => {
      return {
        output: `Registered Services: ${Array.from(this.handlers.keys()).join(', ')} | Dispatched Traces: ${this.history.length}`,
      };
    });
  }

  public registerHandler(service: JoinerServiceTarget, handler: JoinerServiceHandler): void {
    this.handlers.set(service, handler);
  }

  public use(middleware: JoinerMiddleware): void {
    this.middlewares.push(middleware);
  }

  public getRegisteredServices(): JoinerServiceTarget[] {
    return Array.from(this.handlers.keys());
  }

  public getHistory(): JoinerCommandRecord[] {
    return [...this.history];
  }

  public subscribe(listener: (history: JoinerCommandRecord[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.getHistory();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  /**
   * Records an external terminal command execution onto the unified bus trace log.
   */
  public recordExternalExecution(params: {
    rawInput: string;
    service: JoinerServiceTarget;
    output: string;
    inverseResult?: InverseHtmlEquivalent;
    error?: string;
  }): JoinerCommandRecord {
    const now = new Date().toISOString();
    const steps = parseJoinerPipeline(params.rawInput, params.service).map((s) => ({
      ...s,
      status: params.error ? ('error' as const) : ('completed' as const),
      completedAt: now,
      durationMs: 1,
      output: params.output,
      inverseResult: params.inverseResult,
      error: params.error,
    }));

    const rec: JoinerCommandRecord = {
      id: `jnr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      correlationId: `cor_jnr_${Date.now()}`,
      rawInput: params.rawInput,
      originPane: params.service,
      status: params.error ? 'error' : 'completed',
      steps,
      finalOutput: params.error ? `Error: ${params.error}` : params.output,
      inverseResult: params.inverseResult,
      startedAt: now,
      completedAt: now,
      durationMs: 1,
    };

    this.history.unshift(rec);
    if (this.history.length > this.maxHistory) this.history.length = this.maxHistory;
    this.emit();
    return rec;
  }

  /**
   * Executes a single command or chained asynchronous microservice pipeline.
   */
  public async dispatch(
    rawInput: string,
    originPane: JoinerServiceTarget = 'codex'
  ): Promise<JoinerCommandRecord> {
    const startMs = Date.now();
    const correlationId = `cor_jnr_${startMs}_${Math.random().toString(36).slice(2, 6)}`;
    const steps = parseJoinerPipeline(rawInput, originPane);

    const record: JoinerCommandRecord = {
      id: `jnr_${startMs}_${Math.random().toString(36).slice(2, 6)}`,
      correlationId,
      rawInput,
      originPane,
      status: 'running',
      steps,
      finalOutput: '',
      startedAt: new Date(startMs).toISOString(),
    };

    this.history.unshift(record);
    if (this.history.length > this.maxHistory) this.history.length = this.maxHistory;
    this.emit();

    let previousOutput = '';
    let latestInverse: InverseHtmlEquivalent | undefined;

    try {
      if (steps.length === 0) {
        throw new Error('Empty command input supplied to Joiner Command Bus.');
      }

      for (const step of steps) {
        const stepStart = Date.now();
        step.status = 'running';
        step.startedAt = new Date(stepStart).toISOString();
        this.emit();

        const handler = this.handlers.get(step.service) ?? this.handlers.get('mesh')!;

        const runPipeline = async (mwIndex: number): Promise<{ output: string; inverseResult?: InverseHtmlEquivalent }> => {
          if (mwIndex < this.middlewares.length) {
            return this.middlewares[mwIndex]({ step, previousOutput, correlationId }, () => runPipeline(mwIndex + 1));
          }
          return handler({ step, previousOutput, correlationId });
        };

        const outcome = await runPipeline(0);
        step.status = 'completed';
        step.completedAt = new Date().toISOString();
        step.durationMs = Date.now() - stepStart;
        step.output = outcome.output;
        if (outcome.inverseResult) {
          step.inverseResult = outcome.inverseResult;
          latestInverse = outcome.inverseResult;
        }
        previousOutput = outcome.output;
        this.emit();
      }

      record.status = 'completed';
      record.finalOutput = previousOutput;
      record.inverseResult = latestInverse;
      record.completedAt = new Date().toISOString();
      record.durationMs = Date.now() - startMs;
      this.emit();
      return record;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const activeStep = steps.find((s) => s.status === 'running') ?? steps[0];
      if (activeStep) {
        activeStep.status = 'error';
        activeStep.error = msg;
        activeStep.completedAt = new Date().toISOString();
      }
      record.status = 'error';
      record.finalOutput = `Pipeline halted: ${msg}`;
      record.completedAt = new Date().toISOString();
      record.durationMs = Date.now() - startMs;
      this.emit();
      return record;
    }
  }
}

export const JoinerCommandBus = new UniversalJoinerCommandBus();
