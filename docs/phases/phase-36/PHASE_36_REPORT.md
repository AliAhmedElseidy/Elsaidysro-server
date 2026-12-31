# JOBSRO Phase 36 — Complete JMXV 3D Conversion Pipeline Report

> **Date:** 2026-12-31  
> **Phase:** 36 — Complete JMXV 3D Conversion Pipeline (Staging Only)  
> **Repository:** `AliAhmedElseidy/Elsaidysro-server` (Branch: `main`)  
> **Baseline Commit:** `f865d74` (Phase 35 completion)  
> **OpenSRO Ref:** `621bf13` (`AGPL-3.0-or-later`, read-only format inspection only — **zero AGPL code copied**)  
> **Production Impact:** **NONE** (staging only; zero production deploy, zero APK v12 rebuild, all 11 live PCKs untouched, OpenSRO untouched)  
> **Rollback Reference:** N/A (isolated staging directory `/opt/JOBSRO_STAGING/phase36_jmxv/`)  
> **Safe Coverage JSON:** [phase36_jmxv_coverage.json](../../data/phase36_jmxv_coverage.json)

## 1. Objective & Scope
Build an independent, pure-Python, resumable conversion pipeline (`tools/p36_jmxv_pipeline.py`) to convert original **vSRO 1.188** JMXV 3D assets into **Godot `4.7.2`-ready glTF 2.0 binary (`.glb`)** models and structured JSON graphs, validate a 5-item representative sample **and** a 24-file diverse batch sample in Godot `4.7.2` headless, and package an additive staging PCK (`elsaidy_s6_p36_jmxv_3d.pck`) with `e.gz` compression and full round-trip verification.

Formats targeted:
1. `JMXVBMS 0109 / 0110` (`.bms`) — geometry, normals, `UV0`, optional `UV1` lightmap + `lightmap_path`, skinning (`JOINTS_0`/`WEIGHTS_0`) → `.glb`
2. `JMXVBSK 0101` (`.bsk`) — bone hierarchy, parent-child links, local/world/inv-world transforms → `.bsk.json` & glTF `skins`
3. `JMXVBAN 0102` (`.ban`) — animation timelines, deduplicated monotonic timestamps, per-bone quat+pos tracks → `.ban.json` & glTF `animations`
4. `JMXVCPD 0101` (`.cpd`) — compound resource dependency lists → `.cpd.json`
5. `JMXVEFF 0010..0013` (`.efp`) — structural header, command tags, referenced asset paths → `.efp.json` (particle shader runtime execution remains unsupported)
6. `JMXVBMT 0102` (`.bmt`) — material flags (`doubleSided`, `alphaMode: MASK`), diffuse/specular colors, texture path resolution (reusing Phase 35 `batch2_ddj_png/` + `extracted_pk2/`)

## 2. Key Technical Findings & Fixes Verified on Real Binaries
- **Coordinate & Scale Convention:** Matched existing JOBSRO GLBs (`scale = 1.0`, raw Joymax units, embedded/referenced PNG textures, `(u, v)` top-left origin preserved). Converted D3D left-handed (Y-up) to glTF right-handed (Y-up) consistently across vertices, normals, triangle winding, bone transforms, and animation keyframes: `(x, y, -z)`, `(-qx, -qy, qz, qw)`, reversed winding `(i0, i2, i1)`.
- **Human Skeleton `Spine_Base` Zeroed World Transform (`583 / 807` BSKs!):** Math invariant checks (`world * invWorld == I`, `parent.world * local == world`) caught that `bluetiger.bsk` / `sword_08.bsk` match to `0.000004`, whereas `583` human/NPC skeletons contain split nodes (e.g., `Spine_Base`) with stored `world_t = (0,0,0)` and identity `local`. Recomputing bind `world` recursively from `local` and generating `inverseBindMatrices` mathematically fixes all `583` skeletons.
- **BMS Lightmap Stride-52 (`u60[1] == 0x400`, `4,062` meshes!):** Initial pass caught `4,062` non-finite vertex errors in `JMXVBMS 0110`; binary inspection proved all `4,062` carry `u60[1] == 1024`, using a **52-byte vertex stride** (`pos 3f, nrm 3f, uv0 2f, uv1 2f, tail 12B`) followed by a counted `lightmap_path` string. Adding stride-52 decoding unlocked **`TEXCOORD_1`** and **`4,015` unique `lightmap_path` references** across all `4,062` meshes.
- **Legacy `JMXVBMS 0109`:** `5` rigid/unskinned `0109` meshes converted cleanly; `14` skinned `0109` meshes failed skin/face offset check (different per-vertex skin entry size) and are honestly recorded below.
- **Texture Deduplication:** Batch `.bms` GLBs reference `7,152` unique Phase 35 / PK2 PNG textures via relative URIs (`tex/` symlink tree for validation, `referenced_textures.json` manifest in the PCK) instead of embedding duplicate PNGs inside `17,072` GLBs — keeping `out_bms/` at just **`352 MiB`**.
- **Godot `4.7.2` Headless `GLTFDocument` Quirks Verified:**
  - Calling `append_from_file()` inside `_initialize()` without `--path` crashes in `cowdata.h` (even on the existing live `sa_m.glb`); switching to `append_from_buffer()` inside `_process()` with `--path` succeeds cleanly with `err=0`.
  - External relative URIs in `append_from_buffer(buf, base_path, state)` require a trailing `/` on `base_path` (`glb_path.get_base_dir() + "/"`) so Godot does not strip the final directory segment.

## 3. Deliverables & Tools Added
- `tools/p36_jmxv_pipeline.py` — Independent pure-Python JMXV parser, glTF 2.0 `.glb` writer, 5-item sample runner, and resumable batch converter.
- `tools/p36_pack_validate.py` — Godot `4.7.2` `PCKPacker` builder, `e.gz` (`1 MiB` independent blocks, Level 6, `mtime=0`, `OS=255`) compressor, round-trip SHA-256 verifier, and multi-PCK mount smoke validator.
- `docs/data/phase36_jmxv_coverage.json` — Safe machine-readable counts, hashes, failure buckets, and validation summary (zero Joymax binaries, zero secrets).

## 4. Actual Conversion Results (`/opt/JOBSRO_STAGING/phase36_jmxv/`)
| Format | Total | Converted / Parsed | Failed | Success Rate | Output Size | Key Breakdown / Honest Failure Reasons |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `.bms` (`JMXVBMS 0109/0110`) | 17,086 | **17,072** | 14 | **99.92%** | 352 MiB | `rigid`: 8,887 · `lightmap_uv1`: 4,062 (`4,015` unique `lm_path`) · `skinned_with_bsk`: 2,540 · `skinned_no_bsk_link`: 1,578 · `legacy_0109`: 5 · **100.00% of `JMXVBMS 0110` passed**. Fails: `14` skinned `JMXVBMS 0109` (`skin/face` offset mismatch). |
| `.bsk` (`JMXVBSK 0101`) | 811 | **807** | 4 | **99.51%** | 6.1 MiB | `world_recomputed`: 583 · `exact_match`: 224. Fails: `3` empty `0 B` files + `1` legacy pre-JMX (`BSK e...`). |
| `.ban` (`JMXVBAN 0102`) | 3,666 | **3,663** | 3 | **99.92%** | 267 MiB | All `3,663` ended at `rem_bytes = 0`. Fails: `2` `JMXVBAN 0101` + `1` legacy pre-JMX (`BAN e...`). |
| `.cpd` (`JMXVCPD 0101`) | 70 | **70** | 0 | **100.00%** | 348 KiB | All `70` ended at `rem_bytes = 0`. |
| `.efp` (`JMXVEFF 0010..0013`) | 2,086 | **2,079** | 7 | **99.66%** | 8.4 MiB | `0011`: 1,812 · `0012`: 147 · `0013`: 119 · `0010`: 1. Metadata/tags/asset refs extracted; **runtime particle shader parity NOT converted**. Fails: `7` `JMXVEFF 0000`. |
| **Total JMXV 3D Corpus** | **23,719** | **23,691** | **28** | **99.88%** | **~635 MiB** *(incl. `1.7 MiB` `sample/`)* | Unique referenced PNG textures reused (no duplication): **`7,152`** (`862.03 MiB` in Phase 35 / PK2). VPS disk after run: **`83 GiB` free (`57%` used)**. |

## 5. Godot `4.7.2` Validation & Test Status
| Test / Check | Result | Evidence |
| --- | --- | --- |
| **5-item Representative Sample** (embedded PNG + skin + animation) | **PASS (5/5)** | `char_chinaman.glb` (`v=269, t=406, bones=38, tex=2`), `weapon_sword_08.glb` (`v=170, t=242, bones=3, tex=1`), `mob_bluetiger.glb` (`v=692, t=824, bones=35, tex=3`), `npc_kisaeng6.glb` (`v=900, t=1086, bones=40, tex=2`), `anim_sword_smash.glb` (`v=269, t=406, bones=38, tex=2, anims=1, dur=1.6s, tracks=39`). |
| **24-file Diverse Batch Sample** (`out_bms/` + symlinked `tex/`) | **PASS (24/24)** | `rigid` 6/6 (`tex=1` on 5/6; `jinsi_floor3_small_water` untextured), `lightmap_uv1` 6/6 (all `uv2=true, tex=1`), `skinned_with_bsk` 6/6 (all `skin=true, tex=1, bones=35..57`), `skinned_no_bsk_link` 4/4 (`tex=1`), `legacy_0109` 2/2. Zero warnings/errors. |
| **Additive Staging PCK Build (`elsaidy_s6_p36_jmxv_3d.pck`)** | **PASS** | `23,703` files packed in `26.6s` · raw **`613,582,320 B` (`585.16 MiB`)** · SHA-256 **`0ef8dcff5f9e68340c473427641de95383ea58278cdb57e7e2c376d0b3aa3b6f`**. |
| **`e.gz` Chunked Compression & Round-Trip SHA-256** | **PASS** | **`188,777,808 B` (`180.03 MiB`)** (`69.23%` saved, `586` × `1 MiB` blocks, L6, `OS=255`) · `gz` SHA-256 **`00e461e279473223e01aaee3ab30ac1c132d151f81870df1dd99dfa7a79d8248`** · round-trip decompressed SHA-256 **EXACT MATCH**. |
| **Multi-PCK Mount Smoke Test (Godot `4.7.2`)** | **PASS** | `P36_SMOKE_ALL mounted=13/13 probes=12/12 anim_glb_ok=true` (base + 10 live `shell5.packs[]` + Phase 35 PCK + Phase 36 PCK; instantiated `res://jmxv/sample/anim_sword_smash.glb` with `skins=1, animations=1`). |
| **EFP Particle Runtime Shader Parity** | **BLOCKED / UNSUPPORTED** | `2,079/2,086` metadata/refs extracted; Joymax particle shader/emitter command graph requires a dedicated Godot `GPUParticles3D` / shader interpreter (not fabricated). |
| **14 Skinned `JMXVBMS 0109` + 4 `BSK` + 3 `BAN` + 7 `EFP`** | **FAIL (28/23,719)** | Legacy/empty files documented explicitly above (0 silent skips). |
| **Production Deploy / APK v12 Rebuild** | **NOT TESTED** | Explicitly out of scope for Phase 36. |
| **Physical `SM-A165F` Device Test** | **NOT TESTED** | Device USB disconnected; staging PCK not deployed. |

## 6. Remaining Issues & Next Actions
1. **Production Rollout Decision (Owner Approval Required):** Decide whether to integrate Phase 35 (`elsaidy_s6_p35_audio_ui_ext.pck`, `100.43 MiB` `e.gz`) and Phase 36 (`elsaidy_s6_p36_jmxv_3d.pck`, `180.03 MiB` `e.gz`) selectively (e.g., runtime-needed character/mob/weapon/world subsets) rather than shipping raw JSON `.ban` clips to mobile clients.
2. **Skinned-without-BSK (`1,578` BMS):** Mostly modular equipment parts (`item/*_item/*`, avatars) that share a wearer character `.bsk` (`chinaman_skel.bsk`, `chinawoman_skel.bsk`, EU equivalents) via `CResAttachable` cover rules — ready to bind cleanly at character assembly time.
3. **Gameplay / Server Focus:** Asset conversion for vSRO 1.188 (`DDJ`, `Music`, `SND`, `BMT`, `BSR`, `BMS`, `BSK`, `BAN`, `CPD`, `EFP` metadata) is now practically finalized in staging (`99.88%` JMXV 3D + `100%` DDJ/Audio). Next engineering priority shifts back to gameplay systems, runtime Godot wiring, and physical `SM-A165F` QA of `APK v11`.
4. **Optional Follow-ups:** Dedicated decoder for `14` skinned `JMXVBMS 0109` + `2` `JMXVBAN 0101` files if any are referenced by active gameplay; native Godot `GPUParticles3D` adapter for high-priority skill `.efp` effects.
