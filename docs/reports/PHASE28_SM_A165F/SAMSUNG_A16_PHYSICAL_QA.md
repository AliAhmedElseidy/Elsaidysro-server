# Phase 28 — Samsung SM-A165F Physical Device Gameplay QA

**Date:** 2026-12-31 (21:38–21:46 UTC / 00:38–00:46 +03:00)  
**Device:** Samsung **SM-A165F** (`RK8Y10222SL`, `a16nsxx`)  
**Result:** **REAL-DEVICE LAUNCH, WORLD, MOVEMENT, AUDIO, INVENTORY, EVENTS, JOB UI, ITEM MALL & RESUME PASS** — zero crashes, zero ANRs, zero `SCRIPT ERROR`, server `error_log = 0 B`.

---

## 1. Device Specifications & APK Baseline

| Field | Verified Value |
| --- | --- |
| Model / Manufacturer | `SM-A165F` / `samsung` |
| Android / SDK | Android **`17`** (`SDK 37`, build `37.A165FXXSCEZL2`) |
| CPU ABI | `arm64-v8a` (`arm64-v8a,armeabi-v7a,armeabi`) |
| GPU / Driver | `ARM Mali-G57 MC2`, **Vulkan `1.3.303`** (`Forward Mobile`, `4× MSAA`, `etc2=true`, `astc=true`, `s3tc=false`) |
| Display | `1080×2340` physical (`2340×1080` landscape, `450 dpi`, scale `1.80`) |
| RAM / Free Storage | `7.8 GB` (`3.6 GB` avail at preflight) / **`163G` free** on `/data` (`224G`, `28%` used) |
| Battery | `36%` charging via USB |
| Package | `org.elsaidy.sro.jobsro.test` (already installed — **no reinstall / no data wiped**) |
| Version / SDK | `versionCode=9`, `versionName=0.9.0`, `minSdk=24`, `targetSdk=36` |
| On-Device APK SHA-256 | **`37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`** (exact match with approved APK v9!) |
| Mounted Packs | **`10/10` production `e.gz` packs** mounted in **`1,491 ms`** (`channel production`) |
| OS Locale → Client | `ar_AE` → **`en` (LTR)** (confirms `0` Arabic strings in APK v9) |
| App Memory (Live) | `1,697 MB` PSS on world enter → **`1,737 MB` PSS** (`1,785 MB` RSS) after opening 6 UI windows + resume |
| Performance (Live) | **`26–34 FPS`** (`31–34 FPS` active world), **`53–70 ms` ping** |

---

## 2. Gameplay Test Matrix (Evidence-Backed)

| # | Test | Status | Evidence / Observed Result |
| --- | --- | --- | --- |
| 1 | Splash / Login / Auto-Session | **PASS** | `01_char_select.png`; `10/10` packs mounted (`1,491 ms`), Vulkan drawn (`60` frames confirmed), auto-reached `CHARACTER SELECT`. |
| 2 | Character Selection / Creation | **PASS** | Both `Elsaidy` and `iBallo` (`Lv 80 · Amazoness`, Angel Wings) rendered with `CREATE`/`DELETE`/`START`. (`CREATE` not submitted to protect live account.) |
| 3 | Enter World (`jangan_province`) | **PASS** | `02_world_enter.png`, `03_in_world.png`; `POST /api/v1/characters/3/enter -> ok`, `ws:// -> 0`, `rx zone.init`, `nav.bin 167,836` blockers, `load 3,035 ms`, `13` entities, `pet_wolf` (`hgp 7277→7273`) & `Rabbit` active. |
| 4 | Movement / Camera / Touch Controls | **PASS** | `04_move_combat.png`; joystick swipe moved `X:9648 Y:1218` → **`X:9653 Y:1326`**, camera rotated smoothly toward Jangan walls, `FPS 34`. |
| 5 | Attack / Skills / HP / MP | **PARTIAL** | Real HP damage (`-1` from `Mangyang`, `3331→4784` regen) verified live; `skill.cast wizard_firea_point_a` fired windup & server returned `ERR_VALIDATION` cleanly without target. Live animation log showed `["idle","walk"]` only for `eu_tstaff08_gold`. Monster kill with valid target left for interactive player check. |
| 6 | NPC Interaction / Dialogues / Shops | **BLOCKED / NOT TESTED** | `iBallo` is in `Jangan field` outside city walls (did not teleport live character). **`Quests` window verified live** (`07_events_ui.png`: `Available (3)` quests). |
| 7 | Inventory / Equipment | **PASS** | `05_inventory.png`; `Page 1/2/3`, `Auto Stack`, `99,999,980,000 Gold`, full 3D Avatar + equipment + `Batch D` HD icons. |
| 8 | Events UI / Arena Scheduling | **PASS** | `08_events_real.png`, `09_ctf_panel.png`; `Unique Event: 6 alive · 0 dead`, `Capture The Flag: Next in 15:59`, `Survival Colosseum: Next in 15:59`, `Sook CTF: Next in 45:59`, `Guild Boss Raid: Next in 2:15:59`. **`Register` button properly disabled** outside `:00–:10 UTC`. Actual match entry requires active UTC window + `2+` players. |
| 9 | Job UI / `job.info` / Register | **PARTIAL** | `10_job_ui.png`; `JOBSRO job send job.info {}` succeeded with zero errors; Trader/Hunter/Thief cards displayed. Did **not** register permanently on `iBallo` due to `24h` leave cooldown. |
| 10 | Maps / Icons / Effects / Sound / Mall | **PASS** | `11_item_mall.png` (`4,999,230 Silk`, crisp Avatar previews); `jangan_field` music active (`380` plays / `255` foot / `36` cached); terrain/walls/mobs/HD icons live. |
| 11 | Background / Resume (Lifecycle) | **PASS** | `12_after_resume.png`; `HOME → 4s → relaunch`, same `pid=15285`, `OnPause→OnStop→OnStart→OnResume`, exact UI state preserved, `0` crashes. |
| — | VPS Server Health During Session | **PASS** | `sro-mobile-error.log = 0 B`, `health = 200 {"status":"ok","checks":{"ws":true,"db":true}}`. |

*(Full PNG screenshots and raw `logcat` captures are stored locally in the operator QA folder and intentionally omitted from public GitHub to avoid redistributing proprietary game artwork.)*

---

## 3. Real Bugs & Findings Discovered on Physical Device

| Priority | Area | Finding (Observed on `SM-A165F` / Live Log) |
| --- | --- | --- |
| **P1** | Gameplay QA (Remaining) | Complete active-window Arena match entry (`:00–:10 UTC` / `:30–:40 UTC` with `2` players), live NPC shop dialog in town, and targeted monster-kill combat test. |
| **P2** | `kalicilik.js` / `char 3` | Server logs every `10s`: `char 3 - 99 esya vSRO'ya, 38 esya yedege (bag[43] elixir_weapon -> Data-qty>MaxStack(50>1) ...)` — 38 stacks exceed vSRO `MaxStack` and spill to backup table continuously. Do **not** alter player items automatically; owner decision required. |
| **P2** | Memory Footprint | `1.70 GB` PSS (`1.01 GB` Native Heap + `588 MB` Graphics) on `SM-A165F` (`7.8 GB` RAM) — tight for `3–4 GB` Android phones. |
| **P2** | Skill / Action Clips | `europewoman_amazoness` + `eu_tstaff08_gold` loaded only `["idle", "walk"]` (external `.ban` attack/skill/sit clips pending). |
| **P2** | Missing FX JSONs | **`26` `[fx] missing res://assets/fx/effects/...json`** warnings on world enter (monster/hit effects). |
| **P3** | `CHARACTER SELECT` Backdrop | Oval dark backdrop leaves pale grey corners on left/right at `21.5:9` ultrawide (`2340×1080`). |
| **P3** | Loading Screen Top Bar | Black bar visible along top edge of `JOBSRO` loading splash (`02_world_enter.png`). |
| **P3** | Inventory Window Polish | Slight overlap over HP/MP bar; white cutout rectangle behind right Angel Wing in 3D preview; dark/empty icon at Page 1 row 1 col 2. |
| **P3** | Job UI Polish | Clipped descriptions (`"Protects the trade car"`, `"Attacks the trade cara"`); duplicate dark bar above `"Job name"` input; blue Hunter icon used on `J MOBILE` menu tile; `3–12` text vs server `3–16` validator. |
| **P3** | Quest / Locale Consistency | Quest titles/descriptions in **Turkish** inside **English** UI (`ar_AE → en` LTR); `0` Arabic strings in APK v9. |
| **P3** | CTF Detail Banner | Empty dark box above `Level/Duration/Entry/Reward` card (`09_ctf_panel.png`). |
| **P3** | HUD Empty Slots & Seam | Unlabeled dark `F1–F4` / bottom-right action circles; faint vertical terrain texture seam near spawn. |
| **P3** | `.glb` External UIDs | **`396` `invalid UID`** warnings falling back safely to text `.png` paths (`chinaman_warrior/base.glb`, `bld_cj_*.glb`, `env_tre_*.glb`). |

---

## 4. Fixes Executed / Retest Status
- **Server / APK changes needed during Phase 28:** **NONE** — no crash, blocking error, or `PROTO=10` incompatibility occurred on `SM-A165F`. All previously deployed P0/P1 fixes (`sistem_arena.js` UTC scheduler, `sistem_job.js`, `maxPayload=256KiB`, `ws.on('error')`, `Batch D` HD icons) behaved cleanly on real hardware.
- **Next Recommended Action:** Owner-approved **P0 Ops** VPS disk relief (`95%` full), then interactive 2-player Arena entry test during `:00–:10 UTC`, followed by `APK v10` polish batch (Job UI layout, Arabic RTL, `invalid UID` re-export, FX JSONs, memory tuning).
