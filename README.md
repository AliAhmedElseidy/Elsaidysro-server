# ELSAIDY SRO — Server

Main repository and permanent single source of truth for the **ELSAIDY SRO Mobile** backend, architecture, reports, and roadmap.

## Scope
- Node.js backend and **PROTO=10** WebSocket/JSON protocol.
- SQL Server 2022 schema/migrations and repository layer.
- Game systems (including atomic **Market** escrow and **PvP** parity), tests, runbooks, and engineering decisions.
- Staging-first deployment; production changes require explicit approval.

## Current Baseline (2026-12-30 — Phase 23)
- Backend: Node.js `1.0.0-son`, 10 Hz world loop, PM2 `sro-mobile` (PID `213345`, `pm2-root.service` enabled, `Hwan 1.5x` + `3` Arenas w/ UTC scheduler + `zone.init` + `sistem_job.js` (`WebCharJob`) + `maxPayload=256KiB` + `borsa` no-mock LIVE).
- Active parity modules: `sistem_pvp.js`, `sistem_market.js` (atomic SQL tx), `sistem_opensro_parity.js`.
- Staged security module (`gh_only=7`, NOT enabled on live): `server/guard/*`.
- Database: Microsoft SQL Server 2022 (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`).
- Client protocol: **PROTO=10** (Godot `4.7.2` ARM64, `v0.9.0+9` — zero direct PK2 reading).
- Live CDN PCKs: **`10` immutable packs** (`1,040.74 MiB` raw / **`727.16 MiB` `.pck.gz` LIVE**, `30.13%` saved, `manifest.json` SHA-256 `5a2a6e7f...`).

## Key Navigation
- [Project Status](docs/PROJECT_STATUS.md) · [Phase History (1–25)](docs/PHASE_HISTORY.md) · [Next Steps](docs/NEXT_STEPS.md)
- **Phase 23 — Unified Asset Architecture & OpenSRO Comparison:**
  - [MASTER_PROJECT_STATE.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/MASTER_PROJECT_STATE.md)
  - [VSRO_1188_ASSET_STATUS.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/VSRO_1188_ASSET_STATUS.md)
  - [OPENSRO_ASSET_PIPELINE_COMPARISON.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/OPENSRO_ASSET_PIPELINE_COMPARISON.md)
  - [GODOT_RESOURCE_INTEGRATION_STATUS.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/GODOT_RESOURCE_INTEGRATION_STATUS.md)
  - [ANDROID_DOWNLOAD_SYSTEM_DESIGN.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/ANDROID_DOWNLOAD_SYSTEM_DESIGN.md)
  - [GITHUB_COMPLETENESS_AUDIT.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/GITHUB_COMPLETENESS_AUDIT.md)
  - [UPDATED_MASTER_ROADMAP.md](docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/UPDATED_MASTER_ROADMAP.md)
- **Phase 24 — Compressed `.pck.gz` Delivery (LIVE IN PRODUCTION — `30.80%` saved, `6/7` CF HIT):** [M1 PoC](docs/reports/PHASE24_CDN_POC/PHASE24_M1_CDN_POC_REPORT.md) · [M2 7-Pack Benchmark](docs/reports/PHASE24_CDN_POC/PHASE24_M2_SEVEN_PACK_BENCHMARK.md) · [M3-LOCAL](docs/reports/PHASE24_CDN_POC/PHASE24_M3_LOCAL_DELIVERY_REPORT.md) · [**Production Activation LIVE**](docs/reports/PHASE24_CDN_POC/PHASE24_PRODUCTION_ACTIVATION_REPORT.md)
- **Phase 25 — vSRO 1.188 Content Gap Audit (READ-ONLY):** [PHASE25_VSRO_1188_CONTENT_GAP_REPORT.md](docs/reports/PHASE25_CONTENT_GAP/PHASE25_VSRO_1188_CONTENT_GAP_REPORT.md) · [Matrix CSV](docs/reports/PHASE25_CONTENT_GAP/PHASE25_CONTENT_GAP_MATRIX.csv)
- **Phase 26 — Batch A + Batch B Staging Implementation (`STAGING PASS`):** [PHASE26_BATCH_AB_IMPLEMENTATION_REPORT.md](docs/reports/PHASE26_BATCH_AB/PHASE26_BATCH_AB_IMPLEMENTATION_REPORT.md) (`+39.77 MiB` raw / `+31.74 MiB` `e.gz`, `45/45` arena models, `2` `ETC2` 2D arrays, `0` APK rebuild)
- **Phase 27 — Post-Reboot Recovery & Production Activation (`RECOVERY PASS` / `PRODUCTION PASS`):** [PHASE27_PRODUCTION_ACTIVATION_REPORT.md](docs/reports/PHASE27_PRODUCTION/PHASE27_PRODUCTION_ACTIVATION_REPORT.md) (`pm2-root.service` enabled, `9/9` packs LIVE, `717.09 MiB` `e.gz`, external `200`/`206`/`SHA-256` verified)
- **Master Completion (Hwan Fix LIVE + Automated Suite + OpenSRO Matrix + Ledger + Batch D):** [**Final Execution Report**](docs/reports/MASTER_COMPLETION/FINAL_EXECUTION_ENGINEERING_REPORT.md) · [Backlog](docs/reports/MASTER_COMPLETION/MASTER_COMPLETION_BACKLOG_AND_REPORT.md) · [OpenSRO/vSRO Matrix](docs/reports/MASTER_COMPLETION/OPENSRO_VSRO_JOBSRO_COMPARISON.md) · [vSRO Asset Ledger](docs/reports/MASTER_COMPLETION/VSRO_1188_ASSET_LEDGER_SUMMARY.md)
- [OpenSRO Parity Matrix](docs/OPENSRO_PARITY_MATRIX.md) · [Known Issues](docs/KNOWN_ISSUES.md) · [Contribution Workflow](docs/WORKFLOW.md)

## Repository Policy
Never commit secrets, `.env`, production `config.json`, `data/accounts.json`, database backups (`.bak`), signing keys (`.keystore`), player logs, **Joymax PK2 archives / extracted assets**, **large APK/PCK binaries**, or unlicensed third-party source (`STFilter`, `OpenSRO` AGPL code).

## Key Engineering Docs (2026-12-30 Master Audit)
- [Master Feature Matrix](docs/MASTER_FEATURE_MATRIX.md) (`79.0%` weighted across `50` systems)
- [OpenSRO v1.150 Comparison](docs/OPEN-SRO_COMPARISON.md) (clean-room read-only)
- [Known Issues](docs/KNOWN_ISSUES.md) · [Master Test Results](docs/MASTER_TEST_RESULTS.md) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md)

## Android APK Atomic Publisher
- `tools/publish_apk.py` & `tools/rollback_apk.py`: atomic APK install, `latest.apk` symlink swap, `releases.json` metadata backup/update, and non-destructive rollback (deployed at `/opt/jobsro-release/`).
- Live Download Page: https://hag.elsaidy.org/download

## Master Documentation (Central Source of Truth)
- **Repository Responsibility:** Node.js `v20.20.2` (`PROTO=10`) server, SQL persistence, automated test suites, atomic APK publisher, and **central project documentation**.
- **Master Index:** [docs/PROJECT_MASTER_INDEX.md](docs/PROJECT_MASTER_INDEX.md) (13 core documents + safe [v138_asset_manifest.json](docs/data/v138_asset_manifest.json)).
