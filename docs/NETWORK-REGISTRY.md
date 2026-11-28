# Canonical Network Registry (CRYPTIC v0.9.3)

All components resolve service locations through `src/integrations/registry/network-registry.ts` and `GET /api/registry`.

| Service | Env Variable | Default Port / Origin | Exposure |
|---|---|---|---|
| CRYPTIC Express Gateway | `CRYPTIC_PORT` | `3000` | Hosted Gateway (`0.0.0.0`) |
| CRYPTIC Local Bridge | `CRYPTIC_BRIDGE_PORT` | `7331` | Local Loopback (`127.0.0.1`) + Outbound Auth |
| AXS Rust Engine | `AXS_ENGINE_PORT` | `8767` | Local Loopback (`127.0.0.1`) |
| Cryptic Upstream API | `CRYPTIC_API_ORIGIN` | `https://api.crypticnews.org` | Server-Side Proxy Only |

## Removed Assumptions
- Unexplained `8768` health-probe assumption has been removed across registry, router, and tests.
