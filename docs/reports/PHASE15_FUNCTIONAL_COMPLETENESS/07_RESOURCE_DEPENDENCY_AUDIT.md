# Phase 15 — Report 07: Resource Dependency & Integrity Audit

**Audit Mode:** STRICT READ-ONLY (zero rebuilds, zero publications, zero edits)  
**Date:** 2026-12-30  
**Scope:** Mount order, file overlaps, all `377` static `res://` references verified directly against merged `v8 APK + 6 live PCKs`, `WORLD_PROBES` coverage, and asset dependencies.  
**Confidence Level:** HIGH

---

## 1. Exact Mount Order & Precedence (`early_tree.gd` & `boot.gd`)

All packs mount with **`replace_files = true`** (`early_tree.gd:67,75`, `boot.gd:595`). **Later layers silently overwrite earlier layers:**

```text
Layer 0 (base): JOBSRO_ELSAIDY_TEST_v8.apk        (33.97 MiB, 642 assets/)
Layer 1:        elsaidy_s6_base_imported.pck      (448.97 MiB, 16,025 files)
Layer 2:        elsaidy_s6_jangan_world.pck       (40.68 MiB, 491 files)
Layer 3:        elsaidy_s6_visual_recovery.pck    (173.30 MiB, 11,951 files)
Layer 4:        elsaidy_s6_phase8_integration.pck (144.59 MiB, 4,279 files)
Layer 5:        elsaidy_s6_phase9_core_assets.pck (7.63 MiB, 169 files)
Layer 6 (top):  elsaidy_s6_phase9_provinces.pck   (175.13 MiB, 1,368 files)
```

- **Integrity:** 6/6 PCKs match `manifest.json` byte sizes and SHA-256 hashes (`1,038,404,268 B` = `990.30 MiB`; combined with APK `35,617,911 B` = **`1,074,022,179 B` / `1,024.27 MiB`**).
- **Overlaps (`48` total):**
  - **`2` APK ↔ PCK:**
    - `data/hd_icons.json`: APK `170,203 B` (`1,791` keys; `51` `@2x` exist) overwritten by `visual_recovery` `3,260 B` (`38/38` exist) → **masks `13` existing mastery `@2x` icons** (graceful `1x` fallback via `hd_ui.gd:55`).
    - `data/hd_ui.json`: APK `68,503 B` (`395` keys, mostly `scale: 0.5`) overwritten by `visual_recovery` (`66,121 B`) then `phase8_integration` (`66,389 B`, `394` keys all `scale: 1.0`) → **drops `qpt/slot`**.
  - **`46` PCK ↔ PCK (`44` diff MD5, `2` same MD5):**
    - Highest-risk visual overwrite: `assets/ui/menu/ranking.png` (`visual_recovery` `4,662 B` `$` strip → `phase8_integration` `512 B` jagged red `!`).
    - `18` overlaps `visual_recovery` → `phase9_core_assets` (space-named FX meshes/textures, 1–4 B metadata diffs).
    - `10` overlaps `jangan_world` → `visual_recovery` (minimap `.import` metadata).
    - `5+1` overlaps from `base_imported` (UI/FX `.import` metadata + `system_item_elixir.json` identical MD5).

---

## 2. Live Verification of All `377` Static `res://` References (`27` Missing)

Direct scan across all `216` `.gd` files in `client_p12/scripts/` checked against the merged `v8 APK + 6 PCKs` directory index:

| Category | Missing `res://` Path | Referencing Script(s) | Runtime Impact | Severity |
|---|---|---|---|---|
| **Platform-conditional (Expected)** | `res://native/efpnative.android.x86_64.so.bin` | `fx2/fx2_effect.gd:1099` | ARM64 build only (`arm64` lib IS present) | NONE |
| **Platform-conditional (Expected)** | `res://native/efpnative.windows.x86_64.dll.bin` | `fx2/fx2_effect.gd:1098` | Windows only | NONE |
| **Platform-conditional (Expected)** | `res://pc/pc_devguard.gd`, `res://pc/pc_dualgpu.gd` | `main.gd:67–70`, `net.gd:2653`, `settings_store.gd:960` | Desktop-only guards | NONE |
| **Platform-conditional (Expected)** | `res://data/ios_gfx_prep.json` | `main.gd:10273–10274` | iOS-only | NONE |
| **PvP Icons (Guarded in `v8`)** | `res://assets/ui/pvp/shortsword_glow_02@2x.png`, `shortsword_gray_02@2x.png` | `pvp_cape.gd:196–197` | Guarded with `ResourceLoader.exists()` in `v8` (no crash, blank icon fallback) | LOW |
| **UI Artwork Missing** | `res://assets/fx/hit_flash.png` | `hitflash.gd:17` | Hit-flash sprite missing | LOW |
| **UI Artwork Missing** | `res://assets/icons/trade/job_trader.png` | `ui/trade_hud.gd:21–22` | Job HUD icon missing (system `UI_ONLY` anyway) | LOW |
| **UI Artwork Missing** | `res://assets/map/parchment_t0.png`, `t1.png`, `t2.png` | `ui/map_tiles.gd:7` | World map parchment fallback tiles missing | LOW-MED |
| **UI Artwork Missing** | `res://assets/map/ui/landmarks_x4.png` | `ui/map_atlas.gd:7` | High-res map landmarks sheet missing | LOW |
| **UI Artwork Missing** | `res://assets/ui/arena_score/list_frame.png` | `ui/event_hud.gd:1117,1119` | Event HUD frame (events `UI_ONLY`) | LOW |
| **UI Artwork Missing** | `res://assets/ui/chest/main_sysbutton_chest_normal@2x.png` | `ui/top_hud.gd:1021` | Chest button icon (chest `UI_ONLY`) | LOW |
| **UI Artwork Missing** | `res://assets/ui/fx/icon_edge_rare_hd2x.png` | `ui/item_db.gd:474` | Rare item HD border missing | LOW |
| **UI Artwork Missing** | `res://assets/ui/hd/teleport/loading_form@2x.png` | `ui/event_hud.gd:831`, `ui/teleport_bar.gd:12` | Teleport bar HD bg missing | LOW |
| **UI Artwork Missing** | `res://assets/ui/hud/name_mark.png` | `nameplates.gd:19` | Overhead name marker missing | LOW |
| **UI Artwork Missing** | `res://assets/ui/macro/hd/macro_default@2x.png` | `ui/minimap.gd:893` | Minimap macro HD button icon missing | LOW |
| **UI Artwork Missing** | `res://assets/ui/tw_orig/hd/tw_frame_cos_196x51@4x.png`, `tw_frame_small_236x35@4x.png`, `tw_gem_animal@4x.png`, `tw_hp@4x.png` | `ui/top_hud.gd:1157–1158` | `@4x` target-window sprites missing (falls back to 1x/2x) | LOW |
| **Data / Script Missing** | `res://data/buff_families.json` | `macro.gd:4462–4463` | Macro buff-family deduplication metadata missing | **MEDIUM** |
| **Data / Script Missing** | `res://data/jangan_lightmap_statics.json` | `world_fx.gd:317` | Static baked lightmap metadata absent (0% baked lightmaps in PCKs) | LOW |
| **Data / Script Missing** | `res://scripts/ui/whispers_window.gd` | `ui/ui_root.gd:192` | Optional window script entry in `ui_root.gd` table | LOW-MED |
| **Zone Missing** | `res://zones/login_roc/heights.bin` | `main.gd:8569` | Optional Roc login background; falls back safely | LOW |

---

## 3. `WORLD_PROBES` Coverage Gap (`boot.gd:569–577`)

`boot.gd` checks **7 hardcoded paths** after downloading packs:
1. `res://scenes/main.tscn` (`APK`)
2. `res://zones/jangan/heights.bin` (`jangan_world.pck`)
3. `res://zones/jangan/nav.bin` (`jangan_world.pck`)
4. `res://assets/terrain/tiles_grid.png` (`base_imported.pck` / `jangan_world.pck`)
5. `res://assets/static/bld_cj_portal.glb` (`base_imported.pck`)
6. `res://assets/characters/chinaman_warrior/base.glb` (`base_imported.pck`)
7. `res://assets/ca_mob/ca_golem_walk.wav` (`base_imported.pck`)

**NOT probed at all:**
- `elsaidy_s6_visual_recovery.pck`
- `elsaidy_s6_phase8_integration.pck` (e.g., `fx2` / audio / `hd_ui.json`)
- `elsaidy_s6_phase9_core_assets.pck` (mounts / pets / archer / space-named FX)
- `elsaidy_s6_phase9_provinces.pck` (**0 probes for Donwhang, Hotan, Samarkand, or Europe!**)

*(Additionally, `early_tree.gd:46–58` validates cached packs only by file existence + byte size — no SHA-256 re-check on mount.)*

---

## 4. Non-Static Dependency Gaps

- **`move.json` (`0/5` provinces):** Dynamically loaded as `zone_dir + "/move.json"` (`nav.gd:148`) — therefore **not** caught by static `res://` scanners, yet causes complete client-side disabling of water & slope collision checks across all 5 provinces!
- **`nav_p8.bin` (`0/5` provinces):** Dynamically referenced at `nav.gd:1284` (`p24f_dev = true` at `main.gd:285`) — silently falls back to `nav.bin`.
- **`data/hd_icons.json` `@2x` references:** `1,740` of `1,791` dynamic paths in APK's copy are absent from mobile PCKs (consistent with PC having `323` more `assets/ui/hd` textures and `1,421` PC-only `assets/ui/hd` entries).
