# JOBSRO — Master Feature Matrix (vSRO 1.188 vs OpenSRO v1.150)

> **Updated:** 2026-12-31 · **Server docs baseline:** `3bffaef` · **Client:** APK v11 / `PROTO=10` · **OpenSRO:** `621bf13` read-only.

Scoring meanings: COMPLETE = implementation and evidence exist for the stated scope; PARTIAL = core exists but important subfeatures, device QA, external integration, or exact vSRO parity remain; MISSING = no implementation. Asset pipeline completion does not imply every gameplay system is complete.

## A — Client / Android

| System | Status | Evidence / Remaining |
|---|---|---|
| Login / registration / character select | PARTIAL | Login Roc, select/create/return lifecycle integrated; SMTP recovery/captcha external integration pending; APK v11 device QA not tested. |
| HUD / windows / menus / settings | PARTIAL | Core UI exists; remaining clipping, localization and device acceptance. |
| Touch / camera / movement / targeting | PARTIAL | Phase 28 v9 baseline passed; v11 and new staging assets not device-tested. |
| NPC interaction / dialogues / teleporters | PARTIAL | Existing NPC/shop/teleporter paths; additional NPC coverage staged, physical acceptance pending. |
| Inventory / equipment / storage | PARTIAL | Existing inventory and SQL persistence; Phase 39 male/female equipment visual QA passed in staging; Alchemy/durability gaps remain. |
| Skills / mastery / buffs / effects | PARTIAL | Server skill definitions and FX2 runtime available; full skill-by-skill parity and device QA remain. |
| Character / monster / NPC animations | PARTIAL | Runtime activation and representative idle/walk/attack visual tests pass; full clip-by-clip device QA not claimed. |
| Audio / music / SFX | PARTIAL | Phase 35 converted 45 music + 2,159 WAV in staging; physical-device audio acceptance pending. |
| Map / terrain / environment | PARTIAL | Existing live zones and login Roc; special-zone work and full current terrain QA remain. |
| Arena / CTF / Survival UI | PARTIAL | Server scheduler/contracts automated; real multi-device match acceptance pending. |
| Magic Pop / Item Mall / rewards | PARTIAL | Mall path exists; Magic Pop remains missing. |
| Arabic / English localization | PARTIAL | Some EN/AR windows exist; full-game Arabic RTL and remaining Turkish strings pending. |
| Loading / streaming / recovery | PARTIAL | 11 live production PCK baseline; 16/16 combined staging PCK mount QA; APK v11 device acceptance pending. |

## B — Gameplay

| System | Status | Evidence / Remaining |
|---|---|---|
| Normal attack / targeting | COMPLETE (server baseline) | Server-authoritative attack path; full device acceptance pending. |
| Physical / magical damage | COMPLETE (server baseline) | Combat formulas and real skill definitions wired; exact vSRO parity constants may remain UNKNOWN. |
| Skills / cooldowns / ranges / buffs | PARTIAL | Core handlers and Return Buff checks; full vSRO edge-case parity and all client FX bindings remain. |
| HP / MP / death / revive | COMPLETE (server baseline) | Existing revive/death systems and validation. |
| Movement speed / Hwan / Berserk | COMPLETE (server baseline) | Hwan 1.5x path previously validated; physical acceptance pending. |
| Monsters / AI / aggro / respawn / drops | PARTIAL | Existing world/AI plus 305/305 mob assets activated; full spawn/drop balance parity remains. |
| NPC dialogue / quests | PARTIAL | Quest persistence and NPC flows exist; localization and full quest parity remain. |
| Level / EXP / SP | COMPLETE (server baseline) | SQL persistence path exists; balancing parity remains. |
| Items / plus / blues / durability | PARTIAL | Plus/blue/astral exist; Steady/Immortal/durability wear and repair remain. |
| Pets / grab / attack / mounts | PARTIAL | Existing systems plus 61/61 pet/mount assets activated; gameplay behavior coverage remains. |
| Party / Guild / Union | PARTIAL | Party/Guild core exists; Union/Alliance/War/Tax/Guild Boss remain. |
| PvP / PK / Karma | PARTIAL | Cape and PK/Karma server/client work exists; exact vSRO constants and v11 physical QA remain. |
| Job (Trader/Hunter/Thief) | PARTIAL | Job registration/activation/hostility and caravan deposit exist; full goods purchase-to-delivery loop is Phase 40. |
| Arena / CTF / Survival | PARTIAL | Scheduler and contracts validated; live multi-player device acceptance pending. |
| Rewards / Gold / Silk / Mall | PARTIAL | Wallet/Mall/market foundations exist; real Silk gateway and redemption remain. |

## C — Backend / Protocol / Database

| System | Status | Evidence / Remaining |
|---|---|---|
| Authentication / sessions | PARTIAL | Session flow exists; SMTP recovery/captcha integration pending. |
| Account / character / shard | COMPLETE (current schema baseline) | SQL Server ACCOUNT/SHARD/WEB_GAME schemas. |
| WebSocket protocol | COMPLETE (PROTO=10 baseline) | Existing JSON/WSS contracts; avoid breaking changes. |
| Zone/channel transfer | COMPLETE (existing flows) | Existing zone transfer and arena transitions. |
| Character state sync | COMPLETE (existing flows) | Tick/state sync exists; profiling remains. |
| Entity spawn/despawn | PARTIAL | Runtime assets staged; production promotion of P38/P39 not performed. |
| Combat authority / validation | COMPLETE (server baseline) | Server-side validation and PvP safeguards. |
| Inventory transactions | PARTIAL | Core SQL persistence exists; delivery/alchemy/edge-case coverage remains. |
| Economy / wallet transactions | PARTIAL | Market escrow and wallet foundations; Silk gateway/redemption remain. |
| Mail / storage / guild / party persistence | PARTIAL | Existing core persistence; Union/War and complete guild features remain. |
| Disconnect / reconnect / recovery | COMPLETE (existing flows) | Resume token and state recovery paths. |
| Concurrency / race conditions | COMPLETE (reported test baseline) | 25 WS clients / 375 requests / zero errors in prior validation. |
| SQL consistency / migrations | COMPLETE (existing test baseline) | Transaction compatibility tests; SRO_VT_LOG not required by current runtime. |
| Rate limits / validation / exploit guard | PARTIAL | Existing guards; monitor-only security canary not promoted. |
| Logging / monitoring | PARTIAL | Health/logging exists; tick metrics and broader observability remain. |

## D — Asset / Resource Pipeline

| System | Status | Evidence / Remaining |
|---|---|---|
| Data.pk2 gameplay-required assets | COMPLETE (staging baseline) | 305/305 mobs, 250/251 NPCs, 61/61 pets/mounts; 826 merged modelmap keys. |
| Media.pk2 textures / icons | COMPLETE for converted source set | 32,663 DDJ→PNG; 27 BMT references absent in source; five custom avatars absent. |
| Map.pk2 zones | PARTIAL | Existing production zones and login Roc; special zones and final full-world acceptance remain. |
| Particles / FX2 | COMPLETE for supported formats | 2,086 raw EFP present in live PCK baseline; 2,079 modern EFP parse in FX2; 7 obsolete EFP0000. |
| Music.pk2 / SFX | COMPLETE conversion in staging | 45/45 music + 2,159/2,159 WAV converted; device acceptance and promotion pending. |
| PCK build / manifest | COMPLETE | 11 live production PCKs; Phase 35–39 staging packs verified separately. |
| CDN range / resume / hashes | COMPLETE (reported baseline) | HTTPS 200/206 and SHA verification in previous validation. |

## Interpretation

This matrix is a scope/status view, not a single percentage. Phase 39 closes the broad asset-conversion work for gameplay development; it does not close gameplay systems, production promotion, or physical QA. Exact vSRO mechanics not supported by evidence remain UNKNOWN.

## Phase 40 Hotfix Update (2026-12-31)
| System / Feature | Status | Evidence / Qualification |
|---|---|---|
| Android asset auto-updater (`boot.gd`, `content6.gd`) | **COMPLETE (automated) / NOT TESTED (device)** | `PRODUCTION` in `APK v13` (`0.13.0+13`, `2cc89fc`); `channel=production` under debug builds, `16` live packs, `missing=5` (`478,483,862 B`), `P37` full HTTPS download + `P38` `Range 206` resume + SHA-256 + mount **PASS** in Godot `4.7.2` headless. `SM-A165F` physical QA `NOT TESTED` (USB disconnected). |
| Production CDN manifest & PCK delivery (`16` packs) | **COMPLETE (`PRODUCTION`)** | `elsaidy-s6-fullworld-p40`, SHA `30b22a7f...`, `HTTP 200` + `Range 206` verified; `APK v12` preserved for rollback. |

## Phase 41 Update (2026-12-31)
| System / Feature | Status | Evidence / Qualification |
|---|---|---|
| Job Goods Delivery (Trader buy/carry/deliver, `2.0x`) | **COMPLETE (`PRODUCTION`) / NOT TESTED (device)** | SQL-backed (`WebJobTransport`, `WebJobCargo`, `WebJobSettlement`), atomic double-delivery protection, same-town resell blocked; `8/8` real-SQL tests **PASS**. `APK v13` client UI already wired; `SM-A165F` `NOT TESTED`. |
| Thief Kill / Drop / Steal / Fence (`0.75x`) | **COMPLETE (`PRODUCTION`) / NOT TESTED (device)** | Outdoor-only drops via `data/safe-areas.json`, concurrent pick race locked (`1` winner), self-steal blocked; **PASS** in real-SQL tests. |
| Hunter Escort Share & Recovery Bounty (`15%`) | **COMPLETE (`PRODUCTION`) / NOT TESTED (device)** | Escort share on Trader delivery + Thief-kill bounty + `60s` owner recovery priority, idempotent SQL ledger; **PASS** in real-SQL tests. |
| Player-to-Player Trade (`sistem_ticaret.js`) | **COMPLETE (unchanged)** | All 9 p2p `trade.*` messages return `false` from `sistem_job.js`. |
