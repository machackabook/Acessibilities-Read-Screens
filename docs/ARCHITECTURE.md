# Architecture — CRYPTIC v0.9.3 (Hamiltonian Test / GAIA / NEXUS)

## 1. Overview
CRYPTIC v0.9.3 integrates **ChatGPT Remote MCP federation**, **outbound authenticated Local Bridge connectivity**, **same-origin CORS proxying**, **public Firebase client configuration**, **Capability-Based Browser Control**, and **CrypticBus / CrypticConsole** execution onto the Multiplexed Accessibility Terminal & WebGL Mesh Express + React workstation.

## 2. Layered Modules
- **Express Entry (`server.ts`)**: Hosts Vite middlewares in dev (`0.0.0.0:3000`), preserves all existing Tripane/Merkle/Sparsebundle/Speech/Vision/GitHub routes, applies `createCrypticCorsMiddleware()`, and mounts `createCrypticFederationRouter()`.
- **Canonical Network Registry (`src/integrations/registry/network-registry.ts`)**: Resolves ports and transports (`3000`, `7331`, `8767`, `api.crypticnews.org`). Removes the unexplained `8768` health-probe assumption.
- **CORS & Proxy (`src/integrations/cors/cors-policy.ts`, `src/integrations/cryptic-federation-router.ts`)**: Strict origin allowlisting (`Vary: Origin`, `OPTIONS` preflight, no wildcard+credentials) and `GET /api/cryptic/status` same-origin proxy that propagates upstream failures accurately.
- **Firebase Client Config (`src/integrations/firebase/firebase-config.ts`)**: `GET /api/firebase/config` returning public client keys or structured `HTTP 503` diagnostics.
- **Local Bridge Federation (`src/integrations/bridge/bridge-service.ts`, `runtime/bridge.mjs`)**: Outbound agent challenge-response (`HMAC-SHA-256`), single-use replay protection, heartbeat expiry, signed receipts, and bounded exponential backoff.
- **ChatGPT Remote MCP Gateway (`src/integrations/chatgpt/`)**: Streamable HTTP `/api/mcp`, OAuth metadata `/.well-known/oauth-protected-resource`, scoped Bearer auth, session lifecycle, read-only tool policy, strict schema validation, and audit logging.
- **Browser Control Adapter (`src/integrations/browser/`)**: Separated capability tiers (`discover`, `metadata`, `inspect`, `select_tab`, `navigate`, `interact`), origin/context enforcement, explicit user approval queue, and signed execution receipts.
- **Public Runtime Bus (`src/integrations/cryptic/`)**: `CrypticBus` & `CrypticConsole` exposed in TypeScript modules and `window.CrypticBus` / `window.CrypticConsole`, plus the WCAG AAA `FederationDrawerModal`.
