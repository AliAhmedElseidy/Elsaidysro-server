# JOBSRO — Project Master Index (Single Source of Truth)

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


This index organizes the central JOBSRO documentation hosted in `AliAhmedElseidy/Elsaidysro-server/docs/`. It links all three repositories, preserves every historical phase record, and provides evidence-based statuses (`Implemented` / `Partial` / `Missing` / `Unknown`).

## Repositories & Responsibilities
| Repository | Responsibility | Branch / Verified Commit |
| --- | --- | --- |
| `AliAhmedElseidy/Elsaidysro-server` | Node.js `v20.20.2` (`PROTO=10`) server, SQL schemas, validation suites, atomic APK publisher, **central documentation** | `main` · `3a78227` |
| `AliAhmedElseidy/Elsaidysro-android` | Godot `4.7.2` ARM64 client source, UI, shaders, `export_presets.cfg`, GitHub Actions build/publish workflow | `main` · `6090600` |
| `AliAhmedElseidy/Elsaidysro-releases` | Release metadata, checksums, release notes, CI/CD guide (`APK_AUTO_PUBLISH_GUIDE.md`), live `website-releases.json` | `main` · `7939571` |
| `opensro-dev/opensro` *(read-only reference)* | Architectural & behavioral v1.150 reference (`AGPL-3.0-or-later` — **zero AGPL code copied**) | `main` · `621bf13` |

## Live Production Entry Points
- **Download Portal:** https://hag.elsaidy.org/download (`v11` Latest, `v10..v5` Previous)
- **Live Releases JSON:** https://hag.elsaidy.org/downloads/releases.json
- **Live CDN PCK Manifest:** https://hag.elsaidy.org/godot/production/manifest.json (`11` immutable `e.gz` packs)
- **API Health:** https://hag.elsaidy.org/api/v1/public/health · **WebSocket:** `wss://hag.elsaidy.org/ws` (`PROTO=10`)

## Master Documentation Suite (13 Core Documents)
1. [PROJECT_MASTER_INDEX.md](PROJECT_MASTER_INDEX.md) — This index & repo map
2. [PROJECT_STATUS.md](PROJECT_STATUS.md) — Current live production & CI/CD snapshot
3. [MASTER_FEATURE_MATRIX.md](MASTER_FEATURE_MATRIX.md) — Weighted 50-system completion matrix
4. [PLAYER_JOURNEY.md](PLAYER_JOURNEY.md) — End-to-end screen/action/DB persistence audit
5. [OPEN_SRO_PARITY.md](OPEN_SRO_PARITY.md) — Deep OpenSRO v1.150 vs vSRO 1.188 vs JOBSRO matrix
6. [V138_ASSET_CATALOG.md](V138_ASSET_CATALOG.md) — Complete 5-PK2 (`86,657` entries, `3.67 GiB`) catalog *(naming follows Phase 34 brief; target is **vSRO 1.188**)*
7. [PK2_CONVERSION_MATRIX.md](PK2_CONVERSION_MATRIX.md) — Format conversion pipeline, live 11 PCKs & visual integration plan
8. [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md) — SQL Server 2022 schema, persistence & **`SRO_VT_LOG` verdict**
9. [PROTOCOL_API_MATRIX.md](PROTOCOL_API_MATRIX.md) — `PROTO=10` WS frames & REST API catalog
10. [TESTING_AND_QA.md](TESTING_AND_QA.md) — Automated suites (`17/17`) + device QA status (`SM-A165F`)
11. [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — Open `P0–P3` issues, `UNKNOWN` rules & closed history
12. [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) — Dependency-aware `P0 → P3` execution plan
13. [CHANGELOG.md](CHANGELOG.md) — Consolidated phase/release history (`Phase 1 → Phase 34`)

## Machine-Readable Manifests & Historical Archives
- Safe asset manifest (no binaries/secrets): [data/v138_asset_manifest.json](data/v138_asset_manifest.json)
- Preserved historical reports: `docs/reports/`, [PHASE_HISTORY.md](PHASE_HISTORY.md), [MASTER_TEST_RESULTS.md](MASTER_TEST_RESULTS.md), [DATABASE_MAP.md](DATABASE_MAP.md), [PROTOCOL_MAP.md](PROTOCOL_MAP.md), [OPEN-SRO_COMPARISON.md](OPEN-SRO_COMPARISON.md), [OPEN_SRO_GAP_MATRIX.md](OPEN_SRO_GAP_MATRIX.md), [FULL_APK_FEATURE_AUDIT.md](FULL_APK_FEATURE_AUDIT.md), [LOGIN_ROC_CHARACTER_SELECT.md](LOGIN_ROC_CHARACTER_SELECT.md), [RETURN_BUFF_VALIDATION.md](RETURN_BUFF_VALIDATION.md).

## Governance & Phase Reports
- **Permanent Documentation Policy:** [DOCUMENTATION_POLICY.md](DOCUMENTATION_POLICY.md)
- **Standardized Report Folders:** `docs/phases/phase-XX/`, `docs/audits/`, `docs/testing/`, `docs/releases/`
- **Phase 34 Report:** [phases/phase-34/PHASE_34_REPORT.md](phases/phase-34/PHASE_34_REPORT.md)
- **Phase 35 Report:** [phases/phase-35/PHASE_35_REPORT.md](phases/phase-35/PHASE_35_REPORT.md) · Safe coverage JSON: [data/phase35_asset_coverage.json](data/phase35_asset_coverage.json)
- **Phase 36 Report:** [phases/phase-36/PHASE_36_REPORT.md](phases/phase-36/PHASE_36_REPORT.md) · Safe coverage JSON: [data/phase36_jmxv_coverage.json](data/phase36_jmxv_coverage.json)
- **Phase 37 Report:** [phases/phase-37/PHASE_37_REPORT.md](phases/phase-37/PHASE_37_REPORT.md) · Safe summary JSON: [data/phase37_integration_summary.json](data/phase37_integration_summary.json)
- **Phase 38 Report:** [phases/phase-38/PHASE_38_REPORT.md](phases/phase-38/PHASE_38_REPORT.md) · Safe summary JSON: [data/phase38_runtime_activation.json](data/phase38_runtime_activation.json)
- **Phase 39 Report:** [phases/phase-39/PHASE_39_REPORT.md](phases/phase-39/PHASE_39_REPORT.md) · Coverage matrix JSON: [data/phase39_coverage_matrix.json](data/phase39_coverage_matrix.json) — **Decision: A (ASSET PIPELINE COMPLETE)**
