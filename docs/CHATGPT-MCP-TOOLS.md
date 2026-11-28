# ChatGPT Remote MCP Tools Catalog (v0.9.3)

## Endpoint & Auth
- **Streamable HTTP Endpoint**: `POST /api/mcp` (JSON-RPC 2.0), `GET /api/mcp` (SSE / status), `DELETE /api/mcp` (session revocation)
- **OAuth Discovery**: `GET /.well-known/oauth-protected-resource`
- **Authorization**: Requires scoped `Authorization: Bearer <token>` (`401` when missing).

## Allowlisted Read-Only Tools
| Tool Name | Required Scope | Description |
|---|---|---|
| `cryptic_status` | `cryptic:read` | Gateway status, registry version, bridge aggregate state, optional upstream check |
| `cryptic_telemetry_snapshot` | `telemetry:read` | Structured runtime telemetry snapshot |
| `cryptic_bridge_health` | `bridge:read` | Local bridge health, registered devices, and heartbeat status |
| `cryptic_nodes_list` | `cryptic:read` | Active GAIA/NEXUS joiner mesh nodes |
| `cryptic_git_status` | `git:read` | Read-only git branch & short status |
| `cryptic_service_registry` | `cryptic:read` | Canonical CRYPTIC v0.9.3 network service registry |

## Security Policy
- Arbitrary shell execution, unrestricted filesystem read/write, arbitrary JS evaluation, and environment secret dumps are blocked (`403 TOOL_POLICY_BLOCKED`).
- Invalid or unexpected tool arguments fail deterministically with JSON-RPC `-32602` (`INVALID_ARGUMENT`).
