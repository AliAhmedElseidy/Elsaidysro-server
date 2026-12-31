# JOBSRO — Current Known Issues & Remaining Work

> **Updated:** 2026-12-31 · This file is the current actionable list. Detailed closed findings and historical rollbacks remain in prior phase reports.

## P0 — Operational / Safety

| Area | Current status | Required action |
|---|---|---|
| VPS disk capacity | Previously reported high utilization; current free space not remeasured in this docs-only update | Owner reviews storage and approves any cleanup. Never delete, rotate, compress, or move backups automatically. |
| Production safety | Phase 35–39 staging-only; Phase 38 patch isolated | No promotion without review, backup, rollback, device QA and explicit approval. |

## P1 — Gameplay Completion

| Area | Gap | Next action |
|---|---|---|
| Job Goods Delivery | Job registration/activation/hostility and caravan deposit exist; complete `trade.*` goods purchase → cargo → transport → delivery/unload → settlement loop remains | Phase 40 vertical slice. |
| Physical acceptance | Samsung SM-A165F disconnected; APK v11 and Phase 35–39 additions NOT TESTED | Reconnect ADB and run device acceptance. |
| Guild social systems | Union/Alliance, Guild War, Tax and Guild Boss incomplete | Implement after Trade delivery with SQL persistence and multi-player tests. |
| Alchemy / item durability | Steady, Immortal, wear, repair and failure behavior incomplete | Implement from verified vSRO rules; unknown constants stay UNKNOWN. |

## P2 — Feature Gaps

| Area | Gap | Next action |
|---|---|---|
| Magic Pop / Devil / Avatar | Magic Pop and Devil activation/ignore, Avatar Bless and loadout flows incomplete | Audit client/server contracts and implement staged. |
| Economy | Real Silk redemption/payment gateway not complete; mock deposits remain blocked | Requires provider/accounting approval and webhook security. |
| Auth email / captcha | SMTP/provider not configured; endpoints return honest 503 | Owner supplies provider configuration out-of-band; never commit secrets. |
| Arabic localization | Full-game Arabic RTL and remaining Turkish strings incomplete | Translation inventory, RTL fonts/layout and device validation. |
| Special zones | Some zones remain metadata-only or need source completeness review | Build only when required and source assets exist. |

## P3 — Asset / Performance Polish (Non-Blocking)

- 27 BMT texture refs and 48 BSR BMS refs are absent from the vSRO 1.188 source set.
- Five custom avatar models are absent from source PK2.
- One empty NPC BSR and 12 obsolete/empty/pre-JMX files remain.
- Physical performance profiling for the Phase 35–39 assets remains outstanding.
- Full-game tick histogram and test-harness orphan cleanup remain.

## Asset Pipeline Decision

Phase 39 decision **A — ASSET PIPELINE COMPLETE** for the gameplay-required baseline. Freeze broad asset conversion. The above residual source gaps are tracked and should be addressed only if a concrete gameplay requirement depends on them.

## Historical Notes

- `SRO_VT_LOG` is NOT REQUIRED by the current JOBSRO runtime based on the Phase 34 audit.
- OpenSRO is read-only and must not be modified; do not copy AGPL code.
- APK v11, `PROTO=10`, production PM2, production PCKs, and player data are protected.

## Phase 40 Hotfix (2026-12-31) — Resolved & Remaining
- **RESOLVED (`COMPLETE`, `Elsaidysro-android` `2cc89fc`, `APK v13` `PRODUCTION`):** `scripts/boot/boot.gd:51` routed `--export-debug` APKs to `/godot/staging/manifest.json` (`HTTP 404`) and fell back to cached `11`-pack `current.json`, skipping `P35–P39` (`478,483,862 B`). Fixed to default to `production` unless `OS.has_feature("staging")` is set, ignore stale `updater.cfg` `staging`, upgrade progress UI, increase manifest attempts `2 → 4`, and surface SHA-256 retry status. See [PHASE_40_HOTFIX_UPDATER_REPORT.md](phases/phase-40/PHASE_40_HOTFIX_UPDATER_REPORT.md).
- **OPEN (`NOT TESTED`):** Physical device acceptance of `APK v13` (`0.13.0+13`) on Samsung `SM-A165F` (`RK8Y10222SL`) — USB disconnected during hotfix verification. Confirm visible `456.3 MiB` `P35–P39` download and `16/16` mount once reconnected.

## Phase 41 (2026-12-31) — Resolved & Remaining
- **RESOLVED (`COMPLETE`, `PRODUCTION`):** Full Job Goods Delivery purchase → SQL cargo → cross-town delivery → Thief steal/fence → Hunter escort/bounty lifecycle implemented in `server/sistem_job.js` with persistent SQL tables and idempotent settlement ledger (previously JS `Map` deposit escrow only). See [PHASE_41_JOB_GOODS_DELIVERY_REPORT.md](phases/phase-41/PHASE_41_JOB_GOODS_DELIVERY_REPORT.md).
- **OPEN (`NOT TESTED`):** Physical multi-player UI QA of `trade_shop`/`trade_cart`/`trade_hud` on Samsung `SM-A165F` (USB disconnected).
- **OPEN (`PARTIAL`):** Dynamic town supply/demand quote fluctuation and server-driven transport HP damage / timed auto-walk progression ticks remain future enhancements.
