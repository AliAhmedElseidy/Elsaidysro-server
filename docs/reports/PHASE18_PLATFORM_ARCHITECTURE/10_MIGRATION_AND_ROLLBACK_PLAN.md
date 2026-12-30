# Phase 18 — 10. Gradual Migration & Rollback Plan

**Date:** 2026-12-30  
**Core Rule:** **Strangler-Fig inside a Modular Monolith** — zero big-bang rewrite, zero duplicate handlers, zero duplicate DB table ownership, zero `PROTO=10` breakage.

---

## 1. Seven Golden Migration Rules

1. **One Module at a Time:** Only one domain migrates or launches per deployment window (with its own isolated backup + SHA-256 baseline + smoke test).
2. **Zero Duplicate Handlers:** `protocol.on(msgType)` registers a single authoritative owner. When migrating a legacy handler out of `sistem_*.js`, wrap the old switch branch behind an explicit `if (handledByModule) return false;` OR delete the old branch in the exact same commit — never let both run on the same packet!
3. **Single DB Table Owner:** Before a new module writes to any existing table, revoke writes from the legacy module and route legacy callers through the new repository adapter (verified by `grep` + unit test).
4. **Feature Flags with Log-Only Warmup:** Every behavioral enforcement change (starting with M1 `hizSiniri` & `validateMoveDelta`) ships in **observe-only mode** first, logs would-block events, and flips to enforce only after real `SM-A165F` traffic confirms zero false positives.
5. **Additive-Only SQL Migrations:** Numbered scripts (`migrations/001_*.sql`) recorded in `dbo.WebSchemaVersion`. Never `DROP` or destructively `ALTER` live vSRO/player columns during feature rollout.
6. **Mandatory Pre-Change Artifacts:** Every deployment creates:
   - Timestamped backup directory (`/root/server-backups/sro-mobile-<milestone>-<ts>/`)
   - `baseline_sha256.txt` before & after ledger
   - Isolated SQL export if mutating any existing table rows
   - Automated unit + SQL rollback test + live HTTP/WSS smoke test
   - Copy-pasteable single-command rollback string
7. **Compatibility Adapters (Temporary Only):**
   - `legacyAdapter(name, mod)` wraps existing `sistem_*.js` `kur(ctx)` modules untouched while new modules adopt `register() / healthCheck() / shutdown()`.
   - Remove an adapter ONLY after all callers of that legacy module have moved and passed regression tests.

---

## 2. Standard Deployment & Verification Gate

```text
[Isolated Staging]
   1. Unit + Concurrency + SQL Rollback Tests PASS
   2. node --check on every touched .js/.mjs
   3. Duplicate-handler & DB-owner audit PASS
        |
[Backup & Promote]
   4. Verify LIVE_POP or maintenance window (announce if >0 players)
   5. Backup modified files + manifest/config + affected DB rows + SHA-256
   6. Atomic file install + pm2 restart sro-mobile
        |
[Post-Deploy Verify]
   7. Startup log: 0 JS/SQL errors, expected module count loaded, 0 B error log
   8. Live HTTP (health, channels, mall, manifest) + WSS PROTO=10 hello check
   9. Record post-deploy SHA-256 ledger + report
        |
   (Any failure in 7-8?) ---> IMMEDIATE ROLLBACK (restore backup + restart)
```

---

## 3. Concrete Rollback Procedures

| Change Layer | Rollback Time | Exact Procedure |
|---|---|---|
| **Config (`sunucu-ayarlari.json`)** | `< 5s` | Restore backup JSON (or disable feature flag) + `pm2 restart sro-mobile` |
| **Server JS Module** | `< 30s` | `cp <backup>/server/*.js /opt/sro-mobile/app/server/` + `rm -f <new_module>.js` + `pm2 restart sro-mobile` + check `health` |
| **Additive SQL Table (`CREATE TABLE`)** | `< 10s` | Disable module flag; leave empty/unused additive table intact (zero risk to existing game). Drop only after archiving if desired. |
| **Existing SQL Data Mutation** | `< 15s` | Run paired transactional rollback script (e.g., `iballo_rollback.mjs`) verified against pre-change JSON backup |
| **Additive PCK / `manifest.json`** | `< 5s` | Restore backup `manifest.json` atomically (`chmod 644`, `os.replace`); cached prior PCKs remain untouched |
| **Nginx Config** | `< 5s` | Restore backup site config + `nginx -t && systemctl reload nginx` |

---

## 4. Explicit Stop Point

Per Phase 18 instructions, **all implementation is STOPPED here**. Production remains completely untouched (`sha256sum -c` verified **10/10 OK**, `sro-mobile` running PID `2510009`). Awaiting explicit approval to begin **M0 (`SM-A165F` test gate)** and **M1 (Security Guard promotion)**.
