# STATUS — CRYPTIC v0.9.3 Integration

- **Project**: Hamiltonian Test / GAIA / NEXUS
- **Baseline**: CRYPTIC v0.9.2 -> **v0.9.3**
- **Components Implemented**:
  - Canonical Network Registry (`3000`, `7331`, `8767`, `api.crypticnews.org`; port `8768` removed)
  - Strict CORS Allowlisting & Same-Origin Upstream Proxy (`GET /api/cryptic/status`)
  - Public Firebase Client Config (`GET /api/firebase/config` returning `503` when unconfigured)
  - Local Bridge Federation (`GET /api/bridge/health`, `POST /api/bridge/challenge`, `POST /api/bridge/verify`, `POST /api/bridge/heartbeat`, `GET /api/bridge/status`, `runtime/bridge.mjs`)
  - ChatGPT Remote MCP Gateway (`POST/GET/DELETE /api/mcp`, `/.well-known/oauth-protected-resource`, `GET /api/mcp/audit`, 6 read-only tools)
  - Capability-Based Browser Control Adapter (`/api/browser/capabilities`, `/api/browser/execute`, `/api/browser/approve`, `/api/browser/receipts`)
  - `CrypticBus` & `CrypticConsole` public interfaces + Accessible Federation HUD (`FederationDrawerModal.tsx`)
  - 16-scenario security & integration test suite (`tests/security.test.mjs`) + live smoke verification (`scripts/verify.mjs`)
