# JOBSRO — PK2 Conversion Matrix & Visual Integration Plan

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


**Rule:** Never copy raw PK2 files into Godot. All assets flow through: **Extract (already done) → Convert → Dependency Resolve → Godot 4.7.2 Import (`ETC2+S3TC`) → Additive `PCKPacker` Pack → Deterministic `e.gz` (1 MiB, L6, OS=255) → Manifest + SHA-256 → HTTPS `Range 206` CDN**.

## 1. Live Production PCK Packs (`11` Packs — `manifest.json`)
| Pack File | Role | Raw Size | `e.gz` Size | SHA-256 (prefix) |
| --- | --- | --- | --- | --- |
| `elsaidy_s6_base_imported.pck` | `base` | `448.97 MiB` | `312.27 MiB` | `2cbdfd6b7aab449f…` |
| `elsaidy_s6_jangan_world.pck` | `additive` | `40.68 MiB` | `22.98 MiB` | `d99345469beaa82b…` |
| `elsaidy_s6_visual_recovery.pck` | `additive` | `173.3 MiB` | `149.06 MiB` | `04114d83b131fff4…` |
| `elsaidy_s6_phase8_integration.pck` | `additive` | `144.59 MiB` | `112.53 MiB` | `e30288bb81a57238…` |
| `elsaidy_s6_phase9_core_assets.pck` | `additive` | `7.63 MiB` | `5.55 MiB` | `fcd52c62eef755a4…` |
| `elsaidy_s6_phase9_provinces.pck` | `additive` | `175.13 MiB` | `82.96 MiB` | `de4d469071a01b3d…` |
| `elsaidy_s6_phase16_stabilization.pck` | `additive` | `0.02 MiB` | `0.01 MiB` | `7408af6a35ae08a6…` |
| `elsaidy_s6_p25_detail_fx.pck` | `additive` | `8.41 MiB` | `8.14 MiB` | `69562624709ebda1…` |
| `elsaidy_s6_p25_arenas.pck` | `additive` | `31.36 MiB` | `23.6 MiB` | `8817b870d40470f9…` |
| `elsaidy_s6_p25_hd_icons.pck` | `additive` | `10.65 MiB` | `10.06 MiB` | `f99c204cef6f792f…` |
| `elsaidy_s6_login_roc.pck` | `additive` | `3.72 MiB` | `3.06 MiB` | `290c0f29402d4b6e…` |
| **Total (`11` packs)** | **`1` base + `10` additive** | **`1044.46 MiB`** | **`730.22 MiB`** | **`30.09%` saved** |

## 2. Conversion Matrix by Asset Format
| Source Format | Category | Count | Target Format | Current Pipeline | Target PCK | Status | Risk / Blocker |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `.m/.o/.o2/.t` | Maps/Terrain | `13,616` | `heights.bin`, `splat.bin`, `statics.json`, `CompressedTexture2DArray` | Offline map builder + `PCKPacker` | `jangan_world`, `phase9_provinces`, `login_roc`, `p25_arenas` | **Partial** | `12` special zones + `charsel_*` pending |
| `.ddj` (UI/Icons) | UI/Icons | `16,712` | `.png` / `.webp` `@2x` | Extracted PNG + Godot import | `base`, `visual_recovery`, `p25_hd_icons` | **Partial** | `50` UI files `NOT_INTEGRATED` |
| `.ddj/.bmt` (3D) | Textures/Mats | `17,416` | `.png` / GLB embedded | Blender/mesh converter | `base`, `phase8_integration` | **Partial** | Material audit + `981` static lightmaps |
| `.bsr/.bms/.bsk` | Models/Meshes | `~21,000+` | `.glb` | Existing converter (`items_eu`, `rok_*.glb`, mobs/NPCs) | `base`, `phase8`, `login_roc` | **Partial** | `1,317` Data items not yet integrated |
| `.ban` | Animations | `3,563` | GLB / Godot `Animation` | Skeleton-mapped converter ONLY | Future `anim_additive.pck` | **Partial** | Only `62` integrated; never blindly assign! |
| `.efp` | Particles/FX | `2,086` | `.json` fx graph / native ARM64 `efpnative` | Partial JSON + native `.so` | `base`, `phase8`, `p25_detail_fx` | **Partial** | `26` missing `[fx]` JSONs logged on phone |
| `.ogg` (`Music.pk2`) | Music | `45` | `.ogg` | Direct Godot import | `base`, `phase8` | **Partial** | `38/45` integrated; `7` remaining |
| `.wav` (`prim/snd`) | SFX | `2,159` | PCM RIFF `.wav` | Audio path fix (`sro_audio.gd`) | `base`, `phase8` | **Partial** | `1,171` not integrated (`22` Ogg-as-WAV fixed) |
| `.nvm` / `ainavdata` | Navigation | `5,040+` | `nav.bin` / server nav | Offline compiler | Server + zone PCKs | **Partial** | Only active zones compiled |
| `.ttf` | Fonts | `3` | Godot FontFile | SystemFont fallback on Android | Future `ar_fonts.pck` | **Missing (AR)** | Needed for full-game Arabic UI |

## 3. Visual Asset Integration Plan (Phase D — Additive Only)
1. **Do NOT rebuild working packs** or duplicate assets.
2. **Batch E (Priority 1 — Missing FX & Audio):** Convert the `26` missing `[fx]` JSONs logged on `SM-A165F` + `roc_smoke.json` + remaining `7` `Music.pk2` `.ogg` tracks.
3. **Batch F (Priority 2 — Character/Equipment/Mob Completeness):** Validate remaining `1,317` unintegrated `Data.pk2` stems (`items`, `mobs`, `npcs`, `avatar`, `devil`), export only dependency-clean GLBs.
4. **Batch G (Priority 3 — Animations):** Map high-impact weapon/skill `.ban` clips strictly by verified skeleton bone names (e.g., `eu_tstaff08_gold` currently has only `["idle","walk"]`).
5. **Batch H (Priority 4 — Remaining Zones & `charsel_*`):** Build additive zone packs for the `12` metadata-only special zones where full source `.m/.o/.t` + `.bsr` exist.
