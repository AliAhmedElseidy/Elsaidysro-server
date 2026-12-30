# ELSAIDY GUARD — Phase B Architecture & Implementation

**Status:** Implemented in repository (`Elsaidysro-server/server/guard/`) in **`monitor` mode only**. **NOT deployed to production.**

---

## 1. Phase B Modules Implemented

| Module | File | Responsibility |
| :--- | :--- | :--- |
| `GuardCore` | `server/guard/guard_core.js` | Central facade extending P17 concepts; manages config, mode (`monitor`/`soft`/`enforce`), kill-switch (`enabled`), correlation IDs, module registry, fail-open `evaluate()`, and hard-coded `autoPermanentBan: false`. |
| `SecurityEventLogger` | `server/guard/security_event_logger.js` | Bounded ring buffer (`2000` events / `500` sanctions), secret/email/token redaction reusing `redactSensitiveText()` (`client_endpoints.js`), SHA-256 IP hashing (`ipHash`), optional JSONL (`0600`, `10 MB x 4`), optional additive SQL sink (`dbo.WebSecurityEvent`, `dbo.WebSecuritySanction`). |
| `BehaviorMonitor` | `server/guard/behavior_monitor.js` | Weighted sliding-window risk scoring with `15m` half-life decay, advisory-only cap (`client_diag_warn` / `unmapped_ui_info` capped at `LOW` / `'log'`), multi-signal escalation (`>= 2` distinct non-advisory categories), false-positive clearance, exemptions, and invariant preventing automatic `permanent_ban`. |
| `AdminSecurityAPI` | `server/guard/admin_security_api.js` | Fail-closed `/api/v1/admin/security/*` handler reusing `AUTH.authOfTaze` + `AUTH.gmTazele` + `KUTUK.panel` (`WebGmLog`). |

Optional additive SQL migration: `DATABASE/QUERY/09_elsaidy_guard_semasi.sql` (`SRO_WEB_GAME` only; zero changes to `SRO_VT_ACCOUNT` or `SRO_VT_SHARD`).

---

## 2. Configuration & Thresholds

| Setting | Default | Notes |
| :--- | :--- | :--- |
| `enabled` | `true` | Hot-toggleable kill-switch via Admin API |
| `mode` | `'monitor'` | `'monitor'` (log only) \| `'soft'` (reject/throttle) \| `'enforce'` (reject/throttle/kick/temp_restrict) |
| `autoPermanentBan` | `false` | Hard-coded invariant — API returns `400 auto_permanent_ban_forbidden` if set to `true` |
| `maxWsPayloadBytes` | `65536` | Prepared for Phase C `NetworkGuard` (`1024..1048576`) |
| Risk thresholds | `low=10, medium=25, high=50, critical=85` | `multiSignalMinCategories=2`, `decayHalfLifeMs=900000` (`15m`), `evidenceWindowMs=1800000` (`30m`) |
| Advisory-only cap | `maxAdvisoryContribution=5` | `client_diag_warn` & `unmapped_ui_info` can never escalate sanctions |

Signal weights (`DEFAULT_SIGNAL_WEIGHTS`): `unmapped_ui_info: 0`, `client_diag_warn: 1`, `rate_soft: 2`, `invalid_schema: 3`, `malformed_packet: 4`, `oversized_packet: 6`, `replay_duplicate: 8`, `combat_anomaly: 10`, `auth_abuse: 10`, `move_anomaly: 12`, `inventory_violation: 12`, `skill_bypass: 14`, `pvp_bypass: 15`, `session_abuse: 15`, `rate_hard: 18`, `economy_anomaly: 18`.

---

## 3. AdminSecurityAPI Routes

All routes require valid session token (`verifyAuth` -> `401`) AND live GM permission (`verifyGm` -> `403`). Missing auth hooks fail closed (`503`). All `POST` writes are logged through `auditLog` (`WebGmLog`).

- `GET  /api/v1/admin/security/status`
- `GET  /api/v1/admin/security/config`
- `POST /api/v1/admin/security/config`
- `GET  /api/v1/admin/security/events` (`severity`, `minSeverity`, `category`, `charId`, `accountId`, `sessionId`, `correlationId`, `sinceMs`, `includeFalsePositives`, `limit`, `offset`)
- `GET  /api/v1/admin/security/rate-limits`
- `GET  /api/v1/admin/security/rejected`
- `GET  /api/v1/admin/security/risk` (`?subject=acc:123` or top risks)
- `GET  /api/v1/admin/security/sessions`
- `GET  /api/v1/admin/security/sanctions`
- `POST /api/v1/admin/security/false-positive` (`eventId` or `subjectKey`, `reason`, optional `clearRisk`, `decayFactor`, `exemptDurationMs`)
- `POST /api/v1/admin/security/sanctions/review` (`sanctionId`, `action: dismiss|reverse|temp_restrict|permanent_ban`, auditable `reason >= 4 chars`)

---

## 4. Sanitized Event Example

```json
{
  "kind": "event",
  "id": "evt_mj3a1b2c_1",
  "correlationId": "9f1c2d3e4a5b",
  "ts": "2026-12-30T14:35:00.000Z",
  "severity": "MEDIUM",
  "category": "rate_soft",
  "module": "RateLimitGuard",
  "mode": "monitor",
  "action": "log",
  "wouldAction": "throttle",
  "accountJID": 1001,
  "charId": 42,
  "sessionId": "ws_sample",
  "subjectKey": "acc:1001",
  "ipHash": "a1b2c3d4e5f60718",
  "messageType": "move.click",
  "riskScore": 12.0,
  "reason": "Window exceeded soft threshold",
  "detail": { "count": 46, "windowMs": 10000, "password": "[REDACTED]" },
  "falsePositive": false
}
```

---

## 5. Deployment & Rollback Plan (For Phase C+ Approval)

1. **Snapshot:** Back up modified server `.js` files + `data/sunucu-ayarlari.json` with SHA-256 checksums before deploying.
2. **Optional DDL:** Run `DATABASE/QUERY/09_elsaidy_guard_semasi.sql` against `SRO_WEB_GAME` only (optional — system operates via JSONL + memory if omitted).
3. **Kill-Switch:** Set `elsaidyGuard.enabled = false` or `mode = "monitor"` via `/api/v1/admin/security/config` (no PM2 restart required).
4. **Full Rollback:** Restore backed-up files, run `node --check`, restart `pm2 restart sro-mobile`, and verify `/api/v1/public/health` (`200`) and `/api/v1/channels` (`200`).

---

## 6. Known Limitations (Phase B)

- `server.js` and `sistem_*.js` are intentionally **unmodified** in Phase B (no production or runtime wiring yet).
- Phase C modules (`NetworkGuard`, `PacketValidator`, `RateLimitGuard`, `ReplayProtection`, `SessionGuard`, `MovementGuard`, `CombatGuard`, `SkillGuard`, `InventoryGuard`, `EconomyGuard`) will be wired cleanly into `GuardCore` after owner approval.
