# JOBSRO vs OpenSRO v1.150 — Clean-Room Engineering Comparison

**Date:** 2026-12-30  
**OpenSRO Reference:** `opensro-dev/opensro` commit **`621bf13`** (`/opt/opensro/repo/`, `0` dirty files, **`AGPL-3.0-or-later`** — read-only architectural reference only; **zero AGPL code copied**).  
**JOBSRO Target:** **vSRO 1.188** on Node.js `v20.20.2` (`PROTO=10`) + Godot `4.7.2` ARM64 (`APK v9`).

## Codebase & Test Scale Comparison

| Metric | OpenSRO v1.150 (`621bf13`) | JOBSRO v1.188 (Live `PID 213345`) |
| --- | --- | --- |
| Server Stack | Go (`14` `internal/*` packages) | Node.js `v20.20.2` (`50` `*.js`, `50,967` lines) |
| Client Stack | TypeScript + WebGPU (Browser) | Godot `4.7.2` ARM64 (`219` `*.gd`, `2` `*.tscn`) |
| Automated Tests | **`3,104` Go `*_test.go`** (`2,472` in `internal/game`) | **`13` automated suites** (`*.mjs`) + `1` Godot headless smoke |
| Target SRO Version | v1.150 (Legend III) | **v1.188** |

## Subsystem Comparison Matrix

| Subsystem | What OpenSRO Does | What JOBSRO Does Now | Real Gap / Version Diff | Independent JOBSRO Solution | Verification |
| --- | --- | --- | --- | --- | --- |
| **Agent / GameWorld Split** | Separate `internal/agent`, `internal/cluster`, `internal/game` services | Monolithic Node.js `server.js` + `23` `sistem_*.js` modules | Architectural choice (single-VPS scale vs cluster) | Keep modular `sistem_*.js` for now; split only when player concurrency requires sharding | `25`-client WS load test (`p95=21.06ms`) |
| **Session & Shard Ownership** | Distributed `internal/agent` session handoff | Single-process `AUTH` + `resumeToken` (`15s` grace) + SQL Server | Intentional single-shard simplicity | Retain `resumeToken` + `pm2-root.service` | `test_auth_security.mjs` |
| **Transport & Wire Contracts** | Typed Go `internal/transport` (`87` test files) | `PROTO=10` JSON/WSS + `maxPayload=256KiB` + `ws.on('error')` | P0 gap found (`maxPayload` & `ws.on('error')` missing) — **FIXED** | Enforced `256 KiB` limit + error listener | Live `400 KiB` -> `1009` probe |
| **Combat / Skills / Monsters / NPCs** | `internal/game` (`2,472` tests), server-authoritative | `gameloop.js`, `combat.js`, `sistem_beceri.js` (`3,256` skills) | `sistem_pvp.js` skill bypass when `getSkillDef=null` — **FIXED** | Fail-closed to auto-attack cadence/dmg; wire real `getSkillDef` later | `test_job_and_p0_security.mjs` |
| **Inventory / Items / Equipment** | Full slot/durability/stat authority | `sistem_envanter.js`, `sistem_gelistirme.js` (`WebCharInventory`) | `steady`/`immortal`/durability wear missing (v1.188 polish) | Extend `sistem_gelistirme.js` additively with SQL durability | `test_p16_db_tx.mjs` |
| **Guild / Party / Trade / Quests** | Full Guild/Union/War/Party/Trade/Quests | `sistem_lonca.js`, `sistem_parti.js`, `sistem_ticaret.js`, `sistem_gorev.js` | Trade lacked dup-slot/neg-gold/save hook (**FIXED**); Union/Guild War/Boss missing | Hardened `sistem_ticaret.js`; add Guild Boss instance next | `test_job_and_p0_security.mjs` |
| **PK / Job / Events / Arena** | Native PK/Karma, Job/Caravan, CTF/Events | **NEW `sistem_job.js`**, `sistem_arena.js` UTC scheduler, Cape PvP + Duel | Open-world PK/Karma + NPC goods `trade.*` cart delivery still missing; `v1.150` vs `v1.188` differs on Job UI | Independent `sistem_job.js` + `sistem_arena.js` matching APK v9 | `test_arena_ws_contract.mjs` + `test_job_and_p0_security.mjs` |
| **Asset Build & Delivery** | Build pipeline -> WebGPU packs + hashes | `10` immutable `e.gz` PCKs (`727.16 MiB`, `Range 206`, SHA-256) | Intentional Godot difference (no direct PK2 reading) | Keep `content6.gd` + `e.gz` immutable CDN | `10/10` PCK + Godot headless |
| **Client Ownership & Lifecycle** | WebGPU SPA lifecycle | Godot `4.7.2` ARM64 (`APK v9`, `content6.gd`) | Arabic UI (`0` strings) & Magic Pop (`0` files) missing | Ship in future `APK v10` after design approval | `NOT TESTED` on `SM-A165F` |
| **Profiling / Tick Budget** | Perfetto tick tracing & live budget docs | `10 Hz` loop (`100ms` tick) + wall-clock `tik()` | No tick-trace exporter yet (P3) | Add lightweight tick duration histogram in `gameloop.js` | `test_load_stress.mjs` (`260–355ms` burst) |
| **Security / Persistence / Recovery** | `internal/security` (`9` tests) + DB tx | `hizKapisi`, `borsa` no-mock, `maxPayload=256KiB`, `guard/*` staged | `SRO_VT_LOG` absent; SMTP unconfigured (`503`) | Keep honest `503` until SMTP provided; enable `guard/*` after canary | `13/13` `ALL_AUTOMATED_PASS` |

## Phase 30 — PvP Cape & Duel Architectural Reference (OpenSRO `621bf13`)
- Inspected read-only (zero AGPL code copied):
  - `internal/game/action/pvpduel.go`: ranked duel queueing and clean session lifecycle cleanup.
  - `internal/game/action/pkdeath.go`: atomic fatal-HP / killer / death state resolution inside a single transaction.
- **Applied cleanly to JOBSRO `server/sistem_pvp.js` (independent Node.js implementation):**
  - All `pvp.cape.revive` guards (`dead`, `inActiveArena`, `REVIVE_HERE_CD_MS`) verified **before** any state mutation.
  - Server-authoritative `switchLocked` enforced via `capeSwitchLockReason()` across combat/Duel/Arena/dead.
  - Full `cleanupEntity()` on disconnect (duels, cooldown maps, combat lock, `pvp.cape { on: false }` broadcast) and `onZoneChange()` re-sync.
- **Scope note:** OpenSRO v1.150 does **not** define vSRO 1.188 Cape faction colour rules; APK v9 `scripts/pvp_cape.gd` + `scripts/ui/pvp_window.gd` remain the client contract source of truth.
