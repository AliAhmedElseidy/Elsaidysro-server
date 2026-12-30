# Phase 26 — Batch A + Batch B Staging Implementation Report

**Date:** 2026-12-30  
**Reference:** Phase 25 commit `840a6b4` (`PHASE25_VSRO_1188_CONTENT_GAP_REPORT.md`)  
**Scope:** **STRICT STAGING ONLY** (`/opt/JOBSRO_STAGING/phase26_batch_ab/`). Zero changes to production, live `manifest.json`, `APK v9`, `Nginx`, `PM2`, `SQL Server`, or `/opt/opensro/`.  
**Overall Verdict:** **STAGING PASS (`Batch A` + `Batch B` READY FOR FUTURE PRODUCTION APPROVAL — ZERO APK REBUILD NEEDED)**

---

## 1. Summary of Built Packs & `e.gz` Compression

Both packs were built as clean `GDPC v4` (`Godot 4.7.2.stable.official.ed1daf0bf`) archives with **zero overlaps** against the 7 live production PCKs and **zero overlaps** between each other, then compressed using the exact production `e.gz` format (**`gzip level 6`**, **`1 MiB` (`1,048,576 B`) independent blocks**, deterministic `mtime=0`, `OS=255`).

| Pack | Role | Raw Size | Raw SHA-256 | Entries | `e.gz` Size (`L6 / 1 MiB`) | Saved | Blocks | `e.gz` SHA-256 |
|---|---|---:|---|---:|---:|---:|---:|---|
| **`elsaidy_s6_p25_detail_fx.pck`** | **Batch A:** `381` missing `assets/map/detail/*.webp` + `1` meta JSON | `8,813,860 B` (`8.41 MiB`) | `69562624709ebda180337d8ac03467c5c5f7e0127c9d087d64839256e6c98d5b` | `382` | `8,535,746 B` (`8.14 MiB`) | `3.16%` | `9` | `f99bf71ed0f3fbe007f347725ef85195bef13b386103ab423f93accfb81abfe8` |
| **`elsaidy_s6_p25_arenas.pck`** | **Batch B:** `ctf`, `survival_colosseum`, `sook_ctf` (`21` zone files + `2` Android `ETC2` 2D arrays + `41` static GLBs + `165` PNGs) | `32,887,748 B` (`31.36 MiB`) | `8817b870d40470f99edc526f7877dee91799dfb7cc19c2eb64be80d60ca99f03` | `624` | `24,750,945 B` (`23.60 MiB`) | `24.74%` | `32` | `fc7c82f247427674b70d47b20e0f99309cf3751f680bdb7452a5eb84964b3d9e` |
| **Combined Delta (A + B)** | — | **`41,701,608 B` (`39.77 MiB`)** | — | **`1,006`** | **`33,286,691 B` (`31.74 MiB`)** | **`20.18%`** | **`41`** | — |

### Combined 9-Pack Staging Manifest (`manifest_p26_staging.json`)
- Location: `/opt/JOBSRO_STAGING/phase26_batch_ab/manifest_p26_staging.json` (`1` `shell6.base` + `8` `shell5.packs` = **`9` packs total**)
- Total raw payload: `1,080,126,488 B` (**`1,030.09 MiB`**)
- Total `e.gz` download payload: `751,927,287 B` (**`717.09 MiB`**) — up only **`+31.74 MiB`** compressed over the current live 7-pack baseline (`685.35 MiB`).

---

## 2. Batch A Audit — Exclusions & Format Verification

Before packing `elsaidy_s6_p25_detail_fx.pck`, every candidate from Phase 25 Batch A was inspected against the 7 live PCKs, `Elsaidysro-android`, and `JOBSRO_ELSAIDY_TEST_v9.apk`:

| Candidate Group | On Disk | Status | Decision & Evidence |
|---|---:|---|---|
| **`assets/map/detail/*.webp`** | `1,996` (`43.87 MiB`) | `1,615` already live (`1,335` in `phase9_provinces` + `280` in `jangan_world`); **`381` truly missing** (`8,780,730 B` / `8.37 MiB`) | **INCLUDED (`381/381`)** as raw `.webp` (0 invalid headers; `minimap.gd:286,959` loads raw bytes via `FileAccess.get_file_as_bytes(MAP_DIR + "detail/" + n + ".webp")`; 0 `.import` files exist in live PCKs). |
| **`assets/fx/effects/*`** | `3,295` (`26.45 MiB`) | `659/659` `.json` **already live**; remaining `2,636` files are **`659 .json.br`**, **`659 .json.gz`**, **`1,318 .meta`** (`0` missing non-sidecar!) | **EXCLUDED** — pure web-client precompressed sidecars/metadata unused by Godot runtime. |
| **`assets/vfx/sro_particles/*.png`** | `61` (`0.86 MiB`) | **`0` references** in `Elsaidysro-android` and **`0` hits** across all `.gdc`/`.json` inside `JOBSRO_ELSAIDY_TEST_v9.apk` | **EXCLUDED** per unused/incompatible filter. |

Note: `e.gz` saved only `3.16%` on Batch A because WebP tiles are already entropy-coded (expected and documented).

---

## 3. Batch B — Event Arenas Recovery & Android `ETC2/ASTC` Import

All 3 arena definitions (`ctf_arena`, `sook_ctf`, `survival_colosseum`) were already present in `JOBSRO_ELSAIDY_TEST_v9.apk` at `assets/data/zones.json`, while their zone files, terrain atlases, and `41` static models were absent from the 7 live PCKs.

### 3.1 Zone Data (`21` files from `JOBSRO.pck`)
- `zones/ctf/`: `env.bin`, `heights.bin`, `move.json`, `nav.bin`, `splat.bin`, `statics.json` (`253` entries, `17` unique `modelKey`s), `water.json`
- `zones/survival_colosseum/`: `env.bin`, `heights.bin`, `move.json`, `nav.bin`, `splat.bin`, `statics.json` (`31` entries, `9` unique `modelKey`s), `water.json`
- `zones/sook_ctf/`: `env.bin`, `heights.bin`, `move.json`, `nav.bin`, `splat.bin`, `statics.json` (`96` entries, `19` unique `modelKey`s), `water.json`

### 3.2 Android `ETC2/ASTC` `CompressedTexture2DArray` Atlases
Desktop `.s3tc.ctexarray` files from `JOBSRO.pck` were **NOT** copied. Both atlases were rebuilt from authentic source tiles and imported via **Godot `4.7.2` headless** (`textures/vram_compression/import_etc2_astc=true`, `renderer/rendering_method="mobile"`):

| Atlas | Grid | Layers | Resolution | Sources | Godot Imported Result |
|---|---:|---:|---:|---|---|
| **`assets/terrain/tiles_colosseum.png`** | `3×3` | `9` | `768×768` (`256×256` per slice, `1,162,667 B` PNG) | `8` from `app/client/assets/ground/tiles/*.png` + `1` decoded from `extracted_pk2/Map/tile2d/pha_rock_01.ddj` (`512×512 RGBA`) | `importer="2d_array_texture"`, `type="CompressedTexture2DArray"`, `path.etc2=...etc2.ctexarray` (**zero `.s3tc`**) |
| **`assets/terrain/tiles_ctf.png`** | `2×1` | `2` | `512×256` (`256×256` per slice, `267,007 B` PNG) | `2` decoded from `extracted_pk2/Map/tile2d/dun_chinawall_grass_0{1,2}.ddj` (`512×512 RGBA`) | `importer="2d_array_texture"`, `type="CompressedTexture2DArray"`, `path.etc2=...etc2.ctexarray` (**zero `.s3tc`**) |

### 3.3 Arena Static Models (`45` unique `modelKey`s)
- **`4` already live** in `elsaidy_s6_base_imported.pck`: `env_tre_pine07_01..04`.
- **`41` recovered cleanly** from `JOBSRO.pck` via `gdre_tools` (`24` in pass 1 + `17` `event/sook/static/` in pass 2 after adding `assets/event/sook/static/tex/*` shared textures; **`0` failed conversions, `0` missing**), staged with `165` recovered PNG textures, and **re-imported via Godot `4.7.2` headless** for Android `ETC2/ASTC`:
  - `19` `../event/sook/static/*` (including `room102_event`, `room103_event`, `passage01_01..09_event`, `entroom_event`, `flame_b_glow*`, `cobweb`, `out_obj_stone`)
  - `10` `dun_china_*`
  - `9` `dun_colosseum_*`
  - `3` `npc_ctf_flap_flagpole_{blue,red,white}` (placed under `assets/static/` matching `statics.gd:252`!)
- **Godot `4.7.2` build stats:**
  - `--import --quit`: `exit=0` in `22.3 s`, **`0` errors**
  - `--export-pack`: `exit=0` in `8.9 s`, **`0` errors**
  - Imported textures: **`260` `.etc2.*`**, **`0` `.s3tc.*`**
  - Stripped root metadata: `project.binary`, `.godot/uid_cache.bin`, `.godot/global_script_class_cache.cfg`

---

## 4. Verification Results (ALL PASSED)

| Check | Result | Evidence |
|---|---|---|
| `gdre_tools --headless --list-files` (Batch A) | **PASS** | `exit=0`, `382` files, `0` `.s3tc`, `0` root meta |
| `gdre_tools --headless --list-files` (Batch B) | **PASS** | `exit=0`, `624` files, `0` `.s3tc`, `0` root meta |
| Overlaps (Batch A & B vs 7 live & each other) | **PASS** | `0` overlaps vs live, `0` vs Batch A |
| Isolated HTTP/1.1 `200`, bounded `206`, mid-file `206` | **PASS** | Both `.pck.gz` returned `200` + `Accept-Ranges: bytes` + NO `Content-Encoding`; bounded `bytes=0-1023` -> `206 (1024 B)`; mid-file `bytes=4083069-` (Batch A) & `bytes=12415426-` (Batch B) -> `206` |
| Block-by-block gzip decompress → raw PCK SHA-256 | **PASS** | Exact SHA-256 match for both `elsaidy_s6_p25_detail_fx.pck` and `elsaidy_s6_p25_arenas.pck` |
| Unmodified `content6.gd` `_get_blocks` download + mid-file resume | **PASS** | Godot `4.7.2` downloaded Batch A fresh (`range: None`) and resumed Batch B from pre-seeded 12 MiB `.part` (`range: bytes=9327832-`, exact block boundary!) in **`923 ms`**, `err_a=""`, `err_b=""`, both SHA-256 matched |
| Combined **9-pack mount** (`7` live + A + B) | **PASS** | `9/9` mounted cleanly in `298 ms` |
| Batch A runtime load (`FileAccess` + `Image.load_webp_from_buffer`) | **PASS** | `3/3` WebP probes decoded (`256×256`: `100x94`, `100x95`, `99x95`) + `elsaidy_s6_p25_detail_fx_meta.json` parsed |
| Batch B runtime load (`21` zone files) | **PASS** | `21/21` non-empty & valid JSON (`0` failures) |
| Batch B `ResourceLoader.load()` terrain arrays | **PASS** | `tiles_colosseum.png`: `CompressedTexture2DArray`, `9` layers, `256×256`; `tiles_ctf.png`: `CompressedTexture2DArray`, `2` layers, `256×256` |
| Batch B + Live `ResourceLoader.load()` **all `45/45` `modelKey`s** | **PASS** | **`45/45` loaded (`0` failures)** via exact `statics.gd:252` path (`"res://assets/static/%s.glb" % mk`), including **`19/19` raw relative `../event/sook/static/*`** paths! `6/6` sample `PackedScene.instantiate()` OK (`passage01_01_event`, `room102_event`, `dun_china_backwall01`, `dun_colosseum_basic`, `env_tre_pine07_04`, `npc_ctf_flap_flagpole_blue`) |
| Restart persistence check | **PASS** | Second Godot `4.7.2` run mounted A + B and read `tiles_colosseum.png` + `100x94.webp` (`25,722 B`) with **`0` HTTP calls** (`exit=0`) |

---

## 5. `APK v9` Multi-Pack Compatibility Verdict

**NO APK EDIT OR REBUILD REQUIRED (`CONFIRMED`):**
- `content6.gd:34-42` dynamically reads `s5.packs` as an arbitrary-length `Array` (`packs = [s6.base]` + append loop over `chain`).
- `content6.gd:123` iterates `for e in v.get("packs", []):` with no hardcoded count limit.
- `boot.gd:595` and `early_tree.gd:62-75` dynamically mount every PCK via `ProjectSettings.load_resource_packs(glob, true)` / `load_resource_pack(...)`.
- `assets/data/zones.json` inside `JOBSRO_ELSAIDY_TEST_v9.apk` already defines `ctf_arena`, `sook_ctf`, and `survival_colosseum` pointing to `res://zones/{ctf,sook_ctf,survival_colosseum}` and `res://assets/terrain/tiles_{ctf,colosseum}.png`.

Deploying Batch A + Batch B later requires **only** copying the 2 `.pck` + 2 `.pck.gz` files to `/var/www/godot/production/` and atomically appending them to `shell5.packs[]` in `manifest.json` (zero Nginx change, zero APK rebuild).

---

## 6. Remaining / Out-of-Scope Items & Disk State

- **Intentionally excluded / deferred:**
  - `assets/fx/effects/*.{br,gz,meta}` (`2,636` web sidecars; `659/659` `.json` already live).
  - `assets/vfx/sro_particles/*.png` (`61` unused PNGs; `0` refs in client/APK).
  - Optional CTF items/icons/door props not referenced in `zones/*/statics.json` (e.g. `assets/event/sook/icons/*`, `assets/event/sook/items/*`, `npc_ctf_event_door.glb`) — defer to a future event-items batch if needed.
  - Phase 25 `Batch C` (`12` special/dungeon maps) and `Batch D` (`1,738` `@2x` icons) remain untouched pending next approval.
- **VPS disk after staging cleanup:** `/dev/sda1` `193G` total, `183G` used, **`9.8G` free (`95%`)** — all heavy temp build/recovery directories deleted; `/opt/JOBSRO_STAGING/phase26_batch_ab/` holds only `73.5 MiB` (PCKs, `.pck.gz`, staging manifest, logs, JSON reports).
- **Real Android device testing (`SM-A165F`)** has **NOT** been performed for Phase 26 (desktop headless Godot `4.7.2` only).

---

## 7. Production Safety Verification (End of Phase 26)

- `/var/www/godot/production/manifest.json` SHA-256: `5e81adeed42651060abd0f9ec4f23a6070882897cce8b5b39fc82c5affb776ec` (**UNCHANGED**)
- `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v9.apk` SHA-256: `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b` (**UNCHANGED**)
- `PM2 sro-mobile`: PID `3324546`, `online`, uptime `3h` (**UNCHANGED**)
- `/opt/opensro/repo/`: `## main...origin/main` (**UNCHANGED**)
- Zero DB writes, zero Nginx edits, zero production file uploads.
