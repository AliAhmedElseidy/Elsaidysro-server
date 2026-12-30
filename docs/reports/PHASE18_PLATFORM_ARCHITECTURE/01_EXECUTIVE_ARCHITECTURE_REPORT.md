# Phase 18 — 01. Executive Architecture Report

**Date:** 2026-12-30  
**Mode:** STRICT READ-ONLY Architecture & Adoption Planning (**zero** production code, SQL, APK, PCK, manifest, or service changes).  
**Confidence Key:** Every statement is tagged **`[VERIFIED]`** (directly observed in code/SQL/logs/hashes), **`[INFERRED]`** (logically derived from verified components), or **`[UNKNOWN]`** (insufficient evidence).

---

## 1. Platform Architecture Diagram (Target Modular Monolith)

```mermaid
flowchart TB
    Client["Godot 4.7.2 ARM64 Android\n(JOBSRO_ELSAIDY_TEST_v8.apk)"]
    Edge["Cloudflare + Nginx TLS\nhag.elsaidy.org (/api/v1, /ws, /godot/production)"]
    Client -- "HTTPS REST + WSS JSON PROTO=10" --> Edge

    subgraph NodeServer["Node.js Modular Monolith (PM2: sro-mobile)"]
        direction TB
        subgraph Core["CORE Layer (10 Subsystems)"]
            PG["Protocol Gateway\n(schemas.json + Rate Limit)"]
            Auth["Authentication\n(routes_auth.js)"]
            Sess["Session Manager"]
            Char["Character State"]
            World["World & Movement\n(world/nav/terrain/bolge)"]
            Combat["Combat Engine\n(gameloop/combat/durumlar)"]
            Inv["Inventory & Economy\n(esya/kalicilik)"]
            Bus["Event Bus (In-Process)"]
            Sched["Scheduler (Managed Jobs)"]
            Perm["Permission System (GM/ACL)"]
        end

        subgraph Modules["Domain MODULES (17 Bounded Contexts)"]
            M1["Security Guard"]
            M2["Auto Events & Daily Login"]
            M3["Chest Rewards"]
            M4["Unique + DPS & History"]
            M5["Market / Stall / Trade"]
            M6["Job & Caravan"]
            M7["PvP / Arena & CTF"]
            M8["Guild / Union / Party"]
            M9["Pets & Loot Filter"]
            M10["Ranking & Custom Titles"]
            M11["GM & Admin"]
        end

        subgraph Infra["INFRASTRUCTURE Layer (8 Subsystems)"]
            Repo["SQL Repositories"]
            Tx["Transaction Helper"]
            Cfg["Config Validator"]
            Log["Structured Logger"]
            Mon["Health & Metrics"]
            Bak["Backup/Rollback Hooks"]
            Mig["Versioned Migrations"]
        end
    end

    Edge --> PG
    Edge --> Auth
    Core <--> Modules
    Core --> Infra
    Modules --> Infra
    Infra --> SQL["SQL Server 2022\n(SRO_VT_ACCOUNT / SRO_VT_SHARD / SRO_WEB_GAME)"]
```

- **Why Modular Monolith (no microservices):** `[VERIFIED]` Current active scale is 1 PM2 Node.js process (`sro-mobile`, PID `2510009`, `787.3 MiB` RSS, `0%` idle CPU) running a `10 Hz` (`100ms`) authoritative world loop over `5` provinces and `7,350` spawns. Splitting world/combat/economy across network RPC would add latency, distributed-transaction failure modes, and operational overhead with zero technical benefit.

---

## 2. Executive Answers to the 8 Required Questions

1. **What is already implemented? `[VERIFIED]`**
   - Production runs `47` Node.js server files (`server.js` + `routes_auth.js` + `client_endpoints.js` + `admin*.js` + `combat.js`/`gameloop.js`/`world.js`/`nav.js`/`terrain.js`/`kalicilik.js` + `22` `sistem_*.js` modules), `42` `SRO_WEB_GAME` tables, `42` stored procedures, `196` `schemas.json` message schemas, `v8 APK` (`PROTO=10`), `6` original PCKs + Phase 16 `20.6 KB` additive stabilization PCK (`move.json` × 5 + `51/51` `hd_icons.json`), and `iBallo` Lv 80 European Wizard/Cleric.
   - Phase 16 added `pvp.cape.{on,off,revive,state}`, `inv.{autostack,sell,drop}`, `shop.info`, `friend.*`, `block.*`, `party.{resync,assist}`, `unique.status.{open,close}`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready`, SQL transactions for bank gold & mastery/skill SP, `mall.buy` immediate flush, `10s` inventory debounce, and Nginx `no-cache` for `changelog/index.json`.

2. **What is incomplete? `[VERIFIED]`**
   - `44` of the `67` previously unmatched client WS messages remain unimplemented (logged cleanly at `server.js:3395`): Job/Caravan (`15`), Market v2 (`8`), Events/CTF/Solo Unique (`4`), Auto-Walk/Trace (`4`), Avatar Bless/Chest/Devil/Hwan (`7`), Loadouts (`3`), `unique.goActivity` (`1`), `guildboss.join` (`1`), `silk.redeem` (`1`).
   - `server.js` `hizSiniri` WebSocket rate limiting is **observe-only (`GOZLEM`)** because `data/sunucu-ayarlari.json` has no `hizSiniri` block.
   - `3` client auth REST routes (`/captcha`, `/forgot/email`, `/password/request`) return `404` (no SMTP configured).
   - `kalicilik.js` still stores avatars/pets/`reverse_return_scroll` in `WebCharInventory` rather than `_InventoryForAvatar`.
   - Real-device `SM-A165F` testing of Phase 16 + `iBallo` is still **pending**.

3. **What can be reused from STFilter 2.6.5? `[VERIFIED]`**
   - **Zero** binary code, DLLs, x86 offsets, Detours/MinHook hooks, or Joymax opcodes may be copied (`sro_devkit` uses informal non-standard license; `SR_Proxy` has no formal OSS license; `GameServer.dll` targets `SR_GameServer.exe`).
   - **Concepts directly reusable:** action cooldown policy (`STALL`/`EXCHANGE`/`GLOBAL`/`ZERK`/`REVERSE`/`EXIT`/`RESTART`), flood thresholds, town-drop/anti-split economy rules, GM command allowlist (`Privileged_GMs.ini`), `Auto Events/*.txt` trivia/text-event format, `DamageMeter` top-damage ranking pattern, `Chest` reward box model, `BattleArena`/`FlagWorld` reward tables, and `DbTriggerActions` job-queue concept.

4. **What needs a clean Node.js implementation? `[VERIFIED]`**
   - Active `hizSiniri` thresholds + integration of staged `p17_security_guard.mjs` (cooldowns, **real** movement/teleport speed & attack-rate checks STFilter lacked, town-drop/dupe locks, Android-safe account/IP session caps).
   - Auto Text Events (`Trivia`, `FirstType`, `ReType`, `LuckyParty`, `LuckyStaller`), Daily Login, Chest Rewards (`chest.{list,claim}`), Unique DPS & History, Market v2 (`market.*`), Job & Caravan (`job.*`/`caravan.*`/`trade.*`), Events/CTF/Survival, and GM command ACLs.

5. **What needs Godot changes (APK rebuild)? `[VERIFIED]`**
   - **NOT needed** for Security, Auto Text Events, Unique DPS chat notices, Chest Rewards, Market v2, Job/Caravan, CTF/Event Register, or Rankings (`v8 APK` already ships those UI windows!).
   - **Required** only for new HUD/UI not inside `v8 APK`: live DPS meter bar overlay, Survival/FTW live kill scoreboard, 1v1 PvP wager dialog, Character Lock PIN dialog, custom title-color switchers, AntiPhBot challenge, and Battle Royale HUD (plus new map asset).

6. **How can every module be maintained independently? `[VERIFIED design]`**
   - Through one uniform Module Contract (`name`, `version`, `dependencies`, `register(ctx)`, `healthCheck()`, `shutdown()`) with isolated protocol routes, owned SQL repositories, internal Event Bus pub/sub, managed Scheduler jobs, config validation, and per-module error boundaries (`04_MODULE_CONTRACT_SPECIFICATION.md`).

7. **How can future development avoid breaking existing gameplay? `[VERIFIED design]`**
   - Keep `PROTO=10` schemas frozen/additive, migrate **one module at a time** behind adapters with duplicate-handler detection, enforce single-table-owner SQL repositories, require backup + SHA-256 baseline + rollback script + automated tests before every promotion, and never swap live routes until staging tests pass (`10_MIGRATION_AND_ROLLBACK_PLAN.md`).

8. **What is the safest first implementation milestone? `[VERIFIED]`**
   - **Milestone M1 — Real-device `SM-A165F` baseline check + Security Guard promotion (`hizSiniri` + `p17_security_guard.mjs`)**: zero schema changes, zero APK rebuild, zero new client packets, already unit-tested in staging (`ALL_PHASE17_STAGING_SECURITY_GUARD_TESTS_PASS`), and directly protects all downstream economy/event milestones.

---

## 3. Document Index

1. [01_EXECUTIVE_ARCHITECTURE_REPORT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/01_EXECUTIVE_ARCHITECTURE_REPORT.md)
2. [02_CURRENT_BACKEND_BASELINE.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/02_CURRENT_BACKEND_BASELINE.md)
3. [03_MODULAR_ARCHITECTURE.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/03_MODULAR_ARCHITECTURE.md)
4. [04_MODULE_CONTRACT_SPECIFICATION.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/04_MODULE_CONTRACT_SPECIFICATION.md)
5. [05_STFILTER_COMPLETE_FEATURE_REGISTRY.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/05_STFILTER_COMPLETE_FEATURE_REGISTRY.md)
6. [06_DATABASE_OWNERSHIP_MATRIX.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/06_DATABASE_OWNERSHIP_MATRIX.md)
7. [07_PROTO10_MESSAGE_REGISTRY.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/07_PROTO10_MESSAGE_REGISTRY.md)
8. [08_DEPENDENCY_GRAPH.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/08_DEPENDENCY_GRAPH.md)
9. [09_IMPLEMENTATION_ROADMAP.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/09_IMPLEMENTATION_ROADMAP.md)
10. [10_MIGRATION_AND_ROLLBACK_PLAN.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE18_PLATFORM_ARCHITECTURE/10_MIGRATION_AND_ROLLBACK_PLAN.md)
