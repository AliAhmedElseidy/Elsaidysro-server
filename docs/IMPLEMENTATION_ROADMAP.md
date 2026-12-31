# JOBSRO — Prioritized Implementation Roadmap (`P0 → P3`)

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


Audit findings are strictly separated from completed fixes. No item is marked complete without automated or device evidence.

## `P0` — Critical Player Journeys & Data Integrity
1. **Physical `SM-A165F` Acceptance for `APK v11`** *(Depends on: USB device)*
   - Verify `login_roc` across Login/Select/Create, `+plus`/Devil preview, `return_confirm.gd` (Hwan/Dance/Wall), PK/Karma EN/AR UI, `#FF58FE` purple names, and Phase 30 Cape compat.
2. **VPS Disk Relief** *(Depends on: owner approval — do NOT auto-delete)*
   - `/dev/sda1` is ~`96%` used; owner-approved archival of redundant staging/old backups needed.
3. **`char 3` `MaxStack=1` Inventory Cleanup** *(Depends on: owner approval)*
   - Stops backup-spill log noise every `10s`.

## `P1` — Core Silkroad Gameplay Systems
1. **Job Goods Caravan Delivery (`trade.*` + `cargo.unload`)** *(Depends on: `sistem_job.js`)*
   - Trader buy/transport/sell, Hunter escort, Thief hijack/fence, SQL persistence.
2. **Ordinary `return_scroll` Item + Debuff Return Policy Audit** *(Depends on: `items.json` + vSRO audit)*
3. **Owner GitHub Secrets Setup** *(Depends on: repo owner)*
   - Enables hands-free cloud auto-publish in `Elsaidysro-android/.github/workflows/android-build.yml`.
4. **Auth Email / Captcha SMTP Integration** *(Depends on: SMTP credentials)*

## `P2` — Complete Original Assets, Visuals, Animations & Effects
1. **Batch E (`fx` & `Music.pk2`):** Convert `26` missing `[fx]` JSONs + `roc_smoke.json` + remaining `7` OGG tracks.
2. **Batch F (Models/Equipment/Mobs):** *(Phase 36 staging pipeline DONE: `17,072/17,086` `.bms` → `.glb`, `807/811` `.bsk`, `70/70` `.cpd`; Phase 37 closed 14/14 BMS 0109 + 12 BSR assemblies + OpenGL 4.5 QA; Phase 38 staging runtime activation DONE (`entity_gd_p38_runtime.patch` + `23` animated mobs/NPCs/mounts verified `15/15`); Phase 39 COMPLETE: 616/617 mob/NPC/cos activated (`16/16` PCKs, `826` keys, Decision A); prod promotion pending owner approval)* Integrate remaining `1,317` `Data.pk2` stems cleanly (additive PCK).
3. **Batch G (Skeleton-Verified `.ban` Animations):** *(Phase 36 staging pipeline DONE: `3,663/3,666` `.ban` parsed; runtime binding pending)* Expand clips beyond `["idle","walk"]` (e.g., `eu_tstaff08_gold`).
4. **Batch H (Remaining Zones & `charsel_*`):** Convert `12` metadata-only special zones where full source data exists.
5. **Guild Union / War / Boss & Economy/Alchemy Polish:** `steady`/`immortal`, durability wear, Magic Pop, `_InventoryForAvatar`.

## `P3` — Advanced Systems, Localization & Performance
1. **Full-Game Arabic UI & RTL Fonts** (beyond Phase 32 PvP/PK window; translate TR quest strings).
2. **Tick Duration Histogram & Guard Phase B Canary Activation.**
3. **Headless Test Orphan Cleanup** (reduce `p33_godot_lifecycle_test.gd` harness `orphans=7.0` to `0`).
4. **Optional `SRO_VT_LOG` Provisioning** *(only if legacy vSRO binary servers are ever connected).*
