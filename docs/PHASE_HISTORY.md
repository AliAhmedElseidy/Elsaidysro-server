# Phase History (Chronological Index — Phases 1–19)

All imported markdown reports live under `docs/reports/` (plus `docs/reports/staging_history/`). Zero STFilter source/binaries or Joymax copyrighted assets are committed.

| Phase | Summary | Done | Pending / Deferred | Key Reports (`docs/reports/`) |
|---|---|---|---|---|
| **1–2E** | APK/PC analysis, gameplay protocol reconstruction, upstream diff vs `son-server`, isolated staging adapter | Completed static RE & protocol mapping | None | `reports/*.md`, `PHASE2_GAMEPLAY/`, `PHASE2B_PC_INFRASTRUCTURE/`, `PHASE2D_PUBLIC_SERVER_ARTIFACTS/`, `PHASE2E_UPSTREAM_STAGING/` |
| **3–4** | Deep server architecture, database persistence map, public source discovery | Completed read-only audits | Missing upstream closed-source modules rebuilt cleanly | `PHASE3_DEEP_SERVER/`, `PHASE4_SOURCE_DISCOVERY/` |
| **5–9** | vSRO 1.188 audit, small APK shell (`v5`/`v6`/`v7`), visual recovery, 5-province PCK recovery (Jangan/Donwhang/Hotan/Samarkand/Europe) | `6` immutable PCKs live (`990.28 MiB`) | Real-device polish | `PHASE5_VSRO_1188_AUDIT/`, `staging_history/JOBSRO_PHASE*.md` |
| **10–11** | Added `/api/v1/public/health`, `/channels`, `/client/crash`, `/public/mall`; crash reporter classification | Deployed & unit-tested | Live background-pause confirm on `v8` | `staging_history/PHASE12_VSRO188_INTEGRATION_AR.md` |
| **12–13** | Built & published separate `JOBSRO_ELSAIDY_TEST_v8.apk` (`35,617,911 B`, SHA-256 `e4fb7ef8...`) preserving `v7` | Published & HTTP `200` verified | Full `SM-A165F` acceptance | `staging_history/JOBSRO_ANDROID_APK_BUILD_REPORT_AR.md` |
| **14** | Changelog & full client content audit (`1,024.27 MiB` total Android payload, `6/6` PCKs clean) | Completed read-only audit | Changelog frozen at `2026-09-03` | `PHASE14_CHANGELOG_CONTENT_AUDIT/` |
| **15** | Functional completeness audit (`146` client WS msgs, `67` unmatched, `19` REST calls) | Completed read-only audit | `44` WS msgs still deferred | `PHASE15_FUNCTIONAL_COMPLETENESS/` |
| **16** | Server/resource/DB stabilization: `pvp.cape.*`, `inv.*`, `shop.info`, `friend/block`, `rank.list`, `p16_compat`, SQL tx, `mall.buy` flush, `10s` inv debounce, Nginx `no-cache`, `20.6 KB` PCK (`move.json` × 5 + `51/51` `hd_icons.json`) | **LIVE** (PID `2510009`) | **Android `SM-A165F` test pending** | `PHASE16_STABILIZATION_REPORT.md` |
| **17** | `iBallo` (`CharID=3`) → Lv 80 EU Wizard/Cleric (`421` skills, backup + rollback); STFilter 2.6.5 static audit (zero binaries run); staged `p17_security_guard.mjs` | **iBallo LIVE**, STFilter analyzed, guard tested in staging | Guard NOT deployed to prod; `iBallo` Android test pending | `PHASE17_*.md`, `STFILTER_*.md` |
| **18** | Modular Monolith architecture, module contract, `50`-feature STFilter registry, DB ownership matrix, `PROTO=10` registry, roadmap `M0`–`M10` | Read-only design complete | Implementation awaits approval | `PHASE18_PLATFORM_ARCHITECTURE/` |
| **19** | Private GitHub infrastructure, file inventory, `.gitignore`/secret policy, release/CI/deploy/backup plans + **full source import** | Design + Git import executed | GitHub Releases binary upload (`v7`/`v8` APKs) & Actions signing secrets require owner PAT/UI | `PHASE19_GITHUB_PLAN/` |
