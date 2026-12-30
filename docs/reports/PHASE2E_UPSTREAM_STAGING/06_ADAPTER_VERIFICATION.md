# 06 — Adapter Audit & Verification (`adapter.mjs`)

> **Inspected files:** [adapter.mjs](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/authorized_source/elsaidy_staging/adapter.mjs) (`540 L`), [test_staging_phase5.mjs](file:///opt/JOBSRO_STAGING/tests/test_staging_phase5.mjs) (`305 L`), [phase5_test.log](file:///opt/JOBSRO_STAGING/logs/phase5_test.log) (`26 L`), [adapter_ro_probe.log](file:///opt/JOBSRO_STAGING/logs/adapter_ro_probe.log), and [mock_sro_upstream.mjs](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/authorized_source/elsaidy_staging/mock_sro_upstream.mjs).

---

## 1. Truth About the Reported "14/14 PASS"

- **Test evidence verified (`phase5_test.log`):** `SUMMARY: 14 passed, 0 failed`, plus a read-only `GET`-only probe against live `:3000` returning HTTP `200` on `5` endpoints (`/api/v1/public/health`, `/api/v1/channels`, `/api/v1/public/server-info`, `/api/v1/public/mall?client=godot`, `/godot/production/manifest.json`).
- **CRITICAL CAVEAT:** **All 14 integration tests executed against `mock_sro_upstream.mjs` (in-memory mock on `:3011`), NOT against real `server.js` + SQL Server!** As a result, at least **1 real protocol mismatch (`pvp.cape.revive`)** passed the mock test while failing against real `server.js`!

---

## 2. Route-by-Route & WebSocket Handler Matrix

| Route / WS Message | Handler Implementation | DB Interaction | Auth Required | Error Handling | Persistence | Test Evidence |
|---|---|---|---|---|---|---|
| `GET /api/v1/public/health` | L234-243: fetches upstream `/api/v1/public/status`, returns `{ok, status, proto:10, online}` | None | Public | `503` if upstream down | None | Mock PASS [1] + Live GET probe `200` |
| `GET /api/v1/channels` | L246-255: returns static single channel `kanallar:[{id:1,...}], oneri:1, partyChannel:null` | None | Public | Falls back `online:0` if status unreachable | None | Mock PASS [1] + Live GET probe `200` |
| `GET /api/v1/public/mall` | L258-268: serves cached `mall_catalog.json` (`17K`, `5` tabs) | None | Public | `503` if file unreadable | Static file (cached in RAM) | Mock PASS [3] + Live GET probe `200` |
| `POST /api/v1/client/crash` | L271-295: extracts safe summary fields only (`reason`, `scene`, `lastCrumb`, `lineCount`) | None | Public | `512 KB` body cap; catches invalid JSON & write errors | Appends JSONL to `client_crash_reports.jsonl` | Mock PASS [4] (secret-redaction verified) |
| `GET /godot/(production\|staging)/manifest.json` | L298-309: reads `PCK_OUT_DIR/manifest.json`, rewrites `base` dynamically | None | Public | `404` if missing | Static file | Mock PASS [5] + Live GET probe `200` |
| `GET/HEAD /godot/(production\|staging)/*.pck` | L311-314, L174-227: strict regex + `path.resolve` containment + `Range 206` streaming | None | Public | `400`/`403`/`404`/`416` | Static file | Mock PASS [5] (`644.73 MB`, `GDPC v4`, SHA-256 verified) |
| `GET /_adapter/metrics` | L317-323: exposes internal counters + upstream URL | None | **NONE** | None | RAM only | Mock PASS [13] |
| `* /api/v1/*` (REST proxy) | L326-345: forwards method/body/headers; rewrites `wsUrl` on `POST /characters/:id/enter` | Delegated to upstream | Delegated to upstream | `413` body > `1MB`, `502` upstream error; forwards `Retry-After` | Delegated to upstream | Mock PASS [2,6] |
| WS `world.ready` (C2S) | L477-489: immediately sends `world.ready` ack + `world.activate` + upstream `zone.ready` | None | None checked in adapter (relies on upstream auth) | None | None | Mock PASS [8] (**never tested on real `server.js`**) |
| WS `pvp.cape.state` | L492-496: returns cached `selfCape` RAM state | None | None checked in adapter | None | **RAM only** (resets on reconnect/restart) | Mock PASS [10] |
| WS `pvp.cape.on` / `off` | L497-511: validates `red/blue/yellow/black`, forwards `pvp.cape {color}` | None | Delegated | Rejects `white`/invalid with `err.pvp.cape_colour` | RAM only | Mock PASS [10] (**`q` not echoed by `sistem_pvp.js`**) |
| WS `pvp.cape.revive` | L512-517: sends `{t:'revive', d:{kind:choice}}` upstream | None | Delegated | None | None | Mock PASS [10] — **BROKEN ON REAL `server.js`!** |
| WS `client.diag`, `settings.save` | L520-523: silently accepted + counted | None | None | Dropped | None | Mock PASS (sent, metrics checked) |
| WS `pvp.capeUpdate` (S2C) | L418-434: translates to `pvp.cape {id, on, colour}` + extra `pvp.cape.state` if self | None | — | — | RAM `selfCape` | Mock PASS [10] |

---

## 3. Concrete Bugs & Security Issues Found in `adapter.mjs`

1. **`[HIGH — Protocol Bug]` `pvp.cape.revive` sends nonexistent `revive` message (`L512-516`):**
   - Verified via `grep`: real `/opt/sro-mobile/app/server/*.js` has **ZERO** `case 'revive'` handler! It uses **`respawn.request`** (opcode `80`, town respawn at `gameloop.js:391`) and **`revive.respond`** (opcode `85`, player revive offer at `sistem_dirilis-unique.js:1703`). `mock_sro_upstream.mjs` faked `revive`, masking this bug.
2. **`[HIGH — Security]` `resolveTrustedClientIp` trusts `CF-Connecting-IP` without Cloudflare CIDR check (`L69-78, L133-135`):**
   - Unlike `routes_auth.js:100-112`, the adapter accepts `CF-Connecting-IP` whenever `req.socket.remoteAddress` is loopback, strips `cf-connecting-ip`, and stamps it into `x-real-ip`! If exposed behind Nginx without Cloudflare (or hit directly at origin), a client can spoof `CF-Connecting-IP` and **completely bypass `routes_auth.js`'s CIDR anti-spoofing and per-IP rate limiting**!
   - *Fix:* Port `isCloudflareIp` check from `routes_auth.js` into `adapter.mjs` (or only accept `X-Real-IP` in local staging).
3. **`[HIGH — Asset Mismatch]` Serves raw `manifest.json` instead of `manifest_imported.json` (`L299-300`):**
   - `manifest.json` points to raw `elsaidy_s6_base.pck` (`644.73 MB`), whereas Godot `4.7.2` staging needs `manifest_imported.json` (`elsaidy_s6_base_imported.pck`, `448.97 MB`).
4. **`[MEDIUM — Protocol Subtlety]` `world.ready` hardcodes `resumed: false, transfer: false` and ignores upstream timing (`L477-489`):**
   - Sends `world.activate` synchronously before `zone.ready` / `env.clock` returns from upstream, and never forwards `hello.caps: ["worldActivate"]`. Track `wasResumed` from `auth` (`d.resumeToken`) and inject `caps: ["worldActivate"]` in `hello`.
5. **`[MEDIUM — Ops]` `/_adapter/metrics` has no authentication (`L317-323`):**
   - Safe only while bound to `127.0.0.1`; must be blocked in any public Nginx reverse proxy.
6. **`[LOW]` `pvp.cape.state` emitted out-of-order inside `batch` (`L424-428`):**
   - Emits `pvp.cape.state` via `safeSendClient` before the enclosing `batch` array is sent.
7. **`[LOW]` `pvp.cape.on/off` `q` echo & `white` cape:**
   - `sistem_pvp.js` does not echo `q` or support `'white'`; `adapter.mjs` also fails to guard `pvp.cape.state/on/off` if sent before WS `auth.ok`.
8. **`[LOW]` `POST /api/v1/public/mall` vs `mall.buy`:** Only read-only catalog (`GET /public/mall`) is served; purchase flows depend on upstream `admin_mall.js` / `items.json` parity.
9. **`[LOW]` `upstreamRequest` omits `Set-Cookie` and caps body at `1 MB`:** Acceptable for Bearer-token JSON REST, but document clearly.
