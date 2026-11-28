/**
 * CRYPTIC v0.9.3 — Capability-Based Browser Control Adapter
 *
 * Separates discovery, metadata, inspection, navigation, tab selection,
 * user-approved interaction, and HMAC-signed execution receipts.
 */

import crypto from 'node:crypto';
import {
  BROWSER_CAPABILITIES,
  evaluateBrowserCapabilityRequest,
  isOriginAllowlistedForBrowser,
} from './browser-policy.ts';
import type {
  BrowserControlRequest,
  BrowserExecutionReceipt,
  PendingBrowserApproval,
} from './browser-types.ts';
import { resolveNetworkRegistry } from '../registry/network-registry.ts';

export class BrowserControlAdapter {
  private readonly receiptSecret: string;
  private readonly pendingApprovals = new Map<string, PendingBrowserApproval>();
  private readonly receipts: BrowserExecutionReceipt[] = [];
  private readonly registeredTabs = [
    {
      tabId: 'tab-workstation-primary',
      title: 'Multiplexed Accessibility Terminal & WebGL Mesh',
      context: 'cloud_run_origin' as const,
      origin: 'http://localhost:3000',
      active: true,
    },
    {
      tabId: 'tab-basegrid-layer',
      title: 'thebasegrid.html — AI Storage Database Lattice',
      context: 'aistudio_iframe' as const,
      origin: 'http://localhost:3000',
      active: false,
    },
  ];

  constructor(secretOverride?: string) {
    this.receiptSecret =
      secretOverride?.trim() ||
      process.env.CRYPTIC_BROWSER_SECRET?.trim() ||
      crypto.randomBytes(32).toString('hex');
  }

  private signReceipt(fields: {
    requestId: string;
    identity: string;
    origin: string;
    capability: string;
    decision: string;
    timestamp: string;
  }): string {
    const canonical = `${fields.requestId}|${fields.identity}|${fields.origin}|${fields.capability}|${fields.decision}|${fields.timestamp}`;
    return crypto.createHmac('sha256', this.receiptSecret).update(canonical).digest('hex');
  }

  private createAndStoreReceipt(params: {
    requestId: string;
    identity: string;
    origin: string;
    context: BrowserControlRequest['context'];
    capability: BrowserControlRequest['capability'];
    decision: BrowserExecutionReceipt['decision'];
    result: Record<string, unknown> | null;
    error?: string;
    verificationStatus: BrowserExecutionReceipt['verificationStatus'];
  }): BrowserExecutionReceipt {
    const timestamp = new Date().toISOString();
    const receiptSignature = this.signReceipt({
      requestId: params.requestId,
      identity: params.identity,
      origin: params.origin,
      capability: params.capability,
      decision: params.decision,
      timestamp,
    });

    const receipt: BrowserExecutionReceipt = {
      ...params,
      timestamp,
      receiptSignature,
    };

    this.receipts.unshift(receipt);
    if (this.receipts.length > 200) {
      this.receipts.length = 200;
    }
    return receipt;
  }

  public getCapabilitiesSummary() {
    const registry = resolveNetworkRegistry();
    return {
      status: 'ok',
      adapterVersion: '0.9.3',
      capabilities: Object.values(BROWSER_CAPABILITIES),
      allowedOrigins: registry.allowedCorsOrigins,
      contextSeparation: {
        remote_browser: 'External operator browser control session (all 6 capabilities gated by origin + approval)',
        aistudio_iframe: 'Sandboxed AI Studio preview iframe (discover, metadata, inspect only)',
        cloud_run_origin: 'Hosted Cloud Run app origin (discover, metadata, inspect, allowlisted navigate)',
        local_chromebook: 'Out-of-band local Chromebook host via outbound bridge federation',
      },
      pendingApprovals: Array.from(this.pendingApprovals.values()).filter((p) => p.status === 'pending'),
      tabs: this.registeredTabs,
    };
  }

  public execute(rawRequest: Partial<BrowserControlRequest>): {
    statusCode: number;
    receipt: BrowserExecutionReceipt;
    approvalRequired?: PendingBrowserApproval;
  } {
    const requestId = `brq_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // Verify if a pre-approved requestId token was supplied
    let approvedRecord: PendingBrowserApproval | undefined;
    if (typeof rawRequest.approvalToken === 'string' && rawRequest.approvalToken.trim()) {
      const candidate = this.pendingApprovals.get(rawRequest.approvalToken.trim());
      if (candidate && candidate.status === 'approved' && Date.parse(candidate.expiresAt) > Date.now()) {
        approvedRecord = candidate;
      }
    }

    const evaluation = evaluateBrowserCapabilityRequest(rawRequest, Boolean(approvedRecord));

    const safeIdentity = typeof rawRequest.identity === 'string' && rawRequest.identity.trim() ? rawRequest.identity.trim() : 'unknown';
    const safeOrigin = typeof rawRequest.origin === 'string' && rawRequest.origin.trim() ? rawRequest.origin.trim() : 'unknown';
    const safeContext = (rawRequest.context || 'remote_browser') as BrowserControlRequest['context'];
    const safeCap = (rawRequest.capability || 'discover') as BrowserControlRequest['capability'];

    if (!evaluation.validArguments) {
      const receipt = this.createAndStoreReceipt({
        requestId,
        identity: safeIdentity,
        origin: safeOrigin,
        context: safeContext,
        capability: safeCap,
        decision: 'denied',
        result: null,
        error: evaluation.reason,
        verificationStatus: 'policy_denied',
      });
      return { statusCode: 400, receipt };
    }

    if (evaluation.decision === 'denied') {
      const receipt = this.createAndStoreReceipt({
        requestId,
        identity: safeIdentity,
        origin: safeOrigin,
        context: safeContext,
        capability: safeCap,
        decision: 'denied',
        result: null,
        error: evaluation.reason,
        verificationStatus: 'policy_denied',
      });
      return { statusCode: 403, receipt };
    }

    if (evaluation.decision === 'pending_approval') {
      const pending: PendingBrowserApproval = {
        requestId,
        request: rawRequest as BrowserControlRequest,
        reason: evaluation.reason,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        status: 'pending',
      };
      this.pendingApprovals.set(requestId, pending);

      const receipt = this.createAndStoreReceipt({
        requestId,
        identity: safeIdentity,
        origin: safeOrigin,
        context: safeContext,
        capability: safeCap,
        decision: 'pending_approval',
        result: {
          approvalRequestId: requestId,
          expiresAt: pending.expiresAt,
          instructions: 'Operator must explicitly approve via POST /api/browser/approve before execution.',
        },
        verificationStatus: 'approval_required',
      });
      return { statusCode: 202, receipt, approvalRequired: pending };
    }

    // Consume single-use approval if present
    if (approvedRecord) {
      this.pendingApprovals.delete(approvedRecord.requestId);
    }

    const req = rawRequest as BrowserControlRequest;
    let resultPayload: Record<string, unknown> = {};

    switch (req.capability) {
      case 'discover':
        resultPayload = {
          capabilities: Object.keys(BROWSER_CAPABILITIES),
          tabs: this.registeredTabs,
          context: req.context,
        };
        break;
      case 'metadata':
        resultPayload = {
          activeTab: this.registeredTabs.find((t) => t.active) || this.registeredTabs[0],
          originAllowlisted: isOriginAllowlistedForBrowser(req.origin),
          accessibilityStandard: 'WCAG 2.2 AAA / WAI-ARIA 1.3',
        };
        break;
      case 'inspect':
        resultPayload = {
          landmarks: ['banner', 'navigation', 'main', 'complementary', 'contentinfo'],
          panes: ['codex (8080)', 'gemini (8081)', 'amazonq (8082)'],
          redactedSecrets: true,
        };
        break;
      case 'select_tab': {
        const targetTab = this.registeredTabs.find((t) => t.tabId === req.tabId) || this.registeredTabs[0];
        this.registeredTabs.forEach((t) => {
          t.active = t.tabId === targetTab.tabId;
        });
        resultPayload = { selectedTab: targetTab };
        break;
      }
      case 'navigate':
        resultPayload = {
          navigatedTo: req.targetUrl,
          originVerified: true,
          context: req.context,
        };
        break;
      case 'interact':
        resultPayload = {
          executedAction: req.action,
          selector: req.selector || '#masterWorkspace',
          approvedByOperator: true,
        };
        break;
    }

    const receipt = this.createAndStoreReceipt({
      requestId,
      identity: req.identity,
      origin: req.origin,
      context: req.context,
      capability: req.capability,
      decision: 'allowed',
      result: resultPayload,
      verificationStatus: 'signed_verified',
    });

    return { statusCode: 200, receipt };
  }

  public resolveApproval(requestId: string, approve: boolean, operatorIdentity = 'workstation-operator') {
    if (!requestId || typeof requestId !== 'string') {
      return { ok: false as const, statusCode: 400, error: 'Invalid argument: requestId is required.' };
    }
    const pending = this.pendingApprovals.get(requestId.trim());
    if (!pending) {
      return { ok: false as const, statusCode: 404, error: `Approval request "${requestId}" not found.` };
    }
    if (Date.now() > Date.parse(pending.expiresAt)) {
      this.pendingApprovals.delete(pending.requestId);
      return { ok: false as const, statusCode: 410, error: `Approval request "${requestId}" expired.` };
    }

    if (!approve) {
      pending.status = 'rejected';
      const rejectedReceipt = this.createAndStoreReceipt({
        requestId: pending.requestId,
        identity: pending.request.identity,
        origin: pending.request.origin,
        context: pending.request.context,
        capability: pending.request.capability,
        decision: 'denied',
        result: null,
        error: `Rejected by ${operatorIdentity}`,
        verificationStatus: 'policy_denied',
      });
      this.pendingApprovals.delete(pending.requestId);
      return { ok: true as const, statusCode: 200, approved: false, receipt: rejectedReceipt };
    }

    pending.status = 'approved';
    const execResult = this.execute({
      ...pending.request,
      approvalToken: pending.requestId,
    });
    return { ok: true as const, statusCode: execResult.statusCode, approved: true, receipt: execResult.receipt };
  }

  public getReceipts(limit = 50): BrowserExecutionReceipt[] {
    return this.receipts.slice(0, Math.max(1, Math.min(limit, 200)));
  }
}

export const browserControlAdapter = new BrowserControlAdapter();
