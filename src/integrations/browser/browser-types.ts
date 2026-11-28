/**
 * CRYPTIC v0.9.3 — Capability-Based Browser Control Adapter Types
 */

export type BrowserExecutionContext =
  | 'remote_browser'
  | 'aistudio_iframe'
  | 'cloud_run_origin'
  | 'local_chromebook';

export type BrowserCapabilityName =
  | 'discover'
  | 'metadata'
  | 'inspect'
  | 'navigate'
  | 'select_tab'
  | 'interact';

export type BrowserAuthorizationDecision = 'allowed' | 'pending_approval' | 'denied';

export interface BrowserCapabilityDescriptor {
  capability: BrowserCapabilityName;
  tier: 'read_only' | 'navigation_bounded' | 'interactive_approval_required';
  requiresUserApproval: boolean;
  allowedContexts: BrowserExecutionContext[];
  description: string;
}

export interface BrowserControlRequest {
  capability: BrowserCapabilityName;
  identity: string;
  origin: string;
  context: BrowserExecutionContext;
  tabId?: string;
  targetUrl?: string;
  selector?: string;
  action?: 'click' | 'focus' | 'read_aria' | 'scroll';
  approvalToken?: string;
}

export interface BrowserExecutionReceipt {
  requestId: string;
  identity: string;
  origin: string;
  context: BrowserExecutionContext;
  capability: BrowserCapabilityName;
  decision: BrowserAuthorizationDecision;
  result: Record<string, unknown> | null;
  error?: string;
  timestamp: string;
  verificationStatus: 'signed_verified' | 'approval_required' | 'policy_denied';
  receiptSignature: string;
}

export interface PendingBrowserApproval {
  requestId: string;
  request: BrowserControlRequest;
  reason: string;
  createdAt: string;
  expiresAt: string;
  status: 'pending' | 'approved' | 'rejected';
}
