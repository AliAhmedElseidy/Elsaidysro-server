# ELSAIDY SRO — Server

Main repository for the ELSAIDY SRO Mobile backend.

## Scope
- Node.js backend and PROTO=10 WebSocket/JSON protocol.
- SQL Server schema/migrations and repository layer.
- Game systems, tests, operational runbooks and engineering decisions.
- Staging-first deployment; production changes require explicit approval.

## Current baseline (recorded 2026-12-30)
- Backend: Node.js `1.0.0-son`, 10 Hz world loop.
- Database: Microsoft SQL Server 2022.
- Existing production service: `sro-mobile`.
- Architecture: modular monolith; preserve legacy modules and migrate incrementally.
- Client protocol: PROTO=10.

## Repository policy
Never commit secrets, `.env`, production configuration, database backups, player-identifying logs, signing keys, copyrighted third-party source without redistribution rights, or generated dependency folders.

See [Project status](docs/PROJECT_STATUS.md) and [contribution workflow](docs/WORKFLOW.md).

## Source Import Baseline (2026-12-30)
- Full sanitized Node.js backend imported under `server/` (excl. `node_modules/`, `config.json`, `data/accounts.json`, `*.bak*`).
- Project-owned SQL scripts imported under `DATABASE/QUERY/` (excl. `*.bak`).
- Staged Phase 17 security guard imported under `staging/phase17/` (not deployed to production).
- Phase 1–19 reports imported under `docs/reports/`; summary docs in `docs/` (`PROJECT_STATUS.md`, `ARCHITECTURE.md`, `SOURCE_INVENTORY.md`, `DATABASE_MAP.md`, `PROTOCOL_MAP.md`, `PHASE_HISTORY.md`, `BUILD_GUIDE.md`, `RELEASE_HISTORY.md`, `KNOWN_ISSUES.md`, `NEXT_STEPS.md`).
- Zero STFilter source/binaries, zero Joymax PK2 files, zero secrets, and zero player logs uploaded.
