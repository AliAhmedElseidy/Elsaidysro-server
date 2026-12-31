# JOBSRO Phase 40 — Job Goods Caravan Delivery (Implementation Plan)

> **Created:** 2026-12-31 · **Type:** Gameplay implementation plan · **Baseline:** Server Phase 39 docs `3bffaef`, Android `6090600`, APK v11 / `PROTO=10`.
> **Status:** PLANNED — no Phase 40 gameplay code or production change is claimed by this plan.

## Objective

Implement the first complete gameplay vertical slice after the Phase 39 asset-pipeline closure: Job Goods Caravan Delivery, from NPC purchase through cargo ownership, transport, delivery/unload, and atomic reward settlement.

## Existing Foundations to Reuse

- `server/sistem_job.js`: Job registration, activation, cancellation/leave, hostility checks and caravan deposit foundation.
- `server/sistem_ticaret.js`: existing trade validation and transaction safety; inspect exact current contract before extending.
- `SRO_WEB_GAME.dbo.WebCharJob` and existing inventory/wallet persistence.
- Existing `PROTO=10` WebSocket dispatch and Android job/trade UI.
- Existing two-player WS, SQL transaction and validation harnesses.
- OpenSRO v1.150 only as a clean-room behavioral reference; vSRO 1.188 source evidence takes precedence.

## Phase 40 Work Packages

1. **Read-only preflight:** inspect current handlers, DB schema, item/goods catalog, NPC shop data, client UI, protocol matrix and tests. Produce a dependency map; do not rewrite working code.
2. **Behavior contract:** document Trader/Hunter/Thief lifecycle, legal transitions, cargo ownership, delivery conditions, failure/death/zone/disconnect behavior, rewards and cooldowns. Mark uncertain vSRO values UNKNOWN.
3. **Persistence design:** define the smallest additive SQL schema/migration needed. Use transactions, unique operation IDs and idempotency constraints. No destructive schema changes.
4. **Server implementation:** authoritative purchase, cargo state, caravan transport, delivery/unload, hostility/hijack/fence and settlement. Validate price, quantity, level, job state, distance, NPC identity, ownership, capacity and replay.
5. **Client integration:** expose server-confirmed job goods, cargo and delivery state through existing UI. Keep protocol compatible with PROTO=10 unless a documented incompatibility proves a versioned change is necessary.
6. **Tests:** unit, SQL transaction, two-player Trader/Hunter/Thief, replay/race, insufficient funds, invalid NPC, cargo tampering, death, disconnect/reconnect, zone transition and reward duplication.
7. **Staging acceptance:** run server/client automated suites, Godot parse/headless checks, staging runtime smoke and rollback rehearsal.
8. **Documentation:** publish `PHASE_40_REPORT.md`, update feature matrix, player journey, protocol/API matrix, database architecture, known issues, roadmap and master index.

## Acceptance Criteria

- A Trader can buy valid goods from a valid NPC and receive a server-owned cargo record.
- Cargo cannot be duplicated, forged, transferred illegally or sold twice.
- Delivery/unload succeeds only at valid destinations and settles rewards exactly once.
- Hunter/Thief interactions obey server-authoritative Job hostility and zone rules.
- Reconnect restores the correct cargo/job state.
- SQL rollback leaves inventory, gold, cargo and rewards consistent after injected failures.
- All new protocol messages are documented and validated; no client-trusted reward or price.
- All tests pass in staging; production remains untouched until separate approval.

## Guardrails

- No production deployment, PM2 restart, live DB mutation or CDN promotion during implementation.
- No APK v12 publication without explicit release approval.
- Preserve APK v11 and PROTO=10 compatibility.
- Do not alter OpenSRO or copy AGPL code.
- Do not delete files, backups, logs, caches or player records.
- Do not claim physical device QA while Samsung A16 is disconnected.
- Never invent vSRO prices, reward rates, level gates or cooldowns; cite source evidence or mark UNKNOWN.
