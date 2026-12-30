# JOBSRO — Master Feature Matrix (vSRO 1.188 vs OpenSRO v1.150)

**Date:** 2026-12-30  
**Production Baseline:** Node.js `v20.20.2` (`PID 213345`, `PROTO=10`), `APK v9` (`v0.9.0+9`, `37494f04...`), `10` live `e.gz` PCKs (`manifest.json` `5a2a6e7f...`), SQL Server 2022 (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`).  
**Reference:** `opensro-dev/opensro` (`621bf13`, `AGPL-3.0-or-later`, clean-room read-only).

> **Scoring rule:** `COMPLETE = 1.0` (implemented + verified by automated/live test), `PARTIAL = 0.5` (core exists, sub-features missing or awaiting physical device / external SMTP/gateway), `MISSING = 0.0`. Counted strictly across **50 audited systems** (NOT file counts).

## Domain A — Client / Android (`13` systems)

| # | System | JOBSRO Status | OpenSRO v1.150 | Score | Evidence / Notes |
| --- | --- | --- | --- | --- | --- |
| A1 | Login / Registration / Char Select | `PARTIAL` | Complete (WebGPU) | `0.5` | Security-question recovery works; `/captcha`, `/forgot/email`, `/password/request` return honest `503` (no SMTP). |
| A2 | HUD / Windows / Menus / Settings | `COMPLETE` | Complete | `1.0` | `219` GDScripts, `2` `.tscn` scenes in `Elsaidysro-android`; `APK v9` live. |
| A3 | Touch / Camera / Movement / Targeting | `PARTIAL` | Browser controls | `0.5` | `72` touch/mobile GDScripts complete; physical `SM-A165F` test `NOT TESTED`. |
| A4 | NPC Interaction / Dialogues / Teleporters | `COMPLETE` | Complete | `1.0` | `33` NPC shops, `35` teleporters, `81` quests. |
| A5 | Inventory / Equipment / Storage / Tooltips | `COMPLETE` | Complete | `1.0` | `sistem_envanter.js`, `sistem_banka-depo.js`, bag/storage expand; `carrierExpand` pass-through verified. |
| A6 | Skills / Mastery / Buffs / Effects | `COMPLETE` | Complete | `1.0` | `3,256` skills, `13` masteries, `437` FX groups (`sistem_beceri.js`, `sistem_stat-ustalik.js`). |
| A7 | Character / Monster / NPC Animations | `PARTIAL` | Complete | `0.5` | Core rigged models work; external `.ban` conversion backlog remains. |
| A8 | Audio / Music / SFX | `PARTIAL` | Complete | `0.5` | `38/45` `Music.pk2` tracks integrated; `22` WAV headers repaired earlier. |
| A9 | Map / Minimap / Terrain / Environment | `PARTIAL` | Complete | `0.5` | `5` main provinces + `3` arenas live; `12` metadata-only special zones deferred. |
| A10 | Events / Arena / CTF / Survival UI | `COMPLETE` | Complete | `1.0` | UTC scheduler + `event.list`/`queue`/`match`/`zone.init` fixed LIVE (`ctf_arena`, `sook_ctf`, `survival_colosseum`). |
| A11 | Magic Pop / Item Mall / Rewards | `MISSING` (Pop) / Mall OK -> `PARTIAL` | Complete | `0.5` | Item Mall (`40` items) & `WebCharChest` live; **Magic Pop `0` files** in APK v9. |
| A12 | Localization (Arabic & English UI) | `MISSING` | EN core | `0.0` | **`0` Arabic strings** in `Elsaidysro-android`; requires APK rebuild + translation pack. |
| A13 | Loading / Streaming / Crash Recovery | `COMPLETE` | Complete | `1.0` | `content6.gd` + `10` `e.gz` packs (`Range 206` + SHA-256) + `/api/v1/client/crash`. |

## Domain B — Gameplay (`15` systems)

| # | System | JOBSRO Status | OpenSRO v1.150 | Score | Evidence / Notes |
| --- | --- | --- | --- | --- | --- |
| B1 | Normal / Auto Attack & Targeting | `COMPLETE` | Complete | `1.0` | `gameloop.js` + `combat.js`. |
| B2 | Physical & Magical Damage | `COMPLETE` | Complete | `1.0` | `combat.js` formulas verified. |
| B3 | Skills / Cooldowns / Ranges / Buffs / Debuffs | `COMPLETE` | Complete | `1.0` | `sistem_beceri.js` + `sistem_pvp.js` fail-closed anti-exploit fix LIVE. |
| B4 | HP / MP / Death / Revive | `COMPLETE` | Complete | `1.0` | `sistem_yerinde-dirilis.js` + `sistem_dirilis-unique.js`. |
| B5 | Movement Speed / Hwan / Berserk | `COMPLETE` | Complete | `1.0` | `1.5×` speed + auto/skill damage + `hizTazele` LIVE (`test_hwan_gameplay.mjs`). |
| B6 | Monsters / AI / Aggro / Respawn / Drops | `COMPLETE` | Complete | `1.0` | `gameloop.js` + `6` live Uniques (`tigerwoman`, `uruchi`, `isyutaru`, `bonelord`, `kerberos`, `ivy`). |
| B7 | NPC Dialogues & Quests | `COMPLETE` | Complete | `1.0` | `sistem_gorev.js` (`81` quests, `_CharQuest` SQL). |
| B8 | Leveling / EXP / SP | `COMPLETE` | Complete | `1.0` | `sistem_stat-ustalik.js` + SQL persistence. |
| B9 | Items / Equipment / Plus / Blue / Durability | `PARTIAL` | Complete | `0.5` | Plus/blue/astral in `sistem_gelistirme.js`; `steady`, `immortal`, durability wear incomplete. |
| B10 | Pets / Grab / Attack / Mounts | `COMPLETE` | Complete | `1.0` | `sistem_binek-pet.js` (`3` mounts, `4` pets, `2` growth pets). |
| B11 | Party / Guild / Union | `PARTIAL` | Complete | `0.5` | `sistem_parti.js` + `sistem_lonca.js` live; Union/Alliance/Guild War/Tax/Guild Boss room pending. |
| B12 | PvP / PK / Murderer / Karma | `PARTIAL` | Complete | `0.5` | **Phase 30 Cape PvP + Phase 31 Open-World PK & Karma Server LIVE** (`pk_store.js` `WebCharPK`, `pvp.pk.*`, murderer status/restrictions, UTC daily reset, self-defense, relief, `16/16` WS+DB pass); **Phase 32 `APK v10` (`0.10.0`, `versionCode=10`) adds PK/Karma tabbed UI, EN/AR, `pvp.pk.*` sync, & `PK_PURPLE` `#FF58FE` wiring (`LIVE` on website; physical `SM-A165F` `NOT TESTED` — USB disconnected)**; exact vSRO 1.188 drop/karma formulas remain `UNKNOWN`. |
| B13 | Job System (Trader/Hunter/Thief/Caravan) | `PARTIAL` | Complete | `0.5` | **NEW `sistem_job.js` LIVE** (`register`/`activate`/`cancel`/`leave`/`hostility`/`caravan.deposit`); `trade.*` NPC goods cart delivery pending. |
| B14 | CTF / Arena / Survival / Scheduling | `COMPLETE` | Complete | `1.0` | `sistem_arena.js` UTC scheduler + 2-client WS E2E PASS; `guildboss.join` honest refusal. |
| B15 | Rewards / Gold / Silk / Item Mall | `PARTIAL` | Complete | `0.5` | Mall, `WebCharChest`, atomic Market live; `borsa` mock hard-blocked; `silk.redeem` & real Silk gateway pending. |

## Domain C — Backend / Protocol / Database (`15` systems)

| # | System | JOBSRO Status | OpenSRO v1.150 | Score | Evidence / Notes |
| --- | --- | --- | --- | --- | --- |
| C1 | Authentication & Sessions | `PARTIAL` | Complete | `0.5` | `routes_auth.js` (`15/15` security tests); SMTP email recovery/captcha honest `503`. |
| C2 | Account / Char / Shard Management | `COMPLETE` | Complete | `1.0` | SQL Server 2022 (`SRO_VT_ACCOUNT` 50 tbls, `SRO_VT_SHARD` 210 tbls, `SRO_WEB_GAME` 46 tbls + `WebCharJob`). |
| C3 | WebSocket Protocol (`PROTO=10`) | `COMPLETE` | Complete (custom) | `1.0` | `139` IN / `133` OUT handlers; `maxPayload=256KiB` + `ws.on('error')` LIVE (`1009` verified). |
| C4 | Zone & Channel Transfer | `COMPLETE` | Complete | `1.0` | `bolge.js` + `arenaZoneTransfer` (self entity + `girisKareleriYolla`). |
| C5 | Character State Synchronization | `COMPLETE` | Complete | `1.0` | `10 Hz` tick loop + `modulKatkisi`. |
| C6 | Entity Spawning & Despawning | `COMPLETE` | Complete | `1.0` | `world.js` + `887` profession nodes + Uniques. |
| C7 | Combat Authority & Validation | `COMPLETE` | Complete | `1.0` | Server-authoritative; real `BECERI`/`GRUP` `getSkillDef` wired, out-of-range MP-burn fix, **Phase 30 Cape central auth & `nowFn()` consistency LIVE** (`test_pvp_real_2p.mjs` + `test_pvp_cape_complete.mjs` `15/15`). |
| C8 | Inventory Transactions & Persistence | `COMPLETE` | Complete | `1.0` | `WebCharInventory` + `WebCharInventoryEk`. |
| C9 | Economy & Wallet Transactions | `COMPLETE` | Complete | `1.0` | Market SQL tx escrow + Trade dup-slot/neg-gold/save hook + `borsa` no-mock guard. |
| C10 | Mail / Storage / Guild / Party Persistence | `COMPLETE` | Complete | `1.0` | `sistem_banka-depo.js`, `sistem_lonca.js`, `sistem_parti.js` wired. |
| C11 | Disconnect / Reconnect / Recovery | `COMPLETE` | Complete | `1.0` | `resumeToken` + `arenaDisconnect`/`arenaReconnect` + `pm2-root.service`. |
| C12 | Concurrent Players & Race Conditions | `COMPLETE` | Complete | `1.0` | `test_load_stress.mjs`: `25` WS clients, `375` reqs, `0` errors, `p95=21.06ms`. |
| C13 | SQL Consistency / Rollback / Migrations | `COMPLETE` | Complete | `1.0` | Auto-DDL + `test_p16_db_tx.mjs` PASS; note `SRO_VT_LOG` absent on instance. |
| C14 | Rate Limits / Validation / Exploit Guard | `COMPLETE` | Complete | `1.0` | `hizKapisi`, fuzz guard, `maxPayload=256KiB`, `ws.on('error')`, `guard/*` staged. |
| C15 | Logging / Monitoring / Error Handling | `COMPLETE` | Complete | `1.0` | `0 B` PM2 error log, `/health`, `/status`, `/api/v1/client/crash`. |

## Domain D — Assets / Resource Pipeline (`7` systems)

| # | System | JOBSRO Status | OpenSRO v1.150 | Score | Evidence / Notes |
| --- | --- | --- | --- | --- | --- |
| D1 | `Data.pk2` Coverage | `PARTIAL` | Complete | `0.5` | `86,657` total ledger rows: `29,947` agg + `16,135` active; `10,347` future + `29,915` convertible. |
| D2 | `Media.pk2` Coverage | `PARTIAL` | Complete | `0.5` | Batch D (`1,430` `@2x` HD icons) live; Arabic/Magic Pop UI assets missing. |
| D3 | `Map.pk2` Coverage | `PARTIAL` | Complete | `0.5` | `5` provinces + `3` arenas + **`login_roc` (Roc Mountain)** live; `11` metadata-only special zones remain. |
| D4 | `Particles.pk2` Coverage | `PARTIAL` | Complete | `0.5` | Native EFP/`.ban` deferred for ARM64 safety. |
| D5 | `Music.pk2` Coverage | `PARTIAL` | Complete | `0.5` | `38/45` tracks integrated; `22` WAV headers fixed. |
| D6 | PCK Manifests / Hashes / Compression | `COMPLETE` | Complete | `1.0` | **`11/11` live `e.gz` packs** (`1,044.46 MiB` raw / **`730.22 MiB` `e.gz`**, incl. `elsaidy_s6_login_roc.pck`). |
| D7 | CDN Range / Cache / Retry / Resume | `COMPLETE` | Complete | `1.0` | HTTP `200`/`206`/SHA-256/no `Content-Encoding` verified; `content6.gd`. |

## Functional Completion Summary (Exact Count)

| Status | Count | Share |
| --- | --- | --- |
| `COMPLETE` (`1.0`) | **30** | `60%` |
| `PARTIAL` (`0.5`) | **19** | `38%` |
| `MISSING` (`0.0`) | **1** (`A12` Arabic UI) | `2%` |
| **Total Audited Systems** | **50** | **100%** |

> **Weighted Functional Completion:** `(30 × 1.0 + 19 × 0.5 + 1 × 0.0) / 50` = **`39.5 / 50` = `79.0%`**  
> *(Note: Strictly excluding physical `SM-A165F` validation, which remains `NOT TESTED` until ADB is attached. `A11` Magic Pop is `0` files inside `PARTIAL` Mall+Rewards.)*
