# JOBSRO — Project Master Index

> **Documentation snapshot:** 2026-12-31 · **Server baseline:** `3bffaef` (Phase 39) · **Android:** `6090600` · **Releases:** `7939571` · **Client:** APK v11 (`0.11.0+11`, `PROTO=10`) · **OpenSRO:** `621bf13` (AGPL-3.0-or-later, read-only).

This is the central index for the JOBSRO project. Phase reports are historical evidence; living documents below describe the current known state. A staging test is never described as a production deployment or physical-device test.

## Current Project Decision

**Asset pipeline: COMPLETE for the gameplay-required vSRO 1.188 baseline; staging-only activation is verified.** Freeze broad PK2 conversion work and move the main engineering focus to gameplay systems. Remaining source gaps, special zones, device QA, and staging promotion are tracked separately and do not block starting gameplay programming.

**Production remains unchanged by Phases 35–39:** 11 CDN PCKs, APK v11, `PROTO=10`, PM2 service, and OpenSRO reference remain as previously reported. Phase 35–39 additive PCKs and the Phase 38 client patch are staging artifacts; they are not automatically included in the production APK/CDN.

## Repositories & Responsibilities

| Repository | Responsibility | Known branch / baseline |
|---|---|---|
| `AliAhmedElseidy/Elsaidysro-server` | Node.js server, SQL schemas, validation suites, release tooling, central documentation | `main` · Phase 39 baseline `3bffaef` |
| `AliAhmedElseidy/Elsaidysro-android` | Godot 4.7.2 ARM64 client, UI, shaders, Android export | `main` · `6090600` (reported baseline; Phase 38 patch isolated) |
| `AliAhmedElseidy/Elsaidysro-releases` | Release metadata, checksums, release notes, CI/CD guide | `main` · `7939571` (reported baseline) |
| `opensro-dev/opensro` | Read-only v1.150 behavior/architecture reference | `621bf13` · AGPL-3.0-or-later; no AGPL code copied |

## Production Baseline (reported; not redeployed in this documentation update)

- Client: APK v11, package `org.elsaidy.sro.jobsro.test`, `PROTO=10`.
- Server: Node.js 20.20.2, WebSocket `/ws`, REST `/api/v1/*`, PM2 `sro-mobile`.
- SQL Server: `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`; `SRO_VT_LOG` is not required by the current JOBSRO runtime audit.
- CDN: 11 live immutable PCK packs and manifest; Phase 35–39 PCKs remain staging-only.
- Domains: `https://hag.elsaidy.org`, `wss://hag.elsaidy.org/ws`.
- OpenSRO deployment and database are out of scope and must remain untouched.

## Master Documentation

1. [PROJECT_MASTER_INDEX.md](PROJECT_MASTER_INDEX.md) — repository map and current decision.
2. [PROJECT_STATUS.md](PROJECT_STATUS.md) — production/staging distinction and current status.
3. [MASTER_FEATURE_MATRIX.md](MASTER_FEATURE_MATRIX.md) — 50-system functional matrix.
4. [PLAYER_JOURNEY.md](PLAYER_JOURNEY.md) — player-facing flow and blockers.
5. [OPEN_SRO_PARITY.md](OPEN_SRO_PARITY.md) — clean-room behavior comparison.
6. [V138_ASSET_CATALOG.md](V138_ASSET_CATALOG.md) — source PK2 inventory (target vSRO 1.188).
7. [PK2_CONVERSION_MATRIX.md](PK2_CONVERSION_MATRIX.md) — conversion, dependency, runtime, and staging status.
8. [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md) — SQL persistence and `SRO_VT_LOG` verdict.
9. [PROTOCOL_API_MATRIX.md](PROTOCOL_API_MATRIX.md) — `PROTO=10` WS/REST contracts.
10. [TESTING_AND_QA.md](TESTING_AND_QA.md) — automated, staging-render, and device QA.
11. [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — current blockers and non-blocking gaps.
12. [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) — gameplay-first execution order.
13. [CHANGELOG.md](CHANGELOG.md) — phase history.

## Phase Reports & Evidence

- [Phase 34 — master audit](phases/phase-34/PHASE_34_REPORT.md)
- [Phase 35 — PK2 conversion pipeline](phases/phase-35/PHASE_35_REPORT.md) · [coverage JSON](data/phase35_asset_coverage.json)
- [Phase 36 — JMXV 3D conversion](phases/phase-36/PHASE_36_REPORT.md) · [coverage JSON](data/phase36_jmxv_coverage.json)
- [Phase 37 — asset integration and visual QA](phases/phase-37/PHASE_37_REPORT.md) · [summary JSON](data/phase37_integration_summary.json)
- [Phase 38 — runtime asset activation](phases/phase-38/PHASE_38_REPORT.md) · [summary JSON](data/phase38_runtime_activation.json)
- [Phase 39 — final asset coverage and runtime QA](phases/phase-39/PHASE_39_REPORT.md) · [coverage matrix](data/phase39_coverage_matrix.json)
- [Phase 40 — gameplay kickoff plan](phases/phase-40/PHASE_40_PLAN.md)

## Governance

- [Permanent Documentation Policy](DOCUMENTATION_POLICY.md): every completed task/phase must have a report, update the index and relevant living docs, and be pushed before being called published.
- Preserve historical reports; do not upload secrets, player data, signing keys, or proprietary Joymax assets.
- Do not infer that staging PCKs are live. Do not claim physical device validation unless ADB/device evidence exists.

- **Phase 40 Production Release (`LIVE`, 2026-12-31):** [phases/phase-40/PHASE_40_REPORT.md](phases/phase-40/PHASE_40_REPORT.md) · Safe release JSON: [data/phase40_production_release.json](data/phase40_production_release.json) — **`16` live PCKs + `APK v12` (`0.12.0+12`) LIVE**

- **Phase 40 Hotfix (`2026-12-31`, LIVE `APK v13` `0.13.0+13`):** [PHASE_40_HOTFIX_UPDATER_REPORT.md](phases/phase-40/PHASE_40_HOTFIX_UPDATER_REPORT.md) — Fixed `boot.gd:51` `OS.is_debug_build()` → `staging` (`HTTP 404`) updater bug; `Android 2cc89fc`, `Releases fc9f49d`; `v12` retained for rollback.

- **Phase 41 (`2026-12-31`, `PRODUCTION` LIVE):** [PHASE_41_JOB_GOODS_DELIVERY_REPORT.md](phases/phase-41/PHASE_41_JOB_GOODS_DELIVERY_REPORT.md) — Full SQL-backed Job Goods Delivery (Trader/Hunter/Thief, atomic claims, idempotent ledger, `data/safe-areas.json` town walls, `8/8` real-SQL + `17/17` master suite `PASS`; `APK v13` compatible, `SM-A165F` `NOT TESTED`).
