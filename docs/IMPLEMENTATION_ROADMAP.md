# JOBSRO — Gameplay-First Implementation Roadmap

> **Updated:** 2026-12-31 · **Asset decision:** Phase 39 = ASSET PIPELINE COMPLETE for gameplay-required baseline · **Client baseline:** APK v11 / `PROTO=10`.

## Operating Decision

Freeze broad PK2 conversion. Use converted assets as needed, but do not create another general-purpose asset phase. Residual missing source refs, empty legacy files, absent custom avatars, special zones, and physical-device QA are tracked as bounded follow-ups—not reasons to delay gameplay programming.

## P0 — Safe Engineering Baseline

1. **Phase 40 preflight:** inspect current `sistem_job.js`, `sistem_ticaret.js`, client job/trade UI, SQL tables, protocol handlers, and existing tests. Reuse current architecture; do not rewrite working systems.
2. **Transaction and ownership invariants:** define server-authoritative cargo ownership, gold/item movement, delivery idempotency, disconnect recovery, and rollback.
3. **Physical APK v11 acceptance:** when Samsung SM-A165F reconnects, validate v11 and capture current FPS/memory/crash baseline. This is QA, not a blocker to server-side staging work.
4. **VPS disk relief:** owner-approved only. No automatic cleanup, deletion, compression, or backup rotation.

## P1 — Core Gameplay Vertical Slices

1. **Phase 40 — Job Goods Caravan Delivery (first implementation target):**
   - Trader purchases job goods from designated NPCs using server-authoritative prices/limits.
   - Cargo is represented and persisted independently from ordinary inventory where required.
   - Caravan transport and delivery/unload are validated server-side.
   - Hunter escort and Thief hostility/hijack/fence paths reuse existing Job state and combat rules.
   - Reward settlement is atomic and idempotent; disconnect/reconnect cannot duplicate cargo, gold, or rewards.
   - Client UI exposes only server-confirmed state.
   - Use exact vSRO 1.188 behavior where evidence exists; mark unknown rates/constants instead of inventing them.
2. **Union / Alliance:** membership, permissions, persistence, and cross-guild relationships.
3. **Guild War / Tax / Guild Boss:** match lifecycle, rewards, cooldowns, and anti-duplication.
4. **Alchemy / Durability:** Steady, Immortal, durability wear, repair and failure behavior.
5. **Economy completeness:** Silk redemption and real payment gateway only after provider and accounting contracts are approved.

## P2 — Missing Feature Families

- Magic Pop, Devil activation/ignore, Avatar Bless, inventory loadouts.
- SMTP email recovery and captcha integration (requires owner-provided provider credentials; never commit secrets).
- Full Arabic translation and RTL font/layout pass; translate remaining Turkish quest strings.
- Additional special zones only where complete source geometry and gameplay requirements exist.
- Device QA for new staging assets before any CDN/APK promotion.

## P3 — Quality, Performance & Operations

- Tick-duration histogram and lightweight performance telemetry.
- Resolve test-harness orphan warnings.
- Guard Phase B canary only after explicit review and rollback readiness.
- Optimize Android memory/texture streaming based on physical measurements.
- Stage-to-production promotion of Phase 35–39 assets only after Android patch review, device QA, backup, manifest validation, and explicit owner approval.

## Definition of Done for Every Gameplay System

- Written behavior contract and known/unknown vSRO parity notes.
- Server-authoritative validation and SQL transaction/persistence design.
- Client request/response contract using existing `PROTO=10` unless a justified protocol change is approved.
- Positive, negative, replay, race, disconnect/reconnect, and two-player tests as applicable.
- Client UI integration and honest error states.
- Staging-only deployment/test first; production only with backup and rollback.
- Phase report + index/status/changelog/roadmap updates pushed to GitHub.

- **Phase 40 Production Asset Release (`DONE`, 2026-12-31):** All 5 additive packs (`P35`–`P39`) deployed live (`16` PCKs) + `APK v12` (`0.12.0+12`) published (`55bfb5a` / `07ab579`).

- **Phase 40 Hotfix — Android Auto-Updater (`COMPLETE` in `PRODUCTION`, 2026-12-31):** Fixed `boot.gd:51` `staging` `HTTP 404` bug, shipped `APK v13` (`0.13.0+13`, `2cc89fc`, `Releases fc9f49d`), preserved `v12` rollback. Remaining gate: physical `SM-A165F` verification (`NOT TESTED`, USB disconnected).

- **Phase 41 — Job Goods Delivery (`COMPLETE` in `PRODUCTION`, 2026-12-31):** SQL-backed Trader/Hunter/Thief caravan goods lifecycle deployed live (`8/8` real-SQL + `17/17` master suite `PASS`, rollback `/opt/JOBSRO_STAGING/backups/phase41_job_delivery_20261231132719/rollback.sh`). Next: physical `SM-A165F` multi-player QA (`NOT TESTED`), optional dynamic trade quotes & transport HP/auto-walk server ticks.
