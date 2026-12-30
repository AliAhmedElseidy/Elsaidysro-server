# JOBSRO — Master Roadmap (Prioritized)

**Date:** 2026-12-30  
**Current Weighted Functional Completion:** **`79.0%`** (`30` complete, `19` partial, `1` missing across `50` audited systems; physical `SM-A165F` test `NOT TESTED`).

## Immediate (`P0` / Ops)
1. **VPS disk relief (`95%` full, `9.7G` free):** Owner-approved off-VPS archival of old staging backups and inactive build intermediates (no auto-deletion).
2. **Real device validation (`SM-A165F`):** Connect via ADB, verify `10`-pack download/mount, login, Jangan/provinces, Events UI (`ctf_arena`, `sook_ctf`, `survival_colosseum`), Job UI (`job.register`/`activate`/`cancel`), and HD icons.

## Short-Term (`P1` — Complete Core Gameplay Loop)
3. **Job specialty-goods caravan delivery:** Implement `trade.buy`, `trade.sell`, `trade.pick`, `trade.deliver`, `trade.shop`, `trade.transport`, `trade.walk`, `cargo.unload` atop live `sistem_job.js`.
4. **Open-world PK / Murderer / Karma:** Add clean-room vSRO 1.188 PK/Karma state + `WebCharPK` persistence + skull/name-color sync (`name_colours.gd`).
5. **Auth SMTP + Captcha:** Once owner supplies SMTP credentials, replace `503 err.account.smtp_unconfigured` on `/forgot/email`, `/password/request`, and `/captcha`.
6. **Wire real `getSkillDef` export from `sistem_beceri.js`** into `createPvpSystem()` so PvP skills use authentic vSRO 1.188 MP cost, cooldowns, and coefficients (currently safely fail-closed to auto-attack).

## Mid-Term (`P2` — Economy, Guild & Secondary Systems)
7. **Guild Boss instance + Union / Guild War / Tax** (replace honest `guildboss.join` refusal).
8. **Real Silk/Gold Exchange & `silk.redeem`** backed by transactional SQL / payment webhook (remove reliance on blocked mock hooks).
9. **Alchemy & durability completion:** `steady`, `immortal`, durability wear & repair.
10. **Devil Spirit (`devil.activate`/`ignore`), Avatar Bless (`avatar.bless`/`blessInfo`), `inv.loadout`, and Magic Pop.**

## Long-Term (`P3` — Polish, Localization & Performance)
11. **Arabic Localization (RTL + fonts) & `APK v10`** (after client UI/translation approval).
12. **Remaining asset batches:** `12` special zones (`Batch C`), external `.ban` animations, remaining `7` `Music.pk2` tracks, ARM64-safe EFP study.
13. **Tick-budget profiling** (histogram + slow-tick trace endpoint inspired conceptually by OpenSRO's tick profiling docs).
14. **Canary enablement of `server/guard/*`** (monitor-only) after `SM-A165F` validation.
