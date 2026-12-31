# JOBSRO — Current Project Status

> **Snapshot:** 2026-12-31 · **Last completed phase:** 39 · **Server documentation baseline:** `3bffaef` · **Client baseline:** APK v11 / `PROTO=10`.

## Executive Status

| Area | Status | Evidence / qualification |
|---|---|---|
| Asset conversion pipeline | **COMPLETE for gameplay-required baseline** | Phases 35–39; 16/16 combined staging PCK mount smoke; runtime activation and OpenGL visual QA. |
| Production asset delivery | **11 live PCKs** | Phase 35–39 packs are staging-only and have not been promoted. |
| Android client | **APK v11 baseline** | Phase 38 loader patch remains isolated; no APK v12 build. |
| Server protocol | **PROTO=10** | Preserve compatibility; no protocol bump in asset phases. |
| Physical Samsung A16 QA | **NOT TESTED for v11 / Phase 35–39 additions** | USB disconnected at Phase 39; Phase 28 v9 baseline was previously tested. |
| Gameplay programming | **NEXT** | Start with Job Goods Caravan Delivery vertical slice (Phase 40 plan). |
| OpenSRO | **READ-ONLY** | Do not modify its deployment, DB, or copy AGPL code. |

## Production Baseline (historically reported; not changed by Phases 35–39)

- Backend: Node.js 20.20.2, JSON/WSS `PROTO=10`, PM2 service `sro-mobile`.
- API: `https://hag.elsaidy.org/api/v1/*`; WebSocket: `wss://hag.elsaidy.org/ws`.
- SQL Server 2022: `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`.
- Current runtime does not require `SRO_VT_LOG` according to the Phase 34 SQL/code audit.
- APK v11 is the reported production release; no v12 was built in Phases 35–39.
- CDN production manifest contains 11 live PCKs. Do not count staging packs as live.

## Asset Pipeline — Phase 35 to Phase 39

- Textures: 32,663 DDJ conversions; 27 BMT references remain genuinely absent from the vSRO 1.188 source set (11,321/11,348 resolved).
- Audio: 45/45 Music tracks and 2,159/2,159 WAV assets converted in staging.
- 3D: 17,086/17,086 BMS converted; 3,665/3,666 BAN converted; 70/70 CPD; 807/811 BSK; 2,079/2,086 modern EFP formats parse in the native FX2 reader. The 12 residual JMXV files are empty/obsolete/legacy and unreferenced.
- Runtime entity coverage: 305/305 mobs, 250/251 NPCs (one empty BSR), 61/61 pets/mounts activated across live baseline plus Phase 38/39 staging extensions.
- Equipment: 2,472/2,477 item visuals; male/female armor and avatar representative sets visually verified.
- Dependency gaps: 27 absent BMT texture refs and 48 absent BMS refs; 5 custom avatars are not present in source PK2.
- Phase 39 final QA: 16/16 combined PCKs mounted, 826 merged modelmap keys, zero fallback capsules in tested entities, node delta zero. Three OpenGL 4.5 screenshots inspected. The Jangan test scene used a ground fallback; do not describe that particular Phase 39 scene as a complete terrain verification.
- All Phase 35–39 outputs remain staging artifacts. The Phase 38 `entity.gd` patch is isolated and not applied to Android main.

## Gameplay Systems — Next Work

1. **Phase 40:** Job Goods Caravan Delivery (`trade.*`, goods purchase, cargo, delivery/unload, reward settlement), built on existing `sistem_job.js` and SQL transaction patterns.
2. Party/Guild completion: Union/Alliance, Guild War, Tax, Guild Boss.
3. Items/economy: durability/repair, Steady/Immortal, Alchemy and transaction safety.
4. Missing features: Magic Pop, Devil activation/ignore, Avatar Bless, loadouts.
5. Auth integrations: SMTP email recovery and captcha provider.
6. Localization: full Arabic RTL and remaining Turkish strings.
7. Additional zones and non-blocking source assets only when required by gameplay.

## Validation Baseline

- Last reported comprehensive server validation: 17/17 automated groups PASS (Phase 33 report; not rerun by Phase 39).
- Phase 39 staging runtime QA: 16/16 PCKs mounted; armor/equipment, representative entities, FX2, and screenshots PASS as documented.
- Samsung SM-A165F: APK v9 Phase 28 baseline previously passed; APK v11 and all Phase 35–39 additions remain NOT TESTED on device.
- GitHub Actions cloud auto-publish was previously NOT RUN pending owner secrets; direct release publisher was used for v11.

## Safety

No production deployment, APK rebuild, PM2 restart, DB mutation, live CDN PCK replacement, or OpenSRO modification was performed in Phases 35–39 or this documentation update. No asset binaries, secrets, private player data, or signing keys belong in public GitHub.

- **Phase 40 Production Asset Release & `APK v12` (`LIVE`, 2026-12-31):** **`16` live PCKs** (`manifest.json` `30b22a7f...`, `shell5` `15` packs = `874.27 MiB` `e.gz`, all `5` P35–P39 packs `200`/`206` verified) + **`APK v12` (`0.12.0+12`, `35.75 MB`, `626349f3...`, cert `4950f922...`, Android `55bfb5a`, Releases `07ab579`)**. **`17/17` `ALL_AUTOMATED_PASS`** + `P40_LIVE_16` PASS (`nodes_delta=0`). `v11` rollback link `200 OK`; rollback script `/opt/JOBSRO_STAGING/backups/phase40_prod_release_20261231_115032/rollback.sh`. `SM-A165F`: `NOT TESTED`. See [PHASE_40_REPORT.md](phases/phase-40/PHASE_40_REPORT.md).

## Phase 40 Hotfix (2026-12-31) — Android Auto-Updater Fix (`APK v13` LIVE)
- **Live Android client:** `JOBSRO_ELSAIDY_TEST_v13.apk` (`0.13.0+13`, `37,490,984 B`, SHA-256 `fac75371...`, cert `4950f922...`, commit `2cc89fc`). `v12` preserved for rollback.
- **Root cause fixed:** `boot.gd:51` previously routed debug-exported APKs to `/godot/staging/manifest.json` (`HTTP 404`) and fell back to cached `11`-pack `current.json`. Now defaults to `production` (`16` packs, downloads only missing `P35–P39` = `456.32 MiB`) with full progress UI.
- **Physical QA (`SM-A165F`):** `NOT TESTED` (USB disconnected during hotfix).

## Phase 41 (2026-12-31) — Job Goods Delivery (`PRODUCTION` LIVE)
- **Backend & SQL (`COMPLETE`, `PRODUCTION`):** Full Trader / Hunter / Thief Job Goods Delivery live in `server/sistem_job.js` + `server/server.js` hooks backed by 5 new reversible SQL tables (`WebJobTransport`, `WebJobCargo`, `WebJobDrop`, `WebJobSettlement`, `WebJobCaravanDeposit`). `sistem_ticaret.js` (p2p trade) and `PROTO=10` untouched.
- **Verification:** `8/8` real-SQL integration & exploit tests `PASS` + `17/17` master suite `ALL_AUTOMATED_PASS` (`21.86s`, health `200`). Physical device multi-player QA `NOT TESTED` (`SM-A165F` disconnected).
- **Backup & Rollback:** `/opt/JOBSRO_STAGING/backups/phase41_job_delivery_20261231132719/rollback.sh` · Report: [PHASE_41_JOB_GOODS_DELIVERY_REPORT.md](phases/phase-41/PHASE_41_JOB_GOODS_DELIVERY_REPORT.md).
