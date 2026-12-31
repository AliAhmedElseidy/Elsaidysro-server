# JOBSRO Phase 38 — Full Runtime Asset Activation & In-Game Verification Report

> **Date:** 2026-12-31  
> **Phase:** 38 — Runtime Loader Extension, Additive Entity Activation & Real In-Game OpenGL 4.5 QA (Staging Only)  
> **Repository:** `AliAhmedElseidy/Elsaidysro-server` (Branch: `main`)  
> **Baseline Commit:** `c35821a` (Phase 37 completion)  
> **Android Client Baseline:** `Elsaidysro-android` `main` (`6090600` / `APK v11`, **UNMODIFIED**)  
> **OpenSRO Ref:** `621bf13` (`AGPL-3.0-or-later`, read-only — **zero AGPL code copied**)  
> **Production Impact:** **NONE** (staging only; zero production deploy, zero APK v12 rebuild, all 11 live PCKs untouched, `PM2 sro-mobile` / `PROTO=10` untouched, OpenSRO untouched, zero deletions)  
> **Rollback Reference:** N/A (isolated staging `/opt/JOBSRO_STAGING/phase38_runtime/`; `entity.gd` patch is unapplied to `main`)  
> **Safe Summary JSON:** [phase38_runtime_activation.json](../../data/phase38_runtime_activation.json)

## 1. Objective & Architecture Findings
Following Phase 35–37 conversion/visual checks, Phase 38 verified **real runtime coverage inside the existing 11 live PCKs** and activated **23 brand-new vSRO 1.188 animated runtime entities** directly through JOBSRO's actual `EntityScript` (`entity.gd`), `CharacterScript` (`character.gd`), `EntAnim` (`anim.gd`), `set_mount()`, `equip_item()`, and `fx2_effect.gd` code paths — with **zero** parallel rendering or FX engines.

### Live PCK Runtime Coverage (Before Phase 38)
| Category | Live Coverage | Key Evidence / Gaps Found |
| --- | --- | --- |
| Server `modelmap.json` monsters | **154 / 154 (100%)** | Every `modelmap.json` entry exists inside live `res://assets/models/*.glb`. All `29` extra `server/data/mobs.json` IDs alias cleanly via `modelKey`. |
| Client `npc_models.json` NPCs | **13 / 13 (100%)** | Every configured NPC exists in live `res://assets/models/*.glb`. |
| Equipment (`item_visuals.json`) | **2,472 / 2,477 (99.80%)** M & F | Only `5` missing: `avatar_abyss_king_{dress,hat,attach}` & `avatar_sultan_{dress,hat}` (**`0` hits in vSRO 1.188 PK2** — custom/newer-client assets). |
| `fx2` EFP skill effects | **2,086 / 2,086 live (2,079 parse OK)** | Native `efp_bin.gd` parses 100% of `JMXVEFF 0010..0013` directly from live PCKs (`7` obsolete `JMXVEFF 0000` unreferenced). |
| **Untapped vSRO 1.188 BSR Expansion** | **+409 not-yet-live entities** | `mob`: `113` live / **`192` new** · `npc`: `81` live / **`170` new** · `cos` (pets/mounts): `14` live / **`47` new** |

## 2. Exact Runtime Integration Implemented (Staging Overlay — `main` Pristine)
- **`tools/entity_gd_p38_runtime.patch` (`1,673 B`):** Minimal, surgical patch to `scripts/entity.gd` (applied ONLY in isolated staging overlay `p38_script_overlay_testonly.pck`, **zero edits to `Elsaidysro-android` `main`**):
  1. `modelmap()`: loads additive `res://data/p38_modelmap_ext.json` without overwriting any existing live key (`432` live → **`455` merged keys**).
  2. `_p38_load_raw_glb(p)` + `_scene(p)` fallback: first checks `ResourceLoader.exists(p)` (zero overhead for all already-live assets); falls back to `GLTFDocument.append_from_buffer()` + recursive `owner` + `PackedScene.pack()` cached in `_cache` for raw additive `.glb` files.
- **`tools/p38_build_new_entities.py`:** Assembled **`23` brand-new animated runtime entity GLBs** (with real `idle`/`walk`/`attack` `.ban` clips embedded) into `res://assets/models/<stem>.glb` + `res://data/p38_modelmap_ext.json`:
  - **7 Monsters:** `bluetiger`, `ghostmonkey`, `ev_thief`, `ev_thief_boss`, `tiger_clon`, `mob_bot_summon`, `notify`
  - **8 NPCs / Companions:** `blackhawk`, `bluehawk`, `coldhawk`, `firehawk`, `hawk`, `cj_chicken`, `cj_goldfish01`, `chinaetc_kisaeng6`
  - **8 Mounts / Pets (`cos`):** `c_pegasus` (`63` bones), `c_unicorn`, `c_scarabaeus` (`57` bones), `c_draco` (`60` bones), `c_ostrich`, `c_rudolph`, `c_wildpig`, `c_dhorse1`
- **`tools/p38_build_patch_and_pck.py`:** Generated the unified patch + pure data/models additive staging PCK (`elsaidy_s6_p38_runtime_activation.pck`, **no script overrides inside the data PCK**) + `e.gz` compression + round-trip SHA-256 verification.

## 3. Real In-Game Runtime Tests & Performance (`15/15` PCKs Mounted)
Executed via `Godot 4.7.2` OpenGL 4.5 (`Mesa 25.2.8 llvmpipe`, `xvfb-run`) calling **real `EntityScript.setup()`, `equip_item()`, `set_mount()`, `AnimationPlayer`, and `fx2_effect.gd::p_play_body()`**:

| Check / Metric | Result | Exact Evidence |
| --- | --- | --- |
| PCK Mounting & Overlay | **PASS** | `mounted=15/15` (base + 10 live + P35 + P36 + P37 + P38) · `overlay_ok=true` · `modelmap=455` (`p38_keys=true`) |
| Fallback Capsules | **PASS (0/14)** | **Every single spawned entity** (player, live `mangyang`, new mobs/NPCs/mounts) rendered real 3D geometry (`fallback_capsule=false`). |
| Mount Attachment (`set_mount()`) | **PASS (2/2)** | `hero_mount_ok=true` (`mount_c_pegasus`), `knight_mount_ok=true` (`mount_c_unicorn`). Riders seated cleanly on saddles. |
| Equipment Attachment (`equip_item()`) | **PARTIAL** | `sword08` & `spear08` loaded and attached cleanly to hand bone (`04_ingame_fx2_combat.png`). Test armor keys (`m_ch_heavy_08_ba`, `m_ch_clothes_08_ba`) did not match `item_visuals.json` key schema, so test heroes wore starter torso. |
| Animation Transitions | **PASS** | `mob_bluetiger`: `idle`/`walk`/`attack` (`angle_iw=0.147 rad`, `angle_wa=0.147 rad`); `mob_ev_thief`: `idle`/`walk`/`attack` (`angle_iw=0.14 rad`); `mob_ghostmonkey`: 3 clips loaded (bone 1 static root). |
| Live `fx2` Combat Spawning | **PASS (3/3)** | `fx2_live_combat_spawned=3` (`cold_bingbyeok_keep_c`, `fire_ganggi_keep_c`, `cold_bingpan_ice_c`). |
| Spawn Latency (Cold Raw GLB vs Warm) | **PASS** | Cold new GLB: **`19.4–43.0 ms`** (`mob_ev_thief=19.4 ms`, `mob_ev_thief_boss=20.6 ms`, `mount_c_draco=20.2 ms`, `mount_c_scarabaeus=20.8 ms`, `mob_bluetiger=35.8 ms`, `mob_ghostmonkey=43.0 ms`). Warm cache: **`mob_bluetiger=1.1 ms`**, **`player=2.9 ms`**. |
| Memory & Node Leak Check | **PASS** | `mem_base=86.80 MiB` → `mem_peak=146.71 MiB` → `mem_after_clear=145.82 MiB` (cached `PackedScene`s) · **`node_delta_after_clear=0` (`13` → `13`)**. |

## 4. OpenGL 4.5 Visual Verification (Real In-Game `EntityScript` PNGs)
All 4 screenshots captured at `1024×576` in Godot `4.7.2` OpenGL 4.5 and visually inspected *(kept in local QA artifacts / VPS staging only — NOT pushed to public GitHub)*:
- **`01_ingame_player_equip_mount.png` — PASS:** Real `EntityScript` players mounted on winged `Pegasus` (`c_pegasus`) and `Unicorn` (`c_unicorn`) saddles via `set_mount()`.
- **`02_ingame_new_mobs_anim.png` — PASS:** Live `Mangyang` alongside newly activated `Blue Tiger` (attack lunge), `GhostMonkey` (walk), `EventThief` (attack slash), and `ThiefBoss` (idle with glowing club).
- **`03_ingame_new_npcs_pets.png` — PASS:** Newly activated `Kisaeng6`, soaring `BlackHawk` & `FireHawk`, ornate `Scarabaeus` mount, and feathered `Draco` mount.
- **`04_ingame_fx2_combat.png` — PASS:** Real `EntityScript` player holding `sword08` facing roaring `Blue Tiger` with all 3 live `fx2` skill effects firing cleanly between them.

## 5. Additive Staging PCK (`15/15` Baseline Verified)
- **Path:** `/opt/JOBSRO_STAGING/phase38_runtime/pck_out/elsaidy_s6_p38_runtime_activation.pck` (`25` files: `23` animated GLBs + `p38_modelmap_ext.json` + manifest)
- **Raw Size / SHA-256:** **`9,658,848 B` (`9.21 MiB`)** · **`1fa421b242b75d0044f1b7557920c0e1ca2a3d18a6051e4ca8c82fceeb012116`**
- **`e.gz` Size:** **`7,865,355 B` (`7.50 MiB`, `18.57%` saved, `10` × `1 MiB` blocks, L6, `OS=255`)** · round-trip SHA-256 **EXACT MATCH**

## 6. Not Yet Integrated / Known Limitations / Safety
- **Remaining unactivated BSRs (`386` of `409`):** `185` remaining `mob`, `162` remaining `npc`, `39` remaining `cos` BSRs are converted/indexed in Phase 35–36 and ready for incremental activation using `tools/p38_build_new_entities.py`.
- **`5` absent items:** `avatar_abyss_king_{dress,hat,attach}` and `avatar_sultan_{dress,hat}` are not in vSRO 1.188 PK2 archives.
- **Test-only armor IDs:** Scene `01`/`04` used invalid armor ID strings; real `item_visuals.json` IDs should be verified in the next armor-swap pass.
- **Shutdown warning:** Pre-existing `bench.gd` `get_node_or_null` warning at editor-exit shutdown after `P38_RUNTIME_DONE` already saved cleanly.
- **Samsung `SM-A165F` Physical QA:** **`NOT TESTED`** (USB disconnected; `APK v11` untouched).
- **Production Safety & Rollback:** **Zero production modifications** — no rollback required.

## 7. Next Prioritized Tasks
1. **Apply `entity_gd_p38_runtime.patch` to an Android release branch (after owner approval)** and promote selective high-priority mobs/mounts (`bluetiger`, `c_pegasus`, `c_unicorn`, `c_scarabaeus`, `c_draco`) with real server spawn/mount rows.
2. **Physical `SM-A165F` QA** of `APK v11` (and future `v12` once approved).
3. **Incremental batch activation** of remaining priority vSRO 1.188 mobs (`+185`), NPCs (`+162`), and mounts/pets (`+39`) — zero re-conversion needed.
