# Project Status — 2026-12-30

## Objective
Deliver one maintainable, playable Android-first Silkroad-style game while preserving the existing Godot client, PROTO=10 contract, Node.js backend and SQL Server data model.

## Confirmed baseline
- Android client: Godot 4.7.2, ARM64, JSON/WSS, PROTO=10.
- Backend: Node.js `1.0.0-son`, 10 Hz world loop.
- Database: SQL Server 2022.
- Existing source inventory and architecture audits were performed on the VPS; source files have not yet been copied into this GitHub repository.
- APK v7 and v8 were built/published previously. The v8 phone acceptance test remains pending.
- Six original PCK assets and an additive Phase16 PCK exist. Binary assets are not yet uploaded here.
- Phase18 architecture reports and Phase19 GitHub/storage plans were prepared on the VPS. Their report files still need to be imported into this repository.

## Architecture decisions
- Modular monolith; do not split into microservices.
- Preserve existing behavior; no big-bang rewrite.
- Add features behind flags and deploy one milestone at a time.
- Use explicit DB write ownership, transactions, idempotency and rollback.
- Keep PROTO=10 compatibility; inspect exact Godot callers before implementing deferred messages.
- STFilter is reference material only. Do not copy its source, binaries, offsets, hooks or proprietary code.

## Known roadmap gates
1. M0: real-device validation on Samsung SM-A165F (v8, Phase16 PCK, cape, inventory, friends/blocks, rankings, iBallo character, message-rate capture).
2. M1: security/rate-limit guard, initially log-only warm-up.
3. M2: legacy-compatible module loader/EventBus/Scheduler shim.
4. Later milestones: events, chest/daily login, unique DPS/history, market, job/caravan, arena/CTF and remaining client/server contracts.

## Important design issues to resolve before implementation
- Dependency graph places Chest Rewards before Auto Events, while roadmap schedules Auto Events before Chest/Daily Login.
- M1 precedes M2; define integration into the legacy loader before implementing.
- Reconcile WebEventLog vs WebWallet as the Auto Events reward/audit design.
- Keep the existing revive module ordering until explicit migration.

## Current GitHub import status
This repository currently contains project documentation/bootstrap only. Backend source, SQL migrations, tests, and prior phase reports are not yet imported. Do not treat this README as evidence that the VPS source has been uploaded.

## Next required import
From the authorized VPS working tree, run the controlled source-import procedure described in docs/WORKFLOW.md. Generate a file manifest and secret scan first, then commit the actual source tree.
