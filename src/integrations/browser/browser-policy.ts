/**
 * CRYPTIC v0.9.3 — Browser Control Origin & Context Policy
 *
 * Explicitly separates remote browser, AI Studio iframe, Cloud Run origin,
 * and local Chromebook contexts, enforcing origin allowlists and user approval gates.
 */

import { resolveNetworkRegistry } from '../registry/network-registry.ts';
import type {
  BrowserAuthorizationDecision,
  BrowserCapabilityDescriptor,
  BrowserCapabilityName,
  BrowserControlRequest,
  BrowserExecutionContext,
} from './browser-types.ts';

export const BROWSER_CAPABILITIES: Record<BrowserCapabilityName, BrowserCapabilityDescriptor> = {
  discover: {
    capability: 'discover',
    tier: 'read_only',
    requiresUserApproval: false,
    allowedContexts: ['remote_browser', 'aistudio_iframe', 'cloud_run_origin', 'local_chromebook'],
    description: 'Discover available browser control capabilities, context boundaries, and registered tabs.',
  },
  metadata: {
    capability: 'metadata',
    tier: 'read_only',
    requiresUserApproval: false,
    allowedContexts: ['remote_browser', 'aistudio_iframe', 'cloud_run_origin', 'local_chromebook'],
    description: 'Read current page title, active origin, ARIA landmark count, and viewport metadata.',
  },
  inspect: {
    capability: 'inspect',
    tier: 'read_only',
    requiresUserApproval: false,
    allowedContexts: ['remote_browser', 'aistudio_iframe', 'cloud_run_origin', 'local_chromebook'],
    description: 'Read-only inspection of accessibility landmarks, active focus element, and sanitized summary.',
  },
  select_tab: {
    capability: 'select_tab',
    tier: 'navigation_bounded',
    requiresUserApproval: true,
    allowedContexts: ['remote_browser', 'local_chromebook'],
    description: 'Select an allowlisted browser tab (disallowed inside sandboxed AI Studio iframe; requires approval).',
  },
  navigate: {
    capability: 'navigate',
    tier: 'navigation_bounded',
    requiresUserApproval: true,
    allowedContexts: ['remote_browser', 'cloud_run_origin', 'local_chromebook'],
    description: 'Navigate within explicitly allowlisted origins after operator approval.',
  },
  interact: {
    capability: 'interact',
    tier: 'interactive_approval_required',
    requiresUserApproval: true,
    allowedContexts: ['remote_browser', 'local_chromebook'],
    description: 'Perform a bounded UI interaction (focus/click/scroll/read_aria) only after explicit user approval.',
  },
};

export const VALID_BROWSER_CONTEXTS: readonly BrowserExecutionContext[] = [
  'remote_browser',
  'aistudio_iframe',
  'cloud_run_origin',
  'local_chromebook',
];

export interface BrowserPolicyEvaluation {
  validArguments: boolean;
  decision: BrowserAuthorizationDecision;
  reason: string;
  errorCode?: string;
}

export function isOriginAllowlistedForBrowser(rawOrigin: string): boolean {
  if (!rawOrigin || typeof rawOrigin !== 'string') return false;
  const normalized = rawOrigin.trim().replace(/\/+$/, '');
  const registry = resolveNetworkRegistry();
  return registry.allowedCorsOrigins.includes(normalized);
}

export function evaluateBrowserCapabilityRequest(
  req: Partial<BrowserControlRequest>,
  hasValidApproval = false
): BrowserPolicyEvaluation {
  if (!req || typeof req !== 'object') {
    return {
      validArguments: false,
      decision: 'denied',
      errorCode: 'INVALID_ARGUMENT',
      reason: 'Invalid argument: request payload object is required.',
    };
  }

  if (typeof req.capability !== 'string' || !(req.capability in BROWSER_CAPABILITIES)) {
    return {
      validArguments: false,
      decision: 'denied',
      errorCode: 'INVALID_ARGUMENT',
      reason: `Invalid argument: capability must be one of ${Object.keys(BROWSER_CAPABILITIES).join(', ')}.`,
    };
  }

  if (typeof req.identity !== 'string' || !req.identity.trim()) {
    return {
      validArguments: false,
      decision: 'denied',
      errorCode: 'INVALID_ARGUMENT',
      reason: 'Invalid argument: "identity" string is required.',
    };
  }

  if (typeof req.origin !== 'string' || !req.origin.trim()) {
    return {
      validArguments: false,
      decision: 'denied',
      errorCode: 'INVALID_ARGUMENT',
      reason: 'Invalid argument: "origin" string is required.',
    };
  }

  if (typeof req.context !== 'string' || !VALID_BROWSER_CONTEXTS.includes(req.context as BrowserExecutionContext)) {
    return {
      validArguments: false,
      decision: 'denied',
      errorCode: 'INVALID_ARGUMENT',
      reason: `Invalid argument: "context" must be one of ${VALID_BROWSER_CONTEXTS.join(', ')}.`,
    };
  }

  const descriptor = BROWSER_CAPABILITIES[req.capability as BrowserCapabilityName];
  const originNormalized = req.origin.trim().replace(/\/+$/, '');

  // Strictly block unsafe protocols or non-allowlisted origins
  if (/^(javascript|data|file|vbscript):/i.test(originNormalized)) {
    return {
      validArguments: true,
      decision: 'denied',
      errorCode: 'UNSAFE_ORIGIN_SCHEME',
      reason: `Origin scheme in "${originNormalized}" is forbidden.`,
    };
  }

  if (!isOriginAllowlistedForBrowser(originNormalized)) {
    return {
      validArguments: true,
      decision: 'denied',
      errorCode: 'BROWSER_ORIGIN_FORBIDDEN',
      reason: `Origin "${originNormalized}" is outside the allowlisted CRYPTIC browser control boundary.`,
    };
  }

  if (!descriptor.allowedContexts.includes(req.context as BrowserExecutionContext)) {
    return {
      validArguments: true,
      decision: 'denied',
      errorCode: 'CONTEXT_BOUNDARY_DENIED',
      reason: `Capability "${req.capability}" is not permitted inside "${req.context}" boundary.`,
    };
  }

  if (req.capability === 'navigate') {
    if (typeof req.targetUrl !== 'string' || !req.targetUrl.trim()) {
      return {
        validArguments: false,
        decision: 'denied',
        errorCode: 'INVALID_ARGUMENT',
        reason: 'Invalid argument: "targetUrl" is required for navigate capability.',
      };
    }
    try {
      const parsed = new URL(req.targetUrl);
      if (!isOriginAllowlistedForBrowser(parsed.origin)) {
        return {
          validArguments: true,
          decision: 'denied',
          errorCode: 'NAVIGATION_TARGET_FORBIDDEN',
          reason: `Target URL origin "${parsed.origin}" is not allowlisted for remote navigation.`,
        };
      }
    } catch {
      return {
        validArguments: false,
        decision: 'denied',
        errorCode: 'INVALID_ARGUMENT',
        reason: 'Invalid argument: "targetUrl" must be a valid URL.',
      };
    }
  }

  if (req.capability === 'interact') {
    const allowedActions = ['click', 'focus', 'read_aria', 'scroll'];
    if (typeof req.action !== 'string' || !allowedActions.includes(req.action)) {
      return {
        validArguments: false,
        decision: 'denied',
        errorCode: 'INVALID_ARGUMENT',
        reason: `Invalid argument: "action" for interact must be one of ${allowedActions.join(', ')}.`,
      };
    }
  }

  if (descriptor.requiresUserApproval && !hasValidApproval) {
    return {
      validArguments: true,
      decision: 'pending_approval',
      reason: `Capability "${req.capability}" requires explicit user approval before execution.`,
    };
  }

  return {
    validArguments: true,
    decision: 'allowed',
    reason: 'Policy check passed.',
  };
}
