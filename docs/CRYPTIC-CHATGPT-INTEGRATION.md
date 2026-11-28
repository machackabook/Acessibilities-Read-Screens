# CRYPTIC ChatGPT Integration Guide

## Same-Origin CORS & Upstream Proxy
Browser components call `GET /api/cryptic/status` on the same application origin (port `3000` / Cloud Run origin). Express queries `${CRYPTIC_API_ORIGIN}/status` server-side with `AbortSignal.timeout`.
- Allowed origins include Cloud Run dev/shared origins, `APP_URL`, `http://localhost:3000`, and `http://127.0.0.1:3000`.
- Disallowed cross-origin API requests receive `HTTP 403 CORS_ORIGIN_FORBIDDEN`.
- Upstream errors return `HTTP 502` or `HTTP 504` with `ok: false` — upstream failures are never masked as `200 OK`.

## Firebase Client Config
`GET /api/firebase/config` returns `{ apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket? }` from environment variables.
- If required public fields are absent, Express returns `HTTP 503` listing `missingFields` and `missingEnvVars`.
- Admin keys and private credentials are never exposed.

## CrypticBus & CrypticConsole Interfaces
- `CrypticBus.command("status")`
- `CrypticBus.aggregate("telemetry.snapshot", { label: "console" })`
- `CrypticBus.bridge("git.status")`
- `CrypticBus.routes()`
- `CrypticConsole.exec("status")`
- `CrypticConsole.telemetry.snapshot()`
- `CrypticConsole.telemetry.send("manual")`

Also callable inside any Tripane terminal via `cryptic [ui|status|registry|firebase|bridge|snapshot|git]`.
