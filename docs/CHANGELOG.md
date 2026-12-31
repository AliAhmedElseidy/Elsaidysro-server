# JOBSRO — Consolidated Changelog

> **Documentation snapshot:** 2026-12-31 · **Server baseline before this documentation commit:** `3bffaef` · **Android:** `6090600` · **Releases:** `7939571` · **Client:** APK v11 / `PROTO=10`.

Historical details remain preserved in [PHASE_HISTORY.md](PHASE_HISTORY.md) and the individual phase reports.

- **Phase 39 — Asset Coverage Completion & Final Runtime QA (2026-12-31, staging only):** Activated 386/387 remaining BSR entities (185/185 mobs, 162/163 NPCs, 39/39 pets/mounts), reaching 616/617 combined category coverage. Reduced missing BMT refs 62→27; BSR missing BMS refs 49→48. Staging PCK: 374 files, 196.61 MiB raw / 161.81 MiB e.gz; 16/16 combined PCK smoke, 826 modelmap keys, zero overwrites. Male/female armor, weapons, avatar, representative bosses/NPC/mounts and FX2 visually verified. Samsung A16 QA NOT TESTED. Decision A: freeze broad asset conversion and focus on gameplay.
- **Phase 38 — Runtime Asset Activation (2026-12-31, staging only):** Added 23 animated runtime entities and isolated `entity.gd` patch; verified actual EntityScript/CharacterScript/equipment/mount/animation/FX2 paths, 15/15 PCKs, zero fallback capsules, zero node delta, four OpenGL screenshots. Android main and production untouched.
- **Phase 37 — Asset Integration & Visual QA (2026-12-31, staging only):** Closed 14 BMS 0109 and 2 BAN 0101 gaps; modern EFP parse 2,079/2,079; eight OpenGL scenes rendered and inspected (seven full pass, one map sub-mesh partial); staging PCK 14/14 mount.
- **Phase 36 — JMXV 3D Conversion (2026-12-31, staging only):** Built reusable converters; 23,691/23,719 first-pass JMXV coverage; Godot validation 24/24 representative GLBs; staging PCK 13/13 mount.
- **Phase 35 — PK2 Conversion Pipeline (2026-12-31, staging only):** 32,663 DDJ→PNG conversions, 45/45 music tracks, 2,159 WAV conversions; dependency graphs and staging PCK validated 12/12.
- **Phase 34 — Master Documentation & Full Audit (2026-12-31):** Central docs, PK2 inventory, OpenSRO parity, SQL audit; `SRO_VT_LOG` NOT REQUIRED for current runtime.
- **Phase 33 — APK v11 / Login Roc Lifecycle / Return Buff:** APK v11 reported published; 17/17 automated validation groups and 3/3 lifecycle checks PASS; physical device NOT TESTED.
- **Phase 32 — APK v10 PK/Karma Client:** PK/Karma UI and event sync; physical device NOT TESTED.
- **Phase 31 — Open-World PK & Karma:** Server-side state, persistence and restrictions; 16/16 dedicated tests PASS.
- **Phase 30 — PvP Cape:** Atomic revive, combat locks, normalization and cleanup; 15/15 dedicated tests PASS.
- **Phases 1–29:** Preserved in [PHASE_HISTORY.md](PHASE_HISTORY.md) and prior reports.

## Current Release / Deployment Guardrails

- Keep APK v11 and `PROTO=10` unchanged until a separately tested release is approved.
- Phase 35–39 PCKs and the Phase 38 Android patch are staging-only.
- No production deployment, DB mutation, CDN promotion, or OpenSRO change is implied by this changelog.

- **Phase 40 (`2026-12-31` — Direct Production Asset Release & `APK v12` LIVE):** Deployed all `5` additive vSRO 1.188 packs (`P35`–`P39`) to `/var/www/godot/production/` (`11 → 16` live packs, `manifest.json` `30b22a7f...`, `1,512.65 MiB` raw / `874.27 MiB` `e.gz`, all `5/5` HTTPS `200`/`206`/`Range` verified). Integrated `p38`/`p39` additive `modelmap` + cached GLB fallback into `Elsaidysro-android` `scripts/entity.gd` (`55bfb5a`), published signed **`APK v12` (`0.12.0+12`, `35.75 MB`, `626349f3...`, cert `4950f922...`)** via `publish_apk.py` (`v11` preserved for rollback; Releases `07ab579`). **`17/17` `ALL_AUTOMATED_PASS`** + `P40_LIVE_16 mm=826 spawns=6/6 caps=0 eq_slots=8 fx=true node_delta=0`. `SM-A165F`: `NOT TESTED`. See [PHASE_40_REPORT.md](phases/phase-40/PHASE_40_REPORT.md).

- **Phase 40 Hotfix (`2026-12-31` — Android Asset Auto-Updater & `APK v13` LIVE):** Fixed `scripts/boot/boot.gd` defaulting to `staging` (`HTTP 404`) under `--export-debug` APKs, ignored stale `updater.cfg` `staging` override, upgraded progress UI card (MB, %, pack `i/N`, speed, resume status), bumped manifest fetch attempts `2 → 4`, added SHA-256 retry status; published `JOBSRO_ELSAIDY_TEST_v13.apk` (`0.13.0+13`, `35.75 MiB`, SHA `fac75371...`, cert `4950f922...`, `Elsaidysro-android` `2cc89fc`, `Elsaidysro-releases` `fc9f49d`) while preserving `v12` for rollback. Live HTTPS download + `Range 206` resume PASS; `SM-A165F` physical QA `NOT TESTED` (disconnected). See [PHASE_40_HOTFIX_UPDATER_REPORT.md](phases/phase-40/PHASE_40_HOTFIX_UPDATER_REPORT.md).

- **Phase 41 (`2026-12-31` — Job Goods Delivery `PRODUCTION` LIVE):** Implemented full SQL-backed caravan goods lifecycle in `server/sistem_job.js` (`WebJobTransport`, `WebJobCargo`, `WebJobDrop`, `WebJobSettlement`, `WebJobCaravanDeposit` via reversible `server/sql/phase41_job_trade_{up,down}.sql`), wired `onPlayerKill`, `girisYolla`, and `data/safe-areas.json` town safe boxes in `server/server.js`, preserved `sistem_ticaret.js` p2p trade & `PROTO=10`. Verified `8/8` real-SQL & anti-exploit tests + `17/17` master suite `ALL_AUTOMATED_PASS`; physical `SM-A165F` QA `NOT TESTED`. Backup/rollback: `/opt/JOBSRO_STAGING/backups/phase41_job_delivery_20261231132719/rollback.sh`. See [PHASE_41_JOB_GOODS_DELIVERY_REPORT.md](phases/phase-41/PHASE_41_JOB_GOODS_DELIVERY_REPORT.md).
