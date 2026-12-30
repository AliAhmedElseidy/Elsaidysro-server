# JOBSRO — Known Issues & Gaps (Post-Master Audit)

**Date:** 2026-12-30  
**Severity Legend:** `P0` crash/data-loss/exploit · `P1` blocks complete gameplay · `P2` secondary system/economy · `P3` visual/audio/perf polish.

## Closed in This Audit Cycle (`LIVE`)
- **`P0` CLOSED:** `server.js` `WebSocketServer` had **no `maxPayload`** (default `100 MiB` DoS risk) AND **`0` `ws.on('error')` listeners** (oversized frame crashed Node!). Fixed with `maxPayload: 256 * 1024` + `ws.on('error', ...)`. Live `400 KiB` -> `1009` probe verified (`PID 213345` alive, `error_log = 0 B`).
- **`P0` CLOSED:** `sistem_ticaret.js` lacked defensive duplicate-`bagSlot` check, safe-int/non-negative gold check, and immediate DB save hook on trade completion. Fixed & verified.
- **`P1` CLOSED:** `sistem_pvp.js` granted fake `1.25×` multiplier / `450ms` CD bypass when `getSkillDef` was `null`. Fixed to fail closed.
- **`P1` CLOSED:** `sistem_arena.js` UTC scheduler + exact `APK v9` wire contract (`state: "registration"`, `event.queue` `id`/`state`, `event.match` `teams`/`players` arrays, `ctf_arena` `zone.transfer`/`zone.init` with self entity, under-`minPlayers` cancel).
- **`P1` CLOSED:** `sistem_job.js` clean-room Silkroad Job & Caravan core (`job.register`/`activate`/`cancel`/`leave`/`info`, `caravan.state`/`deposit`, `24h` leave CD, `isJobHostile`, `WebCharJob` SQL table).
- **`P1` CLOSED:** `guildboss.join` added to `ISLENEN` & explicit honest refusal (`err.event.closed`) instead of silent drop.
- **`P1` CLOSED:** `/api/v1/auth/captcha`, `/api/v1/auth/forgot/email`, `/api/v1/auth/password/request` now return honest `503 err.account.smtp_unconfigured` instead of `404`.

## Open Issues & External Blockers

| Priority | Area | Issue | Required Action / Blocker |
| --- | --- | --- | --- |
| **P0 (Ops)** | VPS Disk | `/dev/sda1` is **`95%` used (`9.7G` free of `193G`)** | Owner-approved off-VPS archive/cleanup (nothing auto-deleted). |
| **P1** | Physical QA | Samsung **`SM-A165F` test is `NOT TESTED`** | Attach device via ADB on Windows/VPS to validate UI, touch, arenas, Job UI, HD icons. |
| **P1** | Job Goods Trade | `trade.buy`, `trade.sell`, `trade.pick`, `trade.deliver`, `trade.shop`, `trade.transport`, `trade.walk`, `cargo.unload` missing | Build NPC specialty-goods caravan delivery loop atop `sistem_job.js`. |
| **P1** | Open-World PK | Murderer / Karma / Red-Purple skull / death penalty missing (`sistem_pvp.js` has Cape/Duel/Arena/Job only) | Implement clean-room PK/Karma state + `WebCharPK` SQL table aligned with vSRO 1.188. |
| **P1** | Auth Email / Captcha | SMTP credentials not configured on VPS | Provide SMTP host/user/pass + decide captcha mode (SVG/HMAC vs Turnstile). |
| **P2** | Guild Boss / War / Union | `guildboss.join` returns honest `err.event.closed`; Union/War/Tax not implemented | Build Guild Boss instance + Union/War tables. |
| **P2** | Economy / Silk | `exch.mockDeposit`/`mockWithdraw` hard-blocked; `silk.redeem` & real Silk gateway absent | Integrate real transactional SQL / payment webhook. |
| **P2** | Alchemy / Durability | `steady`, `immortal`, item durability wear & repair penalties incomplete | Extend `sistem_gelistirme.js` + `WebCharInventoryEk`. |
| **P2** | Magic Pop / Devil / Avatar Bless | `magic_pop` (`0` files), `devil.activate`, `devil.ignore`, `avatar.bless`, `avatar.blessInfo`, `inv.loadout` absent | Requires APK asset/UI check + server handlers. |
| **P2** | `SRO_VT_LOG` DB | Absent on current SQL Server 2022 instance (`ACCOUNT`, `SHARD`, `WEB_GAME` exist) | Provision `SRO_VT_LOG` only if audit logging requires vSRO shard log procs. |
| **P3** | Arabic Localization | `0` Arabic strings inside `Elsaidysro-android` | Translate UI table + RTL fonts + rebuild `APK v10`. |
| **P3** | Assets Backlog | `12` metadata-only special zones; external `.ban` animations; `7` remaining `Music.pk2` tracks; native ARM64 EFP | Incremental CDN batches after `SM-A165F` validation & disk relief. |
| **P3** | Tick Profiling | No live Perfetto/histogram tick tracer like OpenSRO | Add lightweight tick-duration metrics endpoint. |

## Preserved Legacy Items (Phase 16–18)
- **Avatar persistence:** `kalicilik.js` writes avatars to `WebCharInventory` pending `_InventoryForAvatar` staging migration.
- **GitHub Releases CLI absent on VPS:** `gh` CLI and `GITHUB_TOKEN` are not configured on VPS; APK binary uploads and Actions Secrets require repo owner.
- **`iBallo` Cleric weapon:** Active Cleric skills require equipping a Cleric Rod (`eu_staff`) in-game (starter inventory holds `ITEM_EU_TSTAFF_01_A`).
- **`sistem_npc-yasam.js` load path:** Explicitly verify load path before any future `M2` loader migration.

## Deployment Rollback Paths
- Latest P0/P1 + `sistem_job.js` deploy (`PID 213345`): `/opt/JOBSRO_STAGING/backups/master_p0p1_20261230_210754/rollback.sh` (`chmod 700`)
- Prior Arena/CTF UTC scheduler deploy: `/opt/JOBSRO_STAGING/backups/arena_sched_20261230_202751/rollback.sh`
- Batch D (`10`-pack manifest) deploy: `/opt/JOBSRO_STAGING/backups/batch_d_20261230_194737/rollback.sh`

## Closed in Baseline Continuation (2026-12-31)
- **`P1` CLOSED:** `server.js` now wires real `getSkillDef` from `sistemOrnegi('beceri')?._ic` (`BECERI`/`GRUP`, `3,256` real vSRO 1.188 skills) into `createPvpSystem()`.
- **`P1` CLOSED:** `sistem_pvp.js` now checks `lastSwingMs` and `maxRange` **before** deducting MP or triggering skill cooldown (fixes out-of-range MP burn bug!), and reads real `physCoeff`/`magCoeff` from `skills.json` (instead of defaulting to `120%`).

## Verified Root Cause — `login_roc` / Roc Mountain Login Scene
- `scripts/ui/login/login_scene.gd:55` checks `res://zones/login_roc/heights.bin`; when absent it logs `optional login_roc pack not installed - keeping jangan_province background`.
- **FIXED (additive pack LIVE, 2026-12-31):** Built & deployed `elsaidy_s6_login_roc.pck` (`3.72 MiB` / `3.06 MiB` `e.gz`, `11` total live packs, `manifest.json` `58b60b43...`, rollback `{RB}`). All `5/5` zone files, `9`-slice `CompressedTexture2DArray`, `826` statics, and `8/8` `rok_*.glb` verified in Godot `4.7.2` headless. Note: `roc_smoke.json` (JSON particle format) is absent (`roc_smoke.efp` IS present in `phase8_integration.pck`); `login_scene.gd` degrades safely without it.
- **Raw vSRO 1.188 sources ARE already extracted on disk:** `/opt/sro-mobile/extracted_pk2/Map/{100,101,102}/{188,189,190}.{m,o,o2,t}`, `Music/roc_bgm_total.ogg`, `Media/script/intro/roc.txt`, `Particles/system/roc_smoke.efp`, and `Data/res/bldg/west asia/rock mt/*.bsr`. Proper fix: export `zones/login_roc/` as an additive `e.gz` pack (zero APK rebuild).
- **High graphics baseline (`SM-A165F`):** `settings_store.gd:639` confirms `preset_index=2` (HIGH) is already active (`3D 1600×738`, `4× MSAA`, Vulkan `1.3.303`, `31–34 FPS`, `1.70 GB` PSS) — do not downgrade blindly.

- Latest PvP skill deploy rollback: `/opt/JOBSRO_STAGING/backups/pvp_skills_20261230_221634/rollback.sh` (`chmod 700`)

## Phase 30 — PvP Cape Defects Closed (`LIVE`, 2026-12-30 UTC)
- **`P1` CLOSED:** `pvp.cape.revive` previously mutated `ws.char.dead = false` **before** checking `REVIVE_HERE_CD_MS` (leaving player alive at `hp=0`). Fixed to validate all guards before committing state; clears `lastPvpCombatMs` on `choice === 'town'` only.
- **`P1` CLOSED:** `emitCapeState()` hardcoded `switchLocked: false` and `applyCape()` permitted toggling mid-combat/Duel/Arena/dead. Added `capeSwitchLockReason()` (`err.pvp.cape_dead`, `err.pvp.cape_event`, `err.pvp.cape_busy` with `CAPE_COMBAT_LOCK_MS = 10_000`; exact vSRO post-hit lock duration remains `UNKNOWN`).
- **`P1` CLOSED:** `canPvpHit()` did not call `normCape()`, allowing `'black'` vs `'gray'` friendly fire. Normalized both sides + mapped exact APK v9 error keys (`err.pvp.cape_town`, `err.pvp.cape_team`, `err.pvp.cape_required`, `err.pvp.cape_dead`).
- **`P1` CLOSED:** Legacy `pvp.cape` silently turned cape OFF on spoofed colours instead of returning `err.pvp.cape_colour`.
- **`P1` CLOSED:** Lethal `job` PvP kill lacked `dstHp <= 0` handling (left victim alive at `hp=0`). Handled alongside `cape` kill.
- **`P2` CLOSED:** `onDisconnect` leaked cooldown/combat maps and failed to broadcast `pvp.cape { on: false }`; `executePvpHit` & duel handlers hardcoded `Date.now()` instead of injected `nowFn()`. Both fixed.
- **Note (`UNKNOWN`):** Exact vSRO 1.188 lore faction names for the 5 Cape colours and exact vSRO post-hit combat lock duration are **`UNKNOWN`** from available APK v9 / local references.
- **Latest Phase 30 rollback:** `/opt/JOBSRO_STAGING/backups/phase30_pvp_cape_20261230_225001/rollback.sh` (`chmod 700`)

## Phase 31 — Open-World PK & Karma (`LIVE` server-side, 2026-12-30 UTC)
- **`P1` PARTIAL → Server Core CLOSED:** Added `server/pk_store.js` (`SRO_WEB_GAME.dbo.WebCharPK` mirroring vSRO 1.188 `DailyPK`/`TotalPK`/`PKPenaltyPoint`/`PenaltyForfeit`), Open-World PK toggle (`pvp.pk.on`/`off`/`state`/`snapshot`/`update`), murderer status (`penaltyPoint > 0`), self-defense aggressor window (`30s`), UTC daily rollover, safe-zone (`err.pvp.town`) & level (`err.pvp.level` / `err.pvp.target_protected`) gates, player/monster death relief hooks, full priority compatibility with Duel/Arena/Job/Cape, and murderer restriction hooks (`err.pvp.murderer_portal`, `err.pvp.murderer_stall`, `err.autowalk.murderer`).
- **Explicit `UNKNOWN` vSRO 1.188 Constants (NOT fabricated; configurable server policies used):**
  - Exact vSRO 1.188 `PKPenaltyPoint` gain per kill (`pkPenaltyPerKill = 1000` policy)
  - Exact vSRO 1.188 minimum PK level (`pkMinLevel = 20` policy; OpenSRO v1.150 uses death-protected level `10`)
  - Exact vSRO 1.188 death relief values (`200` player / `600` monster policy)
  - Exact vSRO 1.188 murderer item death-drop % & HP drain rate (**disabled by default** for player safety!)
  - Exact vSRO 1.188 self-defense window (`30s` policy) & switch/combat locks (`5s`/`10s` policy)
- **Open Client / DB Notes:**
  - `APK v9` has `err.pvp.murderer_*`, `err.autowalk.murderer`, and `name_colours.gd:26` `PK_PURPLE = #FF58FE` **already**, but lacks a PK toggle button, `pvp.pk.*` listener, and `name_colour()` murderer branch — requires future `APK v10`.
  - `SRO_VT_SHARD.dbo._EditCharPK` contains `WebDeleteCharacter` body on this DB instance — left **untouched**; `pk_store.js` uses `SRO_WEB_GAME.dbo.WebCharPK` instead.
  - Transport summon restriction key (`err.pvp.murderer_transport`) is mapped in `APK v9`; `ctx.isMurderer(ws)` is exposed for transport wiring when needed.
- **Latest Phase 31 rollback:** `/opt/JOBSRO_STAGING/backups/phase31_pk_karma_20261230_230043/rollback.sh` (`chmod 700`)

## Phase 32 — Client Notes (`APK v10` LIVE, 2026-12-30 UTC)
- **CLOSED:** `APK v10` (`0.10.0`, `versionCode=10`) integrates `pvp.pk.*` frames, bilingual EN/AR tabbed `PvP & PK Mode` window, `PK_PURPLE` (`#FF58FE`) inside `name_colours.gd`, and persisted UI preferences (`user://pvp_ui_prefs.cfg`).
- **Nginx edge cache fix:** Added `location = /downloads/latest.apk` with `Cache-Control: no-store` (old bare `latest.apk` entry cached on Cloudflare TTL `14400s` will clear on expiry or manual purge; website button uses `?vc=10` and primary button uses versioned `JOBSRO_ELSAIDY_TEST_v10.apk`).
- **Still open:** Physical `SM-A165F` test of `APK v10` (`NOT TESTED`, USB disconnected), full-game Arabic translation outside PvP/PK window, and owner setup of GitHub Actions Secrets for hands-free cloud auto-publish.
